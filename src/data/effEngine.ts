import { getGoalForMonth, KPI_CARDS } from '../kpiConfig';
import {
  getTodaySaoPaulo,
  normalizeHeader,
  parsePtBrNumber,
} from './parse';
import {
  SheetRow,
} from './compute';
import {
  ParsedAllTabs,
  getBaseAcumMesValue,
  getBaseFotografiaRows,
  getBaseFotografiaValue,
  getBaseIntervalRows,
  getBaseIntervalValue,
  getFontesLinks,
  getFontesTarget,
  getLatestBaseAcumMesUltimoRow,
  getShareBrands,
  stripArchivedObservationHistory,
} from './dashTabs';
import {
  DurationStats,
  addDaysIso,
  computeDurationStats,
  divStrict,
  fmtDateDdMm,
  fmtMonthOnlyName,
  fmtMonthShort,
  monthLastCalendarDay,
  okNum,
  sumPartial,
  sumStrict,
} from './dashUtils';
import { resolveLastCompleteWeek } from './periodResolution';

export interface EffInvestSplit {
  capturePD: number;
  capturePP: number;
  nonCapturePD: number;
  nonCapturePP: number;
  groupExcluded: number | null;
}

export interface EffWeekSnapshot {
  monthIndex: number;
  start: string;
  end: string;
  mql: number | null;
  card: number | null;
  pd: number | null;
  pp: number | null;
  invest: number | null;
  capture: number | null;
  paid: number | null;
  organic: number | null;
  unknown: number | null;
  originTotal: number | null;
  paidPct: number | null;
  organicPct: number | null;
  cac: number | null;
  conv: number | null;
  time: DurationStats;
  share: number | null;
  hours: number | null;
  registrosProdutividade: number | null;
  isPartialWeek: boolean;
  backupInvest: number | null;
  backupCapture: number | null;
  isBulkInitial: boolean;
  hasPpSpendCoverage: boolean;
  spendNote: string;
  opsNote: string;
}

export interface EffDailySpendPoint {
  day: number;
  dailyGroupSpend: number;
  cumGroupSpend: number;
  proRataBudget: number;
  hasRecord: boolean;
}

export interface EffMonth {
  i: number;
  month: string; // 'YYYY-MM'
  name: string;
  short: string;
  status: string;
  isPartial: boolean;
  corteMqlsCards: string | null;
  corteCaptura: string | null;
  corteInvest: string | null;
  corteCrmOrigemTempo: string | null;
  corteCrmOrigem: string | null;
  corteCrmTempo: string | null;
  mql: number;
  card: number;
  pd: number;
  pp: number;
  capture: number;
  paid: number;
  organic: number;
  unknown: number;
  originTotal: number;
  share: number | null;
  cacReported: number | null;
  invest: number;
  investSource: string;
  investByUnit: { Grupo: number | null; PD: number | null; PP: number | null };
  captureByUnit: { Grupo: number | null; PD: number | null; PP: number | null };
  nonCaptureByUnit: { Grupo: number | null; PD: number | null; PP: number | null };
  budget: number;
  budgetConfirmed: boolean;
  investSplit: EffInvestSplit | null;
  noncapture: number;
  cac: number | null;
  conv: number | null;
  paidPct: number | null;
  organicPct: number | null;
  durations: number[];
  time: DurationStats;
  hours: number | null; // Strict confirmed monthly collection only; never global 24.5h!
  registrosProdutividade: number | null;
  capturaPlataformas: number | null;
  cacPlataformas: number | null;
  diferencaCapturaVsKpi: number | null;
  statusConciliacaoMidia: string;
  observacoes: string;
  lastCompleteWeek: EffWeekSnapshot;
  dailyCurve: EffDailySpendPoint[];
}

export type EffUnitFilter = 'Grupo' | 'PD' | 'PP';

export interface EffUnitInvestmentMetrics {
  unit: EffUnitFilter;
  available: boolean;
  invest: number | null;
  capture: number | null;
  noncapture: number | null;
  budget: number | null;
  budgetUse: number | null;
  saldo: number | null;
  corte: string | null;
}

/**
 * Returns structured investment metrics strictly for the selected unit (Grupo/PD/PP).
 * Never falls back to Grupo totals when PD or PP is unavailable for the requested month.
 */
export function getEffMonthMetricsForUnit(
  m: EffMonth,
  unit: EffUnitFilter
): EffUnitInvestmentMetrics {
  const invest = m.investByUnit[unit];
  const capture = m.captureByUnit[unit];
  const noncapture = m.nonCaptureByUnit[unit];
  const available = okNum(invest);
  // Approved monthly budget is configured only at Grupo level (no validated PD/PP split).
  const budget = unit === 'Grupo' ? m.budget : null;
  return {
    unit,
    available,
    invest: available ? invest : null,
    capture: okNum(capture) ? capture : null,
    noncapture: okNum(noncapture) ? noncapture : null,
    budget,
    budgetUse: available && okNum(budget) && budget > 0 ? (100 * invest!) / budget : null,
    saldo: available && okNum(budget) ? budget - invest! : null,
    corte: m.corteInvest,
  };
}

