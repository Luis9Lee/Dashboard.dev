import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Maximize,
  Minimize,
  RefreshCw,
  RotateCcw,
  Tv,
} from 'lucide-react';
import {
  EffDataset,
  EffMonth,
  aggregateEffMonths,
  formatEffPeriodLabel,
  formatEffWeekLabel,
} from '../../data/effEngine';
import {
  downloadCsvFile,
  fmtDateDdMm,
  fmtDaysLong,
  fmtHours,
  fmtMoney,
  fmtNum,
  fmtPct100,
  okNum,
} from '../../data/dashUtils';
import { ActiveDashboard } from '../shared/DashboardSwitcher';
import { AppHeader } from '../shared/AppHeader';
import { ViewportStage } from '../shared/ViewportStage';
import { formatMonthName } from '../../data/compute';
import { EffDetailDrawer, EffDetailKey } from './EffDetailDrawer';

interface Props {
  dataset: EffDataset;
  activeDashboard: ActiveDashboard;
  onSelectDashboard: (next: ActiveDashboard) => void;
  lastUpdated: Date | null;
  hasUpdateError: boolean;
  isLoading: boolean;
  onRefresh: () => void;
  hasComplementaryTabs: boolean;
  hideHeader?: boolean;
  syncedMonth?: string;
  onSyncMonth?: (m: string) => void;
  isTvModeExternal?: boolean;
  onExitTvModeExternal?: () => void;
}

