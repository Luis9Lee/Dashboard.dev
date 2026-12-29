import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Maximize,
  Minimize,
  RefreshCw,
  RotateCcw,
  Tv,
} from 'lucide-react';
import {
  ExecDataset,
  ExecMonth,
  ExecUnitFilter,
  ExecViewMode,
  formatExecPeriodLabel,
  formatExecWeekName,
  getExecAnnualAvgTotals,
  getExecExpectedWeekRange,
  getExecLegalAcquisitionSummary,
  getExecLpPeriodTotals,
  getExecLpTrafficInfo,
  getExecMonthEnd,
  getExecMonthStock,
  getExecOfficialInvestment,
  getExecPpAds,
  getExecReferenceWeek,
  getExecRollingCacAt,
  getExecSelectedMonths,
  getExecShareOfSearchInfo,
  getExecSqlPeriodSummary,
  getExecWeekLP,
  getExecWeekMedia,
  getExecWeeksForMonth,
  getExecYearWeeklyRef,
} from '../../data/execEngine';
import {
  addDaysIso,
  csvEscape,
  divStrict,
  downloadCsvFile,
  fmtDateDdMm,
  fmtDaysShort,
  fmtHours,
  fmtMonthOnlyName,
  fmtMonthShort,
  fmtMoney,
  fmtNum,
  fmtPctFrac,
  okNum,
  sumStrict,
} from '../../data/dashUtils';
import { ActiveDashboard } from '../shared/DashboardSwitcher';
import { AppHeader } from '../shared/AppHeader';
import { ViewportStage } from '../shared/ViewportStage';
import { formatMonthName } from '../../data/compute';
import { ExecAnswersView, ExecDetailId } from './ExecAnswersView';
import { ExecDetailDrawer } from './ExecDetailDrawer';
import { isTmeEstimatedWeek, TmeEstimatedBadge } from './TmeEstimatedBadge';

interface Props {
  dataset: ExecDataset;
  activeDashboard: ActiveDashboard;
  onSelectDashboard: (next: ActiveDashboard) => void;
  lastUpdated: Date | null;
  hasUpdateError: boolean;
  loadError?: string | null;
  isLoading: boolean;
  onRefresh: () => void;
  hasComplementaryTabs: boolean;
  hideHeader?: boolean;
  syncedMonth?: string;
  onSyncMonth?: (m: string) => void;
  syncedTab?: 'overview' | 'answers';
  onSyncTab?: (t: 'overview' | 'answers') => void;
  syncedDetailId?: ExecDetailId | null;
  onSyncDetailId?: (id: ExecDetailId | null) => void;
  isTvModeExternal?: boolean;
  onExitTvModeExternal?: () => void;
}