export interface EffHoursPendingMeta {
  pendingHours: number | null;
  pendingCount: number | null;
  noFreqCount: number | null;
  note: string;
}

export interface EffDataset {
  cut: string;
  spendCut: string;
  todaySaoPaulo: string;
  goals: {
    cac: number;
    mql: number;
    card: number;
    budget: number;
  };
  brands: { brand: string; volume: number; competence: string }[];
  sources: Record<string, string>;
  months: EffMonth[];
  hoursPending: EffHoursPendingMeta;
  hasBaseDiaria: boolean;
}

function findHeaderKey(normalizedHeaders: string[], primary: string, aliases: string[] = []): string | null {
  const candidates = [primary, ...aliases].map((h) => normalizeHeader(h));
  for (const cand of candidates) {
    if (normalizedHeaders.includes(cand)) return cand;
  }
  return null;
}

/**
 * Resolves the last complete Monday–Sunday calendar week whose closing Sunday falls inside targetMonth
 * (allowing cross-month and cross-year start dates), respecting cutIso and todaySaoPaulo.
 * Falls back to partial month-to-date range only when targetMonth has not yet completed its first Sunday.
 */
export function resolveLastCompleteWeekInMonth(
  month: string,
  cutIso: string,
  todaySaoPaulo: string
): { start: string; end: string; isPartialWeek?: boolean } {
  const refDate = new Date(`${todaySaoPaulo}T12:00:00-03:00`);
  const resolved = resolveLastCompleteWeek(month, {
    cutIso,
    currentDate: refDate,
    allowFallbackPreviousMonth: false,
  });
  if (resolved) {
    return {
      start: resolved.weekStartStr,
      end: resolved.weekEndStr,
      isPartialWeek: false,
    };
  }
  const monthStart = `${month}-01`;
  const lastCalDay = monthLastCalendarDay(month);
  const limit = [lastCalDay, cutIso, todaySaoPaulo].sort()[0];
  return {
    start: monthStart,
    end: limit < monthStart ? monthStart : limit,
    isPartialWeek: true,
  };
}

function computePerfSplitAndDailyCurve(
  month: string,
  budget: number,
  perfRows: SheetRow[],
  perfHeaders: string[]
): { split: EffInvestSplit | null; dailyCurve: EffDailySpendPoint[]; maxDate: string | null } {
  const rows = perfRows.filter((r) => r.yearMonth === month);
  const card17 = KPI_CARDS.find((c) => c.id === 17);
  if (!rows.length || !card17) {
    return { split: null, dailyCurve: [], maxDate: null };
  }

  const findCol = (role: string) => {
    const col = card17.columns.find((c) => c.role === role);
    if (!col) return null;
    return findHeaderKey(perfHeaders, col.header, col.aliases || []);
  };

  const pdKey = findCol('pd');
  const ppKey = findCol('pp');
  const pdSemKey = findCol('pd_sem_captura');
  const ppSemKey = findCol('pp_sem_captura');
  const grupoKey = findCol('grupo_pd');

  let capPD = 0;
  let capPP = 0;
  let nonCapPD = 0;
  let nonCapPP = 0;
  let grupo = 0;
  let hasNonCaptureOrPP = false;
  let maxDate: string | null = null;

  const byDay = new Map<number, number>();
  for (const r of rows) {
    const vPd = pdKey ? parsePtBrNumber(r.rawCells[pdKey], false) : null;
    const vPp = ppKey ? parsePtBrNumber(r.rawCells[ppKey], false) : null;
    const vPdSem = pdSemKey ? parsePtBrNumber(r.rawCells[pdSemKey], false) : null;
    const vPpSem = ppSemKey ? parsePtBrNumber(r.rawCells[ppSemKey], false) : null;
    const vGrp = grupoKey ? parsePtBrNumber(r.rawCells[grupoKey], false) : null;

    if (okNum(vPd)) capPD += vPd;
    if (okNum(vPp)) capPP += vPp;
    if (okNum(vPdSem)) {
      nonCapPD += vPdSem;
      hasNonCaptureOrPP = true;
    }
    if (okNum(vPpSem)) {
      nonCapPP += vPpSem;
      hasNonCaptureOrPP = true;
    }
    if (okNum(vGrp)) grupo += vGrp;

    const rowTotal = (vPd ?? 0) + (vPp ?? 0) + (vPdSem ?? 0) + (vPpSem ?? 0);
    if (rowTotal > 0 && r.day >= 1 && r.day <= 31) {
      byDay.set(r.day, (byDay.get(r.day) ?? 0) + rowTotal);
      if (r.dateStr && (!maxDate || r.dateStr > maxDate)) {
        maxDate = r.dateStr;
      }
    }
  }

  const totalDays = Number(monthLastCalendarDay(month).slice(8, 10));
  let cum = 0;
  const dailyCurve: EffDailySpendPoint[] = [];
  if (byDay.size > 0) {
    for (let day = 1; day <= totalDays; day++) {
      const dSpend = byDay.get(day) ?? 0;
      cum += dSpend;
      dailyCurve.push({
        day,
        dailyGroupSpend: Math.round(dSpend * 100) / 100,
        cumGroupSpend: Math.round(cum * 100) / 100,
        proRataBudget: (budget * day) / totalDays,
        hasRecord: byDay.has(day),
      });
    }
  }

  const r2 = (n: number) => Math.round(n * 100) / 100;
  const split =
    hasNonCaptureOrPP || capPP > 0
      ? {
          capturePD: r2(capPD),
          capturePP: r2(capPP),
          nonCapturePD: r2(nonCapPD),
          nonCapturePP: r2(nonCapPP),
          groupExcluded: grupo > 0 ? r2(grupo) : null,
        }
      : null;

  return { split, dailyCurve, maxDate };
}