export const DashboardEficiencia: React.FC<Props> = ({
  dataset,
  activeDashboard,
  onSelectDashboard,
  lastUpdated,
  hasUpdateError,
  isLoading,
  onRefresh,
  hasComplementaryTabs,
  hideHeader = false,
  syncedMonth,
  onSyncMonth,
  isTvModeExternal,
  onExitTvModeExternal,
}) => {
  const lastIdx = Math.max(0, dataset.months.length - 1);
  const initialIdx = (() => {
    if (syncedMonth) {
      const i = dataset.months.findIndex((m) => m.month === syncedMonth);
      if (i >= 0) return i;
    }
    return lastIdx;
  })();

  const [mode, setMode] = useState<'month' | 'range'>('month');
  const [monthIdx, setMonthIdx] = useState<number>(initialIdx);
  const [fromIdx, setFromIdx] = useState<number>(0);
  const [toIdx, setToIdx] = useState<number>(lastIdx);
  const [detailKey, setDetailKey] = useState<EffDetailKey | null>(null);
  const [localIsTvMode, setLocalIsTvMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const prevSyncedMonthRef = React.useRef<string | undefined>(syncedMonth);

  const isTvMode = isTvModeExternal !== undefined ? isTvModeExternal : localIsTvMode;
  const exitTvMode = onExitTvModeExternal ?? (() => setLocalIsTvMode(false));

  const showToast = useCallback((msg: string) => setToastMsg(msg), []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (!dataset.months.length) return;
    const maxI = dataset.months.length - 1;
    setMonthIdx((prev) => (prev > maxI || prev < 0 ? maxI : prev));
    setToIdx((prev) => (prev > maxI || prev < 0 ? maxI : prev));
    setFromIdx((prev) => (prev > maxI || prev < 0 ? 0 : prev));
  }, [dataset.months.length]);

  useEffect(() => {
    if (!syncedMonth || syncedMonth === prevSyncedMonthRef.current) return;
    prevSyncedMonthRef.current = syncedMonth;
    const idx = dataset.months.findIndex((m) => m.month === syncedMonth);
    setMode('month');
    if (idx >= 0) {
      setMonthIdx(idx);
    }
  }, [syncedMonth, dataset.months]);

  const updateMonthIdx = useCallback(
    (idx: number) => {
      setMonthIdx(idx);
      const code = dataset.months[idx]?.month;
      if (code) {
        prevSyncedMonthRef.current = code;
        onSyncMonth?.(code);
      }
    },
    [dataset.months, onSyncMonth]
  );

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      showToast('Tela cheia indisponível neste navegador');
    }
  };

  const selectedMonths: EffMonth[] = useMemo(() => {
    if (!dataset.months.length) return [];
    if (mode === 'month') {
      const m = dataset.months[monthIdx] || dataset.months[dataset.months.length - 1];
      return [m];
    }
    const lo = Math.min(fromIdx, toIdx);
    const hi = Math.max(fromIdx, toIdx);
    return dataset.months.slice(lo, hi + 1);
  }, [dataset.months, mode, monthIdx, fromIdx, toIdx]);

  const handleReset = () => {
    const maxI = Math.max(0, dataset.months.length - 1);
    setMode('month');
    updateMonthIdx(maxI);
    setFromIdx(0);
    setToIdx(maxI);
  };

  const handleExportCsv = useCallback(() => {
    if (!selectedMonths.length) return;
    const cols = [
      'Mes',
      'MQL_operacional',
      'Cards_enviados',
      'Cards_PD',
      'Cards_PP',
      'Investimento_total',
      'Orcamento_consolidado',
      'Orcamento_status',
      'Consumo_orcamento_pct',
      'Saldo_orcamento',
      'Investimento_sem_captura',
      'Captura_PD',
      'Captura_PP',
      'Sem_captura_PD',
      'Sem_captura_PP',
      'Grupo_PD_separado',
      'Investimento_captura',
      'CAC_calculado',
      'Conversao_MQL_Card_razao_pct',
      'Vendidos_SDR',
      'Tempo_medio_criacao_venda_SDR_dias',
      'Tempo_mediano_criacao_venda_SDR_dias',
      'Share_of_Search_PD_pct',
      'MQL_pago',
      'MQL_organico_convencao',
      'MQL_total_CRM',
      'MQL_sem_origem_incluidos_organico',
      'Horas_economizadas',
      'Observacao',
      'Semana_inicio',
      'Semana_fim',
      'Semana_MQL_operacional',
      'Semana_cards',
      'Semana_PD_cards',
      'Semana_PP_cards',
      'Semana_investimento',
      'Semana_captura',
      'Semana_CAC',
      'Semana_conversao_pct',
      'Semana_MQL_pago',
      'Semana_MQL_organico',
      'Semana_MQL_CRM_total',
      'Semana_sem_origem',
      'Semana_negociacoes_vendidas',
      'Semana_tempo_medio_dias',
      'Semana_tempo_mediano_dias',
      'Semana_share_of_search',
      'Semana_horas_economizadas',
      'Semana_cobertura_midia',
    ];
    const fmtCsvCell = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v)
        ? String(Math.round(v * 100) / 100).replace('.', ',')
        : String(v ?? '').replace(/;/g, ',');

    const lines = selectedMonths.map((r) => {
      const w = r.lastCompleteWeek;
      return [
        r.month,
        r.mql,
        r.card,
        r.pd,
        r.pp,
        r.invest,
        r.budget,
        r.budgetConfirmed ? 'Confirmado' : 'Referência configurada',
        r.budget > 0 ? (100 * r.invest) / r.budget : null,
        r.budget - r.invest,
        r.noncapture,
        r.investSplit?.capturePD ?? null,
        r.investSplit?.capturePP ?? null,
        r.investSplit?.nonCapturePD ?? null,
        r.investSplit?.nonCapturePP ?? null,
        r.investSplit?.groupExcluded ?? null,
        r.capture,
        r.cac,
        r.conv,
        r.time.n,
        r.time.mean,
        r.time.median,
        r.share,
        r.paid,
        r.organic,
        r.originTotal,
        r.unknown,
        okNum(r.hours) ? r.hours : '',
        r.observacoes || (r.isPartial ? 'Parcial' : 'Histórico; tempo é referência SDR'),
        w.start,
        w.end,
        w.mql,
        w.card,
        w.pd,
        w.pp,
        w.invest,
        w.capture,
        w.cac,
        w.conv,
        w.paid,
        w.organic,
        w.originTotal,
        w.unknown,
        w.time.n,
        w.time.mean,
        w.time.median,
        w.share,
        w.hours,
        w.spendNote,
      ]
        .map(fmtCsvCell)
        .join(';');
    });

    const csv = [cols.join(';'), ...lines].join('\r\n');
    downloadCsvFile(
      csv,
      `Gestao_Grupo_PD_PP_${selectedMonths[0].month}_a_${selectedMonths.at(-1)!.month}.csv`
    );
    showToast('CSV do período exportado');
  }, [selectedMonths, showToast]);

  const handlePrintPdf = useCallback(() => {
    if (detailKey) setDetailKey(null);
    if (!selectedMonths.length) return;
    const oldTitle = document.title;
    document.title = `Gestao_Grupo_PD_PP_${selectedMonths[0].month}_a_${selectedMonths.at(-1)!.month}`;
    document.body.classList.add('print-eff');
    const cleanup = () => {
      document.body.classList.remove('print-eff');
      document.title = oldTitle;
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
    }, 60);
  }, [detailKey, selectedMonths]);

  const timeFormatted = lastUpdated
    ? lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  if (!hasComplementaryTabs || !selectedMonths.length) {
    return (
      <div className="eff-root">
        {!hideHeader && (
          <AppHeader
            title="Dashboard de Gestão · Grupo PD / PP"
            activeDashboard={activeDashboard}
            onSelectDashboard={onSelectDashboard}
            rightSlot={
              <button
                type="button"
                className="eff-control"
                onClick={onRefresh}
                disabled={isLoading}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Atualizar dados</span>
              </button>
            }
          />
        )}
        <main className="eff-main">
          <div className="eff-period">
            <strong>
              {isLoading
                ? 'Carregando dados complementares da planilha...'
                : 'Aguardando sincronização das abas executivas (view=all).'}
            </strong>
          </div>
        </main>
      </div>
    );
  }

  const s = aggregateEffMonths(selectedMonths);
  const lastM = selectedMonths[selectedMonths.length - 1];
  const w = lastM.lastCompleteWeek;
  const goals = dataset.goals;
  const mqlTarget = goals.mql * selectedMonths.length;
  const isPartial = selectedMonths.some((m) => m.isPartial);
  const mainLabel = selectedMonths.length === 1 ? 'No mês' : 'No período';
  const prevMonth =
    selectedMonths.length === 1 && selectedMonths[0].i > 0
      ? dataset.months[selectedMonths[0].i - 1]
      : null;

  const delta = (v: number | null | undefined, p: number | null | undefined, unit = '%', d = 1) => {
    if (!okNum(v) || !okNum(p) || p === 0) return '—';
    const z = unit === 'p.p.' ? v - p : (v / p - 1) * 100;
    return `${z > 0 ? '+' : ''}${fmtNum(z, d)}${unit === 'p.p.' ? ' p.p.' : '%'}`;
  };

  const moneyOrDash = (v: number | null | undefined) => (okNum(v) ? fmtMoney(v) : '—');
  const firstMonthShare = dataset.months[0]?.share ?? null;
  const shareDelta =
    okNum(s.share) && okNum(firstMonthShare) ? s.share - firstMonthShare : null;

  const dualBlock = (
    monthly: string,
    weekly: string,
    kind: '' | 'currency' | 'duration' = '',
    statusClass: '' | 'green' | 'orange' = ''
  ) => (
    <div className={`eff-compare ${kind}`}>
      <div className="eff-primary-value">
        <span className="eff-vlabel">{mainLabel}</span>
        <strong className={`eff-vnumber ${statusClass}`}>{monthly}</strong>
      </div>
      <div className="eff-weekly-value">
        <span className="eff-vlabel">Última semana</span>
        <strong className="eff-wnumber">{weekly}</strong>
      </div>
    </div>
  );

  const compareHead = (
    <div className="eff-compare-row table-labels">
      <span />
      <span>{selectedMonths.length === 1 ? 'Mês' : 'Período'}</span>
      <span>Semana</span>
    </div>
  );

  const compareRow = (label: string, mText: string, wText: string) => (
    <div className="eff-compare-row">
      <span>{label}</span>
      <b>{mText}</b>
      <b>{wText}</b>
    </div>
  );

  const miniRow = (label: string, vText: string) => (
    <div className="eff-minirow">
      <span>{label}</span>
      <b>{vText}</b>
    </div>
  );

  const cardShell = (
    key: EffDetailKey,
    title: string,
    foot: string,
    tag: string,
    tagType: 'blue' | 'good' | 'warn',
    children: React.ReactNode,
    density: 'low' | 'medium' | 'high' = 'medium'
  ) => (
    <button
      type="button"
      className={`eff-kpi is-density-${density}`}
      onClick={() => setDetailKey(key)}
      aria-label={`Detalhar ${title}`}
    >
      <div className="khead">
        <strong>{title}</strong>
        <span className="open">↗</span>
      </div>
      <div className="eff-kpi-body">{children}</div>
      <div className="eff-meta">
        <span>{foot}</span>
        {tag && <span className={`eff-pill ${tagType}`}>{tag}</span>}
      </div>
    </button>
  );

  const isEmptyMonthSelected =
    mode === 'month' &&
    Boolean(syncedMonth) &&
    !dataset.months.some((m) => m.month === syncedMonth);

  return (
    <div className={`eff-root ${isTvMode ? 'is-tv' : ''}`}>
      {!hideHeader && (
        <AppHeader
          title="Dashboard de Gestão · Grupo PD / PP"
          activeDashboard={activeDashboard}
          onSelectDashboard={onSelectDashboard}
          isTvMode={isTvMode}
          onExitTvMode={exitTvMode}
          centerSlot={
            isTvMode ? (
              <div className="text-[15px] font-black text-black whitespace-nowrap">
                {formatEffPeriodLabel(selectedMonths)} · Grupo PD / PP
              </div>
            ) : undefined
          }
          rightSlot={
            isTvMode ? (
              <>
                <span className="text-[13px] font-extrabold text-black whitespace-nowrap mr-1">
                  {hasUpdateError ? `Falha — ${timeFormatted}` : `Atualizado às ${timeFormatted}`}
                </span>
                <button type="button" className="eff-control" onClick={toggleFullscreen}>
                  {isFullscreen ? <Minimize className="w-3.5 h-3.5 text-[#1F5FAD]" /> : <Maximize className="w-3.5 h-3.5 text-[#1F5FAD]" />}
                  <span>{isFullscreen ? 'Janela' : 'Tela Cheia'}</span>
                </button>
              </>
            ) : (
              <>
                <span className="eff-updated-inline" title={`Base ${fmtDateDdMm(dataset.cut)}/${dataset.cut.slice(0, 4)}`}>
                  {hasUpdateError ? `Falha — ${timeFormatted}` : `Atualizado às ${timeFormatted}`}
                </span>
                <button
                  type="button"
                  className="eff-control eff-icon-btn"
                  onClick={onRefresh}
                  disabled={isLoading}
                  title="Atualizar dados da planilha"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#1F5FAD]' : ''}`} />
                </button>
                <button
                  type="button"
                  className="eff-control eff-icon-btn"
                  onClick={handleReset}
                  title="Restaurar filtros"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button type="button" className="eff-control" onClick={handleExportCsv}>
                  <Download className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  className="eff-control"
                  onClick={handlePrintPdf}
                  title="Exportar todos os indicadores do período selecionado"
                >
                  <FileText className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>Gerar PDF</span>
                </button>
                <button type="button" className="eff-control" onClick={toggleFullscreen}>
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
                <button
                  type="button"
                  className="eff-control primary tv-btn"
                  onClick={() => setLocalIsTvMode(true)}
                >
                  <Tv className="w-3.5 h-3.5" />
                  <span>Modo TV</span>
                </button>
              </>
            )
          }
        />
      )}

      <div className="eff-nav">
        <div className="eff-filters">
          <div className="eff-switch" aria-label="Modo de período">
            <button
              type="button"
              className={mode === 'month' ? 'active' : ''}
              onClick={() => setMode('month')}
            >
              Mensal
            </button>
            <button
              type="button"
              className={mode === 'range' ? 'active' : ''}
              onClick={() => setMode('range')}
            >
              Personalizado
            </button>
          </div>

          {mode === 'month' ? (
            !hideHeader && (
              <select
                className="eff-control"
                value={monthIdx}
                aria-label="Mês de referência"
                onChange={(e) => updateMonthIdx(Number(e.target.value))}
              >
                {dataset.months.map((r) => (
                  <option key={r.month} value={r.i}>
                    {r.name} / {r.month.slice(0, 4)}
                    {r.isPartial ? '*' : ''}
                  </option>
                ))}
              </select>
            )
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <select
                className="eff-control"
                value={fromIdx}
                aria-label="Mês inicial"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setFromIdx(v);
                  if (v > toIdx) setToIdx(v);
                }}
              >
                {dataset.months.map((r) => (
                  <option key={r.month} value={r.i}>
                    {r.name} / {r.month.slice(0, 4)}
                    {r.isPartial ? '*' : ''}
                  </option>
                ))}
              </select>
              <span>a</span>
              <select
                className="eff-control"
                value={toIdx}
                aria-label="Mês final"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setToIdx(v);
                  if (v < fromIdx) setFromIdx(v);
                }}
              >
                {dataset.months.map((r) => (
                  <option key={r.month} value={r.i}>
                    {r.name} / {r.month.slice(0, 4)}
                    {r.isPartial ? '*' : ''}
                  </option>
                ))}
              </select>
            </span>
          )}

          <div className="eff-nav-right">
            <span className="eff-scope">Grupo PD / PP</span>
            {hideHeader && (
              <>
                <button type="button" className="eff-control" onClick={handleExportCsv}>
                  <Download className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  className="eff-control"
                  onClick={handlePrintPdf}
                  title="Exportar todos os indicadores do período selecionado"
                >
                  <FileText className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>Gerar PDF</span>
                </button>
                <button
                  type="button"
                  className="eff-control eff-icon-btn"
                  onClick={handleReset}
                  title="Restaurar filtros"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {isEmptyMonthSelected && syncedMonth ? (
        <ViewportStage
          refWidth={1840}
          refHeight={isTvMode ? 960 : 980}
          isTvMode={isTvMode}
          forceScale={isTvMode}
          adaptiveFill={true}
          minNativeWidth={isTvMode ? 1240 : 0}
          minNativeHeight={isTvMode ? 720 : 0}
          recalcKey={`eff-empty-${isTvMode}-${syncedMonth}`}
          wrapperClassName="eff-stage-wrap"
          stageClassName="eff-stage-canvas"
        >
          {({ scaled }) => (
            <main className={`eff-main ${scaled ? 'is-stage' : ''}`}>
              <div className="eff-empty-month">
                <strong>Sem lançamentos operacionais para {formatMonthName(syncedMonth)}</strong>
                <p>
                  Ainda não existem dados consolidados para esta competência nas abas executivas de
                  gestão. Selecione outro mês no topo ou aguarde novos registros.
                </p>
              </div>
            </main>
          )}
        </ViewportStage>
      ) : (
        <ViewportStage
          refWidth={1840}
          refHeight={isTvMode ? 960 : 980}
          isTvMode={isTvMode}
          forceScale={isTvMode}
          adaptiveFill={true}
          minNativeWidth={isTvMode ? 1240 : 0}
          minNativeHeight={isTvMode ? 720 : 0}
          recalcKey={`eff-${isTvMode}-${mode}-${monthIdx}-${fromIdx}-${toIdx}`}
          wrapperClassName="eff-stage-wrap"
          stageClassName="eff-stage-canvas"
        >
          {({ scaled }) => (
            <main className={`eff-main ${scaled ? 'is-stage' : ''}`}>
        <div className="eff-period">
          <div>
            <strong>{formatEffPeriodLabel(selectedMonths)}</strong> ·{' '}
            {selectedMonths.length === 1 ? 'Visão mensal' : `${selectedMonths.length} meses`} ·
            Grupo PD / PP{' '}
            {isPartial && (
              <span className="eff-pill warn">
                Parcial até {fmtDateDdMm(dataset.cut)}/{dataset.cut.slice(0, 4)}
              </span>
            )}
          </div>
          <div className="right">
            <strong>
              {w.isPartialWeek ? 'Semana parcial:' : 'Última semana completa:'} {formatEffWeekLabel(w)}
            </strong>
            <span style={{ color: '#53697e' }}>
              {w.isPartialWeek ? '· parcial até o corte' : '· seg. a dom.'}
            </span>
          </div>
        </div>

        <div className="eff-overview">
          {/* ROW 1: Performance e aquisição */}
          <section className="eff-section performance">
            <h2>
              Performance e aquisição <small>Investimento · demanda · origem</small>
            </h2>
            <div className="eff-cards">
              {/* Card 1: Investimento e orçamento */}
              {cardShell(
                'invest',
                'Investimento e orçamento',
                lastM.corteInvest
                  ? `${w.spendNote} · mês até ${fmtDateDdMm(lastM.corteInvest)}`
                  : w.spendNote,
                s.budgetConfirmed
                  ? s.invest > s.budget
                    ? 'Excedido'
                    : 'Dentro do orçamento'
                  : 'Ref. configurada',
                s.invest > s.budget ? 'warn' : 'blue',
                <>
                  <div className="eff-scope-line">Mídia total · captura + sem captura</div>
                  {dualBlock(
                    fmtMoney(s.invest),
                    moneyOrDash(w.invest),
                    'currency',
                    s.invest > s.budget ? 'orange' : ''
                  )}
                  <div className="eff-track" aria-hidden="true">
                    <div
                      className="eff-fill"
                      style={{ width: `${Math.max(0, Math.min(100, s.budgetUse || 0))}%` }}
                    />
                  </div>
                  {miniRow(
                    'Consumo / orçamento',
                    `${fmtPct100(s.budgetUse, 2)} / ${fmtMoney(s.budget)}`
                  )}
                  {miniRow(
                    s.invest > s.budget ? 'Excesso' : 'Saldo disponível',
                    fmtMoney(Math.abs(s.invest - s.budget))
                  )}
                  {miniRow('Captura no período', fmtMoney(s.capture))}
                </>,
                'medium'
              )}

              {/* Card 2: CAC · mídia de captura */}
              {cardShell(
                'cac',
                'CAC · mídia de captura',
                !w.hasPpSpendCoverage ? 'Semana sem captura PP conciliada' : w.opsNote,
                okNum(s.cac) ? (s.cac > goals.cac ? 'Acima da meta' : 'Na meta') : 'Sem amostra',
                okNum(s.cac) ? (s.cac > goals.cac ? 'warn' : 'good') : 'blue',
                <>
                  <div className="eff-scope-line">Investimento de captura ÷ cards enviados</div>
                  {dualBlock(
                    okNum(s.cac) ? fmtMoney(s.cac) : 'Sem amostra',
                    okNum(w.cac)
                      ? fmtMoney(w.cac)
                      : !w.hasPpSpendCoverage || w.isBulkInitial
                        ? 'Sem dados'
                        : w.card === 0
                          ? 'Sem amostra'
                          : 'Sem dados',
                    'currency',
                    okNum(s.cac) ? (s.cac > goals.cac ? 'orange' : 'green') : ''
                  )}
                  {compareHead}
                  {compareRow('Captura', fmtMoney(s.capture), moneyOrDash(w.capture))}
                  {compareRow('Cards enviados', fmtNum(s.card), fmtNum(w.card))}
                  {miniRow('Meta CAC', fmtMoney(goals.cac))}
                </>,
                'high'
              )}

              {/* Card 3: Leads qualificados (MQL) */}
              {cardShell(
                'mql',
                'Leads qualificados (MQL)',
                w.opsNote,
                s.mql >= mqlTarget ? 'Na meta' : 'Abaixo da meta',
                s.mql >= mqlTarget ? 'good' : 'warn',
                <>
                  <div className="eff-scope-line">Grupo PD / PP · KPI operacional</div>
                  {dualBlock(fmtNum(s.mql), fmtNum(w.mql))}
                  <div className="eff-track" aria-hidden="true">
                    <div
                      className="eff-fill"
                      style={{
                        width: `${Math.max(0, Math.min(100, (100 * s.mql) / Math.max(mqlTarget, 1)))}%`,
                      }}
                    />
                  </div>
                  {miniRow('Meta de referência', fmtNum(mqlTarget))}
                  {miniRow('Atingimento', fmtPct100((100 * s.mql) / Math.max(mqlTarget, 1), 1))}
                  {prevMonth && miniRow('Variação vs. mês anterior', delta(s.mql, prevMonth.mql))}
                </>,
                'medium'
              )}

              {/* Card 4: Origem dos MQLs */}
              {cardShell(
                'origin',
                'Origem dos MQLs',
                lastM.corteCrmOrigem
                  ? `*Inclui sem origem · CRM até ${fmtDateDdMm(lastM.corteCrmOrigem)}`
                  : '*Não pago inclui origem desconhecida.',
                'CRM',
                'blue',
                <>
                  <div className="eff-scope-line">Grupo PD / PP · RD CRM</div>
                  {dualBlock(fmtNum(s.originTotal), fmtNum(w.originTotal))}
                  <div className="eff-track split" aria-hidden="true">
                    <div
                      className="eff-fill"
                      style={{ width: `${Math.max(0, Math.min(100, s.paidPct || 0))}%` }}
                    />
                    <div
                      className="eff-fill green"
                      style={{
                        width: `${Math.max(0, Math.min(100, 100 - (s.paidPct || 0)))}%`,
                      }}
                    />
                  </div>
                  {compareHead}
                  {compareRow(
                    'Pago',
                    `${fmtNum(s.paid)} · ${fmtPct100(s.paidPct, 1)}`,
                    okNum(w.paid) ? `${fmtNum(w.paid)} · ${fmtPct100(w.paidPct, 1)}` : '—'
                  )}
                  {compareRow(
                    'Orgânico*',
                    `${fmtNum(s.organic)} · ${fmtPct100(s.organicPct, 1)}`,
                    okNum(w.organic) ? `${fmtNum(w.organic)} · ${fmtPct100(w.organicPct, 1)}` : '—'
                  )}
                  {compareRow('Sem origem*', fmtNum(s.unknown), fmtNum(w.unknown))}
                </>,
                'high'
              )}
            </div>
          </section>

          {/* ROW 2: Eficiência comercial | Branding + Produtividade */}
          <div className="eff-lower">
            <section className="eff-section commercial">
              <h2>
                Eficiência comercial <small>Conversão · tempo</small>
              </h2>
              <div className="eff-cards">
                {/* Card 5: Conversão MQL → Card */}
                {cardShell(
                  'conv',
                  'Conversão MQL → Card',
                  w.opsNote,
                  'Razão operacional',
                  'blue',
                  <>
                    <div className="eff-scope-line">Razão operacional · não é coorte</div>
                    {dualBlock(
                      okNum(s.conv) ? fmtPct100(s.conv, 2) : 'Sem amostra',
                      okNum(w.conv)
                        ? fmtPct100(w.conv, 2)
                        : w.isBulkInitial
                          ? 'Sem dados'
                          : okNum(w.mql) && w.mql === 0
                            ? 'Sem amostra'
                            : 'Sem dados'
                    )}
                    {compareHead}
                    {compareRow('MQLs', fmtNum(s.mql), fmtNum(w.mql))}
                    {compareRow('Cards enviados', fmtNum(s.card), fmtNum(w.card))}
                    {compareRow(
                      'PD / PP',
                      `${fmtNum(s.pd)} / ${fmtNum(s.pp)}`,
                      okNum(w.pd) && okNum(w.pp) ? `${fmtNum(w.pd)} / ${fmtNum(w.pp)}` : 'Sem dados'
                    )}
                  </>,
                  'medium'
                )}

                {/* Card 6: Tempo comercial SDR */}
                {cardShell(
                  'time',
                  'Tempo comercial SDR',
                  lastM.corteCrmTempo
                    ? `RD CRM · fechamento SDR · até ${fmtDateDdMm(lastM.corteCrmTempo)}`
                    : 'RD CRM · fechamento SDR',
                  'Referência',
                  'blue',
                  <>
                    <div className="eff-scope-line">
                      Mediana · criação da negociação → venda SDR
                    </div>
                    {dualBlock(
                      s.time.n > 0 ? fmtDaysLong(s.time.median) : 'Sem amostra',
                      w.time.n > 0 ? fmtDaysLong(w.time.median) : 'Sem amostra',
                      'duration'
                    )}
                    {compareHead}
                    {compareRow('Tempo médio', fmtDaysLong(s.time.mean), fmtDaysLong(w.time.mean))}
                    {compareRow('Negociações', fmtNum(s.time.n), fmtNum(w.time.n))}
                    <div className="eff-refline">
                      Aproximação: não mede a qualificação até envio ao jurídico.
                    </div>
                  </>,
                  'high'
                )}
              </div>
            </section>

            <div className="eff-right-sections">
              {/* Card 7: Share of Search */}
              <section className="eff-section branding">
                <h2>
                  Branding <small>Semrush Brasil</small>
                </h2>
                <div className="eff-cards">
                  {cardShell(
                    'share',
                    'Share of Search',
                    `Cesta de ${dataset.brands.length || 5} marcas · PD`,
                    'Estimativa',
                    'blue',
                    <>
                      <div className="eff-scope-line">Próximo Degrau · Semrush Brasil</div>
                      {dualBlock(okNum(s.share) ? fmtPct100(s.share, 2) : 'Sem dados', 'Mensal')}
                      {miniRow(
                        `${dataset.months[0]?.name || 'Janeiro'} de ${dataset.months[0]?.month.slice(0, 4) || '2026'}`,
                        fmtPct100(firstMonthShare, 2)
                      )}
                      {miniRow(
                        'Evolução desde o início',
                        okNum(shareDelta)
                          ? `${shareDelta >= 0 ? '+' : ''}${fmtNum(shareDelta, 2)} p.p.`
                          : '—'
                      )}
                      <div className="eff-refline">
                        Indicador mensal: sem fotografia semanal comparável.
                      </div>
                    </>,
                    'low'
                  )}
                </div>
              </section>

              {/* Card 8: Horas economizadas */}
              <section className="eff-section productivity">
                <h2>
                  Produtividade <small>IA e automações</small>
                </h2>
                <div className="eff-cards">
                  {cardShell(
                    'hours',
                    'Horas economizadas',
                    okNum(s.hours)
                      ? 'Consolidação mensal validada via Forms.'
                      : 'Ausência de registro não significa zero.',
                    okNum(s.hours) ? 'Coletado' : 'Em implantação',
                    okNum(s.hours) ? 'good' : 'blue',
                    <>
                      <div className="eff-scope-line">Marketing · IA, automações e sistemas</div>
                      {dualBlock(
                        okNum(s.hours) ? fmtHours(s.hours) : 'Sem dados',
                        okNum(w.hours) ? fmtHours(w.hours) : 'Sem dados'
                      )}
                      {!okNum(s.hours) && (
                        <div className="eff-collect">
                          Sem respostas registradas no formulário
                        </div>
                      )}
                      {miniRow(
                        'Registros válidos',
                        `${okNum(lastM.registrosProdutividade) ? fmtNum(lastM.registrosProdutividade) : '—'} mês · ${okNum(w.registrosProdutividade) ? fmtNum(w.registrosProdutividade) : '—'} sem.`
                      )}
                      {okNum(dataset.hoursPending.pendingHours) && dataset.hoursPending.pendingHours > 0 ? (
                        <div className="eff-refline">
                          Pendentes de data: {fmtHours(dataset.hoursPending.pendingHours)} (
                          {fmtNum(dataset.hoursPending.pendingCount)} reg.)
                          {okNum(dataset.hoursPending.noFreqCount) && dataset.hoursPending.noFreqCount > 0
                            ? ` · ${fmtNum(dataset.hoursPending.noFreqCount)} sem freq.`
                            : ''}
                        </div>
                      ) : (
                        miniRow('Consolidação', 'Semanal / Mensal')
                      )}
                    </>,
                    'low'
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>

        <footer className="eff-foot">
          <span>
            *Orgânico = não pago, inclusive desconhecido. CRM e KPIs operacionais têm universos
            distintos. — = dado indisponível.
          </span>
          <span>
            Base {fmtDateDdMm(dataset.cut)}/{dataset.cut.slice(0, 4)} · Semana por registro ou
            evento, conforme o indicador
          </span>
        </footer>
      </main>
          )}
        </ViewportStage>
      )}

      <EffDetailDrawer
        detailKey={detailKey}
        onClose={() => setDetailKey(null)}
        dataset={dataset}
        selectedMonths={selectedMonths}
        onExportCsv={handleExportCsv}
      />

      {toastMsg && (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