export const DashboardExecutivo: React.FC<Props> = ({
  dataset,
  activeDashboard,
  onSelectDashboard,
  lastUpdated,
  hasUpdateError,
  loadError = null,
  isLoading,
  onRefresh,
  hasComplementaryTabs,
  hideHeader = false,
  syncedMonth,
  onSyncMonth,
  syncedTab,
  onSyncTab,
  syncedDetailId,
  onSyncDetailId,
  isTvModeExternal,
  onExitTvModeExternal,
}) => {
  const defaultMonth = dataset.months.at(-1)?.month || dataset.cut.slice(0, 7);
  const firstMonth = dataset.months[0]?.month || defaultMonth;

  const [localTab, setLocalTab] = useState<'overview' | 'answers'>('overview');
  const [view, setView] = useState<ExecViewMode>('month');
  const [month, setMonth] = useState<string>(() =>
    syncedMonth || defaultMonth
  );
  const [fromMonth, setFromMonth] = useState<string>(firstMonth);
  const [toMonth, setToMonth] = useState<string>(defaultMonth);
  const [weekStart, setWeekStart] = useState<string>('');
  const [unit, setUnit] = useState<ExecUnitFilter>('all');
  const [localDetailId, setLocalDetailId] = useState<ExecDetailId | null>(null);
  const [localIsTvMode, setLocalIsTvMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const prevSyncedMonthRef = useRef<string | undefined>(syncedMonth);

  const tab = syncedTab ?? localTab;
  const setTab = onSyncTab ?? setLocalTab;
  const detailId = syncedDetailId !== undefined ? syncedDetailId : localDetailId;
  const setDetailId = onSyncDetailId ?? setLocalDetailId;
  const isTvMode = isTvModeExternal !== undefined ? isTvModeExternal : localIsTvMode;
  const exitTvMode = onExitTvModeExternal ?? (() => setLocalIsTvMode(false));

  // Sync external selected month from persistent AppHeader (preserving empty-month selections)
  useEffect(() => {
    if (!syncedMonth || syncedMonth === prevSyncedMonthRef.current) return;
    prevSyncedMonthRef.current = syncedMonth;
    setMonth(syncedMonth);
    setView((prev) => (prev === 'ytd' || prev === 'range' ? 'month' : prev));
  }, [syncedMonth]);

  const updateMonth = useCallback(
    (nextMonth: string) => {
      setMonth(nextMonth);
      prevSyncedMonthRef.current = nextMonth;
      onSyncMonth?.(nextMonth);
    },
    [onSyncMonth]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Keep range bounds valid if dataset updates; only auto-reset month when not externally controlled
  useEffect(() => {
    if (!dataset.months.length) return;
    if (!syncedMonth && !dataset.months.some((m) => m.month === month)) {
      setMonth(dataset.months[dataset.months.length - 1].month);
    }
    if (!dataset.months.some((m) => m.month === fromMonth)) {
      setFromMonth(dataset.months[0].month);
    }
    if (!dataset.months.some((m) => m.month === toMonth)) {
      setToMonth(dataset.months[dataset.months.length - 1].month);
    }
  }, [dataset.months, syncedMonth, month, fromMonth, toMonth]);

  // Available weeks for the active month
  const weeksInMonth = useMemo(
    () => getExecWeeksForMonth(dataset, month),
    [dataset, month]
  );

  const prevWeekMonthRef = useRef(month);

  // Sync week selection cleanly whenever month changes or selected week is outside current month
  useEffect(() => {
    if (!weeksInMonth.length) return;
    const monthChanged = prevWeekMonthRef.current !== month;
    if (monthChanged || !weeksInMonth.some((w) => w.week === weekStart)) {
      const mObj = dataset.months.find((x) => x.month === month);
      const preferred =
        (mObj ? getExecReferenceWeek(dataset, 'month', '', [mObj]) : null) ||
        weeksInMonth
          .filter((w) => addDaysIso(w.week, 6) <= getExecMonthEnd(dataset, month) && !w.bulkCommercial && okNum(w.mql))
          .at(-1) ||
        weeksInMonth.at(-1);
      if (preferred && preferred.week !== weekStart) {
        setWeekStart(preferred.week);
      }
      prevWeekMonthRef.current = month;
    }
  }, [dataset, weeksInMonth, month, weekStart]);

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

  const selectedMonths: ExecMonth[] = useMemo(
    () => getExecSelectedMonths(dataset, view, month, fromMonth, toMonth),
    [dataset, view, month, fromMonth, toMonth]
  );

  const lastM = selectedMonths.at(-1);
  const firstM = selectedMonths[0];
  const refWeek = useMemo(
    () => getExecReferenceWeek(dataset, view, weekStart, selectedMonths),
    [dataset, view, weekStart, selectedMonths]
  );
  const expectedWeek = useMemo(
    () => getExecExpectedWeekRange(dataset, view, weekStart, selectedMonths),
    [dataset, view, weekStart, selectedMonths]
  );

  const handlePrint = useCallback(
    (mode: 'overview' | 'answers') => {
      if (detailId) setDetailId(null);
      const cls = mode === 'answers' ? 'print-answers' : 'print-exec';
      const oldTitle = document.title;
      document.title =
        mode === 'answers'
          ? `Respostas_Executivas_${month}`
          : `Dashboard_Executivo_Grupo_PD_PP_${month}`;
      document.body.classList.add(cls);
      const cleanup = () => {
        document.body.classList.remove('print-exec', 'print-answers');
        document.title = oldTitle;
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      setTimeout(() => {
        window.print();
      }, 60);
    },
    [detailId, month]
  );

  const handleReset = () => {
    const latest = dataset.months.at(-1)?.month || dataset.cut.slice(0, 7);
    setView('month');
    updateMonth(latest);
    setFromMonth(dataset.months[0]?.month || latest);
    setToMonth(latest);
    setUnit('all');
    setTab('overview');
  };

  const timeFormatted = lastUpdated
    ? lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  const hasSelectedMonthData = dataset.months.some((m) => m.month === month);
  const isEmptyMonthOverview =
    tab === 'overview' && (view === 'month' || view === 'week') && !hasSelectedMonthData;
  const execRootClass = `exec-root ${tab === 'overview' ? 'is-overview' : 'is-answers'} ${
    isTvMode ? 'is-tv' : ''
  }`;

  if (!hasComplementaryTabs || !dataset.months.length || !lastM || !firstM) {
    return (
      <div className={execRootClass}>
        {!hideHeader && (
          <AppHeader
            title="Dashboard Executivo · Grupo PD / PP"
            activeDashboard={activeDashboard}
            onSelectDashboard={onSelectDashboard}
            rightSlot={
              <button
                type="button"
                className="exec-control"
                onClick={onRefresh}
                disabled={isLoading}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Atualizar dados</span>
              </button>
            }
          />
        )}
        <main className="exec-main">
          <div className="exec-period-intro">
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

  // Aggregations matching V12 exactly
  const T = dataset.targets;
  const isAll = unit === 'all';
  const isWeekMode = view === 'week';
  const ppFilter = unit === 'PP';

  const totalField = (k: keyof ExecMonth): number | null =>
    sumStrict(selectedMonths.map((r) => r[k] as number | null));

  const countUnitOrTotal = (k: 'meet' | 'card' | 'consult'): number | null =>
    isAll
      ? totalField(k)
      : sumStrict(selectedMonths.map((r) => r[`${k}${unit}` as keyof ExecMonth] as number | null));

  const sumUnitIn = (): number | null =>
    sumStrict(
      selectedMonths.map((r) =>
        isAll
          ? okNum(r.inPD) && okNum(r.inPP)
            ? r.inPD + r.inPP
            : null
          : unit === 'PD'
            ? r.inPD
            : r.inPP
      )
    );

  const sumUnitQuit = (): number | null =>
    sumStrict(
      selectedMonths.map((r) =>
        isAll
          ? okNum(r.quitPD) && okNum(r.quitPP)
            ? r.quitPD + r.quitPP
            : null
          : unit === 'PD'
            ? r.quitPD
            : r.quitPP
      )
    );

  const periodEnd = getExecMonthEnd(dataset, lastM.month);
  const wkEnd = refWeek
    ? addDaysIso(refWeek.week, 6) > dataset.cut
      ? dataset.cut
      : addDaysIso(refWeek.week, 6)
    : periodEnd;

  const weekVal = (k: 'mql' | 'meet' | 'card'): number | null => {
    if (!refWeek || refWeek.bulkCommercial) return null;
    if (k === 'mql' || isAll) return refWeek[k];
    return refWeek[`${k}${unit}` as 'meetPD' | 'meetPP' | 'cardPD' | 'cardPP'];
  };

  const wa = getExecYearWeeklyRef(dataset);
  const av = getExecAnnualAvgTotals(dataset);
  const iv = getExecOfficialInvestment(selectedMonths, unit);
  const pdInv = getExecOfficialInvestment(selectedMonths, 'PD');
  const ppInv = getExecOfficialInvestment(selectedMonths, 'PP');

  const mql = totalField('mql');
  const sqlSummary = getExecSqlPeriodSummary(selectedMonths);
  const meet = countUnitOrTotal('meet');
  const cards = countUnitOrTotal('card');
  const wm = weekVal('mql');
  const wr = weekVal('meet');
  const wc = weekVal('card');
  const cap = totalField('capture');
  const wcap = refWeek?.bulkCommercial
    ? null
    : (refWeek?.capture ?? refWeek?.captureTagged ?? null);

  const rollEnd = isWeekMode ? wkEnd : periodEnd;
  const roll = getExecRollingCacAt(dataset, rollEnd);
  const mc =
    selectedMonths.length === 1 ? lastM.cac : divStrict(cap, totalField('card'));
  const cw = divStrict(wcap, refWeek?.bulkCommercial ? null : refWeek?.card);
  const costPerMql = divStrict(iv, mql);
  const platInvest = isAll ? sumStrict(selectedMonths.map((x) => x.investPlataformas)) : null;
  const consultScheduled = isAll
    ? sumStrict(selectedMonths.map((x) => x.consultScheduled ?? null))
    : null;
  const consultRealized = countUnitOrTotal('consult');
  const consultRealizedPD = totalField('consultPD');
  const consultRealizedPP = totalField('consultPP');

  const groupMeetTotal = totalField('meet');
  const groupCardTotal = totalField('card');
  const ratioMqlSql = divStrict(sqlSummary.total, mql);
  const ratioSqlMeet = divStrict(groupMeetTotal, sqlSummary.total);
  const ratioMeetSched = divStrict(consultScheduled, groupMeetTotal);
  const ratioSchedCard = divStrict(groupCardTotal, consultScheduled);

  const cutoffs = lastM.sourceCutoffs;
  const kpiPerfCut = cutoffs?.kpiPerformance || lastM.corte || dataset.cut;
  const relCut = cutoffs?.relacionamento || lastM.corte || dataset.cut;
  const cardsCut = cutoffs?.cards || relCut;
  const baseRelCut = cutoffs?.baseRelatorio || null;
  const crmCut = lastM.stockCrmCorte || lastM.corte || dataset.cut;
  const stockSrcLower = (lastM.stockCrmSource || '').toLowerCase();
  const stockFooterLabel = (() => {
    const dt = fmtDateDdMm(crmCut);
    const base =
      stockSrcLower.includes('print') || stockSrcLower.includes('usuário') || stockSrcLower.includes('usuario')
        ? `Fotografia em ${dt} · prints do usuário`
        : stockSrcLower.includes('estoque_adv_cards') || stockSrcLower.includes('base diária') || stockSrcLower.includes('base diaria')
          ? `Fotografia em ${dt} · DASH BASE DIÁRIA`
          : stockSrcLower.includes('funil comercial')
            ? `Fotografia em ${dt} · DASH FUNIL COMERCIAL`
            : stockSrcLower.includes('executivo mensal')
              ? `Fotografia em ${dt} · DASH EXECUTIVO MENSAL`
              : stockSrcLower.includes('rd crm')
                ? `RD CRM · corte ${dt} · em andamento`
                : `Fotografia em ${dt} · planilha oficial`;
    return hasUpdateError ? `${base} · desatualizado` : base;
  })();
  const platCut = cutoffs?.plataformas || kpiPerfCut;
  const pdAge = unit !== 'PP' && lastM.isPartial ? (lastM.pdAgeBreakdown ?? null) : null;

  const wp = getExecWeekMedia(refWeek, unit);
  const lp = getExecLpTrafficInfo(dataset, selectedMonths, unit);
  const wl = getExecWeekLP(refWeek, unit);
  const lpTotals = getExecLpPeriodTotals(
    dataset,
    selectedMonths,
    unit,
    selectedMonths.length === dataset.months.length
  );
  const sl = lpTotals[0];
  const sc = lpTotals[1];
  const sm = lpTotals[2];
  const sv = totalField('siteVisitsKpi');

  // Creative
  const cp = ppFilter ? totalField('creativePP') : totalField('creativePD');
  const crWeekVal = !refWeek
    ? null
    : ppFilter
      ? (refWeek.adNew?.[1] ?? null)
      : okNum(refWeek.creativeDeliveryPD)
        ? refWeek.creativeDeliveryPD
        : (refWeek.adNew?.[0] ?? null);

  // Legal / Relationship
  const stock = getExecMonthStock(lastM, unit);
  const stockCut = lastM.stockCrmCorte || lastM.corte || dataset.cut;
  const stockTooltip = okNum(stock)
    ? isAll && okNum(lastM.stockCrmPD) && okNum(lastM.stockCrmPP) && lastM.isPartial
      ? `${fmtNum(lastM.stockCrmPD)} PD + ${fmtNum(lastM.stockCrmPP)} PP = ${fmtNum(stock)} cartões em andamento · corte ${fmtDateDdMm(stockCut)}${lastM.pdAgeBreakdown ? ` · Idades PD: ${lastM.pdAgeBreakdown.kids} Kids (1–11), ${lastM.pdAgeBreakdown.teens} Teens (12–21), ${lastM.pdAgeBreakdown.above21} acima de 21, ${lastM.pdAgeBreakdown.unknown} sem idade (PP não é dividido por idade)` : ''}`
      : `${fmtNum(stock)} cartões em andamento (${isAll ? 'Grupo PD / PP' : unit === 'PD' ? 'Próximo Degrau' : 'Próximos Passos'}) · corte ${fmtDateDdMm(stockCut)}`
    : undefined;

  const cm =
    ppFilter || (selectedMonths.length === 1 && ['2026-02', '2026-04'].includes(lastM.month))
      ? null
      : sumStrict(
          selectedMonths.map((x) =>
            okNum(x.newPD) && okNum(x.returnPD) ? x.newPD + x.returnPD : null
          )
        );
  const lim = ppFilter ? null : totalField('quitLiminar');
  const clinCut = dataset.coverage.clinicalCut || dataset.cut;
  const clinicalWeek =
    refWeek &&
    refWeek.week <= clinCut &&
    !ppFilter &&
    okNum(refWeek.newPD) &&
    okNum(refWeek.returnPD)
      ? refWeek.newPD + refWeek.returnPD
      : null;
  const limw = ppFilter ? null : (refWeek?.quitLiminar ?? null);

  // Service TME
  const computeService = (): [number | null, number | null, number | null, string, string] | null => {
    if (isWeekMode && refWeek) {
      const prev4 = dataset.weeks
        .filter((x) => addDaysIso(x.week, 6) <= wkEnd)
        .slice(-4);
      if (
        prev4.length === 4 &&
        prev4.every((x) => okNum(x.tme) && okNum(x.serviceN))
      ) {
        const n = prev4.reduce((a, b) => a + (b.serviceN || 0), 0);
        const h = prev4.reduce((a, b) => a + (b.tme || 0) * (b.serviceN || 0), 0);
        return [n, divStrict(h, n), null, prev4[0].week, addDaysIso(prev4[3].week, 6)];
      }
      if (okNum(refWeek.tme)) {
        return [refWeek.serviceN, refWeek.tme, refWeek.tma, refWeek.week, wkEnd];
      }
      return null;
    }
    return lastM.service4;
  };
  const svc = computeService();
  const tm =
    selectedMonths.length === 1
      ? lastM.tmeMonth
      : divStrict(
          sumStrict(
            selectedMonths.map((x) =>
              okNum(x.tmeMonth) && okNum(x.serviceN) ? x.tmeMonth * x.serviceN : null
            )
          ),
          sumStrict(selectedMonths.map((x) => x.serviceN))
        );

  // Legal MQL -> ADV acquisition time (official exact)
  const legalAcq = getExecLegalAcquisitionSummary(dataset, view, selectedMonths, refWeek, unit);
  const isRefWeekPartial = Boolean(
    refWeek && (!refWeek.completeCommercial || addDaysIso(refWeek.week, 6) > dataset.cut)
  );

  const firstMonthShare = dataset.months[0]?.share ?? null;
  const shareInfo = getExecShareOfSearchInfo(dataset, selectedMonths);
  const shareDiff =
    okNum(shareInfo.value) && okNum(firstMonthShare) ? shareInfo.value - firstMonthShare : null;
  const shareRefLabel = shareInfo.competence
    ? `Referência · ${fmtMonthShort(shareInfo.competence)}/${shareInfo.competence.slice(0, 4)}`
    : 'Referência mensal';

  const titlePeriod = selectedMonths.length === 1 ? 'No mês' : 'No período';
  const titleWeek = isWeekMode ? 'Semana selecionada' : 'Última semana';
  const scopeLabel = isAll
    ? 'Grupo PD / PP'
    : unit === 'PD'
      ? 'Próximo Degrau'
      : 'Próximos Passos';
  const periodLabelText = formatExecPeriodLabel(view, selectedMonths);
  const weekLabelHeading = isWeekMode ? 'Semana selecionada' : 'Última semana completa';

  const handleExportOverviewCsv = () => {
    if (!mainRef.current) return;
    const rows: string[][] = [
      ['Período', periodLabelText, 'Operação', scopeLabel, 'Semana', refWeek ? formatExecWeekName(dataset, refWeek.week) : '—'],
      ['Indicador', 'Resultado no período', 'Resultado semanal', 'Resumo'],
    ];
    mainRef.current.querySelectorAll('.v12card').forEach((cardEl) => {
      const title = cardEl.querySelector('.khead strong')?.textContent || '';
      const pri =
        cardEl.querySelector('.primary-period')?.textContent ||
        cardEl.querySelector('.v12-cont')?.textContent ||
        '';
      const wk = cardEl.querySelector('.weekly-value')?.textContent || '';
      rows.push([title, pri, wk, (cardEl as HTMLElement).innerText.replace(/\s+/g, ' ').trim()]);
    });
    const csv = rows.map((r) => r.map(csvEscape).join(';')).join('\r\n');
    downloadCsvFile(csv, `Grupo_PD_Executivo_${month}.csv`);
    showToast('CSV exportado');
  };

  const renderPair = (
    val: number | null | undefined,
    wkVal: number | null | undefined,
    fmt: (n: number | null | undefined) => string,
    opts?: {
      color?: string;
      money?: boolean;
      lab?: string;
      wlab?: string;
      alt?: string;
      wkBadge?: React.ReactNode;
    }
  ) => {
    const colorCls = opts?.color || '';
    const isMoney = opts?.money ?? false;
    return (
      <div className={`v12-pair ${isMoney ? 'money-pair' : ''}`}>
        <div className="primary-period">
          <span>{opts?.lab || titlePeriod}</span>
          <b
            className={`number ${isMoney ? 'money' : ''} ${colorCls} ${
              !okNum(val) ? 'na-copy' : ''
            }`}
          >
            {okNum(val) ? fmt(val) : '—'}
          </b>
        </div>
        <div className="weekly-value">
          <span>{opts?.wlab || titleWeek}</span>
          <b className={okNum(wkVal) ? '' : 'missing-week'}>
            {okNum(wkVal) ? fmt(wkVal) : '—'}
          </b>
          {okNum(wkVal) && opts?.wkBadge}
          {!okNum(wkVal) && <em>{opts?.alt || (isRefWeekPartial ? 'Parcial' : 'Sem dados')}</em>}
        </div>
      </div>
    );
  };

  const renderGoalMini = (
    val: number | null | undefined,
    g: number | null | undefined,
    fmt: (n: number | null | undefined) => string,
    lower = false
  ) => {
    if (!okNum(val) || !okNum(g) || g <= 0) {
      return <div className="v12-note">Meta não rateada</div>;
    }
    const r = val / g;
    const pctFill = Math.max(0, Math.min(100, r * 100));
    const good = lower ? val <= g : val >= g;
    const diffPrefix = lower
      ? val > g
        ? 'Excesso '
        : 'Saldo '
      : val > g
        ? 'Extra '
        : val < g
          ? 'Falta '
          : '';
    return (
      <div className="v12-goal">
        <div className="track">
          <div className="fill" style={{ width: `${pctFill}%` }} />
        </div>
        <div className="v12-goalrow">
          <b>
            {fmtPctFrac(r)} {lower ? 'do orçamento' : 'da meta'}
          </b>
          <span className={`v12-status ${good ? 'on' : 'off'}`}>
            {good ? (lower ? 'Dentro' : 'Na meta') : lower ? 'Excedido' : 'Abaixo'}
          </span>
        </div>
        <div className="v12-line">
          <span>
            {lower ? 'Orçamento' : 'Meta'} {fmt(g)}
          </span>
          <b>{val === g ? 'Atingida' : `${diffPrefix}${fmt(Math.abs(val - g))}`}</b>
        </div>
      </div>
    );
  };

  const cardProps = (id: ExecDetailId, title: string) => ({
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': `Detalhar ${title}`,
    onClick: () => setDetailId(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setDetailId(id);
      }
    },
  });

  const budgetGoal = isAll ? T.budget * selectedMonths.length : null;
  const meetGoal = isAll ? T.meet * selectedMonths.length : null;
  const cardGoal = isAll ? T.card * selectedMonths.length : null;
  const mqlGoal = T.mql * selectedMonths.length;

  const ppAdsForMonth = getExecPpAds(dataset, lastM.month);

  return (
    <div className={execRootClass}>
      {!hideHeader && (
        <AppHeader
          title="Dashboard Executivo · Grupo PD / PP"
          activeDashboard={activeDashboard}
          onSelectDashboard={onSelectDashboard}
          isTvMode={isTvMode}
          onExitTvMode={exitTvMode}
          centerSlot={
            isTvMode ? (
              <div className="text-[15px] font-black text-black whitespace-nowrap">
                {periodLabelText} · {scopeLabel}
              </div>
            ) : undefined
          }
          rightSlot={
            isTvMode ? (
              <>
                <span className="text-[13px] font-extrabold text-black whitespace-nowrap mr-1">
                  {hasUpdateError ? `Falha — ${timeFormatted}` : `Atualizado às ${timeFormatted}`}
                </span>
                <button
                  type="button"
                  className="exec-control"
                  onClick={toggleFullscreen}
                >
                  {isFullscreen ? <Minimize className="w-3.5 h-3.5 text-[#1F5FAD]" /> : <Maximize className="w-3.5 h-3.5 text-[#1F5FAD]" />}
                  <span>{isFullscreen ? 'Janela' : 'Tela Cheia'}</span>
                </button>
              </>
            ) : (
              <>
                <span className="exec-updated-inline" title={`Corte ${fmtDateDdMm(dataset.cut)}/${dataset.cut.slice(0, 4)}`}>
                  {hasUpdateError ? `Falha — ${timeFormatted}` : `Atualizado às ${timeFormatted}`}
                </span>

                <button
                  type="button"
                  className="exec-control exec-icon-btn"
                  onClick={onRefresh}
                  disabled={isLoading}
                  title="Atualizar dados da planilha"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#1F5FAD]' : ''}`} />
                </button>

                <button
                  type="button"
                  className="exec-control exec-icon-btn"
                  onClick={handleReset}
                  title="Restaurar visão inicial"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  className="exec-control"
                  onClick={() => setDetailId('quality')}
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>Fontes e regras</span>
                </button>

                <button
                  type="button"
                  className="exec-control"
                  onClick={() => handlePrint(tab)}
                  title="Exportar a visão atual em PDF"
                >
                  <Download className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>Exportar PDF</span>
                </button>

                <button
                  type="button"
                  className="exec-control"
                  onClick={toggleFullscreen}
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

                <button
                  type="button"
                  className="exec-control primary tv-btn"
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

      <div className="exec-secondary-toolbar">
        <nav className="exec-ans-nav" aria-label="Visão do painel">
          <div className="exec-view-tabs" role="group">
            <button
              type="button"
              className={tab === 'overview' ? 'active' : ''}
              aria-pressed={tab === 'overview'}
              onClick={() => setTab('overview')}
            >
              Dashboard interativo
            </button>
            <button
              type="button"
              className={tab === 'answers' ? 'active' : ''}
              aria-pressed={tab === 'answers'}
              onClick={() => setTab('answers')}
            >
              Respostas executivas
            </button>
          </div>
          <span className="exec-hint exec-hint-long">
            {tab === 'answers'
              ? 'Perguntas do dia a dia respondidas pelos dados do mês selecionado'
              : 'Histórico por mês, semana, operação e período'}
          </span>
        </nav>

        <div className="exec-filterbar">
          {tab === 'overview' && (
            <div className="exec-view-tabs" role="group" aria-label="Tipo de período">
              {(
                [
                  ['month', 'Mês'],
                  ['week', 'Semana de análise'],
                  ['ytd', 'Acumulado'],
                  ['range', 'Intervalo'],
                ] as [ExecViewMode, string][]
              ).map(([modeKey, modeLabel]) => (
                <button
                  key={modeKey}
                  type="button"
                  className={view === modeKey ? 'active' : ''}
                  onClick={() => setView(modeKey)}
                >
                  {modeLabel}
                </button>
              ))}
            </div>
          )}

          <div className="exec-subfilters">
            {!hideHeader && (tab === 'answers' || view === 'month' || view === 'week') && (
              <select
                className="exec-control exec-select-highlight"
                value={month}
                aria-label="Selecionar mês"
                onChange={(e) => updateMonth(e.target.value)}
              >
                {dataset.months.map((x) => (
                  <option key={x.month} value={x.month}>
                    {fmtMonthOnlyName(x.month)} de {x.month.slice(0, 4)}
                    {x.isPartial ? ' • parcial' : ''}
                  </option>
                ))}
              </select>
            )}

            {tab === 'overview' && view === 'week' && (
              <select
                className="exec-control"
                value={weekStart}
                aria-label="Selecionar semana"
                onChange={(e) => setWeekStart(e.target.value)}
              >
                {weeksInMonth.map((w) => (
                  <option key={w.week} value={w.week}>
                    {formatExecWeekName(dataset, w.week)}
                    {addDaysIso(w.week, 6) > dataset.cut ? ' (parcial)' : ''}
                  </option>
                ))}
              </select>
            )}

            {tab === 'overview' && view === 'range' && (
              <>
                <select
                  className="exec-control"
                  value={fromMonth}
                  aria-label="Mês inicial"
                  onChange={(e) => {
                    const v = e.target.value;
                    setFromMonth(v);
                    if (v > toMonth) setToMonth(v);
                  }}
                >
                  {dataset.months.map((x) => (
                    <option key={x.month} value={x.month}>
                      {fmtMonthOnlyName(x.month)} de {x.month.slice(0, 4)}
                    </option>
                  ))}
                </select>
                <select
                  className="exec-control"
                  value={toMonth}
                  aria-label="Mês final"
                  onChange={(e) => {
                    const v = e.target.value;
                    setToMonth(v);
                    if (v < fromMonth) setFromMonth(v);
                  }}
                >
                  {dataset.months.map((x) => (
                    <option key={x.month} value={x.month}>
                      {fmtMonthOnlyName(x.month)} de {x.month.slice(0, 4)}
                    </option>
                  ))}
                </select>
              </>
            )}

            {tab === 'overview' && (
              <>
                <select
                  className="exec-control"
                  value={unit}
                  aria-label="Selecionar operação"
                  onChange={(e) => setUnit(e.target.value as ExecUnitFilter)}
                >
                  <option value="all">Grupo PD / PP</option>
                  <option value="PD">Próximo Degrau</option>
                  <option value="PP">Próximos Passos</option>
                </select>

                <button
                  type="button"
                  className="exec-control"
                  onClick={handleExportOverviewCsv}
                  title="Exportar resumo do período"
                >
                  ↓ CSV
                </button>
              </>
            )}

            {hideHeader && (
              <>
                <button
                  type="button"
                  className="exec-control"
                  onClick={() => setDetailId('quality')}
                  title="Fontes, critérios e cobertura"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>Fontes e regras</span>
                </button>
                <button
                  type="button"
                  className="exec-control"
                  onClick={() => handlePrint(tab)}
                  title="Exportar a visão atual em PDF"
                >
                  <Download className="w-3.5 h-3.5 text-[#1F5FAD]" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  className="exec-control exec-icon-btn"
                  onClick={handleReset}
                  title="Restaurar visão inicial"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {tab === 'answers' ? (
        <ExecAnswersView
          dataset={dataset}
          selectedMonth={month}
          onOpenDetail={(id) => setDetailId(id)}
          onPrintAnswers={() => handlePrint('answers')}
          isTvMode={isTvMode}
        />
      ) : isEmptyMonthOverview ? (
        <ViewportStage
          refWidth={1840}
          refHeight={isTvMode ? 960 : 980}
          isTvMode={isTvMode}
          forceScale={isTvMode}
          adaptiveFill={true}
          minNativeWidth={isTvMode ? 1240 : 0}
          minNativeHeight={isTvMode ? 720 : 0}
          recalcKey={`exec-empty-${isTvMode}-${month}`}
          wrapperClassName="exec-stage-wrap"
          stageClassName="exec-stage-canvas"
        >
          {({ scaled }) => (
            <main className={`exec-main ${scaled ? 'is-stage' : ''}`} ref={mainRef}>
              <div className="exec-empty-month">
                <strong>Sem lançamentos operacionais para {formatMonthName(month)}</strong>
                <p>
                  Ainda não existem dados consolidados para esta competência nas abas executivas da
                  planilha. Selecione outro mês no topo ou aguarde novos registros.
                </p>
              </div>
            </main>
          )}
        </ViewportStage>
      ) : (
        <ViewportStage
          refWidth={1840}
          refHeight={isTvMode ? 1000 : 1000}
          isTvMode={isTvMode}
          forceScale={isTvMode}
          adaptiveFill={true}
          minNativeWidth={isTvMode ? 1240 : 0}
          minNativeHeight={isTvMode ? 720 : 0}
          recalcKey={`exec-${isTvMode}-${view}-${month}-${unit}`}
          wrapperClassName="exec-stage-wrap"
          stageClassName="exec-stage-canvas"
        >
          {({ scaled }) => (
            <main className={`exec-main ${scaled ? 'is-stage' : ''}`} ref={mainRef}>
          <div className="exec-period-intro">
            <div>
              <strong>
                {periodLabelText}
                {lastM.isPartial
                  ? ` · parcial até ${fmtDateDdMm(lastM.corte || dataset.cut)}`
                  : ''}
              </strong>
              <span className="exec-period-unit">{scopeLabel}</span>
            </div>
            <div
              title={
                expectedWeek
                  ? `Semana atual: ${expectedWeek.currentWeekShortLabel}${
                      expectedWeek.previousWeekShortLabel
                        ? ` · Comparação anterior: ${expectedWeek.previousWeekShortLabel}`
                        : ''
                    }`
                  : undefined
              }
            >
              <strong>
                {weekLabelHeading}:{' '}
                {expectedWeek?.isBehindCalendar
                  ? expectedWeek.calendarLastClosedShortLabel
                  : refWeek
                    ? formatExecWeekName(dataset, refWeek.week)
                    : expectedWeek?.shortLabel || 'sem registro'}
              </strong>
              <span className="exec-period-unit">
                {expectedWeek?.isBehindCalendar
                  ? `Base até ${fmtDateDdMm(dataset.cut)}`
                  : !refWeek
                    ? 'Sem dados para esta semana'
                    : refWeek.bulkCommercial
                      ? 'Carga acumulada excluída'
                      : !refWeek.completeCommercial && refWeek.corte
                        ? `Parcial até ${fmtDateDdMm(refWeek.corte)}`
                        : addDaysIso(refWeek.week, 6) > dataset.cut
                          ? 'Recorte parcial'
                          : 'Semana de registro'}
              </span>
            </div>
          </div>

          {/* ROW 1: Marca e criativos | Site e conversão */}
          <div className="exec-toprow">
            <section className="exec-section branding">
              <h2>Marca e criativos</h2>
              <div className="exec-cards">
                <article className="v12card is-density-low" {...cardProps('brand', 'Share of Search')}>
                  <div className="khead">
                    <strong>Share of Search</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  <div className="v12-pair is-single-metric">
                    <div className="primary-period">
                      <span>{shareRefLabel}</span>
                      <b className={`number ${!okNum(shareInfo.value) ? 'na-copy' : ''}`}>
                        {okNum(shareInfo.value) ? `${fmtNum(shareInfo.value, 2)}%` : '—'}
                      </b>
                    </div>
                  </div>
                  <div className="v12-info">
                    <div className="v12-line">
                      <span>Desde janeiro</span>
                      <b>
                        {okNum(shareDiff)
                          ? `${shareDiff >= 0 ? '+' : ''}${fmtNum(shareDiff, 2)} p.p.`
                          : '—'}
                      </b>
                    </div>
                  </div>
                  <div className="v12-note">PD · {dataset.brands.length || 5} marcas · Semrush</div>
                </article>

                <article className="v12card is-density-low" {...cardProps('creative', 'Novos criativos · Meta Ads')}>
                  <div className="khead">
                    <strong>Novos criativos · Meta Ads</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  {renderPair(cp, crWeekVal, (v) => fmtNum(v, 0))}
                  <div className="v12-info">
                    <div className="v12-line">
                      <span>PP · anúncios no relatório</span>
                      <b>
                        {okNum(lastM.creativePpSnapshotCount)
                          ? `${fmtNum(lastM.creativePpSnapshotCount)} linhas (CSV)`
                          : ppAdsForMonth.length > 0
                            ? `${ppAdsForMonth.length} registros`
                            : okNum(lastM.adNew?.[1]) && lastM.adNew![1] > 0
                              ? `${fmtNum(lastM.adNew![1])} IDs`
                              : '—'}
                      </b>
                    </div>
                  </div>
                  <div className="v12-note">
                    {ppFilter
                      ? 'Estreia PP não comprovada'
                      : lastM.creativeAuditStatus === 'pending_reconciliation' &&
                          okNum(lastM.creativePdRawCount)
                        ? `KPI hist. ${fmtNum(lastM.creativePD)} · HUB: ${fmtNum(lastM.creativePdRawCount)} IDs (não conciliado)`
                        : 'PD · IDs novos com impressões'}
                  </div>
                </article>
              </div>
            </section>

            <section className="exec-section site">
              <h2>Site e conversão</h2>
              <div className="exec-cards">
                <article className="v12card is-density-medium" {...cardProps('lp', 'Visitas ao site e às LPs')}>
                  <div className="khead">
                    <strong>Visitas ao site e às LPs</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  {renderPair(
                    sv,
                    refWeek?.bulkCommercial ? null : refWeek?.siteVisitsKpi,
                    (v) => fmtNum(v, 0),
                    { lab: 'Site geral · mês' }
                  )}
                  <div className="v12-info exec-lp-grid">
                    <div className="exec-kv-cell">
                      <span>LPs · mês (RD)</span>
                      <b>{fmtNum(lp.traffic)}</b>
                    </div>
                    <div className="exec-kv-cell">
                      <span>LPs · mês (GA4)</span>
                      <b>{fmtNum(lp.gaSessions)}</b>
                    </div>
                    {okNum(wl.rdVisits) && (
                      <div className="exec-kv-cell">
                        <span>LPs · sem. (RD)</span>
                        <b>{fmtNum(wl.rdVisits)}</b>
                      </div>
                    )}
                    <div className="exec-kv-cell">
                      <span>LPs · sem. (GA4)</span>
                      <b>{fmtNum(wl.gaSessions)}</b>
                    </div>
                  </div>
                  <div className="v12-note">
                    {lastM.lpRdCorte && lastM.lpRdCorte < kpiPerfCut
                      ? `LPs RD até ${fmtDateDdMm(lastM.lpRdCorte)} · GA4 até ${fmtDateDdMm(kpiPerfCut)}`
                      : okNum(wl.gaSessions) || okNum(lp.gaSessions)
                        ? 'GA4 (usuários/sessões) e RD (visitas): métricas distintas'
                        : `${lp.source} · tráfego das LPs`}
                  </div>
                </article>

                <article className="v12card is-density-medium" {...cardProps('siteLeads', 'Leads dos 5 formulários')}>
                  <div className="khead">
                    <strong>Leads dos 5 formulários</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  {renderPair(sl, wl.leads, (v) => fmtNum(v, 0), {
                    lab: selectedMonths.length === 1 ? 'Leads únicos · mês' : 'Leads únicos · período',
                  })}
                  <div className="v12-info">
                    <div className="v12-line">
                      <span>Conversões RD · mês</span>
                      <b>{fmtNum(lp.conv)}</b>
                    </div>
                    <div className="v12-line">
                      <span>Conversões RD · semana</span>
                      <b>{fmtNum(wl.conv)}</b>
                    </div>
                  </div>
                  <div className="v12-note">
                    {lastM.lpRdCorte && lastM.lpRdCorte < kpiPerfCut
                      ? `RD/CRM até ${fmtDateDdMm(lastM.lpRdCorte)} · eventos ≠ leads`
                      : 'Conversões são eventos, não leads/GA4'}
                  </div>
                </article>

                <article className="v12card is-density-medium" {...cardProps('siteMql', 'MQLs gerados pelo site')}>
                  <div className="khead">
                    <strong>MQLs gerados pelo site</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  {renderPair(sm, wl.mql, (v) => fmtNum(v, 0))}
                  <div className="v12-info">
                    <div className="v12-line">
                      <span>Com card CRM · mês / sem.</span>
                      <b>
                        {fmtNum(sc)} / {fmtNum(wl.cards)}
                      </b>
                    </div>
                    <div className="v12-line">
                      <span>Lead → MQL · mês / sem.</span>
                      <b>
                        {fmtPctFrac(divStrict(sm, sl), 2)} / {fmtPctFrac(wl.leadToMql, 2)}
                      </b>
                    </div>
                  </div>
                  <div className="v12-note">
                    {lastM.lpRdCorte && lastM.lpRdCorte < kpiPerfCut
                      ? `RD/CRM até ${fmtDateDdMm(lastM.lpRdCorte)} · por landing page`
                      : 'Detalhamento por landing page'}
                  </div>
                </article>
              </div>
            </section>
          </div>

          {/* ROW 2: Investimento e performance comercial (Funil em linha visual) */}
          <section className="exec-section performance">
            <h2>Investimento e performance comercial</h2>
            <div className="exec-cards exec-funnel-cards">
              <article className="v12card invest-card is-density-high" {...cardProps('investment', 'Investimento em mídia')}>
                <div className="khead">
                  <strong>Investimento em mídia</strong>
                  <span className="open" aria-hidden="true">↗</span>
                </div>
                {renderPair(iv, wp.total, fmtMoney, { money: true })}
                {renderGoalMini(iv, budgetGoal, fmtMoney, true)}
                <div className="v12-info exec-invest-subgrid">
                  <div className="exec-invest-col">
                    <div className="v12-line">
                      <span>PD</span>
                      <b>{fmtMoney(pdInv)}</b>
                    </div>
                    <div className="v12-line">
                      <span>PP</span>
                      <b>{fmtMoney(ppInv)}</b>
                    </div>
                    <div className="v12-line">
                      <span>Captura</span>
                      <b>{fmtMoney(cap)}</b>
                    </div>
                    <div className="v12-line">
                      <span>Custo / MQL</span>
                      <b>{okNum(costPerMql) ? fmtMoney(costPerMql) : '—'}</b>
                    </div>
                  </div>
                  <div className="exec-invest-col exec-cac-inline" aria-label="Indicadores de CAC">
                    <div className="v12-line">
                      <span>CAC mensal</span>
                      <b className={okNum(mc) ? (mc > T.cac ? 'is-orange' : 'is-green') : undefined}>
                        {fmtMoney(mc)}
                      </b>
                    </div>
                    <div className="v12-line">
                      <span>CAC {refWeek ? `${fmtDateDdMm(refWeek.week).slice(0, 2)}–${fmtDateDdMm(wkEnd)}` : 'sem.'}</span>
                      <b>{fmtMoney(cw)}</b>
                    </div>
                    <div className="v12-line">
                      <span>CAC 4 sem.</span>
                      <b>{fmtMoney(roll.value)}</b>
                    </div>
                    <div className="v12-line">
                      <span>Meta CAC</span>
                      <b>{fmtMoney(T.cac)}</b>
                    </div>
                  </div>
                </div>
                <div className="v12-note exec-invest-note">
                  <span>KPI até {fmtDateDdMm(kpiPerfCut)}</span>
                  {isAll && okNum(platInvest) && (
                    <span title="Total consolidado das plataformas (corte distinto do Investimento KPI oficial)">
                      Plataformas ({fmtDateDdMm(platCut)}): <b>{fmtMoney(platInvest)}</b>
                    </span>
                  )}
                </div>
              </article>

              <article className="v12card is-density-high" {...cardProps('projection', 'MQL')}>
                <div className="khead">
                  <strong>MQL</strong>
                  <span className="open" aria-hidden="true">↗</span>
                </div>
                {renderPair(mql, wm, (v) => fmtNum(v, 0))}
                {renderGoalMini(mql, mqlGoal, (v) => fmtNum(v, 0))}
                <div className="v12-info">
                  <div
                    className="v12-line"
                    title={lastM.mqlProjectionNote || undefined}
                  >
                    <span>
                      {lastM.isPartial && lastM.mqlProjectionUnverified
                        ? 'Projeção (corte ant.*)'
                        : 'Projeção'}
                    </span>
                    <b>{lastM.isPartial ? fmtNum(lastM.mqlProjection ?? mql) : '—'}</b>
                  </div>
                  <div className="v12-line">
                    <span>Média sem. {av.firstShort}–{av.lastShort}</span>
                    <b>{fmtNum(wa.mql, 1)}</b>
                  </div>
                </div>
                <div className="v12-note">
                  {!isAll
                    ? 'MQL consolidado do grupo'
                    : lastM.isPartial
                      ? `KPI até ${fmtDateDdMm(kpiPerfCut)} · parcial`
                      : 'Base comercial'}
                </div>
              </article>

              <article className="v12card is-density-medium" {...cardProps('sql', 'SQL')}>
                <div className="khead">
                  <strong>SQL</strong>
                  <span className="open" aria-hidden="true">↗</span>
                </div>
                <div className="v12-pair is-single-metric">
                  <div className="primary-period">
                    <span>{titlePeriod}</span>
                    <b className={`number ${!okNum(sqlSummary.total) ? 'na-copy' : ''}`}>
                      {okNum(sqlSummary.total) ? fmtNum(sqlSummary.total, 0) : '—'}
                    </b>
                  </div>
                </div>
                <div className="v12-info">
                  <div className="v12-line">
                    <span>Escopo</span>
                    <b>Grupo PD / PP</b>
                  </div>
                  <div className="v12-line">
                    <span>
                      {selectedMonths.length > 1
                        ? 'Cobertura oficial'
                        : okNum(sqlSummary.total)
                          ? 'Apuração'
                          : 'Histórico'}
                    </span>
                    <b>
                      {selectedMonths.length > 1
                        ? okNum(sqlSummary.total) &&
                          sqlSummary.firstCoveredMonth &&
                          sqlSummary.lastCoveredMonth
                          ? sqlSummary.hasMissingMonths
                            ? `${fmtMonthShort(sqlSummary.firstCoveredMonth)}–${fmtMonthShort(sqlSummary.lastCoveredMonth)} (${sqlSummary.coveredCount}m)`
                            : `${sqlSummary.coveredCount} ${sqlSummary.coveredCount === 1 ? 'mês' : 'meses'}`
                          : 'Sem histórico'
                        : okNum(sqlSummary.total)
                          ? lastM.isPartial
                            ? 'Parcial · mensal'
                            : 'Fechado · mensal'
                          : 'Sem base oficial'}
                    </b>
                  </div>
                </div>
                <div className="v12-note">
                  {!isAll
                    ? 'SQL consolidado do grupo'
                    : okNum(sqlSummary.total)
                      ? selectedMonths.length > 1 && sqlSummary.hasMissingMonths
                        ? `${sqlSummary.coveredCount} de ${sqlSummary.totalSelectedCount} competências com registro`
                        : baseRelCut
                          ? `Base Relatório · ref. ${fmtDateDdMm(baseRelCut)}`
                          : 'Base mensal oficial · sem meta'
                      : 'Sem histórico oficial nesta competência'}
                </div>
              </article>

              <article className="v12card is-density-medium" {...cardProps('meet', 'Reuniões realizadas')}>
                <div className="khead">
                  <strong>Reuniões realizadas</strong>
                  <span className="open" aria-hidden="true">↗</span>
                </div>
                {renderPair(meet, wr, (v) => fmtNum(v, 0))}
                {renderGoalMini(meet, meetGoal, (v) => fmtNum(v, 0))}
                <div className="v12-info">
                  <div className="v12-line">
                    <span>PD / PP</span>
                    <b>
                      {fmtNum(totalField('meetPD'))} / {fmtNum(totalField('meetPP'))}
                    </b>
                  </div>
                </div>
                <div className="v12-note">
                  {lastM.isPartial
                    ? baseRelCut
                      ? `Base Relatório · ref. ${fmtDateDdMm(baseRelCut)}`
                      : 'Registros até o corte parcial'
                    : 'Fechamento oficial'}
                </div>
              </article>

              <article
                className="v12card is-density-medium"
                {...cardProps('consultasAgendadas', 'Consultas agendadas')}
              >
                <div className="khead">
                  <strong>Consultas agendadas</strong>
                  <span className="open" aria-hidden="true">↗</span>
                </div>
                <div className="v12-pair is-single-metric">
                  <div className="primary-period">
                    <span>{titlePeriod}</span>
                    <b className={`number ${!okNum(consultScheduled) ? 'na-copy' : ''}`}>
                      {okNum(consultScheduled) ? fmtNum(consultScheduled, 0) : '—'}
                    </b>
                  </div>
                </div>
                <div className="v12-info">
                  <div className="v12-line" title="Indicador distinto de Consultas agendadas — não substituir">
                    <span>Realizadas (distinto)</span>
                    <b>{okNum(consultRealized) ? fmtNum(consultRealized, 0) : '—'}</b>
                  </div>
                  <div className="v12-line">
                    <span>Realiz. PD / PP</span>
                    <b>
                      {fmtNum(consultRealizedPD)} / {fmtNum(consultRealizedPP)}
                    </b>
                  </div>
                </div>
                <div className="v12-note">
                  {!isAll
                    ? 'Agendadas: consolidado do grupo'
                    : lastM.consultScheduledSource?.includes('HUB AGENDA')
                      ? 'HUB AGENDA DIÁRIA · col. CD · distinto de realizadas'
                      : baseRelCut
                        ? `Ref. ${fmtDateDdMm(baseRelCut)} · distinto de realizadas`
                        : 'Distinto de consultas realizadas'}
                </div>
              </article>

              <article
                className="v12card is-density-medium"
                {...cardProps('cards', 'Cards pré-esteira jurídica')}
              >
                <div className="khead">
                  <strong>Cards pré-esteira jurídica</strong>
                  <span className="open" aria-hidden="true">↗</span>
                </div>
                {renderPair(cards, wc, (v) => fmtNum(v, 0))}
                {renderGoalMini(cards, cardGoal, (v) => fmtNum(v, 0))}
                <div className="v12-info">
                  <div className="v12-line">
                    <span>PD / PP</span>
                    <b>
                      {fmtNum(totalField('cardPD'))} / {fmtNum(totalField('cardPP'))}
                    </b>
                  </div>
                </div>
                <div className="v12-note">
                  {lastM.isPartial
                    ? `Relacionamento até ${fmtDateDdMm(cardsCut)}`
                    : 'Cards pré-esteira jurídica'}
                </div>
              </article>
            </div>
          </section>

          {/* FAIXA EXCLUSIVA DE CONVERSÃO (linha independente abaixo dos cards comerciais) */}
          <section className="exec-funnel-band" aria-label="Razão entre volumes do período no funil comercial">
            <div
              className="exec-funnel-strip"
              role="button"
              tabIndex={0}
              onClick={() => setDetailId('funnel')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setDetailId('funnel');
                }
              }}
              aria-label="Razão entre volumes do período nas etapas do funil comercial"
            >
              <div className="exec-funnel-strip-head">
                <strong>Razão entre volumes do período</strong>
                <span>Não é conversão da mesma coorte · clique para detalhar ↗</span>
              </div>
              <div className="exec-funnel-strip-items">
                <div
                  className="exec-funnel-ratio"
                  title="SQL dividido por MQL no período (razão entre volumes; etapas podem conter pessoas/períodos distintos)"
                >
                  <span>MQL → SQL</span>
                  <b>{okNum(ratioMqlSql) ? fmtPctFrac(ratioMqlSql, 1) : '—'}</b>
                </div>
                <span className="exec-funnel-arrow" aria-hidden="true">→</span>
                <div
                  className="exec-funnel-ratio"
                  title="Reuniões realizadas divididas por SQL no período (razão entre volumes; não é coorte)"
                >
                  <span>SQL → Reunião realizada</span>
                  <b>{okNum(ratioSqlMeet) ? fmtPctFrac(ratioSqlMeet, 1) : '—'}</b>
                </div>
                <span className="exec-funnel-arrow" aria-hidden="true">→</span>
                <div
                  className="exec-funnel-ratio"
                  title="Consultas agendadas divididas por reuniões realizadas no período (razão entre volumes; não é coorte)"
                >
                  <span>Reunião realizada → Consulta agendada</span>
                  <b>{okNum(ratioMeetSched) ? fmtPctFrac(ratioMeetSched, 1) : '—'}</b>
                </div>
                <span className="exec-funnel-arrow" aria-hidden="true">→</span>
                <div
                  className="exec-funnel-ratio is-alert"
                  title="Cards pré-esteira jurídica divididos por consultas agendadas no período. Pode ultrapassar 100% porque as etapas representam eventos de pessoas ou períodos distintos, não a mesma coorte."
                >
                  <span>Consulta agendada → Card pré-esteira</span>
                  <b>{okNum(ratioSchedCard) ? fmtPctFrac(ratioSchedCard, 1) : '—'}</b>
                </div>
              </div>
            </div>
          </section>

          {/* ROW 3: Relacionamento e jurídico (largura total) */}
          <div className="exec-bottomrow exec-bottomrow-full">
            <section className="exec-section relacionamento">
              <h2>Relacionamento e jurídico</h2>
              <div className="exec-cards">
                <article
                  className="v12card exec-stock-card is-density-high"
                  {...cardProps('queue', 'Estoque atual da esteira')}
                >
                  <div className="khead">
                    <strong>Estoque atual da esteira</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  <div className="v12-pair is-single-metric" title={stockTooltip}>
                    <div className="primary-period">
                      <span>Cartões em andamento</span>
                      <b className={`number ${!okNum(stock) ? 'na-copy' : ''}`}>
                        {okNum(stock) ? fmtNum(stock, 0) : '—'}
                      </b>
                    </div>
                  </div>
                  <div className="v12-info">
                    <div className="v12-units">
                      <div>
                        <span>PD</span>
                        <b>{okNum(lastM.isPartial ? lastM.stockCrmPD : null) ? fmtNum(lastM.stockCrmPD, 0) : '—'}</b>
                      </div>
                      <div>
                        <span>PP</span>
                        <b>{okNum(lastM.isPartial ? lastM.stockCrmPP : null) ? fmtNum(lastM.stockCrmPP, 0) : '—'}</b>
                      </div>
                    </div>
                    {pdAge && (
                      <div className="exec-age-grid" aria-label="Divisão por idade (somente PD)">
                        <div className="exec-age-title">Idade (somente PD)</div>
                        <div className="exec-age-items">
                          <div className="exec-age-row">
                            <span>Kids (1–11 anos)</span>
                            <b>{fmtNum(pdAge.kids, 0)}</b>
                          </div>
                          <div className="exec-age-row">
                            <span>Teens (12–21 anos)</span>
                            <b>{fmtNum(pdAge.teens, 0)}</b>
                          </div>
                          <div className="exec-age-row">
                            <span>Acima de 21 anos</span>
                            <b>{fmtNum(pdAge.above21, 0)}</b>
                          </div>
                          <div className="exec-age-row">
                            <span>Sem idade</span>
                            <b>{fmtNum(pdAge.unknown, 0)}</b>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="v12-note">
                    {lastM.isPartial
                      ? stockFooterLabel
                      : hasUpdateError
                        ? `Estoque é fotografia do período · desatualizado (corte ${fmtDateDdMm(crmCut)})`
                        : 'Estoque é fotografia do período'}
                  </div>
                </article>

                <article
                  className="v12card is-density-high"
                  {...cardProps('continuity', 'Continuidade da esteira')}
                >
                  <div className="khead">
                    <strong>Continuidade da esteira</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  <div className="v12-cont">
                    <div>
                      <span />
                      <span>{selectedMonths.length === 1 ? 'Mês' : 'Período'}</span>
                      <span>Semana</span>
                    </div>
                    <div>
                      <span>Desist. na liminar</span>
                      <b>{fmtNum(lim)}</b>
                      <b>{fmtNum(limw)}</b>
                    </div>
                    <div>
                      <span>Entrantes PD</span>
                      <b>{fmtNum(cm)}</b>
                      <b>{fmtNum(clinicalWeek)}</b>
                    </div>
                  </div>
                  <div className="v12-info">
                    <div className="v12-line">
                      <span>Desistências gerais ADV</span>
                      <b>{fmtNum(sumUnitQuit())}</b>
                    </div>
                  </div>
                  <div className="v12-note">
                    {lastM.isPartial
                      ? `Clínico PD até ${fmtDateDdMm(clinCut)} · PP sem base`
                      : 'Inícios e desistências: coortes distintas'}
                  </div>
                </article>

                <article className="v12card is-density-medium" {...cardProps('first', 'Tempo médio de espera')}>
                  <div className="khead">
                    <strong>Tempo médio de espera</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  {renderPair(tm, refWeek?.tme, fmtHours, {
                    lab: 'Média mensal',
                    alt: refWeek?.serviceN === 0 ? 'Sem amostra' : isRefWeekPartial ? 'Parcial' : 'Sem dados',
                    wkBadge: isTmeEstimatedWeek(refWeek?.week, refWeek?.tme) ? (
                      <TmeEstimatedBadge variant="card" />
                    ) : undefined,
                  })}
                  <div className="v12-info">
                    <div className="v12-line">
                      <span>Móvel · 4 semanas</span>
                      <b>{fmtHours(svc?.[1] ?? null)}</b>
                    </div>
                    <div className="v12-line">
                      <span>Atendimentos · semana</span>
                      <b>{fmtNum(refWeek?.serviceN ?? null)}</b>
                    </div>
                  </div>
                  <div className="v12-note">TME ≠ primeira resposta humana</div>
                </article>

                <article className="v12card is-density-medium" {...cardProps('acq', 'Tempo de aquisição jurídica')}>
                  <div className="khead">
                    <strong>Tempo de aquisição jurídica</strong>
                    <span className="open" aria-hidden="true">↗</span>
                  </div>
                  {renderPair(
                    legalAcq.hasExactPeriod ? legalAcq.period.exactMean : null,
                    legalAcq.hasExactWeek ? legalAcq.week.exactMean : null,
                    fmtDaysShort,
                    {
                      lab: 'Média mensal',
                      alt:
                        (legalAcq.week.exactN ?? 0) === 0
                          ? 'Sem amostra'
                          : isRefWeekPartial
                            ? 'Parcial'
                            : 'Sem dados',
                    }
                  )}
                  <div className="v12-info">
                    <div className="v12-line">
                      <span>Móvel · 4 semanas</span>
                      <b>{legalAcq.hasExactRolling4 ? fmtDaysShort(legalAcq.rolling4.exactMean) : '—'}</b>
                    </div>
                    <div className="v12-line">
                      <span>Vínculos no período</span>
                      <b>{fmtNum(legalAcq.period.exactN)}</b>
                    </div>
                  </div>
                  <div className="v12-note">Grupo PD/PP · MQL → ADV</div>
                </article>
              </div>
            </section>
          </div>

          <footer className="exec-foot">
            <span>
              Corte {fmtDateDdMm(dataset.cut)}/{dataset.cut.slice(0, 4)} · — = sem dado comparável
              · Clique em qualquer card para detalhar
            </span>
            <span>
              {hideHeader
                ? 'Fontes e regras disponíveis na barra superior'
                : 'Fontes e regras disponíveis no cabeçalho'}
            </span>
          </footer>
        </main>
          )}
        </ViewportStage>
      )}

      <ExecDetailDrawer
        detailId={detailId}
        onClose={() => setDetailId(null)}
        onNavigate={(id) => setDetailId(id)}
        dataset={dataset}
        view={view}
        unit={unit}
        selectedMonths={selectedMonths}
        selectedWeekStart={refWeek?.week || weekStart}
        onToast={showToast}
        loadError={loadError}
      />

      {toastMsg && (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