export function buildEffDataset(
  tabs: ParsedAllTabs,
  parsedRows: Record<string, SheetRow[]>,
  tabNormalizedHeaders: Record<string, string[]>
): EffDataset {
  const todaySP = getTodaySaoPaulo();
  const perfRows = parsedRows['PERFORMANCE E INBOUND MARKETING'] || [];
  const perfHeaders = tabNormalizedHeaders['PERFORMANCE E INBOUND MARKETING'] || [];

  const sortedGestao = tabs.gestaoMensal
    .slice()
    .sort((a, b) => a.competencia.localeCompare(b.competencia));

  let maxCut = '';
  let maxSpendCut = '';
  for (const g of sortedGestao) {
    for (const d of [g.corteMqlsCards, g.corteCrmOrigemTempo, g.corteCaptura]) {
      if (d && (!maxCut || d > maxCut)) maxCut = d;
    }
    if (g.corteCaptura && (!maxSpendCut || g.corteCaptura > maxSpendCut)) {
      maxSpendCut = g.corteCaptura;
    }
  }
  for (const em of tabs.execMensal) {
    if (em.corte && (!maxCut || em.corte > maxCut)) maxCut = em.corte;
  }
  for (const bd of tabs.baseDiaria) {
    if (bd.corteFonte && bd.corteFonte <= todaySP && (!maxCut || bd.corteFonte > maxCut)) {
      maxCut = bd.corteFonte;
    }
  }
  const cut = maxCut || todaySP;
  const spendCut = maxSpendCut || cut;

  const fr = tabs.fontesERegras;
  const latestComp = sortedGestao.at(-1)?.competencia || cut.slice(0, 7);

  const goals = {
    cac: getFontesTarget(fr, 'cac', getGoalForMonth(8, latestComp)?.value ?? 1155),
    mql: getFontesTarget(fr, 'mql', getGoalForMonth(9, latestComp)?.value ?? 145),
    card: getFontesTarget(fr, 'card', getGoalForMonth(15, latestComp)?.value ?? 20),
    budget: getFontesTarget(fr, 'budget', getGoalForMonth(17, latestComp)?.value ?? 100000),
  };

  const bdByTipo = tabs.baseDiariaByTipo;

  const months: EffMonth[] = sortedGestao.map((gm, idx) => {
    const comp = gm.competencia;
    const hr = tabs.historicoRows.find((h) => h.competencia === comp);
    const em = tabs.execMensal.find((e) => e.competencia === comp);

    const monthName = fmtMonthOnlyName(comp);
    const shortName = fmtMonthShort(comp);
    const isPartial =
      comp === latestComp &&
      (normalizeHeader(gm.status).includes('parcial') ||
        (gm.corteMqlsCards || cut) < monthLastCalendarDay(comp));

    const mql = gm.mqlsOperacionais ?? 0;
    const card = gm.cardsEnviados ?? 0;
    const pd = gm.cardsPd ?? 0;
    const pp = gm.cardsPp ?? 0;
    const bdRowCorte = (r: { corteFonte?: string | null; dataReferencia?: string | null; fimPeriodo?: string | null } | null) =>
      r ? (r.corteFonte || r.fimPeriodo || r.dataReferencia || '').slice(0, 10) || null : null;

    const r2 = (n: number) => Math.round(n * 100) / 100;

    // Structured ACUM_MES ULTIMO snapshots from DASH BASE DIÁRIA (never sums snapshots).
    const bdInvestGrupo = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'investimento_kpi', 'Grupo', 'total');
    const bdInvestPd = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'investimento_kpi', 'PD', 'total');
    const bdInvestPp = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'investimento_kpi', 'PP', 'total');

    const bdCapGrupo = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'captura_kpi', 'Grupo', 'captura');
    const bdCapPd = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'captura_kpi', 'PD', 'captura');
    const bdCapPp = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'captura_kpi', 'PP', 'captura');

    const bdNonCapGrupo = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'sem_captura_kpi', 'Grupo', 'sem_captura');
    const bdNonCapPd = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'sem_captura_kpi', 'PD', 'sem_captura');
    const bdNonCapPp = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'sem_captura_kpi', 'PP', 'sem_captura');

    const paid = gm.mqlsPagosCrm ?? 0;
    const organic = gm.mqlsOrganicosCrm ?? 0;
    const unknown = gm.mqlsSemFonteNoOrganico ?? 0;
    const originTotal = gm.totalMqlsCrmOrigem ?? paid + organic;
    const share = gm.shareOfSearchPdPct ?? em?.shareOfSearchPdPct ?? null;
    const cacReported = gm.cacRegistrado;

    const { split: perfSplit, dailyCurve, maxDate: perfMaxDate } = computePerfSplitAndDailyCurve(
      comp,
      goals.budget,
      perfRows,
      perfHeaders
    );

    const perfTotal = perfSplit
      ? r2(perfSplit.capturePD + perfSplit.capturePP + perfSplit.nonCapturePD + perfSplit.nonCapturePP)
      : null;

    // Pick the freshest structured monthly investment source (never stale HISTÓRICO KPIs 2026
    // when DASH BASE DIÁRIA, DASH EXECUTIVO MENSAL, or PERFORMANCE E INBOUND MARKETING is present).
    interface DatedCandidate {
      value: number;
      corte: string | null;
      priority: number;
      source: string;
    }
    const investCandidates: DatedCandidate[] = [];
    if (bdInvestGrupo && okNum(bdInvestGrupo.valor)) {
      investCandidates.push({
        value: bdInvestGrupo.valor!,
        corte: bdRowCorte(bdInvestGrupo),
        priority: 1,
        source: bdInvestGrupo.fonte || 'DASH BASE DIÁRIA · investimento_kpi',
      });
    }
    if (em && okNum(em.investimentoKpiAtual)) {
      investCandidates.push({
        value: em.investimentoKpiAtual!,
        corte: (em.corteKpiAtual || em.corte || '').slice(0, 10) || null,
        priority: 2,
        source: 'DASH EXECUTIVO MENSAL · Investimento KPI atual (R$)',
      });
    }
    if (em && okNum(em.investimentoKpi)) {
      investCandidates.push({
        value: em.investimentoKpi!,
        corte: (em.corte || '').slice(0, 10) || null,
        priority: 3,
        source: 'DASH EXECUTIVO MENSAL · Investimento KPI V6 (R$)',
      });
    }
    if (okNum(perfTotal)) {
      investCandidates.push({
        value: perfTotal!,
        corte: perfMaxDate,
        priority: 4,
        source: 'PERFORMANCE E INBOUND MARKETING',
      });
    }

    investCandidates.sort((a, b) => {
      const ca = a.corte || '';
      const cb = b.corte || '';
      if (ca !== cb) return cb.localeCompare(ca);
      return a.priority - b.priority;
    });

    const chosenInvest =
      investCandidates[0] ??
      (hr && okNum(hr.investimentoTotal)
        ? {
            value: hr.investimentoTotal!,
            corte: null,
            priority: 5,
            source: 'HISTÓRICO KPIs 2026',
          }
        : null);

    const invest = chosenInvest ? r2(chosenInvest.value) : 0;
    const investSource = chosenInvest ? chosenInvest.source : 'Indisponível';
    const corteInvest = chosenInvest?.corte ?? gm.corteCaptura ?? null;

    // Pick freshest structured monthly capture matching Grupo (never stale when BD has a newer snapshot).
    const capCandidates: DatedCandidate[] = [];
    if (bdCapGrupo && okNum(bdCapGrupo.valor)) {
      capCandidates.push({
        value: bdCapGrupo.valor!,
        corte: bdRowCorte(bdCapGrupo),
        priority: 1,
        source: bdCapGrupo.fonte || 'DASH BASE DIÁRIA · captura_kpi',
      });
    }
    if (em && okNum(em.capturaKpiAtual)) {
      capCandidates.push({
        value: em.capturaKpiAtual!,
        corte: (em.corteKpiAtual || em.corte || '').slice(0, 10) || null,
        priority: 2,
        source: 'DASH EXECUTIVO MENSAL · Captura KPI atual (R$)',
      });
    }
    if (okNum(gm.capturaOperacional)) {
      capCandidates.push({
        value: gm.capturaOperacional!,
        corte: (gm.corteCaptura || gm.corteMqlsCards || '').slice(0, 10) || null,
        priority: 3,
        source: 'DASH GESTÃO MENSAL · Captura operacional (R$)',
      });
    }
    capCandidates.sort((a, b) => {
      const ca = a.corte || '';
      const cb = b.corte || '';
      if (ca !== cb) return cb.localeCompare(ca);
      return a.priority - b.priority;
    });
    const capture = capCandidates[0] ? r2(capCandidates[0].value) : 0;
    const corteCaptura = capCandidates[0]?.corte ?? gm.corteCaptura ?? null;

    // Reconciliation split (PD / PP × captura / sem captura):
    // Prefer DASH BASE DIÁRIA ULTIMO when all 4 components exist and are >= perfRows cutoff,
    // otherwise PERFORMANCE E INBOUND MARKETING. Only fall back to HISTÓRICO KPIs 2026 when
    // no structured split exists AND its total reconciles with the resolved investment.
    const hasCompleteBdSplit =
      Boolean(bdCapPd && bdCapPp && bdNonCapPd && bdNonCapPp) &&
      okNum(bdCapPd?.valor) &&
      okNum(bdCapPp?.valor) &&
      okNum(bdNonCapPd?.valor) &&
      okNum(bdNonCapPp?.valor);
    const bdSplitCorte = hasCompleteBdSplit
      ? [bdRowCorte(bdCapPd), bdRowCorte(bdCapPp), bdRowCorte(bdNonCapPd), bdRowCorte(bdNonCapPp)]
          .filter(Boolean)
          .sort()
          .at(-1) || null
      : null;

    let investSplit: EffInvestSplit | null = null;
    if (
      hasCompleteBdSplit &&
      (!perfSplit || (bdSplitCorte || '') >= (perfMaxDate || ''))
    ) {
      investSplit = {
        capturePD: r2(bdCapPd!.valor!),
        capturePP: r2(bdCapPp!.valor!),
        nonCapturePD: r2(bdNonCapPd!.valor!),
        nonCapturePP: r2(bdNonCapPp!.valor!),
        groupExcluded: perfSplit?.groupExcluded ?? null,
      };
    } else if (perfSplit) {
      investSplit = perfSplit;
    } else if (
      hr &&
      okNum(hr.capturaPd) &&
      okNum(hr.capturaPp) &&
      okNum(hr.semCapturaPd) &&
      okNum(hr.semCapturaPp)
    ) {
      const hrSplitSum = r2(hr.capturaPd + hr.capturaPp + hr.semCapturaPd + hr.semCapturaPp);
      if (Math.abs(hrSplitSum - invest) <= 0.05) {
        investSplit = {
          capturePD: hr.capturaPd,
          capturePP: hr.capturaPp,
          nonCapturePD: hr.semCapturaPd,
          nonCapturePP: hr.semCapturaPp,
          groupExcluded: null,
        };
      }
    }
    const budgetConfirmed = Boolean(
      investSplit || (bdInvestGrupo && okNum(bdInvestGrupo.valor)) || okNum(em?.investimentoKpiAtual)
    );

    // Exact per-unit maps (never substitute Grupo when PD or PP is unavailable!)
    const investPd =
      bdInvestPd && okNum(bdInvestPd.valor) && (bdRowCorte(bdInvestPd) || '') >= (bdSplitCorte || '')
        ? r2(bdInvestPd.valor!)
        : investSplit
          ? r2(investSplit.capturePD + investSplit.nonCapturePD)
          : null;
    const investPp =
      bdInvestPp && okNum(bdInvestPp.valor) && (bdRowCorte(bdInvestPp) || '') >= (bdSplitCorte || '')
        ? r2(bdInvestPp.valor!)
        : investSplit
          ? r2(investSplit.capturePP + investSplit.nonCapturePP)
          : null;

    const capturePd =
      bdCapPd && okNum(bdCapPd.valor)
        ? r2(bdCapPd.valor!)
        : investSplit
          ? r2(investSplit.capturePD)
          : null;
    const capturePp =
      bdCapPp && okNum(bdCapPp.valor)
        ? r2(bdCapPp.valor!)
        : investSplit
          ? r2(investSplit.capturePP)
          : null;

    const nonCaptureGrupo =
      bdNonCapGrupo && okNum(bdNonCapGrupo.valor) && (bdRowCorte(bdNonCapGrupo) || '') === (corteInvest || '')
        ? r2(bdNonCapGrupo.valor!)
        : r2(invest - capture);
    const nonCapturePd =
      bdNonCapPd && okNum(bdNonCapPd.valor)
        ? r2(bdNonCapPd.valor!)
        : investSplit
          ? r2(investSplit.nonCapturePD)
          : null;
    const nonCapturePp =
      bdNonCapPp && okNum(bdNonCapPp.valor)
        ? r2(bdNonCapPp.valor!)
        : investSplit
          ? r2(investSplit.nonCapturePP)
          : null;

    const investByUnit = { Grupo: chosenInvest ? invest : null, PD: investPd, PP: investPp };
    const captureByUnit = { Grupo: capCandidates.length > 0 ? capture : null, PD: capturePd, PP: capturePp };
    const nonCaptureByUnit = { Grupo: chosenInvest ? nonCaptureGrupo : null, PD: nonCapturePd, PP: nonCapturePp };

    // Individual durations for this month from DASH TEMPOS COMERCIAIS
    const monthDurations = tabs.temposComerciais
      .filter((tc) => tc.competencia === comp)
      .map((tc) => tc.duracaoDias);
    const timeStats =
      monthDurations.length > 0
        ? computeDurationStats(monthDurations)
        : {
            n: gm.amostraTempoComercial ?? 0,
            mean: gm.tempoMedioDias,
            median: gm.medianaTempoDias,
            p75: gm.p75TempoDias,
            max: gm.maxTempoDias,
            bands: [0, 0, 0, 0, 0] as [number, number, number, number, number],
          };

    // Resolve last complete Mon-Sun week dynamically within this month (cross-month allowed via closing Sunday)
    const { start: wkStart, end: wkEnd, isPartialWeek } = resolveLastCompleteWeekInMonth(
      comp,
      cut,
      todaySP
    );
    const esWeek = tabs.execSemanal.find((w) => w.semanaInicio === wkStart);
    const isBulkInitial = Boolean(esWeek?.cargaAcumuladaInicial);

    // Weekly MQL, Card, PD, PP, Invest, Capture, CRM Origins, Durations from INTERVALO/DIF_INTERVALO & DASH EXECUTIVO SEMANAL
    const wkMqlRaw =
      getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'mql_kpi') ??
      esWeek?.mqlOperacional ??
      null;
    const wkCardRaw =
      getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'cards_kpi', 'Grupo') ??
      esWeek?.cardsTotal ??
      null;
    const wkPdRaw =
      getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'cards_kpi', 'PD') ??
      esWeek?.cardsPd ??
      null;
    const wkPpRaw =
      getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'cards_kpi', 'PP') ??
      esWeek?.cardsPp ??
      null;

    // Weekly spend: official KPI only for Group (investimento_kpi & captura_kpi Grupo), vs PD backup
    const wkInvestKpi = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'investimento_kpi', 'Grupo');
    const wkCaptureKpi =
      getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'captura_kpi', 'Grupo') ??
      esWeek?.capturaKpi ??
      null;

    // Backup PD-only (Jan–Sep)
    const wkBackupInvest =
      getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'investimento_backup_pd', 'PD') ??
      sumPartial([
        esWeek?.metaAdsPdBackup ?? null,
        esWeek?.googleAdsPdBackup ?? null,
      ]);
    const wkBackupCapture =
      getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'captura_backup_pd', 'PD') ??
      esWeek?.capturaTagBackup ??
      null;

    // Reconciled operational fallback: when INTERVALO investimento_kpi is absent for a week
    // whose DASH EXECUTIVO SEMANAL capturaKpi matches PERFORMANCE E INBOUND MARKETING (exact ± R$ 0.05),
    // adopt the exact reconciled total without mixing partial backups or guessing windows.
    let reconciledPerfWeek: { cap: number; total: number; isMondayShifted: boolean } | null = null;
    if (!okNum(wkInvestKpi) && okNum(esWeek?.capturaKpi) && perfRows.length > 0) {
      const card17 = KPI_CARDS.find((c) => c.id === 17);
      if (card17) {
        const findCol = (role: string) => {
          const col = card17.columns.find((c) => c.role === role);
          return col ? findHeaderKey(perfHeaders, col.header, col.aliases || []) : null;
        };
        const pdKey = findCol('pd');
        const ppKey = findCol('pp');
        const pdSemKey = findCol('pd_sem_captura');
        const ppSemKey = findCol('pp_sem_captura');
        const sumPerfRange = (fromIso: string, toIso: string) => {
          let cap = 0;
          let nonCap = 0;
          let any = false;
          for (const r of perfRows) {
            if (!r.dateStr || r.dateStr < fromIso || r.dateStr > toIso) continue;
            const vPd = pdKey ? parsePtBrNumber(r.rawCells[pdKey], false) : null;
            const vPp = ppKey ? parsePtBrNumber(r.rawCells[ppKey], false) : null;
            const vPdS = pdSemKey ? parsePtBrNumber(r.rawCells[pdSemKey], false) : null;
            const vPpS = ppSemKey ? parsePtBrNumber(r.rawCells[ppSemKey], false) : null;
            if (okNum(vPd)) { cap += vPd; any = true; }
            if (okNum(vPp)) { cap += vPp; any = true; }
            if (okNum(vPdS)) { nonCap += vPdS; any = true; }
            if (okNum(vPpS)) { nonCap += vPpS; any = true; }
          }
          return any
            ? { cap: Math.round(cap * 100) / 100, total: Math.round((cap + nonCap) * 100) / 100 }
            : null;
        };
        const shifted = sumPerfRange(addDaysIso(wkStart, 1), addDaysIso(wkStart, 7));
        const cal = sumPerfRange(wkStart, addDaysIso(wkStart, 6));
        if (shifted && Math.abs(shifted.cap - esWeek!.capturaKpi!) <= 0.05) {
          reconciledPerfWeek = { ...shifted, isMondayShifted: true };
        } else if (cal && Math.abs(cal.cap - esWeek!.capturaKpi!) <= 0.05) {
          reconciledPerfWeek = { ...cal, isMondayShifted: false };
        }
      }
    }

    const hasPpInMonth = okNum(pp) && pp > 0;

    // Notice V6 rule:
    // - Jan–Apr (comp < '2026-05'): PP wasn't operating yet, so PD backup is valid Group reference!
    // - May–Sep ('2026-05'..'2026-09'): PP was operating, backup is PD-only, so wk.invest & wk.capture MUST remain null!
    // - Oct+ or whenever investimento_kpi Grupo exists (or reconciled exact match with capturaKpi): use official weekly spend!
    const wkInvest = okNum(wkInvestKpi)
      ? wkInvestKpi
      : reconciledPerfWeek
        ? reconciledPerfWeek.total
        : !hasPpInMonth && okNum(wkBackupInvest)
          ? wkBackupInvest
          : null;
    const wkCapture = okNum(wkCaptureKpi)
      ? wkCaptureKpi
      : !hasPpInMonth && okNum(wkBackupCapture)
        ? wkBackupCapture
        : null;

    const wkMql = isBulkInitial ? null : wkMqlRaw;
    const wkCard = isBulkInitial ? null : wkCardRaw;
    const wkPd = isBulkInitial ? null : wkPdRaw;
    const wkPp = isBulkInitial ? null : wkPpRaw;

    const wkPaid = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'mql_crm_pago');
    const wkOrganic = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'mql_crm_organico');
    const wkUnknown = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'mql_crm_sem_fonte');
    const wkCrmTotalInterval = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'mql_crm_criacao');
    const wkOriginTotal = okNum(wkCrmTotalInterval)
      ? wkCrmTotalInterval
      : okNum(wkPaid) && okNum(wkOrganic)
        ? wkPaid + wkOrganic
        : null;

    const wkDurRows = getBaseIntervalRows(bdByTipo, wkStart, wkEnd, 'tempo_comercial_amostra_dias')
      .map((r) => r.valor)
      .filter(okNum);
    const wkTimeSample = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'tempo_comercial_amostra');
    const wkTimeMean = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'tempo_comercial_media');
    const wkTimeMedian = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'tempo_comercial_mediana');
    const wkTime: DurationStats =
      wkDurRows.length > 0
        ? computeDurationStats(wkDurRows)
        : okNum(wkTimeSample) && wkTimeSample > 0
          ? {
              n: wkTimeSample,
              mean: wkTimeMean,
              median: wkTimeMedian,
              p75: null,
              max: null,
              bands: [0, 0, 0, 0, 0],
            }
          : { n: 0, mean: null, median: null, p75: null, max: null, bands: [0, 0, 0, 0, 0] };

    const wkHours = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'horas_economizadas');
    const wkRegistros = getBaseIntervalValue(bdByTipo, wkStart, wkEnd, 'registros_produtividade');

    const spendNote = okNum(wkInvestKpi) || reconciledPerfWeek
      ? reconciledPerfWeek
        ? reconciledPerfWeek.isMondayShifted
          ? 'Registros operacionais (regra seg.)'
          : 'Registros operacionais'
        : 'Registros operacionais'
      : !hasPpInMonth
        ? 'Referência: backup PD'
        : 'Sem cobertura semanal PP';
    const opsNote = isBulkInitial
      ? 'Carga inicial acumulada'
      : isPartial || isPartialWeek
        ? 'Por data de lançamento'
        : 'Registros da semana';

    const lastCompleteWeek: EffWeekSnapshot = {
      monthIndex: idx,
      start: wkStart,
      end: wkEnd,
      mql: wkMql,
      card: wkCard,
      pd: wkPd,
      pp: wkPp,
      invest: wkInvest,
      capture: wkCapture,
      paid: wkPaid,
      organic: wkOrganic,
      unknown: wkUnknown,
      originTotal: wkOriginTotal,
      paidPct: divStrict(wkPaid, wkOriginTotal) !== null ? 100 * divStrict(wkPaid, wkOriginTotal)! : null,
      organicPct:
        divStrict(wkOrganic, wkOriginTotal) !== null ? 100 * divStrict(wkOrganic, wkOriginTotal)! : null,
      cac:
        isBulkInitial || !okNum(wkCapture) || !okNum(wkCard) || wkCard <= 0
          ? null
          : wkCapture / wkCard,
      conv:
        isBulkInitial || !okNum(wkMql) || !okNum(wkCard) || wkMql <= 0
          ? null
          : (100 * wkCard) / wkMql,
      time: wkTime,
      share: null,
      hours: wkHours,
      registrosProdutividade: wkRegistros,
      isPartialWeek: Boolean(isPartialWeek || (esWeek && !esWeek.comercialCompleto)),
      backupInvest: wkBackupInvest ?? null,
      backupCapture: wkBackupCapture ?? null,
      isBulkInitial,
      hasPpSpendCoverage: !hasPpInMonth || okNum(wkInvestKpi) || Boolean(reconciledPerfWeek),
      spendNote,
      opsNote,
    };

    const monthHours = okNum(gm.horasEconomizadas)
      ? gm.horasEconomizadas
      : getBaseAcumMesValue(bdByTipo, comp, 'horas_economizadas', undefined, undefined, cut);
    const monthRegProd = okNum(gm.registrosProdutividade)
      ? gm.registrosProdutividade
      : getBaseAcumMesValue(bdByTipo, comp, 'registros_produtividade', undefined, undefined, cut);

    return {
      i: idx,
      month: comp,
      name: monthName,
      short: shortName,
      status: gm.status,
      isPartial,
      corteMqlsCards: gm.corteMqlsCards,
      corteCaptura,
      corteInvest,
      corteCrmOrigemTempo: gm.corteCrmOrigemTempo,
      corteCrmOrigem: gm.corteCrmOrigem ?? gm.corteCrmOrigemTempo,
      corteCrmTempo: gm.corteCrmTempo ?? gm.corteCrmOrigemTempo,
      mql,
      card,
      pd,
      pp,
      capture,
      paid,
      organic,
      unknown,
      originTotal,
      share,
      cacReported,
      invest,
      investSource,
      investByUnit,
      captureByUnit,
      nonCaptureByUnit,
      budget: goals.budget,
      budgetConfirmed,
      investSplit,
      noncapture: nonCaptureGrupo,
      cac: card > 0 ? capture / card : null,
      conv: mql > 0 ? (100 * card) / mql : null,
      paidPct: originTotal > 0 ? (100 * paid) / originTotal : null,
      organicPct: originTotal > 0 ? (100 * organic) / originTotal : null,
      durations: monthDurations,
      time: timeStats,
      // Strict rule: ONLY confirmed monthly forms collection; NEVER assign global 24.5h!
      hours: monthHours,
      registrosProdutividade: monthRegProd,
      capturaPlataformas: gm.capturaPlataformas,
      cacPlataformas: gm.cacPlataformas,
      diferencaCapturaVsKpi: gm.diferencaCapturaVsKpi,
      statusConciliacaoMidia: gm.statusConciliacaoMidia,
      observacoes: stripArchivedObservationHistory(gm.observacoes),
      lastCompleteWeek,
      dailyCurve,
    };
  });

  const pendingHourRows = getBaseFotografiaRows(
    bdByTipo,
    'horas_economizadas_pendentes_data',
    undefined,
    cut
  );
  const pendingHoursVal = getBaseFotografiaValue(
    bdByTipo,
    'horas_economizadas_pendentes_data',
    undefined,
    undefined,
    cut
  );
  const pendingCountVal = getBaseFotografiaValue(
    bdByTipo,
    'registros_produtividade_pendentes_data',
    undefined,
    undefined,
    cut
  );
  const noFreqCountVal = getBaseFotografiaValue(
    bdByTipo,
    'registros_produtividade_sem_frequencia',
    undefined,
    undefined,
    cut
  );

  return {
    cut,
    spendCut,
    todaySaoPaulo: todaySP,
    goals,
    brands: getShareBrands(fr),
    sources: getFontesLinks(fr),
    months,
    hoursPending: {
      pendingHours: pendingHoursVal,
      pendingCount: pendingCountVal,
      noFreqCount: noFreqCountVal,
      note: pendingHourRows[0]?.observacoes || '',
    },
    hasBaseDiaria: tabs.hasBaseDiaria,
  };
}

