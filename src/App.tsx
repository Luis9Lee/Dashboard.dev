/**
 * Dashboard de KPIs, Executivo e Gestão — Grupo Próximo Degrau (Grupo PD / PP)
 *
 * Navegação global persistente no topo com seletor de visão (KPIs | Executivo | Gestão),
 * Modo TV unificado, compatibilidade com Smart TVs/4K/iframes, seletor de mês sincronizado
 * e fixação permanente de competência ("Fixar mês").
 * Leitura exclusiva da planilha oficial Google Sheets (sem mock data).
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  loadSpreadsheetData,
  getCachedSpreadsheetState,
  FetchedSpreadsheetState,
} from './data/sheets';
import {
  computeDashboardMonth,
  CardCalculationResult,
  getTodaySaoPaulo,
  formatMonthName,
} from './data/compute';
import {
  buildSelectableMonths,
  findLatestValidMonth,
} from './data/competence';
import { parseAllComplementaryTabs } from './data/dashTabs';
import { buildExecDataset } from './data/execEngine';
import { buildEffDataset } from './data/effEngine';
import { Dashboard1080 } from './components/Dashboard1080';
import { CardDetailDrawer } from './components/CardDetailDrawer';
import { DataQualityModal } from './components/DataQualityModal';
import { DashboardExecutivo } from './components/executivo/DashboardExecutivo';
import { ExecDetailId } from './components/executivo/ExecAnswersView';
import { DashboardEficiencia } from './components/eficiencia/DashboardEficiencia';
import { ActiveDashboard } from './components/shared/DashboardSwitcher';
import { AppHeader } from './components/shared/AppHeader';
import {
  DashboardPreferencesProvider,
  useDashboardPreferences,
} from './context/DashboardPreferencesContext';
import {
  AlertTriangle,
  Calendar,
  Loader2,
  Lock,
  Maximize,
  Minimize,
  RefreshCw,
  Tv,
  Unlock,
} from 'lucide-react';

const DASHBOARD_TITLES: Record<ActiveDashboard, string> = {
  kpis: 'Dashboard de KPIs · Grupo PD',
  executivo: 'Dashboard Executivo · Grupo PD / PP',
  eficiencia: 'Dashboard de Gestão · Grupo PD / PP',
};

function computeInitialValidMonth(cached: FetchedSpreadsheetState | null): string {
  const fallback =
    cached?.availableMonths.at(-1) || getTodaySaoPaulo().slice(0, 7);
  if (!cached) return fallback;
  const compTabs = parseAllComplementaryTabs(cached.rawAllRanges || []);
  const compMonths = Array.from(
    new Set([
      ...compTabs.execMensal.map((r) => r.competencia).filter(Boolean),
      ...compTabs.gestaoMensal.map((r) => r.competencia).filter(Boolean),
    ])
  );
  return findLatestValidMonth(
    cached.parsedRows,
    cached.tabNormalizedHeaders,
    cached.availableMonths,
    compMonths,
    fallback
  );
}

const AppContent: React.FC<{ initialState: FetchedSpreadsheetState | null }> = ({
  initialState,
}) => {
  const {
    activeDashboard,
    setActiveDashboard,
    isTvMode,
    enterTvMode,
    exitTvMode,
    selectedMonth,
    selectMonth,
    isMonthPinned,
    toggleMonthPin,
    storageAvailable,
    syncWithLatestValidMonth,
  } = useDashboardPreferences();

  const [spreadsheetState, setSpreadsheetState] = useState<FetchedSpreadsheetState | null>(
    initialState
  );
  const [selectedCardForDetail, setSelectedCardForDetail] =
    useState<CardCalculationResult | null>(null);
  const [drawerPeriod, setDrawerPeriod] = useState<{ from: string; to: string } | null>(null);
  const [execTab, setExecTab] = useState<'overview' | 'answers'>('overview');
  const [execDetailId, setExecDetailId] = useState<ExecDetailId | null>(null);
  const [isQualityModalOpen, setIsQualityModalOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(() => !initialState);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Monitor fullscreen state independently from TV mode
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if ((document.documentElement as any).webkitRequestFullscreen) {
          await (document.documentElement as any).webkitRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }
  }, []);

  // Fetch data directly via public Apps Script endpoint (view=all)
  const fetchLiveData = useCallback(async (forceRefresh = false) => {
    setIsLoadingData(true);
    try {
      const state = await loadSpreadsheetData(forceRefresh === true);
      setSpreadsheetState(state);
      setErrorMessage(state.error || null);
    } catch (err: any) {
      console.error('Erro na leitura da planilha:', err);
      setErrorMessage(err?.message || 'Não foi possível carregar os dados');
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchLiveData(false);
  }, [fetchLiveData]);

  // Auto-refresh every 10 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      fetchLiveData(true);
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchLiveData]);

  // Parse complementary executive & efficiency tabs from rawAllRanges
  const parsedComplementaryTabs = useMemo(
    () => parseAllComplementaryTabs(spreadsheetState?.rawAllRanges || []),
    [spreadsheetState]
  );

  const hasComplementaryTabs =
    parsedComplementaryTabs.execMensal.length > 0 ||
    parsedComplementaryTabs.gestaoMensal.length > 0;

  const execDataset = useMemo(
    () =>
      buildExecDataset(
        parsedComplementaryTabs,
        spreadsheetState?.parsedRows || {},
        spreadsheetState?.tabNormalizedHeaders || {},
        spreadsheetState?.historicoData
      ),
    [parsedComplementaryTabs, spreadsheetState]
  );

  const effDataset = useMemo(
    () =>
      buildEffDataset(
        parsedComplementaryTabs,
        spreadsheetState?.parsedRows || {},
        spreadsheetState?.tabNormalizedHeaders || {}
      ),
    [parsedComplementaryTabs, spreadsheetState]
  );

  // Determine the latest month that actually contains operational numbers (ignoring empty calendar placeholders)
  const latestValidMonth = useMemo(() => {
    if (!spreadsheetState) return getTodaySaoPaulo().slice(0, 7);
    const compMonths = Array.from(
      new Set([
        ...execDataset.months.map((m) => m.month),
        ...effDataset.months.map((m) => m.month),
      ])
    );
    return findLatestValidMonth(
      spreadsheetState.parsedRows,
      spreadsheetState.tabNormalizedHeaders,
      spreadsheetState.availableMonths,
      compMonths,
      spreadsheetState.availableMonths.at(-1) || getTodaySaoPaulo().slice(0, 7)
    );
  }, [spreadsheetState, execDataset.months, effDataset.months]);

  // Synchronize automatic mode with latestValidMonth while respecting pinned month permanently
  useEffect(() => {
    if (!spreadsheetState) return;
    syncWithLatestValidMonth(latestValidMonth);
  }, [spreadsheetState, latestValidMonth, syncWithLatestValidMonth]);

  // Unified selectable months list across all tabs + selected month + current calendar month
  const selectableMonths = useMemo(
    () =>
      buildSelectableMonths(
        spreadsheetState?.availableMonths || [],
        execDataset.months.map((m) => m.month),
        effDataset.months.map((m) => m.month),
        selectedMonth,
        getTodaySaoPaulo().slice(0, 7)
      ),
    [spreadsheetState?.availableMonths, execDataset.months, effDataset.months, selectedMonth]
  );

  // Compute 18 KPI cards strictly for selectedMonth in BOTH normal and TV mode
  const cardResults = useMemo(() => {
    if (!spreadsheetState) return {};
    return computeDashboardMonth(
      selectedMonth,
      spreadsheetState.parsedRows,
      spreadsheetState.tabNormalizedHeaders,
      new Date(),
      spreadsheetState.qualityReport,
      spreadsheetState.historicoData
    );
  }, [spreadsheetState, selectedMonth]);

  const handleSelectDashboard = useCallback(
    (next: ActiveDashboard) => {
      setSelectedCardForDetail(null);
      setExecDetailId(null);
      setIsQualityModalOpen(false);
      setActiveDashboard(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [setActiveDashboard]
  );

  const totalQualityIssues =
    (spreadsheetState?.qualityReport.missingColumns.length || 0) +
    (spreadsheetState?.qualityReport.invalidDateRows.length || 0) +
    (spreadsheetState?.qualityReport.unparseableValues.length || 0);

  if (!spreadsheetState && isLoadingData) {
    return (
      <div className="fixed inset-0 bg-[#E8EFF8] flex flex-col items-center justify-center font-['Montserrat',sans-serif]">
        <div className="w-12 h-12 rounded-xl bg-[#0E3F8F] flex items-center justify-center text-white font-black text-xl mb-4 shadow-md">
          PD
        </div>
        <Loader2 className="w-8 h-8 text-[#1F5FAD] animate-spin mb-3" />
        <p className="text-gray-700 font-semibold text-sm">
          Carregando indicadores...
        </p>
      </div>
    );
  }

  if (!spreadsheetState) {
    return (
      <div className="fixed inset-0 bg-[#E8EFF8] flex flex-col items-center justify-center font-['Montserrat',sans-serif] p-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-red-100 text-red-700 flex items-center justify-center font-black text-xl mb-4">
          !
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">
          Não foi possível carregar os dados
        </h2>
        <p className="text-sm text-gray-600 mb-6 max-w-sm">
          {errorMessage || 'Ocorreu um erro ao carregar os dados da planilha.'}
        </p>
        <button
          onClick={() => fetchLiveData(true)}
          disabled={isLoadingData}
          className="px-5 py-2.5 bg-[#1F5FAD] hover:bg-[#164885] text-white text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
        >
          {isLoadingData ? 'Tentando novamente...' : 'Tentar novamente'}
        </button>
      </div>
    );
  }

  const timeFormatted = spreadsheetState.lastSuccessfulUpdate
    ? spreadsheetState.lastSuccessfulUpdate.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '--:--';

  const isFixedViewportView = isTvMode || activeDashboard === 'kpis';

  const shellClasses = [
    'app-shell',
    isFixedViewportView ? 'is-fixed-viewport' : 'is-scrollable',
    isTvMode ? 'is-tv' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const pinButtonTitle = isMonthPinned
    ? 'Mês fixado (permanece selecionado após recarregamento). Clique para voltar ao modo automático.'
    : 'Fixar o mês selecionado permanentemente entre atualizações e recarregamentos.';

  return (
    <div className={shellClasses}>
      <AppHeader
        variant="global"
        title={DASHBOARD_TITLES[activeDashboard]}
        activeDashboard={activeDashboard}
        onSelectDashboard={handleSelectDashboard}
        isTvMode={isTvMode}
        onExitTvMode={exitTvMode}
        centerSlot={
          <div className="app-header-center-group">
            <div className={`app-global-month-pill ${isMonthPinned ? 'is-pinned' : ''}`}>
              <Calendar className="w-3.5 h-3.5 text-[#1F5FAD] shrink-0" />
              <select
                value={selectedMonth}
                onChange={(e) => selectMonth(e.target.value)}
                aria-label="Selecionar mês de referência"
                className="app-global-month-select"
              >
                {selectableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthName(m)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => toggleMonthPin(latestValidMonth)}
                aria-pressed={isMonthPinned}
                className={`pd-pin-btn ${isMonthPinned ? 'pinned' : ''}`}
                title={pinButtonTitle}
              >
                {isMonthPinned ? (
                  <>
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Mês fixado</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3 shrink-0" />
                    <span>Fixar mês</span>
                  </>
                )}
              </button>
            </div>

            {isTvMode && activeDashboard === 'executivo' && (
              <div className="exec-tv-subtab-switch" role="group" aria-label="Subvisão Executiva">
                <button
                  type="button"
                  className={execTab === 'overview' ? 'active' : ''}
                  onClick={() => setExecTab('overview')}
                >
                  Visão Geral
                </button>
                <button
                  type="button"
                  className={execTab === 'answers' ? 'active' : ''}
                  onClick={() => setExecTab('answers')}
                >
                  Respostas
                </button>
              </div>
            )}

            {!storageAvailable && (
              <span
                className="pd-storage-warn"
                title="Armazenamento local bloqueado neste navegador. O mês fixado vale apenas para esta sessão."
              >
                Sessão temporária
              </span>
            )}
          </div>
        }
        rightSlot={
          isTvMode ? (
            <>
              <span className="app-global-updated">
                {spreadsheetState.error ? (
                  <span className="text-[#C2410C]">Falha (cache {timeFormatted})</span>
                ) : !spreadsheetState.isLive ? (
                  <span>Cache {timeFormatted} — atualizando…</span>
                ) : (
                  `Atualizado às ${timeFormatted}`
                )}
              </span>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="app-global-btn"
                title={isFullscreen ? 'Sair da tela cheia' : 'Expandir para tela cheia'}
              >
                {isFullscreen ? (
                  <>
                    <Minimize className="w-3.5 h-3.5 text-[#1F5FAD]" />
                    <span>Janela</span>
                  </>
                ) : (
                  <>
                    <Maximize className="w-3.5 h-3.5 text-[#1F5FAD]" />
                    <span>Tela Cheia</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <span className="app-global-updated">
                {spreadsheetState.error ? (
                  <span className="text-[#C2410C]">Falha (cache {timeFormatted})</span>
                ) : !spreadsheetState.isLive ? (
                  <span>Cache {timeFormatted} — atualizando…</span>
                ) : (
                  `Atualizado às ${timeFormatted}`
                )}
              </span>

              <button
                type="button"
                onClick={() => fetchLiveData(true)}
                disabled={isLoadingData}
                className="app-global-btn app-global-icon-btn"
                title="Atualizar dados"
                aria-label="Atualizar dados"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isLoadingData ? 'animate-spin text-[#1F5FAD]' : ''}`}
                />
              </button>

              <button
                type="button"
                onClick={() => setIsQualityModalOpen(true)}
                className="app-global-btn relative"
                title="Auditoria de qualidade dos dados"
              >
                <AlertTriangle
                  className={`w-4 h-4 ${
                    totalQualityIssues > 0 ? 'text-amber-500' : 'text-gray-500'
                  }`}
                />
                <span>Qualidade</span>
                {totalQualityIssues > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-500 absolute -top-0.5 -right-0.5 ring-2 ring-white" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="app-global-btn"
                title={isFullscreen ? 'Sair da tela cheia' : 'Expandir para tela cheia'}
              >
                {isFullscreen ? (
                  <>
                    <Minimize className="w-4 h-4 text-[#1F5FAD]" />
                    <span>Janela</span>
                  </>
                ) : (
                  <>
                    <Maximize className="w-4 h-4 text-[#1F5FAD]" />
                    <span>Tela Cheia</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={enterTvMode}
                className="app-global-btn primary"
                title="Ativar Modo TV unificado para todos os painéis"
              >
                <Tv className="w-4 h-4" />
                <span>Modo TV</span>
              </button>
            </>
          )
        }
      />

      <div key={activeDashboard} className="app-view-panel">
        {activeDashboard === 'kpis' && (
          <Dashboard1080
            hideHeader
            results={cardResults}
            isTvMode={isTvMode}
            selectedMonth={selectedMonth}
            onSelectMonth={selectMonth}
            availableMonths={selectableMonths}
            lastUpdated={spreadsheetState.lastSuccessfulUpdate}
            hasUpdateError={!!spreadsheetState.error}
            onRefresh={() => fetchLiveData(true)}
            isLoading={isLoadingData}
            onOpenQualityModal={() => setIsQualityModalOpen(true)}
            qualityIssuesCount={totalQualityIssues}
            onEnterTvMode={enterTvMode}
            onExitTvMode={exitTvMode}
            onSelectCard={(c) => setSelectedCardForDetail(c)}
            activeDashboard={activeDashboard}
            onSelectDashboard={handleSelectDashboard}
          />
        )}

        {activeDashboard === 'executivo' && (
          <DashboardExecutivo
            hideHeader
            dataset={execDataset}
            activeDashboard={activeDashboard}
            onSelectDashboard={handleSelectDashboard}
            lastUpdated={spreadsheetState.lastSuccessfulUpdate}
            hasUpdateError={!!spreadsheetState.error}
            loadError={spreadsheetState.error || errorMessage}
            isLoading={isLoadingData}
            onRefresh={() => fetchLiveData(true)}
            hasComplementaryTabs={hasComplementaryTabs}
            syncedMonth={selectedMonth}
            onSyncMonth={selectMonth}
            syncedTab={execTab}
            onSyncTab={setExecTab}
            syncedDetailId={execDetailId}
            onSyncDetailId={setExecDetailId}
            isTvModeExternal={isTvMode}
            onExitTvModeExternal={exitTvMode}
          />
        )}

        {activeDashboard === 'eficiencia' && (
          <DashboardEficiencia
            hideHeader
            dataset={effDataset}
            activeDashboard={activeDashboard}
            onSelectDashboard={handleSelectDashboard}
            lastUpdated={spreadsheetState.lastSuccessfulUpdate}
            hasUpdateError={!!spreadsheetState.error}
            isLoading={isLoadingData}
            onRefresh={() => fetchLiveData(true)}
            hasComplementaryTabs={hasComplementaryTabs}
            syncedMonth={selectedMonth}
            onSyncMonth={selectMonth}
            isTvModeExternal={isTvMode}
            onExitTvModeExternal={exitTvMode}
          />
        )}
      </div>

      {/* Lateral Drawer for KPIs Card Details */}
      {selectedCardForDetail && (
        <CardDetailDrawer
          cardResult={selectedCardForDetail}
          onClose={() => setSelectedCardForDetail(null)}
          targetMonth={selectedMonth}
          tabRows={spreadsheetState.parsedRows}
          tabNormalizedHeaders={spreadsheetState.tabNormalizedHeaders}
          historicoData={spreadsheetState.historicoData}
          availableMonths={spreadsheetState.availableMonths}
          drawerPeriod={drawerPeriod}
          onPeriodChange={(from, to) => setDrawerPeriod({ from, to })}
          onNavigateCard={(cardId) => {
            const res = cardResults[cardId];
            if (res) setSelectedCardForDetail(res);
          }}
        />
      )}

      {/* Data Quality Modal */}
      <DataQualityModal
        isOpen={isQualityModalOpen}
        onClose={() => setIsQualityModalOpen(false)}
        report={spreadsheetState.qualityReport}
        lastUpdated={spreadsheetState.lastSuccessfulUpdate}
      />
    </div>
  );
};

export default function App() {
  const initialCached = useMemo(() => getCachedSpreadsheetState(), []);
  const initialLatestValidMonth = useMemo(
    () => computeInitialValidMonth(initialCached),
    [initialCached]
  );

  return (
    <DashboardPreferencesProvider initialLatestValidMonth={initialLatestValidMonth}>
      <AppContent initialState={initialCached} />
    </DashboardPreferencesProvider>
  );
}