export interface EffAggregated {
  mql: number;
  card: number;
  pd: number;
  pp: number;
  capture: number;
  paid: number;
  organic: number;
  unknown: number;
  originTotal: number;
  invest: number;
  budget: number;
  noncapture: number;
  cac: number | null;
  conv: number | null;
  paidPct: number | null;
  organicPct: number | null;
  share: number | null;
  time: DurationStats;
  hours: number | null;
  n: number;
  budgetUse: number | null;
  budgetConfirmed: boolean;
}

export function aggregateEffMonths(selected: EffMonth[]): EffAggregated {
  const sumField = (fn: (m: EffMonth) => number) => selected.reduce((a, m) => a + fn(m), 0);
  const mql = sumField((m) => m.mql);
  const card = sumField((m) => m.card);
  const pd = sumField((m) => m.pd);
  const pp = sumField((m) => m.pp);
  const capture = sumField((m) => m.capture);
  const paid = sumField((m) => m.paid);
  const organic = sumField((m) => m.organic);
  const unknown = sumField((m) => m.unknown);
  const originTotal = sumField((m) => m.originTotal);
  const invest = sumField((m) => m.invest);
  const budget = sumField((m) => m.budget);
  const noncapture = sumField((m) => m.noncapture);

  const confirmedHours = selected.map((m) => m.hours).filter(okNum);
  const hours =
    confirmedHours.length > 0 && confirmedHours.length === selected.length
      ? confirmedHours.reduce((a, b) => a + b, 0)
      : null;

  const aggTime =
    selected.length === 1 && selected[0].durations.length === 0
      ? selected[0].time
      : computeDurationStats(selected.flatMap((m) => m.durations));

  return {
    mql,
    card,
    pd,
    pp,
    capture,
    paid,
    organic,
    unknown,
    originTotal,
    invest,
    budget,
    noncapture,
    cac: card > 0 ? capture / card : null,
    conv: mql > 0 ? (100 * card) / mql : null,
    paidPct: originTotal > 0 ? (100 * paid) / originTotal : null,
    organicPct: originTotal > 0 ? (100 * organic) / originTotal : null,
    share: selected.at(-1)?.share ?? null,
    time: aggTime,
    hours,
    n: selected.length,
    budgetUse: budget > 0 ? (100 * invest) / budget : null,
    budgetConfirmed: selected.length > 0 && selected.every((m) => m.budgetConfirmed),
  };
}

export function formatEffPeriodLabel(selected: EffMonth[]): string {
  if (!selected.length) return '';
  if (selected.length === 1) {
    return `${selected[0].name} / ${selected[0].month.slice(0, 4)}`;
  }
  return `${selected[0].short} a ${selected[selected.length - 1].short} / ${selected[selected.length - 1].month.slice(0, 4)}`;
}

export function formatEffWeekLabel(w: EffWeekSnapshot): string {
  return `${fmtDateDdMm(w.start)} a ${fmtDateDdMm(w.end)}/${w.end.slice(0, 4)}`;
}
