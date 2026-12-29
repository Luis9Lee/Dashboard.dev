import { getGoalForMonth, KPI_CARDS } from '../kpiConfig';
import {
  getTodaySaoPaulo,
  normalizeHeader,
  parsePtBrNumber,
} from './parse';
import {
  HistoricoKpi2026Data,
  SheetRow,
} from './compute';
import {
  AquisicaoClinicaRow,
  BaseDiariaRow,
  ExecLpRow,
  FonteRegraRow,
  MetaCriativoRow,
  MetaPpRow,
  ParsedAllTabs,
  getBaseAcumMesRows,
  getBaseAcumMesValue,
  getBaseDiaEventoRows,
  getBaseFotografiaRows,
  getBaseIntervalRows,
  getBaseIntervalValue,
  getFontesLinks,
  getFontesTarget,
  getLatestBaseAcumMesUltimoRow,
  getLatestBaseStockAdvCardsSnapshot,
  getMetaPpAdsForCompetence,
  getShareBrands,
  selectLatestMetaCreativeSnapshots,
} from './dashTabs';
import {
  addDaysIso,
  divStrict,
  fmtDateDdMm,
  fmtMonthOnlyName,
  fmtMonthShort,
  monthLastCalendarDay,
  okNum,
  sumPartial,
  sumStrict,
} from './dashUtils';
import {
  doesWeekBelongToMonth,
  getCalendarWeekBounds,
  getMaxClosedSunday,
  resolveCanonicalWeeklyPeriods,
  resolveLastCompleteWeek,
  resolvePreviousComparisonWeek,
  resolveRolling4Weeks,
} from './periodResolution';

import { Ga4PageRow } from './dashTabs';
import { UrlCatalog, buildUrlCatalog } from './ga4Engine';

export type ExecUnitFilter = 'all' | 'PD' | 'PP';
export type ExecViewMode = 'month' | 'week' | 'ytd' | 'range';

export const EXEC_LP_ORDER: {
  name: string;
  unit: 'PD' | 'PP';
  rdId: string;
  chavePagina: string;
}[] = [
  { name: 'Próximos Passos', unit: 'PP', rdId: '9351992', chavePagina: '/proximos-passos' },
  {
    name: 'Paralisia Cerebral',
    unit: 'PD',
    rdId: '8984084',
    chavePagina: '/centro-de-excelencia-tratamento-paralisia-cerebral',
  },
  {
    name: 'Síndrome de Down',
    unit: 'PD',
    rdId: '8984106',
    chavePagina: '/centro-de-excelencia-tratamento-sindrome-de-down',
  },
  {
    name: 'Centro de Excelência',
    unit: 'PD',
    rdId: '9012744',
    chavePagina: '/centro-de-excelencia',
  },
  {
    name: 'Tratamento Autismo',
    unit: 'PD',
    rdId: '8981321',
    chavePagina: '/centro-de-excelencia-tratamento-autismo',
  },
];

export interface ExecInvestOfficial {
  PD: number | null;
  PP: number | null;
  capturePD: number | null;
  capturePP: number | null;
  nonCapturePD: number | null;
  nonCapturePP: number | null;
  groupExcluded: number | null;
}

export interface ExecMonth {
  month: string; // 'YYYY-MM'
  corte: string | null;
  status: string;
  isPartial: boolean;
  lead: number | null;
  crm: number | null;
  mql: number | null;
  sql: number | null;
  meetPD: number | null;
  meetPP: number | null;
  meet: number | null;
  consultPD: number | null;
  consultPP: number | null;
  consult: number | null;
  consultScheduled?: number | null;
  consultScheduledSource?: string;
  soldPD: number | null;
  soldPP: number | null;
  sold: number | null;
  soldNote: string;
  cardPD: number | null;
  cardPP: number | null;
  card: number | null;
  mqlOp: number | null;
  meetOp: number | null;
  cardOp: number | null;
  capture: number | null;
  cac: number | null;
  cacKpiAtual: number | null;
  investKpi: number | null;
  inPD: number | null;
  inPP: number | null;
  wonPD: number | null;
  wonPP: number | null;
  lostPD: number | null;
  lostPP: number | null;
  quitPD: number | null;
  quitPP: number | null;
  media: [number | null, number | null, number | null, number | null];
  investPlataformas: number | null;
  newPD: number | null;
  returnPD: number | null;
  quitLiminar: number | null;
  stock: number | null;
  stockRebuilt: number | null;
  stockCrmSemStandby: number | null;
  stockCrmPD: number | null;
  stockCrmPP: number | null;
  stockCrmCorte?: string | null;
  stockCrmSource?: string;
  stockCrmNote?: string;
  apiDiagnosticStock?: {
    total: number | null;
    pd: number | null;
    pp: number | null;
    source: string;
  } | null;
  pdAgeBreakdown?: {
    kids: number;
    teens: number;
    above21: number;
    unknown: number;
  } | null;
  sourceCutoffs?: {
    kpiPerformance: string | null;
    relacionamento: string | null;
    cards?: string | null;
    comercial?: string | null;
    baseRelatorio: string | null;
    crm: string | null;
    plataformas: string | null;
  };
  share: number | null;
  creativePD: number | null;
  creativePP: number | null;
  creativePdRawCount?: number | null;
  creativePdDemoExcludedCount?: number;
  creativePpSnapshotCount?: number | null;
  creativeAuditStatus?: 'validated' | 'pending_reconciliation' | 'none';
  creativeAuditNote: string;
  lpLeads: number | null;
  lpCards: number | null;
  lpMql: number | null;
  lpRdCorte?: string | null;
  siteVisitsKpi: number | null;
  visitasLpRd: number | null;
  conversoesLpRd: number | null;
  sessoesLpGa4: number | null;
  gaLP: [number, number, number, number, number] | null;
  adNew: [number, number] | null;
  serviceN: number | null;
  tmeMonth: number | null;
  tmaMonth: number | null;
  service4: [number, number, number, string, string] | null;
  rolling4: {
    capture: number | null;
    cards: number | null;
    cac: number | null;
    start: string | null;
    end: string | null;
    source: string;
  } | null;
  acqSample: {
    advN: number | null;
    advMean: number | null;
    docN: number | null;
    docMean: number | null;
  };
  mqlProjection: number | null;
  mqlProjectionCorte?: string | null;
  mqlProjectionUnverified?: boolean;
  mqlProjectionNote?: string;
  investOfficial: ExecInvestOfficial | null;
  observacoes: string;
}

export interface ExecWeek {
  week: string; // 'YYYY-MM-DD'
  weekEndCal: string;
  corte: string | null;
  completeCommercial: boolean;
  bulkCommercial: boolean;
  mql: number | null;
  meet: number | null;
  meetPD: number | null;
  meetPP: number | null;
  card: number | null;
  cardPD: number | null;
  cardPP: number | null;
  capture: number | null;
  captureTagged: number | null;
  mediaBackup: [number | null, number | null, number | null, number | null] | null;
  officialWeeklyMedia: [number, number, number, number] | null;
  officialWeeklyMediaSource: string;
  inPD: number | null;
  inPP: number | null;
  wonPD: number | null;
  wonPP: number | null;
  lostPD: number | null;
  lostPP: number | null;
  quitPD: number | null;
  quitPP: number | null;
  newPD: number | null;
  returnPD: number | null;
  quitLiminar: number | null;
  serviceN: number | null;
  tme: number | null;
  tma: number | null;
  creativeDeliveryPD: number | null;
  adNew: [number, number] | null;
  siteVisitsKpi: number | null;
  gaLP: [number, number, number, number, number] | null;
  lpRDWeek: [number | null, number | null][] | null; // aligned to EXEC_LP_ORDER
  lpFunnelWeek: [number | null, number | null, number | null][] | null; // [leadsUnicos, comCardCrm, mql] aligned to EXEC_LP_ORDER
  rollingTagged: [number, number] | null;
  sourceNote: string;
}

export interface ExecLpSummary {
  name: string;
  unit: 'PD' | 'PP';
  annual: [number | null, number | null, number | null]; // [leads, withCard, mql]
  rdByMonth: Record<string, [number | null, number | null]>; // [visitas, conversoes]
  gaByMonth: Record<string, number | null>; // sessoesGa4
}

export interface ExecCampaignRow {
  competencia: string;
  unit: string;
  platform: string;
  campaign: string;
  invest: number;
  conversions: number | null;
}

export interface RecruitmentMonthlyCampaignRow {
  competencia: string;
  unit: string;
  platform: string;
  campaign: string;
  invest: number;
  dataReferencia: string | null;
  inicioPeriodo: string | null;
  fimPeriodo: string | null;
  corteFonte: string;
  status: string;
  atualizadoEm: string | null;
}

export interface RecruitmentWeeklyPlatformRow {
  chave: string;
  competencia: string;
  semanaInicio: string;
  inicioPeriodo: string;
  fimPeriodo: string;
  unit: string;
  platform: string;
  invest: number;
  corteFonte: string;
  status: string;
  atualizadoEm: string | null;
}

export interface ExecRecruitmentData {
  monthlyCampaigns: RecruitmentMonthlyCampaignRow[];
  weeklyPlatformRows: RecruitmentWeeklyPlatformRow[];
  platformCutoffByPlatform: Record<string, string | null>;
  availableCompetences: string[];
}

export interface RecruitmentMonthlyPoint {
  month: string;
  googleAds: number | null;
  metaAds: number | null;
  totalAvailable: number | null;
  hasPd: boolean;
  hasPp: boolean;
  isPartialCoverage: boolean;
  coverageNote: string;
  latestCut: string | null;
}

export interface RecruitmentWeeklyPoint {
  competencia: string;
  semanaInicio: string;
  startIso: string;
  endIso: string;
  googleAds: number | null;
  metaAds: number | null;
  totalAvailable: number | null;
  googleEndIso: string | null;
  metaEndIso: string | null;
  googleCut: string | null;
  metaCut: string | null;
  hasPd: boolean;
  hasPp: boolean;
  isMonthClipped: boolean;
  isPartialSource: boolean;
  coverageLabel: string;
}

export interface RecruitmentCampaignSummaryRow {
  unit: string;
  platform: string;
  campaign: string;
  invest: number;
  share: number | null;
}

export interface RecruitmentPeriodSummary {
  periodTotal: number | null;
  googleAds: number | null;
  metaAds: number | null;
  ytdTotal: number | null;
  ytdGoogleAds: number | null;
  ytdMetaAds: number | null;
  periodPartial: boolean;
  periodCoverageNote: string;
  ytdPartial: boolean;
  ytdCoverageNote: string;
  hasAnyUnitData: boolean;
  hasPd: boolean;
  hasPp: boolean;
  isWeeklyGranularity: boolean;
  weeklySliceLabel: string | null;
}

export interface LegalAcqCardItem {
  unit: 'PD' | 'PP';
  detalhe: string;
  sdrCreatedIso: string;
  advEntryIso: string;
  days: number | null;
  status: string;
  isAmbiguous: boolean;
}

export interface LegalAcqBucket {
  entries: number | null;
  exactN: number | null;
  exactMean: number | null;
  exactStatus: string;
  proxyN: number | null;
  proxyMean: number | null;
  proxyMedian: number | null;
  proxyStatus: string;
  cards: LegalAcqCardItem[];
}

export interface ExecLegalAcqSummary {
  period: LegalAcqBucket;
  week: LegalAcqBucket;
  rolling4: LegalAcqBucket;
  byUnit: {
    unit: 'PD' | 'PP' | 'Grupo';
    period: LegalAcqBucket;
    week: LegalAcqBucket;
    rolling4: LegalAcqBucket;
  }[];
  rolling4Range: { startIso: string; endIso: string } | null;
  hasExactPeriod: boolean;
  hasExactWeek: boolean;
  hasExactRolling4: boolean;
  allCards: LegalAcqCardItem[];
}

export interface ExecDataset {
  cut: string;
  todaySaoPaulo: string;
  months: ExecMonth[];
  weeks: ExecWeek[];
  lps: ExecLpSummary[];
  lpMonthly: Record<string, [number | null, number | null, number | null][]>; // month|'undated' -> aligned with EXEC_LP_ORDER
  targets: {
    budget: number;
    mql: number;
    meet: number;
    card: number;
    cac: number;
    qual: number;
  };
  brands: { brand: string; volume: number; competence: string }[];
  fontesERegras?: FonteRegraRow[];
  ppAds: MetaPpRow[];
  ppAdsByMonth: Record<string, MetaPpRow[]>;
  campaignsByMonth: Record<string, ExecCampaignRow[]>;
  recruitment: ExecRecruitmentData;
  sources: Record<string, string>;
  coverage: {
    gaCut: string;
    mediaCut: string;
    stockOpeningJan: number;
    clinicalCut: string;
    lpMonthlyNote: string;
    ga4FiveLpsSessionTotal: number | null;
    ga4FiveLpsCutoff: string | null;
    conciliations: { category: string; key: string; cut: string; value: number | null; detail: string }[];
  };
  acqDaily: AquisicaoClinicaRow[];
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>;
  legalAcqCards: LegalAcqCardItem[];
  hasBaseDiaria: boolean;
  urlCatalog: UrlCatalog;
  ga4Paginas: Ga4PageRow[];
  hasGa4Pages: boolean;
  metaCriativos: MetaCriativoRow[];
  hasMetaCriativos: boolean;
}

function findHeaderKey(normalizedHeaders: string[], primary: string, aliases: string[] = []): string | null {
  const candidates = [primary, ...aliases].map((h) => normalizeHeader(h));
  for (const cand of candidates) {
    if (normalizedHeaders.includes(cand)) return cand;
  }
  return null;
}

function computeMonthlyInvestFromPerfRows(
  month: string,
  perfRows: SheetRow[],
  perfHeaders: string[]
): ExecInvestOfficial | null {
  const rows = perfRows.filter((r) => r.yearMonth === month);
  if (!rows.length) return null;
  const card17 = KPI_CARDS.find((c) => c.id === 17);
  if (!card17) return null;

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
  let hasAny = false;
  let hasNonCaptureOrSplit = false;

  for (const r of rows) {
    const vPd = pdKey ? parsePtBrNumber(r.rawCells[pdKey], false) : null;
    const vPp = ppKey ? parsePtBrNumber(r.rawCells[ppKey], false) : null;
    const vPdSem = pdSemKey ? parsePtBrNumber(r.rawCells[pdSemKey], false) : null;
    const vPpSem = ppSemKey ? parsePtBrNumber(r.rawCells[ppSemKey], false) : null;
    const vGrp = grupoKey ? parsePtBrNumber(r.rawCells[grupoKey], false) : null;
    if (okNum(vPd)) { capPD += vPd; hasAny = true; }
    if (okNum(vPp)) { capPP += vPp; hasAny = true; }
    if (okNum(vPdSem)) { nonCapPD += vPdSem; hasAny = true; hasNonCaptureOrSplit = true; }
    if (okNum(vPpSem)) { nonCapPP += vPpSem; hasAny = true; hasNonCaptureOrSplit = true; }
    if (okNum(vGrp)) { grupo += vGrp; hasAny = true; }
  }
  if (!hasAny || (!hasNonCaptureOrSplit && capPP === 0)) return null;

  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    PD: r2(capPD + nonCapPD),
    PP: r2(capPP + nonCapPP),
    capturePD: r2(capPD),
    capturePP: r2(capPP),
    nonCapturePD: r2(nonCapPD),
    nonCapturePP: r2(nonCapPP),
    groupExcluded: r2(grupo),
  };
}

export function buildExecDataset(
  tabs: ParsedAllTabs,
  parsedRows: Record<string, SheetRow[]>,
  tabNormalizedHeaders: Record<string, string[]>,
  _historicoData?: HistoricoKpi2026Data
): ExecDataset {
  const todaySP = getTodaySaoPaulo();
  const perfRows = parsedRows['PERFORMANCE E INBOUND MARKETING'] || [];
  const comRows = parsedRows['COMERCIAL'] || [];
  const relRows = parsedRows['RELACIONAMENTO'] || [];
  const perfHeaders = tabNormalizedHeaders['PERFORMANCE E INBOUND MARKETING'] || [];

  const maxTabDateForComp = (rows: SheetRow[], comp: string): string | null => {
    let maxD = '';
    for (const r of rows) {
      if (r.yearMonth !== comp) continue;
      if (r.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(r.dateStr) && (!maxD || r.dateStr > maxD)) {
        maxD = r.dateStr;
      }
    }
    return maxD || null;
  };

  const sortedExecMensal = tabs.execMensal
    .slice()
    .sort((a, b) => a.competencia.localeCompare(b.competencia));

  const isIsoDate = (d: string | null | undefined): d is string =>
    !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);

  // Official ADV CRM stock recount from DASH FONTES E REGRAS ("Esteira | Cards em andamento")
  // overrides stale DASH EXECUTIVO MENSAL CRM stock only when the recount cut belongs to the same
  // month, is at least as recent as em.corte, and PD + PP equals the stated total exactly.
  const resolveStockRecountFromFontes = (
    comp: string,
    execCorte: string | null
  ): {
    total: number;
    pd: number;
    pp: number;
    corte: string;
    fonte: string;
    note: string;
  } | null => {
    let best: {
      total: number;
      pd: number;
      pp: number;
      corte: string;
      fonte: string;
      note: string;
    } | null = null;
    for (const r of tabs.fontesERegras) {
      const cat = normalizeHeader(r.categoria);
      const chave = normalizeHeader(r.chave);
      if (cat !== 'esteira' || !chave.includes('cards em andamento')) continue;
      if (!isIsoDate(r.competenciaOuCorte) || r.competenciaOuCorte.slice(0, 7) !== comp) continue;
      if (isIsoDate(execCorte) && r.competenciaOuCorte < execCorte) continue;
      if (!okNum(r.valorNumerico)) continue;
      const total = Math.round(r.valorNumerico);
      const parseSplit = (txt: string): { pd: number; pp: number } | null => {
        if (!txt) return null;
        const mPd = txt.match(/(\d+)\s*(?:cards?\s*)?PD\b/i);
        const mPp = txt.match(/(\d+)\s*(?:cards?\s*)?PP\b/i);
        if (!mPd || !mPp) return null;
        const pd = Number(mPd[1]);
        const pp = Number(mPp[1]);
        return Number.isFinite(pd) && Number.isFinite(pp) && pd + pp === total ? { pd, pp } : null;
      };
      const split = parseSplit(r.valorTexto) || parseSplit(r.observacoes);
      if (!split) continue;
      if (!best || r.competenciaOuCorte >= best.corte) {
        best = {
          total,
          pd: split.pd,
          pp: split.pp,
          corte: r.competenciaOuCorte,
          fonte: r.fonte || 'DASH FONTES E REGRAS',
          note: r.observacoes || r.valorTexto || '',
        };
      }
    }
    return best;
  };

  // Dynamic parser for consolidated directives published in DASH EXECUTIVO MENSAL
  // (Observações / Status), separating the official ongoing stock headline (e.g. 190 PD + 37 PP = 227)
  // from raw API diagnostics (199 PD) and historical reconciliations (226), extracting PD-only age
  // breakdown, scheduled consultations (distinct from realized), and per-source cutoff dates.
  const parseExecConsolidatedDirectives = (
    obs: string,
    status: string,
    comp: string,
    fallbackCorte: string | null
  ) => {
    const year = comp.slice(0, 4);
    const toIsoFromBr = (ddmm: string | undefined): string | null => {
      if (!ddmm) return null;
      const m = ddmm.match(/^(\d{2})\/(\d{2})$/);
      return m ? `${year}-${m[2]}-${m[1]}` : null;
    };

    // Ignore archived "Histórico anterior:" AND "Histórico do corte anterior:" clauses so old snapshots
    // never overwrite newer official cuts (e.g. 28/12 or 29/12).
    const currentObs = obs.split(/hist[óo]rico(?:\s+do\s+corte)?\s+anterior/i)[0] || obs;

    let headlineStock: { total: number; pd: number; pp: number } | null = null;
    const mStock = currentObs.match(/headline do app usar\s+(\d+)\s*PD\s*\+\s*(\d+)\s*PP\s*=\s*(\d+)/i);
    if (mStock) {
      const pd = Number(mStock[1]);
      const pp = Number(mStock[2]);
      const total = Number(mStock[3]);
      if (Number.isFinite(pd) && Number.isFinite(pp) && Number.isFinite(total) && pd + pp === total) {
        headlineStock = { total, pd, pp };
      }
    }
    if (!headlineStock) {
      const mVisual = currentObs.match(
        /Stock visual app:\s*(\d+)\s*\(\s*(\d+)\s*PD\s*\+\s*(\d+)\s*PP\s*\)/i
      );
      if (mVisual) {
        const total = Number(mVisual[1]);
        const pd = Number(mVisual[2]);
        const pp = Number(mVisual[3]);
        if (Number.isFinite(pd) && Number.isFinite(pp) && Number.isFinite(total) && pd + pp === total) {
          headlineStock = { total, pd, pp };
        }
      }
    }

    let pdAgeBreakdown: { kids: number; teens: number; above21: number; unknown: number } | null = null;
    const mAge = currentObs.match(
      /PD:\s*(\d+)\s*Kids[^,]*,\s*(\d+)\s*Teens[^,]*,\s*(\d+)\s*acima de 21\s*e\s*(\d+)\s*sem idade/i
    );
    if (mAge) {
      const kids = Number(mAge[1]);
      const teens = Number(mAge[2]);
      const above21 = Number(mAge[3]);
      const unknown = Number(mAge[4]);
      if (
        Number.isFinite(kids) &&
        Number.isFinite(teens) &&
        Number.isFinite(above21) &&
        Number.isFinite(unknown) &&
        (!headlineStock || kids + teens + above21 + unknown === headlineStock.pd)
      ) {
        pdAgeBreakdown = { kids, teens, above21, unknown };
      }
    }

    let consultScheduled: number | null = null;
    const mSched = obs.match(/Consultas agendadas:\s*(\d+)/i);
    if (mSched) {
      const v = Number(mSched[1]);
      if (Number.isFinite(v)) consultScheduled = v;
    }

    const combinedStatus = `${status} ${currentObs}`;
    const kpiPerfMatch =
      combinedStatus.match(/KPI(?: de performance)? até\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/Parcial em\s*(\d{2}\/\d{2})[^.]*lançamentos KPI/i);
    const relTextMatch =
      combinedStatus.match(/relacionamento até\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/cards até\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/último lançamento de cards\s*(\d{2}\/\d{2})/i);
    const baseRelMatch =
      combinedStatus.match(/Base Relatório com referência em\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/lançamentos de leads até\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/última linha de leads em\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/reuniões até\s*(\d{2}\/\d{2})/i);
    const crmMatch =
      combinedStatus.match(/CRM(?:\s+e\s+Conversas)?\s+consultad[oa]s?\s+em\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/esteira por prints de\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/prints de\s*(\d{2}\/\d{2})/i);
    const platMatch =
      combinedStatus.match(/Plataforma(?:s)? até\s*(\d{2}\/\d{2})/i) ||
      combinedStatus.match(/Atualização\s*(\d{2}\/\d{2}):[^.]*Plataformas:/i) ||
      combinedStatus.match(/Parcial em\s*(\d{2}\/\d{2}):\s*mídia/i);

    const perfTabMax = maxTabDateForComp(perfRows, comp);
    const comTabMax = maxTabDateForComp(comRows, comp);
    const relTabMax = maxTabDateForComp(relRows, comp);

    const resolvedKpiPerf = toIsoFromBr(kpiPerfMatch?.[1]) || perfTabMax || null;
    const resolvedRel = relTabMax || toIsoFromBr(relTextMatch?.[1]) || fallbackCorte || null;
    const resolvedCards = toIsoFromBr(relTextMatch?.[1]) || relTabMax || resolvedRel;
    const resolvedBaseRel = toIsoFromBr(baseRelMatch?.[1]) || null;
    const resolvedPlat = toIsoFromBr(platMatch?.[1]) || resolvedKpiPerf || fallbackCorte || null;

    return {
      headlineStock,
      pdAgeBreakdown,
      consultScheduled,
      sourceCutoffs: {
        kpiPerformance: resolvedKpiPerf,
        relacionamento: resolvedRel,
        cards: resolvedCards,
        comercial: comTabMax,
        baseRelatorio: resolvedBaseRel,
        crm: toIsoFromBr(crmMatch?.[1]) || fallbackCorte || null,
        plataformas: resolvedPlat,
      },
    };
  };

  // Reconciled ongoing stock snapshot from DASH BASE DIÁRIA ("estoque_familias_nominal", ACUM_MES).
  // Extracts the reconciled PD/PP split strictly from the text BEFORE any "API bruta" diagnostic clause.
  const resolveReconciledStockFromBaseDiaria = (
    comp: string
  ): {
    total: number;
    pd: number;
    pp: number;
    corte: string | null;
    fonte: string;
    note: string;
  } | null => {
    const rows = getBaseAcumMesRows(tabs.baseDiariaByTipo, comp, 'estoque_familias_nominal');
    const row = rows.find(
      (r) => normalizeHeader(r.unidade) === 'grupo' && normalizeHeader(r.detalhe) === 'total'
    );
    if (!row || !okNum(row.valor)) return null;
    const total = Math.round(row.valor);
    const obs = row.observacoes || '';
    const beforeApi = obs.split(/api\s*bruta|api\s*atual/i)[0] || obs;
    const mPd = beforeApi.match(/(\d+)\s*PD\b/i);
    const mPp = beforeApi.match(/(\d+)\s*PP\b/i);
    if (!mPd || !mPp) return null;
    const pd = Number(mPd[1]);
    const pp = Number(mPp[1]);
    if (!Number.isFinite(pd) || !Number.isFinite(pp) || pd + pp !== total) return null;
    return {
      total,
      pd,
      pp,
      corte: isIsoDate(row.corteFonte)
        ? row.corteFonte
        : isIsoDate(row.dataReferencia)
          ? row.dataReferencia
          : null,
      fonte: row.fonte || 'DASH BASE DIÁRIA · estoque_familias_nominal',
      note: obs,
    };
  };

  let maxCut = '';
  const pushCut = (d: string | null | undefined) => {
    if (isIsoDate(d) && (!maxCut || d > maxCut)) maxCut = d;
  };
  for (const r of sortedExecMensal) {
    pushCut(r.corte);
    pushCut(r.corteKpiAtual);
  }
  for (const w of tabs.execSemanal) {
    pushCut(w.corteDisponivel);
  }
  for (const l of tabs.execLps) {
    pushCut(l.corte);
  }
  for (const b of tabs.baseDiaria) {
    pushCut(b.corteFonte);
  }
  const cut = maxCut || todaySP;

  const latestComp = sortedExecMensal.at(-1)?.competencia || cut.slice(0, 7);

  const months: ExecMonth[] = sortedExecMensal.map((em) => {
    const comp = em.competencia;
    const hr = tabs.historicoRows.find((h) => h.competencia === comp);

    let investOfficial = computeMonthlyInvestFromPerfRows(comp, perfRows, perfHeaders);
    const bdCapPd = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'captura_kpi', 'PD', 'captura');
    const bdCapPp = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'captura_kpi', 'PP', 'captura');
    const bdNonCapPd = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'sem_captura_kpi', 'PD', 'sem_captura');
    const bdNonCapPp = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'sem_captura_kpi', 'PP', 'sem_captura');
    const bdInvGrupo = getLatestBaseAcumMesUltimoRow(tabs.baseDiaria, comp, 'investimento_kpi', 'Grupo', 'total');
    if (
      !investOfficial &&
      bdCapPd &&
      bdCapPp &&
      bdNonCapPd &&
      bdNonCapPp &&
      okNum(bdCapPd.valor) &&
      okNum(bdCapPp.valor) &&
      okNum(bdNonCapPd.valor) &&
      okNum(bdNonCapPp.valor)
    ) {
      const r2 = (n: number) => Math.round(n * 100) / 100;
      investOfficial = {
        PD: r2(bdCapPd.valor! + bdNonCapPd.valor!),
        PP: r2(bdCapPp.valor! + bdNonCapPp.valor!),
        capturePD: r2(bdCapPd.valor!),
        capturePP: r2(bdCapPp.valor!),
        nonCapturePD: r2(bdNonCapPd.valor!),
        nonCapturePP: r2(bdNonCapPp.valor!),
        groupExcluded: null,
      };
    }
    if (
      !investOfficial &&
      hr &&
      okNum(hr.investimentoPd) &&
      okNum(hr.investimentoPp) &&
      okNum(hr.capturaPd) &&
      okNum(hr.capturaPp)
    ) {
      investOfficial = {
        PD: hr.investimentoPd,
        PP: hr.investimentoPp,
        capturePD: hr.capturaPd,
        capturePP: hr.capturaPp,
        nonCapturePD: hr.semCapturaPd,
        nonCapturePP: hr.semCapturaPp,
        groupExcluded: null,
      };
    }

    const mql = em.mqlOficial ?? em.mqlKpiAtual ?? em.mqlOperacional;
    const meet = em.reunioesTotal ?? em.reunioesKpiAtual ?? em.reunioesOperacionais;
    const card = em.cardsTotal ?? em.cardsKpiAtual ?? em.cardsOperacionais;
    const capture = em.capturaKpiAtual ?? em.capturaOperacional;
    const bdInvCorte = bdInvGrupo ? (bdInvGrupo.corteFonte || bdInvGrupo.fimPeriodo || bdInvGrupo.dataReferencia || '').slice(0, 10) : '';
    const emInvCorte = (em.corteKpiAtual || em.corte || '').slice(0, 10);
    const investKpi =
      bdInvGrupo && okNum(bdInvGrupo.valor) && bdInvCorte > emInvCorte
        ? bdInvGrupo.valor!
        : (em.investimentoKpiAtual ?? em.investimentoKpi);
    const cac =
      em.cacRegistradoV6 ??
      (okNum(capture) && okNum(card) && card > 0 ? capture / card : em.cacKpiAtualRegistrado);

    const isPartial =
      comp === latestComp &&
      (normalizeHeader(em.status).includes('parcial') || (em.corte || cut) < monthLastCalendarDay(comp));

    const sql =
      em.sql ??
      getBaseAcumMesValue(tabs.baseDiariaByTipo, comp, 'sql_relatorio', 'Grupo', 'total');

    const soldRows = getBaseAcumMesRows(tabs.baseDiariaByTipo, comp, 'leads_vendidos', cut);
    const soldGrupoRow = soldRows.find(
      (r) => normalizeHeader(r.unidade) === 'grupo' && normalizeHeader(r.detalhe) === 'total'
    );
    const soldPdRow = soldRows.find(
      (r) => normalizeHeader(r.unidade) === 'pd' && normalizeHeader(r.detalhe) === 'total'
    );
    const soldPpRow = soldRows.find(
      (r) => normalizeHeader(r.unidade) === 'pp' && normalizeHeader(r.detalhe) === 'total'
    );
    const sold = okNum(soldGrupoRow?.valor) ? soldGrupoRow!.valor! : null;
    const soldPD = okNum(soldPdRow?.valor) ? soldPdRow!.valor! : null;
    const soldPP = okNum(soldPpRow?.valor) ? soldPpRow!.valor! : null;
    const soldNote = soldGrupoRow?.observacoes || '';

    const creativePdRows = getBaseAcumMesRows(tabs.baseDiariaByTipo, comp, 'criativos_novos_pd', cut);
    const creativePdTotal = creativePdRows.find(
      (r) => normalizeHeader(r.unidade) === 'pd' && normalizeHeader(r.detalhe) === 'total'
    );
    const rawCreativeAuditNote = creativePdTotal?.observacoes || '';

    // Cross-check HUB META CRIATIVOS latest snapshot for this competence — NEVER assert proven
    // demonstrativo exclusion when no row has affirmative evidence!
    const hmcAll = tabs.metaCriativos || [];
    const hmcForComp =
      hmcAll.length > 0 ? selectLatestMetaCreativeSnapshots(hmcAll, new Set([comp])) : [];
    const hmcPdCount = hmcForComp.filter((r) => r.marca === 'PD').length;
    const hmcPpCount = hmcForComp.filter((r) => r.marca === 'PP').length;
    const hmcSum = hmcPdCount > 0 ? summarizeMetaCreatives(hmcForComp, em.criativosPd) : null;
    const obsSaysDemoNotIdentified = /demonstrativo\s+(ainda\s+)?n[ãa]o\s+identificado/i.test(
      em.observacoes || ''
    );
    const creativePdRawCount = hmcSum ? hmcSum.pdEffectiveCount : null;
    const creativePdDemoExcludedCount = hmcSum ? hmcSum.pdDemoExcludedRows.length : 0;
    const creativePpSnapshotCount = hmcForComp.length > 0 ? hmcPpCount : null;
    let creativeAuditStatus: ExecMonth['creativeAuditStatus'] = 'none';
    let creativeAuditNote = rawCreativeAuditNote;

    if (
      hmcSum &&
      hmcSum.pdRawRows > 0 &&
      hmcSum.pdDemoExcludedRows.length === 0 &&
      okNum(em.criativosPd) &&
      hmcSum.pdEffectiveCount !== em.criativosPd
    ) {
      creativeAuditStatus = 'pending_reconciliation';
      creativeAuditNote = `Pendência de conciliação: a fotografia mais recente de HUB META CRIATIVOS registra ${hmcSum.pdEffectiveCount} ${
        hmcSum.pdDistinctCreativeIds > 0 ? 'IDs de criativo distintos' : 'registros'
      } de PD (${hmcSum.pdRawRows} registros brutos, 0 com evidência explícita de demonstrativo). O demonstrativo não foi identificado; o KPI histórico de ${em.criativosPd} permanece preservado como não conciliado.`;
    } else if (hmcSum && hmcSum.validationStatus === 'validated' && hmcSum.pdRawRows > 0) {
      creativeAuditStatus = 'validated';
      if (hmcSum.reconciliationMessage) creativeAuditNote = hmcSum.reconciliationMessage;
    } else if (
      obsSaysDemoNotIdentified &&
      /demonstrativo\s+exclu[íi]do/i.test(rawCreativeAuditNote)
    ) {
      creativeAuditStatus = 'pending_reconciliation';
      creativeAuditNote = `Pendência de conciliação: o demonstrativo ainda não foi identificado; o KPI histórico (${
        okNum(em.criativosPd) ? em.criativosPd : '—'
      }) permanece preservado como não conciliado.`;
    }

    // Real cutoff date for RD / CRM data of the 5 landing pages (distinct from GA4 cut!)
    const lpRowsForComp = tabs.execLps.filter(
      (r) => r.competencia === comp && okNum(r.visitasRd) && isIsoDate(r.corte)
    );
    const lpRdBaseRows = getBaseAcumMesRows(tabs.baseDiariaByTipo, comp, 'visitas_lp_rd', cut);
    const lpRdBaseCorte = lpRdBaseRows
      .map((r) => (isIsoDate(r.corteFonte) ? r.corteFonte : isIsoDate(r.dataReferencia) ? r.dataReferencia : null))
      .filter((d): d is string => Boolean(d))
      .sort()
      .at(-1);
    const lpRdCorte =
      lpRowsForComp.map((r) => r.corte!).sort().at(-1) || lpRdBaseCorte || null;

    // Verify whether MQL projection has an auditable current-cutoff record in DASH BASE DIÁRIA.
    // Do NOT invent or recalculate projections without a verified business-day/recess rule!
    const projBaseRows = tabs.baseDiaria
      .filter((r) => {
        if (r.competencia !== comp || normalizeHeader(r.indicador) !== 'projecao_mql') return false;
        const dt = isIsoDate(r.corteFonte) ? r.corteFonte : isIsoDate(r.dataReferencia) ? r.dataReferencia : '';
        return Boolean(dt && (!isIsoDate(cut) || dt <= cut));
      })
      .sort((a, b) => {
        const da = (isIsoDate(a.corteFonte) ? a.corteFonte : a.dataReferencia) || '';
        const db = (isIsoDate(b.corteFonte) ? b.corteFonte : b.dataReferencia) || '';
        return da.localeCompare(db);
      });
    const projBaseRow = projBaseRows.at(-1) || null;
    const mqlProjectionCorte = projBaseRow
      ? isIsoDate(projBaseRow.corteFonte)
        ? projBaseRow.corteFonte
        : isIsoDate(projBaseRow.dataReferencia)
          ? projBaseRow.dataReferencia
          : null
      : null;
    const mqlProjectionUnverified = Boolean(
      isPartial &&
        okNum(em.projecaoMql) &&
        (!projBaseRow ||
          !mqlProjectionCorte ||
          (isIsoDate(em.corte) && mqlProjectionCorte < em.corte) ||
          (okNum(projBaseRow.valor) && projBaseRow.valor !== em.projecaoMql))
    );
    const mqlProjectionNote = mqlProjectionUnverified
      ? `Projeção registrada na planilha (Projeção MQL V6 = ${em.projecaoMql}) sem memória de cálculo confirmada para o corte atual${
          isIsoDate(em.corte) ? ` (${em.corte.slice(8, 10)}/${em.corte.slice(5, 7)})` : ''
        }${
          mqlProjectionCorte
            ? `; último registro de projeção em DASH BASE DIÁRIA: ${mqlProjectionCorte.slice(8, 10)}/${mqlProjectionCorte.slice(5, 7)}`
            : ''
        }. Regra de dias úteis/recessos não verificada; valor não recalculado pelo app.`
      : '';

    return {
      month: comp,
      corte: em.corte,
      status: em.status,
      isPartial,
      lead: em.leadsRdMarketing,
      crm: em.negociacoesCrm,
      mql,
      sql,
      meetPD: em.reunioesPd,
      meetPP: em.reunioesPp,
      meet,
      consultPD: em.consultasPd,
      consultPP: em.consultasPp,
      consult: em.consultasTotal,
      soldPD,
      soldPP,
      sold,
      soldNote,
      cardPD: em.cardsPd,
      cardPP: em.cardsPp,
      card,
      mqlOp: em.mqlOperacional ?? em.mqlKpiAtual,
      meetOp: em.reunioesOperacionais ?? em.reunioesKpiAtual,
      cardOp: em.cardsOperacionais ?? em.cardsKpiAtual,
      capture,
      cac,
      cacKpiAtual: em.cacKpiAtualRegistrado,
      investKpi,
      inPD: em.entradasAdvPd,
      inPP: em.entradasAdvPp,
      wonPD: em.ganhosAdvPd,
      wonPP: em.ganhosAdvPp,
      lostPD: em.perdasAdvPd,
      lostPP: em.perdasAdvPp,
      quitPD: em.desistenciasAdvPd,
      quitPP: em.desistenciasAdvPp,
      media: [em.metaAdsPd, em.googleAdsPd, em.metaAdsPp, em.googleAdsPp],
      investPlataformas: em.investimentoPlataformas,
      newPD: em.novosClinicosPd,
      returnPD: em.retornosClinicosPd,
      quitLiminar: em.desistenciasLiminarPd,
      stock: em.estoqueAdvHistorico,
      stockRebuilt: em.estoqueAdvReconstruido,
      ...(() => {
        const directives = parseExecConsolidatedDirectives(
          em.observacoes || '',
          em.status || '',
          comp,
          em.corte || null
        );
        const validAgeForPd = (pd: number | null | undefined) => {
          const a = directives.pdAgeBreakdown;
          if (!a || !okNum(pd)) return null;
          return a.kids + a.teens + a.above21 + a.unknown === pd ? a : null;
        };

        // Consultas agendadas priority:
        // 1) DASH EXECUTIVO MENSAL col CD ("Consultas agendadas (HUB AGENDA DIÁRIA)")
        // 2) DASH BASE DIÁRIA ("consultas_agendadas", ACUM_MES)
        // 3) Consolidated directive text in Observações
        const bdScheduled = getBaseAcumMesValue(
          tabs.baseDiariaByTipo,
          comp,
          'consultas_agendadas',
          'Grupo',
          'total'
        );
        const resolvedScheduled = okNum(em.consultasAgendadas)
          ? em.consultasAgendadas
          : okNum(bdScheduled)
            ? bdScheduled
            : directives.consultScheduled;
        const resolvedScheduledSource = okNum(em.consultasAgendadas)
          ? 'DASH EXECUTIVO MENSAL · col. CD (HUB AGENDA DIÁRIA)'
          : okNum(bdScheduled)
            ? 'DASH BASE DIÁRIA · consultas_agendadas (HUB AGENDA DIÁRIA)'
            : okNum(directives.consultScheduled)
              ? 'DASH EXECUTIVO MENSAL · Observações'
              : '';

        // Preserve raw API diagnostic stock separately (never used as headline when reconciled stock exists)
        const fc = tabs.funilComercialEstoque;
        const fcMatchesMonth =
          !!fc &&
          okNum(fc.total) &&
          okNum(fc.pd) &&
          okNum(fc.pp) &&
          fc.pd + fc.pp === fc.total &&
          (fc.competencia ? fc.competencia === comp : comp === latestComp);

        const apiDiagnosticStock =
          fcMatchesMonth && okNum(fc!.apiDiagTotal)
            ? {
                total: fc!.apiDiagTotal,
                pd: fc!.apiDiagPd,
                pp: fc!.apiDiagPp,
                source: 'DASH FUNIL COMERCIAL · ADV bruto via API (diagnóstico)',
              }
            : okNum(em.estoqueCrmSemStandby)
              ? {
                  total: em.estoqueCrmSemStandby,
                  pd: em.estoqueCrmPd,
                  pp: em.estoqueCrmPp,
                  source: 'DASH EXECUTIVO MENSAL · Estoque CRM sem standby (diagnóstico API)',
                }
              : null;

        // 1) DASH FUNIL COMERCIAL ("Estoque atual para o app")
        if (fcMatchesMonth && fc) {
          const cutIso = fc.corte || em.corte || null;
          return {
            consultScheduled: resolvedScheduled,
            consultScheduledSource: resolvedScheduledSource,
            stockCrmSemStandby: fc.total!,
            stockCrmPD: fc.pd!,
            stockCrmPP: fc.pp!,
            stockCrmCorte: cutIso,
            stockCrmSource: 'DASH FUNIL COMERCIAL · Estoque atual para o app',
            stockCrmNote:
              fc.note ||
              `Estoque atual para o app${cutIso ? ` (${cutIso.split('-').reverse().join('/')})` : ''}: ${fc.pd} PD + ${fc.pp} PP = ${fc.total}.`,
            apiDiagnosticStock:
              apiDiagnosticStock &&
              (apiDiagnosticStock.total !== fc.total ||
                apiDiagnosticStock.pd !== fc.pd ||
                apiDiagnosticStock.pp !== fc.pp)
                ? apiDiagnosticStock
                : null,
            pdAgeBreakdown: validAgeForPd(fc.pd!),
            sourceCutoffs: directives.sourceCutoffs,
          };
        }

        // 2) DASH BASE DIÁRIA ("estoque_adv_cards", agregação ULTIMO — Grupo/PD/PP)
        const bdAdvCards = getLatestBaseStockAdvCardsSnapshot(tabs.baseDiaria, comp);
        if (bdAdvCards) {
          const sourceLabel = bdAdvCards.fonte
            ? `DASH BASE DIÁRIA · estoque_adv_cards (${bdAdvCards.fonte})`
            : 'DASH BASE DIÁRIA · estoque_adv_cards';
          return {
            consultScheduled: resolvedScheduled,
            consultScheduledSource: resolvedScheduledSource,
            stockCrmSemStandby: bdAdvCards.total,
            stockCrmPD: bdAdvCards.pd,
            stockCrmPP: bdAdvCards.pp,
            stockCrmCorte: bdAdvCards.corte,
            stockCrmSource: sourceLabel,
            stockCrmNote:
              bdAdvCards.note ||
              `Fotografia de ${bdAdvCards.corte.split('-').reverse().join('/')}: ${bdAdvCards.pd} PD + ${bdAdvCards.pp} PP = ${bdAdvCards.total} cartões.`,
            apiDiagnosticStock:
              apiDiagnosticStock &&
              (apiDiagnosticStock.total !== bdAdvCards.total ||
                apiDiagnosticStock.pd !== bdAdvCards.pd ||
                apiDiagnosticStock.pp !== bdAdvCards.pp)
                ? apiDiagnosticStock
                : null,
            pdAgeBreakdown: validAgeForPd(bdAdvCards.pd),
            sourceCutoffs: {
              ...directives.sourceCutoffs,
              crm: bdAdvCards.corte,
            },
          };
        }

        // 3) DASH EXECUTIVO MENSAL current-section directive (ignores "Histórico do corte anterior:")
        if (directives.headlineStock) {
          const h = directives.headlineStock;
          const cutIso = directives.sourceCutoffs.crm || em.corte || null;
          return {
            consultScheduled: resolvedScheduled,
            consultScheduledSource: resolvedScheduledSource,
            stockCrmSemStandby: h.total,
            stockCrmPD: h.pd,
            stockCrmPP: h.pp,
            stockCrmCorte: cutIso,
            stockCrmSource: 'DASH FUNIL COMERCIAL · Estoque atual para o app (consolidado)',
            stockCrmNote: `Cartões em andamento${cutIso ? ` no corte ${cutIso.split('-').reverse().join('/')}` : ''}: ${h.pd} PD + ${h.pp} PP = ${h.total}. Exclui cartões fora de andamento.`,
            apiDiagnosticStock:
              apiDiagnosticStock &&
              (apiDiagnosticStock.total !== h.total ||
                apiDiagnosticStock.pd !== h.pd ||
                apiDiagnosticStock.pp !== h.pp)
                ? apiDiagnosticStock
                : null,
            pdAgeBreakdown: validAgeForPd(h.pd),
            sourceCutoffs: directives.sourceCutoffs,
          };
        }

        // 4) DASH FONTES E REGRAS ("Esteira | Cards em andamento")
        const recount = resolveStockRecountFromFontes(comp, em.corte);
        if (recount) {
          return {
            consultScheduled: resolvedScheduled,
            consultScheduledSource: resolvedScheduledSource,
            stockCrmSemStandby: recount.total,
            stockCrmPD: recount.pd,
            stockCrmPP: recount.pp,
            stockCrmCorte: recount.corte,
            stockCrmSource: recount.fonte,
            stockCrmNote: recount.note,
            apiDiagnosticStock:
              apiDiagnosticStock &&
              (apiDiagnosticStock.total !== recount.total ||
                apiDiagnosticStock.pd !== recount.pd ||
                apiDiagnosticStock.pp !== recount.pp)
                ? apiDiagnosticStock
                : null,
            pdAgeBreakdown: validAgeForPd(recount.pd),
            sourceCutoffs: directives.sourceCutoffs,
          };
        }

        // 5) DASH BASE DIÁRIA reconciled nominal stock ("estoque_familias_nominal", ACUM_MES)
        const bdReconciled = resolveReconciledStockFromBaseDiaria(comp);
        if (bdReconciled) {
          const cutIso = bdReconciled.corte || em.corte || null;
          return {
            consultScheduled: resolvedScheduled,
            consultScheduledSource: resolvedScheduledSource,
            stockCrmSemStandby: bdReconciled.total,
            stockCrmPD: bdReconciled.pd,
            stockCrmPP: bdReconciled.pp,
            stockCrmCorte: cutIso,
            stockCrmSource: bdReconciled.fonte,
            stockCrmNote: bdReconciled.note,
            apiDiagnosticStock:
              apiDiagnosticStock &&
              (apiDiagnosticStock.total !== bdReconciled.total ||
                apiDiagnosticStock.pd !== bdReconciled.pd ||
                apiDiagnosticStock.pp !== bdReconciled.pp)
                ? apiDiagnosticStock
                : null,
            pdAgeBreakdown: validAgeForPd(bdReconciled.pd),
            sourceCutoffs: directives.sourceCutoffs,
          };
        }

        // 5) DASH EXECUTIVO MENSAL col AO ("Estoque famílias conciliado") before raw AP
        if (okNum(em.estoqueFamiliasConciliado)) {
          const reconciledTotal = em.estoqueFamiliasConciliado;
          return {
            consultScheduled: resolvedScheduled,
            consultScheduledSource: resolvedScheduledSource,
            stockCrmSemStandby: reconciledTotal,
            stockCrmPD:
              okNum(em.estoqueCrmPd) && okNum(em.estoqueCrmPp) && em.estoqueCrmPd + em.estoqueCrmPp === reconciledTotal
                ? em.estoqueCrmPd
                : null,
            stockCrmPP:
              okNum(em.estoqueCrmPd) && okNum(em.estoqueCrmPp) && em.estoqueCrmPd + em.estoqueCrmPp === reconciledTotal
                ? em.estoqueCrmPp
                : null,
            stockCrmCorte: em.corte || null,
            stockCrmSource: 'DASH EXECUTIVO MENSAL · Estoque famílias conciliado',
            stockCrmNote: '',
            apiDiagnosticStock:
              apiDiagnosticStock && apiDiagnosticStock.total !== reconciledTotal
                ? apiDiagnosticStock
                : null,
            pdAgeBreakdown: null,
            sourceCutoffs: directives.sourceCutoffs,
          };
        }

        // 6) Raw fallback only when no reconciled source exists
        return {
          consultScheduled: resolvedScheduled,
          consultScheduledSource: resolvedScheduledSource,
          stockCrmSemStandby: em.estoqueCrmSemStandby,
          stockCrmPD: em.estoqueCrmPd,
          stockCrmPP: em.estoqueCrmPp,
          stockCrmCorte: em.corte || null,
          stockCrmSource: 'DASH EXECUTIVO MENSAL',
          stockCrmNote: '',
          apiDiagnosticStock: null,
          pdAgeBreakdown: validAgeForPd(em.estoqueCrmPd),
          sourceCutoffs: directives.sourceCutoffs,
        };
      })(),
      share: em.shareOfSearchPdPct,
      creativePD: em.criativosPd,
      creativePP: em.criativosPp,
      creativePdRawCount,
      creativePdDemoExcludedCount,
      creativePpSnapshotCount,
      creativeAuditStatus,
      creativeAuditNote,
      lpLeads: em.leadsLp,
      lpCards: em.leadsLpComCard,
      lpMql: em.mqlLp,
      lpRdCorte,
      siteVisitsKpi: em.visitasGeraisSiteKpi,
      visitasLpRd: em.visitasLpRd,
      conversoesLpRd: em.conversoesLpRd,
      sessoesLpGa4: em.sessoesLpGa4,
      gaLP: em.sessoesGa4Lp,
      adNew:
        okNum(em.novosIdsAnunciosPdProxy) || okNum(em.novosIdsAnunciosPpProxy)
          ? [em.novosIdsAnunciosPdProxy ?? 0, em.novosIdsAnunciosPpProxy ?? 0]
          : null,
      serviceN: em.atendimentosMes,
      tmeMonth: em.tmeMes,
      tmaMonth: em.tmaMes,
      service4:
        okNum(em.atendimentos4Semanas) && em.inicio4SemAtend && em.fim4SemAtend
          ? [
              em.atendimentos4Semanas,
              em.tme4Semanas ?? 0,
              em.tma4Semanas ?? 0,
              em.inicio4SemAtend,
              em.fim4SemAtend,
            ]
          : null,
      rolling4:
        okNum(em.captura4Semanas) && okNum(em.cards4Semanas)
          ? {
              capture: em.captura4Semanas,
              cards: em.cards4Semanas,
              cac: em.cacMovel4Semanas ?? divStrict(em.captura4Semanas, em.cards4Semanas),
              start: em.inicioJanelaCac,
              end: em.fimJanelaCac,
              source: em.fonteCacMovel || 'KPI operacional — 4 semanas completas',
            }
          : null,
      acqSample: {
        advN: em.amostraAdvClinica,
        advMean: em.mediaAdvClinicaDias,
        docN: em.amostraDocClinica,
        docMean: em.mediaDocClinicaDias,
      },
      mqlProjection: em.projecaoMql,
      mqlProjectionCorte,
      mqlProjectionUnverified,
      mqlProjectionNote,
      investOfficial,
      observacoes: em.observacoes,
    };
  });

  // Build weekly series enriched from DASH BASE DIÁRIA ('INTERVALO' + 'DIF_INTERVALO')
  const bdByTipo = tabs.baseDiariaByTipo;
  const sortedWeeks = tabs.execSemanal
    .slice()
    .sort((a, b) => a.semanaInicio.localeCompare(b.semanaInicio));

  const readBaseIntervalWithPartialFallback = (
    start: string,
    end: string,
    indicador: string
  ): BaseDiariaRow[] => {
    const exact = getBaseIntervalRows(bdByTipo, start, end, indicador);
    if (exact.length > 0) return exact;
    const pool = [
      ...(bdByTipo['INTERVALO'] || []),
      ...(bdByTipo['DIF_INTERVALO'] || []),
    ];
    const normInd = normalizeHeader(indicador);
    const partial = pool.filter(
      (r) =>
        r.inicioPeriodo === start &&
        !!r.fimPeriodo &&
        r.fimPeriodo <= end &&
        normalizeHeader(r.indicador) === normInd
    );
    if (!partial.length) return [];
    let bestEnd = partial[0].fimPeriodo!;
    for (const r of partial) {
      if (r.fimPeriodo! > bestEnd) bestEnd = r.fimPeriodo!;
    }
    return getBaseIntervalRows(bdByTipo, start, bestEnd, indicador);
  };

  const weeks: ExecWeek[] = sortedWeeks.map((es) => {
    const start = es.semanaInicio;
    const calEnd = addDaysIso(start, 6);
    const end = calEnd > cut ? cut : calEnd;

    // Weekly official media split from INTERVALO / DIF_INTERVALO (e.g. 2026-11-23..2026-11-29)
    let capPD = getBaseIntervalValue(bdByTipo, start, end, 'captura_kpi', 'PD');
    let capPP = getBaseIntervalValue(bdByTipo, start, end, 'captura_kpi', 'PP');
    let nonCapPD = getBaseIntervalValue(bdByTipo, start, end, 'sem_captura_kpi', 'PD');
    let nonCapPP = getBaseIntervalValue(bdByTipo, start, end, 'sem_captura_kpi', 'PP');

    let hasOfficialSplit =
      okNum(capPD) || okNum(capPP) || okNum(nonCapPD) || okNum(nonCapPP);

    // Reconciled fallback: if INTERVALO split rows are absent, check PERFORMANCE E INBOUND MARKETING
    // (Monday-weekend rule start+1..start+7 or calendar start..start+6) strictly against es.capturaKpi (± R$ 0.05)
    let officialMediaSource = hasOfficialSplit ? 'Metas de KPIs, Performance e Inbound' : '';
    if (!hasOfficialSplit && okNum(es.capturaKpi) && perfRows.length > 0) {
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
        const r2 = (n: number) => Math.round(n * 100) / 100;
        const sumPerf = (fromIso: string, toIso: string) => {
          let sPd = 0;
          let sPp = 0;
          let sPdSem = 0;
          let sPpSem = 0;
          let any = false;
          for (const r of perfRows) {
            if (!r.dateStr || r.dateStr < fromIso || r.dateStr > toIso) continue;
            const vPd = pdKey ? parsePtBrNumber(r.rawCells[pdKey], false) : null;
            const vPp = ppKey ? parsePtBrNumber(r.rawCells[ppKey], false) : null;
            const vPdS = pdSemKey ? parsePtBrNumber(r.rawCells[pdSemKey], false) : null;
            const vPpS = ppSemKey ? parsePtBrNumber(r.rawCells[ppSemKey], false) : null;
            if (okNum(vPd)) { sPd += vPd; any = true; }
            if (okNum(vPp)) { sPp += vPp; any = true; }
            if (okNum(vPdS)) { sPdSem += vPdS; any = true; }
            if (okNum(vPpS)) { sPpSem += vPpS; any = true; }
          }
          return any
            ? { capPD: r2(sPd), capPP: r2(sPp), nonCapPD: r2(sPdSem), nonCapPP: r2(sPpSem) }
            : null;
        };
        const shifted = sumPerf(addDaysIso(start, 1), addDaysIso(start, 7));
        const cal = sumPerf(start, addDaysIso(start, 6));
        const matched =
          shifted && Math.abs(shifted.capPD + shifted.capPP - es.capturaKpi!) <= 0.05
            ? shifted
            : cal && Math.abs(cal.capPD + cal.capPP - es.capturaKpi!) <= 0.05
              ? cal
              : null;
        if (matched) {
          capPD = matched.capPD;
          capPP = matched.capPP;
          nonCapPD = matched.nonCapPD;
          nonCapPP = matched.nonCapPP;
          hasOfficialSplit = true;
          officialMediaSource = 'Metas de KPIs, Performance e Inbound (conciliado pela captura semanal)';
        }
      }
    }

    // Weekly LP RD visits & conversion events from INTERVALO / DIF_INTERVALO
    const matchLpBaseRow = (rows: BaseDiariaRow[], lp: (typeof EXEC_LP_ORDER)[number]) =>
      rows.find(
        (r) =>
          r.detalhe.includes(lp.rdId) ||
          normalizeHeader(r.detalhe).includes(normalizeHeader(lp.name)) ||
          normalizeHeader(r.detalhe).includes(normalizeHeader(lp.chavePagina))
      );

    const lpVisRows = readBaseIntervalWithPartialFallback(start, end, 'lp_visitas_rd');
    const lpConvRows = readBaseIntervalWithPartialFallback(start, end, 'lp_conversoes_rd');
    let lpRDWeek: [number | null, number | null][] | null = null;
    if (lpVisRows.length > 0 || lpConvRows.length > 0) {
      lpRDWeek = EXEC_LP_ORDER.map((lp) => {
        const vRow = matchLpBaseRow(lpVisRows, lp);
        const cRow = matchLpBaseRow(lpConvRows, lp);
        return [
          okNum(vRow?.valor) ? vRow!.valor! : null,
          okNum(cRow?.valor) ? cRow!.valor! : null,
        ];
      });
    }

    // Weekly LP CRM funnel from INTERVALO / DIF_INTERVALO (never mixing DIA_EVENTO or ACUM_MES)
    const lpLeadsRows = readBaseIntervalWithPartialFallback(start, end, 'lp_leads_unicos');
    const lpCardRows = readBaseIntervalWithPartialFallback(start, end, 'lp_com_card_crm');
    const lpMqlRows = readBaseIntervalWithPartialFallback(start, end, 'lp_mql');
    let lpFunnelWeek: [number | null, number | null, number | null][] | null = null;
    if (lpLeadsRows.length > 0 || lpCardRows.length > 0 || lpMqlRows.length > 0) {
      const mapped = EXEC_LP_ORDER.map((lp): [number | null, number | null, number | null] => {
        const lRow = matchLpBaseRow(lpLeadsRows, lp);
        const cRow = matchLpBaseRow(lpCardRows, lp);
        const mRow = matchLpBaseRow(lpMqlRows, lp);
        return [
          okNum(lRow?.valor) ? lRow!.valor! : null,
          okNum(cRow?.valor) ? cRow!.valor! : null,
          okNum(mRow?.valor) ? mRow!.valor! : null,
        ];
      });
      if (mapped.some((triple) => triple.some((v) => okNum(v)))) {
        lpFunnelWeek = mapped;
      }
    }

    // Weekly GA4 LP sessions: prefer DASH EXECUTIVO SEMANAL, fallback to INTERVALO / DIF_INTERVALO lp_sessoes_ga4
    let gaLP: [number, number, number, number, number] | null = es.sessoesGa4Lp;
    if (!gaLP) {
      const gaRows = readBaseIntervalWithPartialFallback(start, end, 'lp_sessoes_ga4');
      if (gaRows.length > 0) {
        const vals = EXEC_LP_ORDER.map((lp) => {
          const gRow = gaRows.find(
            (r) =>
              r.detalhe.includes(lp.rdId) ||
              normalizeHeader(r.detalhe).includes(normalizeHeader(lp.name))
          );
          return okNum(gRow?.valor) ? gRow!.valor! : null;
        });
        if (vals.some((v) => okNum(v))) {
          gaLP = [
            vals[0] ?? 0,
            vals[1] ?? 0,
            vals[2] ?? 0,
            vals[3] ?? 0,
            vals[4] ?? 0,
          ];
        }
      }
    }

    // Weekly RD Conversas fallback from INTERVALO / DIF_INTERVALO when absent on weekly sheet
    const readWeeklyRdMetric = (indicador: string): number | null => {
      const rows = readBaseIntervalWithPartialFallback(start, end, indicador).filter(
        (r) => !normalizeHeader(r.detalhe).startsWith('4_semanas')
      );
      const exact = rows.find((r) => normalizeHeader(r.detalhe) === normalizeHeader(`semana_${start}`));
      const picked = exact || rows[0];
      return okNum(picked?.valor) ? picked!.valor! : null;
    };
    const serviceN = okNum(es.atendimentos) ? es.atendimentos : readWeeklyRdMetric('rd_atendimentos');
    const tme = okNum(es.tme) ? es.tme : readWeeklyRdMetric('rd_tme');
    const tma = okNum(es.tma) ? es.tma : readWeeklyRdMetric('rd_tma');

    // Rolling 4-week backup: DASH EXECUTIVO SEMANAL or INTERVALO 28-day window ending at end
    let rollTagged: [number, number] | null =
      okNum(es.capturaMovelBackup) && okNum(es.cardsMoveisBackup)
        ? ([es.capturaMovelBackup, es.cardsMoveisBackup] as [number, number])
        : null;
    if (!rollTagged) {
      const rollStart = addDaysIso(calEnd, -27);
      const cap4 = getBaseIntervalValue(bdByTipo, rollStart, calEnd, 'captura_movel_4_semanas');
      const cards4 = getBaseIntervalValue(bdByTipo, rollStart, calEnd, 'cards_movel_4_semanas');
      if (okNum(cap4) && okNum(cards4)) {
        rollTagged = [cap4, cards4];
      }
    }

    const hasMediaBackup =
      okNum(es.metaAdsPdBackup) ||
      okNum(es.googleAdsPdBackup) ||
      okNum(es.metaAdsPpBackup) ||
      okNum(es.googleAdsPpBackup);

    return {
      week: start,
      weekEndCal: calEnd,
      corte: es.corteDisponivel,
      completeCommercial: es.comercialCompleto,
      bulkCommercial: es.cargaAcumuladaInicial,
      mql: es.mqlOperacional,
      meet: es.reunioesTotal,
      meetPD: es.reunioesPd,
      meetPP: es.reunioesPp,
      card: es.cardsTotal,
      cardPD: es.cardsPd,
      cardPP: es.cardsPp,
      capture: es.capturaKpi,
      captureTagged: es.capturaTagBackup,
      mediaBackup: hasMediaBackup
        ? [es.metaAdsPdBackup, es.googleAdsPdBackup, es.metaAdsPpBackup, es.googleAdsPpBackup]
        : null,
      officialWeeklyMedia: hasOfficialSplit
        ? [capPD ?? 0, capPP ?? 0, nonCapPD ?? 0, nonCapPP ?? 0]
        : null,
      officialWeeklyMediaSource: officialMediaSource,
      inPD: es.entradasAdvPd,
      inPP: es.entradasAdvPp,
      wonPD: es.ganhosAdvPd,
      wonPP: es.ganhosAdvPp,
      lostPD: es.perdasAdvPd,
      lostPP: es.perdasAdvPp,
      quitPD: es.desistenciasPd,
      quitPP: es.desistenciasPp,
      newPD: es.novosClinicosPd,
      returnPD: es.retornosClinicosPd,
      quitLiminar: es.desistenciasLiminarPd,
      serviceN,
      tme,
      tma,
      creativeDeliveryPD: es.criativosPdPrimeiraVeic,
      adNew:
        okNum(es.novosIdsAnunciosPdProxy) || okNum(es.novosIdsAnunciosPpProxy)
          ? [es.novosIdsAnunciosPdProxy ?? 0, es.novosIdsAnunciosPpProxy ?? 0]
          : null,
      siteVisitsKpi: es.visitasSiteKpi,
      gaLP,
      lpRDWeek,
      lpFunnelWeek,
      rollingTagged: rollTagged,
      sourceNote: es.observacoes,
    };
  });

  // LPs and lpMonthly from DASH EXECUTIVO LPS (preserve null for absent cells; never turn missing into 0)
  const lpMonthly: Record<string, [number | null, number | null, number | null][]> = {};
  const lpRdByLpAndMonth: Record<string, Record<string, [number | null, number | null]>> = {};
  const lpGaByLpAndMonth: Record<string, Record<string, number | null>> = {};
  for (const lp of EXEC_LP_ORDER) {
    lpRdByLpAndMonth[lp.name] = {};
    lpGaByLpAndMonth[lp.name] = {};
  }

  const allCompKeys = Array.from(
    new Set([
      ...months.map((m) => m.month),
      ...tabs.execLps.map((r) => (r.competencia === 'SEM MÊS' ? 'undated' : r.competencia)),
    ])
  );
  for (const key of allCompKeys) {
    lpMonthly[key] = EXEC_LP_ORDER.map(() => [null, null, null]);
  }

  for (const row of tabs.execLps) {
    const key = row.competencia === 'SEM MÊS' ? 'undated' : row.competencia;
    const lpIdx = EXEC_LP_ORDER.findIndex(
      (lp) => normalizeHeader(lp.name) === normalizeHeader(row.landingPage)
    );
    if (lpIdx < 0) continue;
    if (!lpMonthly[key]) lpMonthly[key] = EXEC_LP_ORDER.map(() => [null, null, null]);
    lpMonthly[key][lpIdx] = [row.leadsUnicos, row.leadsComCard, row.mql];
    if (key !== 'undated' && (okNum(row.visitasRd) || okNum(row.conversoesRd))) {
      lpRdByLpAndMonth[EXEC_LP_ORDER[lpIdx].name][key] = [
        row.visitasRd,
        row.conversoesRd,
      ];
    }
    if (key !== 'undated' && okNum(row.sessoesGa4)) {
      lpGaByLpAndMonth[EXEC_LP_ORDER[lpIdx].name][key] = row.sessoesGa4;
    }
  }

  const lps: ExecLpSummary[] = EXEC_LP_ORDER.map((lp, idx) => {
    const keys = Object.keys(lpMonthly);
    return {
      name: lp.name,
      unit: lp.unit,
      annual: [
        sumPartial(keys.map((k) => lpMonthly[k][idx]?.[0])),
        sumPartial(keys.map((k) => lpMonthly[k][idx]?.[1])),
        sumPartial(keys.map((k) => lpMonthly[k][idx]?.[2])),
      ],
      rdByMonth: lpRdByLpAndMonth[lp.name] || {},
      gaByMonth: lpGaByLpAndMonth[lp.name] || {},
    };
  });

  // Campaigns from DASH BASE DIÁRIA ACUM_MES (strictly deduplicated by latest snapshot <= cut)
  const campaignsByMonth: Record<string, ExecCampaignRow[]> = {};
  const campCompetences = Array.from(
    new Set(
      (bdByTipo['ACUM_MES'] || [])
        .filter((r) => normalizeHeader(r.indicador) === 'investimento_campanha_plataforma' && r.competencia)
        .map((r) => r.competencia)
    )
  ).sort();
  for (const comp of campCompetences) {
    const invCampRows = getBaseAcumMesRows(bdByTipo, comp, 'investimento_campanha_plataforma', cut);
    const convCampRows = getBaseAcumMesRows(bdByTipo, comp, 'conversoes_campanha_plataforma', cut);
    for (const r of invCampRows) {
      if (!r.competencia || !okNum(r.valor)) continue;
      const parts = r.detalhe.split('/').map((s) => s.trim());
      const platform = parts.length > 1 ? parts[0] : 'Plataforma';
      const campaign = parts.length > 1 ? parts.slice(1).join(' / ') : r.detalhe;
      const convMatch = convCampRows.find(
        (c) =>
          c.competencia === r.competencia &&
          normalizeHeader(c.unidade) === normalizeHeader(r.unidade) &&
          normalizeHeader(c.detalhe) === normalizeHeader(r.detalhe)
      );
      if (!campaignsByMonth[r.competencia]) campaignsByMonth[r.competencia] = [];
      campaignsByMonth[r.competencia].push({
        competencia: r.competencia,
        unit: r.unidade || 'PD',
        platform,
        campaign,
        invest: r.valor,
        conversions: convMatch?.valor ?? null,
      });
    }
  }

  // Targets & coverage from DASH FONTES E REGRAS + kpiConfig
  const fr = tabs.fontesERegras;
  const kpiBudget = getGoalForMonth(17, latestComp)?.value ?? 100000;
  const kpiMql = getGoalForMonth(9, latestComp)?.value ?? 145;
  const kpiMeet = getGoalForMonth(13, latestComp)?.value ?? 48;
  const kpiCard = getGoalForMonth(15, latestComp)?.value ?? 20;
  const kpiCac = getGoalForMonth(8, latestComp)?.value ?? 1155;
  const kpiQual = getGoalForMonth(10, latestComp)?.value ?? 0.7;

  const targets = {
    budget: getFontesTarget(fr, 'budget', kpiBudget),
    mql: getFontesTarget(fr, 'mql', kpiMql),
    meet: getFontesTarget(fr, 'meet', kpiMeet),
    card: getFontesTarget(fr, 'card', kpiCard),
    cac: getFontesTarget(fr, 'cac', kpiCac),
    qual: getFontesTarget(fr, 'qual', kpiQual),
  };

  const findCov = (key: string) =>
    fr.find(
      (r) =>
        normalizeHeader(r.categoria) === 'cobertura' &&
        normalizeHeader(r.chave) === normalizeHeader(key)
    );
  const ga4Nov = fr.find(
    (r) =>
      normalizeHeader(r.categoria).includes('cobertura') &&
      normalizeHeader(r.chave).includes('ga4') &&
      normalizeHeader(r.chave).includes('lp')
  );

  const maxIsoDate = (candidates: (string | null | undefined)[]): string => {
    let best = '';
    for (const c of candidates) {
      if (isIsoDate(c) && (!best || c > best)) best = c;
    }
    return best;
  };

  // Automatic per-source cutoffs derived dynamically from spreadsheet records (fallback to DASH FONTES E REGRAS)
  const gaCut = maxIsoDate([
    findCov('gaCut')?.valorTexto,
    findCov('gaCut')?.competenciaOuCorte,
    ...tabs.baseDiaria
      .filter((r) => {
        const ind = normalizeHeader(r.indicador);
        return ind === 'lp_sessoes_ga4' || ind.startsWith('ga4_');
      })
      .flatMap((r) => [r.corteFonte, r.fimPeriodo]),
    ...tabs.execLps.filter((r) => okNum(r.sessoesGa4)).map((r) => r.corte),
    ...sortedExecMensal
      .filter((r) => okNum(r.sessoesLpGa4) || r.sessoesGa4Lp !== null)
      .map((r) => r.corte),
    ...weeks.filter((w) => w.gaLP !== null).map((w) => w.corte || (w.weekEndCal <= cut ? w.weekEndCal : cut)),
  ]);

  const mediaCut = maxIsoDate([
    findCov('mediaCut')?.valorTexto,
    findCov('mediaCut')?.competenciaOuCorte,
    ...tabs.baseDiaria
      .filter((r) => {
        const ind = normalizeHeader(r.indicador);
        return [
          'investimento_kpi',
          'captura_kpi',
          'investimento_plataforma',
          'captura_plataforma',
          'captura_movel_4_semanas',
        ].includes(ind);
      })
      .map((r) => r.corteFonte),
    ...sortedExecMensal
      .filter((r) => okNum(r.investimentoKpi) || okNum(r.capturaOperacional))
      .flatMap((r) => [r.corteKpiAtual, r.corte]),
    ...weeks
      .filter((w) => okNum(w.capture) || okNum(w.captureTagged))
      .map((w) => w.corte),
  ]);

  const clinicalCut = maxIsoDate([
    findCov('clinicalCut')?.valorTexto,
    findCov('clinicalCut')?.competenciaOuCorte,
    ...tabs.baseDiaria
      .filter((r) => {
        const ind = normalizeHeader(r.indicador);
        return ind === 'pacientes_ativos_grade' || ind === 'saidas_clinicas_pd';
      })
      .flatMap((r) => [r.corteFonte, r.fimPeriodo]),
    ...tabs.aquisicaoClinica.flatMap((r) => [r.corteClinico, r.dataInicioClinico]),
  ]);

  const latestMonthlyGa4 = sortedExecMensal
    .slice()
    .reverse()
    .find((r) => okNum(r.sessoesLpGa4));

  const conciliations = fr
    .filter((r) => {
      const cat = normalizeHeader(r.categoria);
      return (
        [
          'conciliacao',
          'cobertura',
          'cobertura complementar',
          'snapshot atual',
          'snapshot executivo v6',
          'regra ga4',
          'fechamento novembro',
        ].includes(cat) ||
        cat.startsWith('atualizacao') ||
        cat.startsWith('fechamento')
      );
    })
    .map((r) => ({
      category: r.categoria,
      key: r.chave,
      cut: r.competenciaOuCorte,
      value: r.valorNumerico,
      detail: r.observacoes || r.valorTexto,
    }))
    .sort((a, b) => {
      const da = isIsoDate(a.cut) ? a.cut : '';
      const db = isIsoDate(b.cut) ? b.cut : '';
      if (da !== db) return db.localeCompare(da);
      return 0;
    });

  const ppAdsByMonth: Record<string, MetaPpRow[]> = {};
  const ppComps = Array.from(
    new Set([
      ...months.map((m) => m.month),
      ...tabs.metaPpLatest.anuncios.map((a) => a.competencia),
    ])
  );
  for (const comp of ppComps) {
    const adsForComp = getMetaPpAdsForCompetence(tabs.metaPpLatest.anuncios, comp);
    if (adsForComp.length > 0) ppAdsByMonth[comp] = adsForComp;
  }

  const urlCatalog = buildUrlCatalog(tabs.execLps, tabs.ga4Paginas, tabs.fontesERegras);
  const recruitment = extractExecRecruitmentData(bdByTipo, cut);

  const legalAcqCards: LegalAcqCardItem[] = getBaseDiaEventoRows(
    bdByTipo,
    'aquisicao_mql_adv_proxy_card_dias',
    undefined,
    undefined,
    cut
  )
    .map((r) => {
      const unitUpper = (r.unidade || '').trim().toUpperCase();
      const cardUnit: 'PD' | 'PP' = unitUpper === 'PP' ? 'PP' : 'PD';
      const isAmbiguous =
        normalizeHeader(r.status).includes('ambiguo') || !okNum(r.valor);
      return {
        unit: cardUnit,
        detalhe: r.detalhe || 'Card CRM',
        sdrCreatedIso: (r.inicioPeriodo || '').slice(0, 10),
        advEntryIso: (r.fimPeriodo || r.dataReferencia || '').slice(0, 10),
        days: okNum(r.valor) ? r.valor : null,
        status: r.status || 'PROXY_VINCULADO',
        isAmbiguous,
      };
    })
    .filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.advEntryIso))
    .sort((a, b) => b.advEntryIso.localeCompare(a.advEntryIso));

  return {
    cut,
    todaySaoPaulo: todaySP,
    months,
    weeks,
    lps,
    lpMonthly,
    targets,
    brands: getShareBrands(fr),
    fontesERegras: fr,
    ppAds: ppAdsByMonth[latestComp] || [],
    ppAdsByMonth,
    campaignsByMonth,
    recruitment,
    sources: getFontesLinks(fr),
    coverage: {
      gaCut,
      mediaCut,
      stockOpeningJan: findCov('stockOpeningJan')?.valorNumerico ?? 180,
      clinicalCut,
      lpMonthlyNote: findCov('lpMonthly')?.valorTexto || '',
      ga4FiveLpsSessionTotal:
        latestMonthlyGa4?.sessoesLpGa4 ?? ga4Nov?.valorNumerico ?? null,
      ga4FiveLpsCutoff:
        latestMonthlyGa4?.corte ?? ga4Nov?.competenciaOuCorte ?? (gaCut || null),
      conciliations,
    },
    acqDaily: tabs.aquisicaoClinica,
    baseDiariaByTipo: bdByTipo,
    legalAcqCards,
    hasBaseDiaria: tabs.hasBaseDiaria,
    urlCatalog,
    ga4Paginas: tabs.ga4Paginas,
    hasGa4Pages: tabs.hasGa4Pages,
    metaCriativos: tabs.metaCriativos || [],
    hasMetaCriativos: Boolean(tabs.hasMetaCriativos && (tabs.metaCriativos || []).length > 0),
  };
}

export interface MetaResultByIndicator {
  indicador: string;
  totalResultados: number;
  linhasComResultado: number;
  totalInvestimento: number;
  totalImpressoes: number;
}

export interface MetaCreativesSummary {
  totalRows: number;
  pdRawRows: number;
  pdDistinctAdIds: number;
  pdDistinctCreativeIds: number;
  pdMissingCreativeIdRows: number;
  pdDemoExcludedRows: MetaCriativoRow[];
  /** Count excluding ONLY explicitly evidenced demonstrativo rows; never guesses */
  pdEffectiveCount: number;
  kpiPdCount: number | null;
  validationStatus: 'validated' | 'pending_reconciliation' | 'no_pd_records' | 'tab_not_exported';
  reconciliationMessage: string;
  ppRows: number;
  resultsByIndicator: MetaResultByIndicator[];
}

/**
 * Computes strictly separated counts and indicator-grouped results for Meta Ads creatives:
 * - Ad ID and Creative ID are tracked separately.
 * - Distinct PD creatives are counted by distinct idCriativo (with fallback warning if missing).
 * - Only records with explicit row-level demonstrativo evidence are excluded.
 *   If KPI count differs (e.g. 11 vs 12) and no row has explicit evidence, keeps 12 and marks
 *   validationStatus = 'pending_reconciliation'.
 * - Results are NEVER summed across different indicador_resultados values.
 * - PP rows are NEVER merged by name.
 */
export function summarizeMetaCreatives(
  rows: MetaCriativoRow[],
  kpiPdCount: number | null,
  options?: { tabNotExported?: boolean; loadError?: string | null }
): MetaCreativesSummary {
  const pdRows = rows.filter((r) => r.marca === 'PD');
  const ppRows = rows.filter((r) => r.marca === 'PP');

  const pdAdIds = new Set<string>();
  const pdCreativeIdsAll = new Set<string>();
  const pdCreativeIdsNonDemo = new Set<string>();
  let pdMissingCreativeIdRows = 0;
  const pdDemoExcludedRows: MetaCriativoRow[] = [];

  for (const r of pdRows) {
    if (r.idAnuncio) pdAdIds.add(r.idAnuncio);
    if (r.idCriativo) {
      pdCreativeIdsAll.add(r.idCriativo);
      if (!r.isDemonstrativo) pdCreativeIdsNonDemo.add(r.idCriativo);
    } else {
      pdMissingCreativeIdRows++;
    }
    if (r.isDemonstrativo) {
      pdDemoExcludedRows.push(r);
    }
  }

  const pdDistinctCreativeIds = pdCreativeIdsAll.size;
  const pdNonDemoCreativeCount =
    pdCreativeIdsAll.size > 0
      ? pdCreativeIdsNonDemo.size
      : Math.max(0, pdRows.length - pdDemoExcludedRows.length);

  // If no row has explicit demonstrativo evidence, keep the FULL count (never guess!)
  const pdEffectiveCount =
    pdDemoExcludedRows.length > 0
      ? pdNonDemoCreativeCount
      : pdDistinctCreativeIds > 0
        ? pdDistinctCreativeIds
        : pdRows.length;

  let validationStatus: MetaCreativesSummary['validationStatus'] = 'validated';
  let reconciliationMessage = '';

  if (pdRows.length === 0) {
    if (options?.tabNotExported) {
      validationStatus = 'tab_not_exported';
      reconciliationMessage = options?.loadError
        ? `Erro ao carregar dados do Apps Script: ${options.loadError}. A aba HUB META CRIATIVOS não foi recebida; isso não significa ausência de registros de PD nem falta de conexão com o Meta Ads.`
        : 'A aba HUB META CRIATIVOS ainda não veio na resposta atual de view=all do Apps Script. Isso não significa ausência de registros de PD nem falta de conexão com o Meta Ads — os registros de PD serão exibidos assim que o Apps Script incluir essa aba.';
    } else {
      validationStatus = 'no_pd_records';
      reconciliationMessage =
        'Nenhum registro individual de PD encontrado para os filtros/período selecionados.';
    }
  } else if (okNum(kpiPdCount) && pdEffectiveCount !== kpiPdCount) {
    validationStatus = 'pending_reconciliation';
    if (pdDemoExcludedRows.length === 0) {
      reconciliationMessage = `Pendência de conciliação: a fonte exibe ${pdEffectiveCount} ${
        pdDistinctCreativeIds > 0 ? 'IDs de criativo distintos' : 'registros'
      } de PD (${pdRows.length} registros brutos), mas o KPI registrado indica ${kpiPdCount}. Nenhum registro possui evidência explícita de ser o anúncio demonstrativo; a contagem foi mantida em ${pdEffectiveCount} e o detalhamento não está validado.`;
    } else {
      reconciliationMessage = `Pendência de conciliação: após excluir ${pdDemoExcludedRows.length} registro(s) com evidência explícita de demonstrativo, restam ${pdEffectiveCount} criativos distintos de PD, divergindo do KPI registrado (${kpiPdCount}).`;
    }
  } else if (pdDemoExcludedRows.length > 0) {
    validationStatus = 'validated';
    reconciliationMessage = `Conciliado com evidência: ${pdDemoExcludedRows.length} registro(s) demonstrativo(s) identificado(s) na própria fonte e excluído(s) da contagem (${pdEffectiveCount} criativos distintos de PD).`;
  } else if (pdMissingCreativeIdRows > 0) {
    validationStatus = 'pending_reconciliation';
    reconciliationMessage = `Atenção: ${pdMissingCreativeIdRows} registro(s) de PD sem ID do criativo informado; a contagem distinta por ID de criativo pode estar incompleta.`;
  }

  // Strictly group results by indicador_resultados — NEVER sum across different indicators!
  const indMap = new Map<string, MetaResultByIndicator>();
  for (const r of rows) {
    const indKey = (r.indicadorResultados || '').trim() || 'Sem indicador informado';
    let bucket = indMap.get(indKey);
    if (!bucket) {
      bucket = {
        indicador: indKey,
        totalResultados: 0,
        linhasComResultado: 0,
        totalInvestimento: 0,
        totalImpressoes: 0,
      };
      indMap.set(indKey, bucket);
    }
    if (okNum(r.resultados)) {
      bucket.totalResultados += r.resultados;
      bucket.linhasComResultado++;
    }
    if (okNum(r.investimento)) bucket.totalInvestimento += r.investimento;
    if (okNum(r.impressoes)) bucket.totalImpressoes += r.impressoes;
  }

  return {
    totalRows: rows.length,
    pdRawRows: pdRows.length,
    pdDistinctAdIds: pdAdIds.size,
    pdDistinctCreativeIds,
    pdMissingCreativeIdRows,
    pdDemoExcludedRows,
    pdEffectiveCount,
    kpiPdCount,
    validationStatus,
    reconciliationMessage,
    ppRows: ppRows.length,
    resultsByIndicator: Array.from(indMap.values()).sort((a, b) =>
      a.indicador.localeCompare(b.indicador)
    ),
  };
}

/**
 * Fallback mapper when HUB META CRIATIVOS is not yet exported by the Apps Script:
 * surfaces the real manual PP CSV rows already published in DASH META PP without
 * inventing IDs, copy, media, or PD records, and NEVER deduplicating PP rows by name.
 */
export function buildFallbackPpMetaCriativos(
  ppAds: MetaPpRow[],
  competence: string
): MetaCriativoRow[] {
  return ppAds.map((a, idx) => {
    const looksLikeCampaignOnly =
      Boolean(a.conjuntoAnuncios) && /^\[PP\]/i.test((a.nome || '').trim());
    return {
      marca: 'PP',
      conta: a.unidade || 'PP',
      idAnuncio: '',
      idCriativo: '',
      nomeAnuncio: looksLikeCampaignOnly ? '' : a.nome || '',
      nomeCriativo: '',
      tipoCriativo: '',
      status: a.status || '',
      campanha: looksLikeCampaignOnly ? a.nome || '' : '',
      conjuntoAnuncios: a.conjuntoAnuncios || '',
      dataCriacao: '',
      ultimaEdicao: a.ultimaEdicao || '',
      textoPrincipal: '',
      titulo: '',
      cta: '',
      urlDestino: '',
      urlMiniatura: '',
      idVideo: '',
      investimento: okNum(a.investimento) ? a.investimento : null,
      impressoes: a.impressoes,
      alcance: a.alcance,
      cliques: null,
      ctr: null,
      leads: null,
      resultados: a.resultados,
      indicadorResultados: a.tipoResultado || '',
      custoPorResultado:
        okNum(a.investimento) && okNum(a.resultados) && a.resultados > 0
          ? a.investimento / a.resultados
          : null,
      configuracaoAtribuicao: '',
      classificacaoQualidade: '',
      classificacaoEngajamento: '',
      classificacaoConversao: '',
      competencia: a.competencia || competence,
      inicioPeriodo: a.inicioRelatorio || '',
      fimPeriodo: a.fimRelatorio || '',
      periodo:
        a.inicioRelatorio && a.fimRelatorio
          ? `${a.inicioRelatorio} a ${a.fimRelatorio}`
          : a.fimRelatorio || a.competencia || competence,
      fonte: a.fonte ? `Manual (CSV) · ${a.fonte}` : 'Manual (CSV) · DASH META PP',
      dataExtracao: a.fimRelatorio || '',
      observacoes: [
        a.objetivo && a.objetivo !== a.conjuntoAnuncios ? `Classificação: ${a.objetivo}` : '',
        looksLikeCampaignOnly
          ? 'DASH META PP registra apenas o nome da campanha ("[PP] …"); nome individual do anúncio e status de veiculação serão lidos diretamente de HUB META CRIATIVOS.'
          : '',
        a.observacoes || '',
      ]
        .filter(Boolean)
        .join(' | '),
      registroOrigem: `${a.fonte || 'DASH_META_PP'}#L${idx + 1}`,
      isDemonstrativo: false,
      demonstrativoEvidence: '',
      isManualSource: true,
      rowIndex: idx,
    };
  });
}

// ---------- Computation helpers matching V12 exactly ----------

export function getExecSelectedMonths(
  dataset: ExecDataset,
  view: ExecViewMode,
  month: string,
  from: string,
  to: string
): ExecMonth[] {
  const ms = dataset.months;
  if (!ms.length) return [];
  if (view === 'ytd') {
    const filtered = ms.filter((m) => m.month <= month);
    return filtered.length ? filtered : [ms[ms.length - 1]];
  }
  if (view === 'range') {
    const filtered = ms.filter((m) => m.month >= from && m.month <= to);
    return filtered.length ? filtered : [ms[ms.length - 1]];
  }
  const exact = ms.filter((m) => m.month === month);
  return exact.length ? exact : [ms[ms.length - 1]];
}

export function getExecMonthEnd(dataset: ExecDataset, m: string): string {
  const found = dataset.months.find((x) => x.month === m);
  if (found?.isPartial && found.corte) return found.corte;
  if (m === dataset.cut.slice(0, 7)) return dataset.cut;
  return monthLastCalendarDay(m);
}

export function getExecWeeksForMonth(dataset: ExecDataset, month: string): ExecWeek[] {
  const lo = `${month}-01`;
  const last = getExecMonthEnd(dataset, month);
  return dataset.weeks.filter((w) => w.week <= last && addDaysIso(w.week, 6) >= lo);
}

export function getExecWeeksBelongingToMonth(dataset: ExecDataset, month: string): ExecWeek[] {
  const last = getExecMonthEnd(dataset, month);
  const cutMonth = dataset.cut.slice(0, 7);
  return dataset.weeks.filter((w) => {
    if (w.bulkCommercial) return false;
    const wkEnd = addDaysIso(w.week, 6);
    const wkEndMonth = wkEnd.slice(0, 7);
    if (doesWeekBelongToMonth(w.week, month) && wkEnd <= last) return true;
    const lo = `${month}-01`;
    return (
      w.week >= lo &&
      w.week <= last &&
      wkEnd > last &&
      (wkEndMonth === month || wkEndMonth > cutMonth)
    );
  });
}

export interface ExecExpectedWeekRange {
  weekStartStr: string;
  weekEndStr: string;
  shortLabel: string;
  periodLabel: string;
  previousWeekShortLabel: string | null;
  currentWeekShortLabel: string;
  isAvailableInDataset: boolean;
  isPartialInDataset: boolean;
  isBehindCalendar: boolean;
  calendarLastClosedShortLabel: string;
}

/**
 * Computes the canonical expected Monday-to-Sunday reference week for the current selection
 * using periodResolution.ts (America/Sao_Paulo), without silently substituting an older week.
 */
export function getExecExpectedWeekRange(
  dataset: ExecDataset,
  view: ExecViewMode,
  selectedWeekStart: string,
  selectedMonths: ExecMonth[],
  currentDate: Date = new Date()
): ExecExpectedWeekRange | null {
  const canonical = resolveCanonicalWeeklyPeriods(currentDate);
  const currentWeekShortLabel = `${fmtDateDdMm(canonical.currentWeek.weekStartStr)} a ${fmtDateDdMm(canonical.currentWeek.weekEndStr)}`;
  const calendarLastClosedShortLabel = `${fmtDateDdMm(canonical.lastClosedWeek.weekStartStr)} a ${fmtDateDdMm(canonical.lastClosedWeek.weekEndStr)}`;

  if (view === 'week' && selectedWeekStart) {
    const bounds = getCalendarWeekBounds(selectedWeekStart);
    if (!bounds) return null;
    const match = dataset.weeks.find((w) => w.week === bounds.weekStartStr && !w.bulkCommercial) ?? null;
    const prev = resolvePreviousComparisonWeek(bounds.weekStartStr);
    return {
      weekStartStr: bounds.weekStartStr,
      weekEndStr: bounds.weekEndStr,
      shortLabel: `${fmtDateDdMm(bounds.weekStartStr)} a ${fmtDateDdMm(bounds.weekEndStr)}`,
      periodLabel: bounds.periodLabel,
      previousWeekShortLabel: prev ? `${fmtDateDdMm(prev.weekStartStr)} a ${fmtDateDdMm(prev.weekEndStr)}` : null,
      currentWeekShortLabel,
      isAvailableInDataset: Boolean(match),
      isPartialInDataset: Boolean(match && (!match.completeCommercial || bounds.weekEndStr > dataset.cut)),
      isBehindCalendar: false,
      calendarLastClosedShortLabel,
    };
  }

  const lastM = selectedMonths.at(-1);
  if (!lastM) return null;

  const resolvedCal = resolveLastCompleteWeek(lastM.month, {
    cutIso: dataset.cut,
    currentDate,
    allowFallbackPreviousMonth: false,
  });
  if (!resolvedCal) return null;

  const match = dataset.weeks.find((w) => w.week === resolvedCal.weekStartStr && !w.bulkCommercial) ?? null;
  const prev = resolvePreviousComparisonWeek(resolvedCal.weekStartStr);
  const isCurrentCalMonth = lastM.month === canonical.todayStr.slice(0, 7);
  const isBehindCalendar =
    isCurrentCalMonth &&
    canonical.lastClosedWeek.closingMonth === lastM.month &&
    resolvedCal.weekStartStr < canonical.lastClosedWeek.weekStartStr;

  return {
    weekStartStr: resolvedCal.weekStartStr,
    weekEndStr: resolvedCal.weekEndStr,
    shortLabel: `${fmtDateDdMm(resolvedCal.weekStartStr)} a ${fmtDateDdMm(resolvedCal.weekEndStr)}`,
    periodLabel: resolvedCal.periodLabel,
    previousWeekShortLabel: prev ? `${fmtDateDdMm(prev.weekStartStr)} a ${fmtDateDdMm(prev.weekEndStr)}` : null,
    currentWeekShortLabel,
    isAvailableInDataset: Boolean(match),
    isPartialInDataset: Boolean(match && (!match.completeCommercial || resolvedCal.weekEndStr > dataset.cut)),
    isBehindCalendar,
    calendarLastClosedShortLabel,
  };
}

export function getExecReferenceWeek(
  dataset: ExecDataset,
  view: ExecViewMode,
  selectedWeekStart: string,
  selectedMonths: ExecMonth[],
  currentDate: Date = new Date()
): ExecWeek | null {
  if (!dataset.weeks.length) return null;
  if (view === 'week') {
    if (!selectedWeekStart) return dataset.weeks.at(-1) ?? null;
    return dataset.weeks.find((w) => w.week === selectedWeekStart) ?? null;
  }
  const lastM = selectedMonths.at(-1);
  if (!lastM) return null;

  const resolvedCal = resolveLastCompleteWeek(lastM.month, {
    cutIso: dataset.cut,
    currentDate,
    allowFallbackPreviousMonth: false,
  });
  if (!resolvedCal) {
    return null;
  }

  // Strictly match the resolved last complete Mon-Sun week (even if its snapshot is still partial).
  // Never silently substitute an older week when data for the last closed week is incomplete or absent.
  const exactCal = dataset.weeks.find(
    (w) => w.week === resolvedCal.weekStartStr && !w.bulkCommercial
  );
  return exactCal ?? null;
}

export function getExecRollingCacAt(
  dataset: ExecDataset,
  endIso: string
): {
  value: number | null;
  cap: number | null;
  cards: number | null;
  first: string | null;
  last: string | null;
  source: string;
} {
  // First check if a month row stores exact 4-week rolling window ending near endIso
  const matchingMonth = dataset.months.find(
    (m) => m.rolling4 && m.rolling4.end && m.rolling4.end === endIso
  );
  if (matchingMonth?.rolling4 && okNum(matchingMonth.rolling4.cac)) {
    return {
      value: matchingMonth.rolling4.cac,
      cap: matchingMonth.rolling4.capture,
      cards: matchingMonth.rolling4.cards,
      first: matchingMonth.rolling4.start,
      last: matchingMonth.rolling4.end,
      source: matchingMonth.rolling4.source,
    };
  }

  const w = dataset.weeks.filter((x) => addDaysIso(x.week, 6) <= endIso).slice(-4);
  const good = w.length === 4 && w.every((x) => x.completeCommercial);
  if (good && w.every((x) => okNum(x.capture))) {
    const cap = sumStrict(w.map((x) => x.capture));
    const cards = sumStrict(w.map((x) => x.card));
    return {
      value: divStrict(cap, cards),
      cap,
      cards,
      first: w[0].week,
      last: addDaysIso(w[w.length - 1].week, 6),
      source: 'Registros operacionais de captura',
    };
  }
  const available = dataset.weeks
    .filter(
      (x) =>
        addDaysIso(x.week, 6) <= endIso &&
        x.rollingTagged &&
        addDaysIso(x.week, 6) >= addDaysIso(endIso, -14)
    )
    .at(-1);
  if (available?.rollingTagged) {
    const [cap, cards] = available.rollingTagged;
    return {
      value: divStrict(cap, cards),
      cap,
      cards,
      first: addDaysIso(available.week, -21),
      last: addDaysIso(available.week, 6),
      source: 'Backup de campanhas com tag CAPTURA (reconstruído)',
    };
  }
  return {
    value: null,
    cap: null,
    cards: null,
    first: null,
    last: null,
    source: 'Não há quatro semanas completas válidas',
  };
}

export function getExecAcquisitionRange(
  dataset: ExecDataset,
  startIso: string,
  endIso: string
): {
  n: number;
  adv: number | null;
  dn: number;
  doc: number | null;
  start: string;
  end: string;
} {
  const rows = dataset.acqDaily.filter(
    (r) => r.dataInicioClinico >= startIso && r.dataInicioClinico <= endIso
  );
  let n = 0;
  let s = 0;
  let dn = 0;
  let ds = 0;
  for (const r of rows) {
    n += r.nAdv;
    s += r.somaDiasAdv;
    dn += r.nDoc;
    ds += r.somaDiasDoc;
  }
  return { n, adv: divStrict(s, n), dn, doc: divStrict(ds, dn), start: startIso, end: endIso };
}

function computeMedianNum(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildLegalBucketFromInterval(
  dataset: ExecDataset,
  startIso: string,
  endIso: string,
  unit: ExecUnitFilter
): LegalAcqBucket {
  const bdByTipo = dataset.baseDiariaByTipo;
  const uKey = unit === 'all' ? 'Grupo' : unit;
  const matchRow = (ind: string): BaseDiariaRow | undefined =>
    getBaseIntervalRows(bdByTipo, startIso, endIso, ind).find(
      (r) => normalizeHeader(r.unidade) === normalizeHeader(uKey)
    );

  const rExactMean = matchRow('aquisicao_mql_adv_media_dias');
  const rExactN = matchRow('aquisicao_mql_adv_amostra_exata');
  const rEntries = matchRow('aquisicao_mql_adv_entradas');
  const rProxyMean = matchRow('aquisicao_mql_adv_proxy_media_dias');
  const rProxyN = matchRow('aquisicao_mql_adv_amostra_proxy');

  const cards = dataset.legalAcqCards.filter(
    (c) => c.advEntryIso >= startIso && c.advEntryIso <= endIso && (unit === 'all' || c.unit === unit)
  );
  const validDays = cards.filter((c) => !c.isAmbiguous && okNum(c.days)).map((c) => c.days!);
  const cardProxyMedian = computeMedianNum(validDays);
  const cardProxyMean = validDays.length
    ? validDays.reduce((a, b) => a + b, 0) / validDays.length
    : null;

  const hasInterval = Boolean(rEntries || rExactN || rProxyMean || rProxyN);
  const entries = hasInterval
    ? okNum(rEntries?.valor)
      ? rEntries!.valor!
      : cards.length > 0
        ? cards.length
        : null
    : cards.length > 0
      ? cards.length
      : null;

  const exactN = okNum(rExactN?.valor)
    ? rExactN!.valor!
    : okNum(rExactMean?.denominador)
      ? rExactMean!.denominador!
      : hasInterval
        ? 0
        : null;
  const exactMean =
    okNum(exactN) && exactN > 0 && okNum(rExactMean?.valor) ? rExactMean!.valor! : null;
  const exactStatus =
    rExactMean?.status ||
    rExactN?.status ||
    (exactN === 0 && (entries ?? 0) > 0 ? 'SEM_DATA_QUALIFICACAO' : hasInterval ? 'SEM_AMOSTRA' : 'SEM_DADOS');

  const proxyN = okNum(rProxyN?.valor)
    ? rProxyN!.valor!
    : cards.length > 0
      ? validDays.length
      : null;
  const proxyMean = okNum(rProxyMean?.valor) ? rProxyMean!.valor! : cardProxyMean;
  const proxyStatus = rProxyMean?.status || (proxyN && proxyN > 0 ? 'PROXY_CRIACAO_SDR' : 'SEM_AMOSTRA');

  return {
    entries,
    exactN,
    exactMean,
    exactStatus,
    proxyN,
    proxyMean,
    proxyMedian: cardProxyMedian,
    proxyStatus,
    cards,
  };
}

function buildLegalBucketForMonths(
  dataset: ExecDataset,
  months: ExecMonth[],
  unit: ExecUnitFilter
): LegalAcqBucket {
  if (!months.length) {
    return {
      entries: null,
      exactN: null,
      exactMean: null,
      exactStatus: 'SEM_DADOS',
      proxyN: null,
      proxyMean: null,
      proxyMedian: null,
      proxyStatus: 'SEM_DADOS',
      cards: [],
    };
  }
  const bdByTipo = dataset.baseDiariaByTipo;
  const uKey = unit === 'all' ? 'Grupo' : unit;
  const startIso = `${months[0].month}-01`;
  const endIso = getExecMonthEnd(dataset, months[months.length - 1].month);
  const cards = dataset.legalAcqCards.filter(
    (c) => c.advEntryIso >= startIso && c.advEntryIso <= endIso && (unit === 'all' || c.unit === unit)
  );
  const validDays = cards.filter((c) => !c.isAmbiguous && okNum(c.days)).map((c) => c.days!);

  let entriesSum = 0;
  let hasEntriesRow = false;
  let exactNSum = 0;
  let exactNumSum = 0;
  let hasExactRow = false;
  let exactStatus = '';
  let proxyNSum = 0;
  let proxyNumSum = 0;
  let hasProxyRow = false;
  let proxyStatus = '';

  for (const m of months) {
    const rows = getBaseAcumMesRows(bdByTipo, m.month, undefined, dataset.cut).filter(
      (r) => normalizeHeader(r.unidade) === normalizeHeader(uKey)
    );
    const findRow = (ind: string) => rows.find((r) => normalizeHeader(r.indicador) === ind);
    const rEnt = findRow('aquisicao_mql_adv_entradas');
    const rExN = findRow('aquisicao_mql_adv_amostra_exata');
    const rExM = findRow('aquisicao_mql_adv_media_dias');
    const rPrN = findRow('aquisicao_mql_adv_amostra_proxy');
    const rPrM = findRow('aquisicao_mql_adv_proxy_media_dias');

    if (okNum(rEnt?.valor)) {
      entriesSum += rEnt!.valor!;
      hasEntriesRow = true;
    }
    const resolvedExN = okNum(rExN?.valor)
      ? rExN!.valor!
      : okNum(rExM?.denominador)
        ? rExM!.denominador!
        : null;
    if (okNum(resolvedExN)) {
      exactNSum += resolvedExN;
      hasExactRow = true;
    }
    if (rExM?.status && !exactStatus) exactStatus = rExM.status;
    if (okNum(rExM?.numerador)) {
      exactNumSum += rExM!.numerador!;
    } else if (okNum(rExM?.valor) && okNum(resolvedExN)) {
      exactNumSum += rExM!.valor! * resolvedExN;
    }

    if (okNum(rPrN?.valor)) {
      proxyNSum += rPrN!.valor!;
      hasProxyRow = true;
    }
    if (rPrM?.status && !proxyStatus) proxyStatus = rPrM.status;
    if (okNum(rPrM?.numerador)) {
      proxyNumSum += rPrM!.numerador!;
    } else if (okNum(rPrM?.valor) && okNum(rPrN?.valor)) {
      proxyNumSum += rPrM!.valor! * rPrN!.valor!;
    }
  }

  const entries = hasEntriesRow ? entriesSum : cards.length > 0 ? cards.length : null;
  const exactN = hasExactRow ? exactNSum : hasEntriesRow ? 0 : null;
  const exactMean = exactNSum > 0 ? exactNumSum / exactNSum : null;
  const resolvedExactStatus =
    exactStatus ||
    (exactN === 0 && (entries ?? 0) > 0
      ? 'SEM_DATA_QUALIFICACAO'
      : hasEntriesRow || cards.length > 0
        ? 'SEM_AMOSTRA'
        : 'SEM_DADOS');

  const proxyN = hasProxyRow ? proxyNSum : cards.length > 0 ? validDays.length : null;
  const proxyMean =
    hasProxyRow && proxyNSum > 0
      ? proxyNumSum / proxyNSum
      : validDays.length
        ? validDays.reduce((a, b) => a + b, 0) / validDays.length
        : null;
  const proxyMedian = computeMedianNum(validDays);

  return {
    entries,
    exactN,
    exactMean,
    exactStatus: resolvedExactStatus,
    proxyN,
    proxyMean,
    proxyMedian,
    proxyStatus: proxyStatus || (proxyN && proxyN > 0 ? 'PROXY_CRIACAO_SDR' : 'SEM_AMOSTRA'),
    cards,
  };
}

/**
 * Computes legal acquisition time (MQL -> ADV) separating official exact timestamp tracking
 * from the SDR-creation -> ADV proxy estimate, dynamically by period, closed week, 4-week rolling window, and unit.
 */
export function getExecLegalAcquisitionSummary(
  dataset: ExecDataset,
  view: ExecViewMode,
  selectedMonths: ExecMonth[],
  refWeek: ExecWeek | null,
  unit: ExecUnitFilter
): ExecLegalAcqSummary {
  const wkStart = refWeek?.week || '';
  const wkEndCal = wkStart ? addDaysIso(wkStart, 6) : '';
  const wkEnd = wkEndCal && wkEndCal > dataset.cut ? dataset.cut : wkEndCal;

  // Anchor 4-week rolling window to the latest closed Sunday within/before selection
  const lastM = selectedMonths.at(-1);
  const resolvedCal = lastM
    ? resolveLastCompleteWeek(lastM.month, {
        cutIso: dataset.cut,
        allowFallbackPreviousMonth: true,
      })
    : null;
  const anchorSunday =
    refWeek && refWeek.completeCommercial
      ? addDaysIso(refWeek.week, 6)
      : resolvedCal?.weekEndStr || getMaxClosedSunday({ cutIso: dataset.cut });
  const rolling4Range = anchorSunday ? resolveRolling4Weeks(anchorSunday) : null;

  const emptyBucket = (): LegalAcqBucket => ({
    entries: null,
    exactN: null,
    exactMean: null,
    exactStatus: 'SEM_DADOS',
    proxyN: null,
    proxyMean: null,
    proxyMedian: null,
    proxyStatus: 'SEM_DADOS',
    cards: [],
  });

  const makeForUnit = (u: ExecUnitFilter) => ({
    period:
      view === 'week' && wkStart && wkEnd
        ? buildLegalBucketFromInterval(dataset, wkStart, wkEnd, u)
        : buildLegalBucketForMonths(dataset, selectedMonths, u),
    week: wkStart && wkEnd ? buildLegalBucketFromInterval(dataset, wkStart, wkEnd, u) : emptyBucket(),
    rolling4: rolling4Range
      ? buildLegalBucketFromInterval(dataset, rolling4Range.startIso, rolling4Range.endIso, u)
      : emptyBucket(),
  });

  const active = makeForUnit(unit);
  const byUnit: ExecLegalAcqSummary['byUnit'] = (['PD', 'PP', 'Grupo'] as const).map((uLabel) => {
    const uFilter: ExecUnitFilter = uLabel === 'Grupo' ? 'all' : uLabel;
    const res = makeForUnit(uFilter);
    return { unit: uLabel, ...res };
  });

  return {
    period: active.period,
    week: active.week,
    rolling4: active.rolling4,
    byUnit,
    rolling4Range: rolling4Range ? { startIso: rolling4Range.startIso, endIso: rolling4Range.endIso } : null,
    hasExactPeriod: okNum(active.period.exactN) && active.period.exactN > 0 && okNum(active.period.exactMean),
    hasExactWeek: okNum(active.week.exactN) && active.week.exactN > 0 && okNum(active.week.exactMean),
    hasExactRolling4:
      okNum(active.rolling4.exactN) && active.rolling4.exactN > 0 && okNum(active.rolling4.exactMean),
    allCards: dataset.legalAcqCards.filter((c) => unit === 'all' || c.unit === unit),
  };
}

export function getExecMonthMedia(m: ExecMonth): number | null {
  return m.investKpi ?? sumPartial(m.media);
}

export function getExecUnitMedia(m: ExecMonth, unit: ExecUnitFilter): number | null {
  if (unit === 'all') return getExecMonthMedia(m);
  if (m.investOfficial) {
    return unit === 'PD' ? m.investOfficial.PD : m.investOfficial.PP;
  }
  return sumPartial(unit === 'PD' ? m.media.slice(0, 2) : m.media.slice(2, 4));
}

export function getExecOfficialInvestment(
  months: ExecMonth[],
  unit: ExecUnitFilter
): number | null {
  if (unit === 'all') return sumStrict(months.map(getExecMonthMedia));
  return sumPartial(months.map((m) => getExecUnitMedia(m, unit)));
}

export function getExecPpAds(dataset: ExecDataset, competence: string): MetaPpRow[] {
  return dataset.ppAdsByMonth[competence] || [];
}

export function getExecLpTrafficInfo(
  dataset: ExecDataset,
  selectedMonths: ExecMonth[],
  unit: ExecUnitFilter
): {
  traffic: number | null;
  conv: number | null;
  gaSessions: number | null;
  source: string;
  full: boolean;
  detail: string;
} {
  // GA4 LP sessions for the selected period (strictly separated from RD visits and RD conversions)
  const computeGaSessions = (): number | null => {
    const hasPerLpGa = selectedMonths.every((m) =>
      dataset.lps
        .filter((lp) => unit === 'all' || lp.unit === unit)
        .some((lp) => okNum(lp.gaByMonth[m.month]))
    );
    if (hasPerLpGa) {
      const vals: (number | null)[] = [];
      for (const m of selectedMonths) {
        for (const lp of dataset.lps) {
          if (unit !== 'all' && lp.unit !== unit) continue;
          const v = lp.gaByMonth[m.month];
          if (okNum(v)) vals.push(v);
        }
      }
      return sumPartial(vals);
    }
    if (selectedMonths.every((m) => m.gaLP !== null)) {
      let tot = 0;
      for (const m of selectedMonths) {
        if (!m.gaLP) continue;
        if (unit === 'PP') tot += m.gaLP[0];
        else if (unit === 'PD') tot += m.gaLP[1] + m.gaLP[2] + m.gaLP[3] + m.gaLP[4];
        else tot += m.gaLP[0] + m.gaLP[1] + m.gaLP[2] + m.gaLP[3] + m.gaLP[4];
      }
      return tot;
    }
    if (unit === 'all' && selectedMonths.every((m) => okNum(m.sessoesLpGa4))) {
      return sumStrict(selectedMonths.map((m) => m.sessoesLpGa4));
    }
    return null;
  };
  const gaSessions = computeGaSessions();

  const hasRdAll = selectedMonths.every((m) =>
    dataset.lps
      .filter((lp) => unit === 'all' || lp.unit === unit)
      .some((lp) => okNum(lp.rdByMonth[m.month]?.[0]))
  );
  if (hasRdAll) {
    const visVals: (number | null)[] = [];
    const convVals: (number | null)[] = [];
    for (const m of selectedMonths) {
      for (const lp of dataset.lps) {
        if (unit !== 'all' && lp.unit !== unit) continue;
        const rd = lp.rdByMonth[m.month];
        if (rd) {
          visVals.push(rd[0]);
          convVals.push(rd[1]);
        }
      }
    }
    const partialOct = selectedMonths.some((m) => m.month === '2026-10');
    const rdCortes = selectedMonths
      .map((m) => m.lpRdCorte)
      .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
      .sort();
    const rdCorteLatest = rdCortes.at(-1) || dataset.cut;
    return {
      traffic: sumPartial(visVals),
      conv: sumPartial(convVals),
      gaSessions,
      source: 'RD Marketing',
      full: !partialOct,
      detail: partialOct
        ? 'Outubro: somente 13–31/10; demais meses no recorte disponível'
        : `RD e CRM nas cinco LPs até ${fmtDateDdMm(rdCorteLatest)}${rdCorteLatest < dataset.cut ? ' · corte preservado' : ' · parcial'}`,
    };
  }

  if (unit === 'all' && selectedMonths.every((m) => okNum(m.visitasLpRd))) {
    const partialOct = selectedMonths.some((m) => m.month === '2026-10');
    const rdCortes = selectedMonths
      .map((m) => m.lpRdCorte)
      .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
      .sort();
    const rdCorteLatest = rdCortes.at(-1) || dataset.cut;
    return {
      traffic: sumStrict(selectedMonths.map((m) => m.visitasLpRd)),
      conv: sumPartial(selectedMonths.map((m) => m.conversoesLpRd)),
      gaSessions,
      source: 'RD Marketing',
      full: !partialOct,
      detail: partialOct
        ? 'Outubro: somente 13–31/10; demais meses no recorte disponível'
        : `RD e CRM nas cinco LPs até ${fmtDateDdMm(rdCorteLatest)}${rdCorteLatest < dataset.cut ? ' · corte preservado' : ' · parcial'}`,
    };
  }

  const hasGaAll = selectedMonths.every((m) => m.gaLP !== null && m.month <= '2026-09');
  if (hasGaAll) {
    return {
      traffic: gaSessions,
      conv: null,
      gaSessions,
      source: 'GA4',
      full: true,
      detail: 'Sessões de entrada nos cinco caminhos exatos',
    };
  }

  return {
    traffic: null,
    conv: null,
    gaSessions,
    source: 'Fontes distintas',
    full: false,
    detail: 'Veja o histórico separado de GA4 e RD; não somamos métricas diferentes.',
  };
}

export function getExecLpPeriodRows(
  dataset: ExecDataset,
  months: ExecMonth[],
  unit: ExecUnitFilter,
  includeUndated = false
): { name: string; unit: 'PD' | 'PP'; idx: number; counts: [number | null, number | null, number | null] }[] {
  const keys = months.map((m) => m.month);
  if (includeUndated && dataset.lpMonthly.undated) keys.push('undated');
  return EXEC_LP_ORDER.map((lp, idx) => ({ ...lp, idx }))
    .filter((lp) => unit === 'all' || lp.unit === unit)
    .map((lp) => ({
      name: lp.name,
      unit: lp.unit,
      idx: lp.idx,
      counts: [0, 1, 2].map((j) =>
        sumPartial(keys.map((k) => dataset.lpMonthly[k]?.[lp.idx]?.[j]))
      ) as [number | null, number | null, number | null],
    }));
}

export function getExecLpPeriodTotals(
  dataset: ExecDataset,
  months: ExecMonth[],
  unit: ExecUnitFilter,
  includeUndated = false
): [number | null, number | null, number | null] {
  const rows = getExecLpPeriodRows(dataset, months, unit, includeUndated);
  return [
    sumPartial(rows.map((r) => r.counts[0])),
    sumPartial(rows.map((r) => r.counts[1])),
    sumPartial(rows.map((r) => r.counts[2])),
  ];
}

export function getExecYearWeeklyRef(dataset: ExecDataset) {
  // Closed months (Jan–Oct or < partial month) valid complete weeks after initial jan bulk
  const closedCut = dataset.months
    .filter((m) => !m.isPartial)
    .at(-1)?.month;
  const firstMonth = dataset.months[0]?.month;
  const closedEnd = closedCut
    ? monthLastCalendarDay(closedCut)
    : firstMonth
      ? monthLastCalendarDay(firstMonth)
      : dataset.cut;
  const a = dataset.weeks.filter(
    (w) => w.completeCommercial && !w.bulkCommercial && w.week >= '2026-01-26' && addDaysIso(w.week, 6) <= closedEnd
  );
  const n = a.length;
  if (!n) return { n: 0, mql: null, meet: null, card: null, closedEnd };
  return {
    n,
    mql: (sumStrict(a.map((w) => w.mql)) ?? 0) / n,
    meet: (sumStrict(a.map((w) => w.meet)) ?? 0) / n,
    card: (sumStrict(a.map((w) => w.card)) ?? 0) / n,
    closedEnd,
  };
}

export function getExecAnnualAvgTotals(dataset: ExecDataset) {
  const closed = dataset.months.filter((m) => !m.isPartial);
  return {
    mql: sumStrict(closed.map((m) => m.mql)),
    meet: sumStrict(closed.map((m) => m.meet)),
    card: sumStrict(closed.map((m) => m.card)),
    firstShort: closed[0] ? fmtMonthShort(closed[0].month).toLowerCase() : 'jan',
    lastShort: closed.at(-1) ? fmtMonthShort(closed.at(-1)!.month).toLowerCase() : 'out',
  };
}

export function getExecWeekMedia(w: ExecWeek | null, unit: ExecUnitFilter) {
  if (!w) return { total: null, source: 'Sem dados' };
  if (w.officialWeeklyMedia) {
    const a = w.officialWeeklyMedia;
    const tot =
      unit === 'PD' ? a[0] + a[2] : unit === 'PP' ? a[1] + a[3] : a[0] + a[1] + a[2] + a[3];
    return { total: tot, source: 'KPI · registros da semana' };
  }
  if (w.mediaBackup) {
    const a = w.mediaBackup;
    const tot =
      unit === 'PD'
        ? sumPartial(a.slice(0, 2))
        : unit === 'PP'
          ? sumPartial(a.slice(2, 4))
          : sumPartial(a);
    return { total: tot, source: 'Backup · plataformas' };
  }
  return { total: null, source: 'Sem dados' };
}

/**
 * Single source of truth for active ADV stock snapshot ("Estoque no corte").
 * Uses the reconciled CRM ongoing count (excluding Stand By, including active INTERVENÇÃO)
 * for partial months, and falls back to historical/rebuilt/CRM totals for closed months.
 */
export function getExecMonthStock(
  m: ExecMonth | null | undefined,
  unit: ExecUnitFilter
): number | null {
  if (!m) return null;
  if (m.isPartial) {
    if (unit === 'all') return m.stockCrmSemStandby ?? m.stock;
    return unit === 'PD' ? m.stockCrmPD : m.stockCrmPP;
  }
  return unit === 'all' ? m.stock ?? m.stockRebuilt ?? m.stockCrmSemStandby : null;
}

export interface ExecShareOfSearchInfo {
  value: number | null;
  competence: string | null;
  selectedMonth: string;
  isCarriedForward: boolean;
}

/**
 * Resolves the latest validated Share of Search value and its real monthly competence.
 * Prevents an unvalidated partial month from overwriting the previous validated competence,
 * while automatically adopting newer competences once published/validated in the sheet.
 */
export function getExecShareOfSearchInfo(
  dataset: ExecDataset,
  selectedMonths: ExecMonth[]
): ExecShareOfSearchInfo {
  const lastM = selectedMonths.at(-1) || dataset.months.at(-1);
  if (!lastM) {
    return { value: null, competence: null, selectedMonth: '', isCarriedForward: false };
  }
  const targetMonth = lastM.month;

  // Check DASH BASE DIÁRIA FOTOGRAFIA hints if present
  const refRows = getBaseFotografiaRows(
    dataset.baseDiariaByTipo,
    'share_of_search_referencia_mensal',
    targetMonth,
    dataset.cut
  );
  const directRows = getBaseFotografiaRows(
    dataset.baseDiariaByTipo,
    'share_of_search_pd',
    targetMonth,
    dataset.cut
  );

  const sortByRecencyDesc = (a: BaseDiariaRow, b: BaseDiariaRow): number => {
    const c1 = (b.corteFonte || '').slice(0, 10).localeCompare((a.corteFonte || '').slice(0, 10));
    if (c1 !== 0) return c1;
    const c2 = (b.atualizadoEm || '').slice(0, 10).localeCompare((a.atualizadoEm || '').slice(0, 10));
    if (c2 !== 0) return c2;
    return (b.rowIndex ?? -1) - (a.rowIndex ?? -1);
  };

  const sortedRefRows = refRows.slice().sort(sortByRecencyDesc);
  const sortedDirectRows = directRows.slice().sort(sortByRecencyDesc);

  const refRow = sortedRefRows[0];
  const directRow = sortedDirectRows.find((r) => okNum(r.valor));
  const refCompMatch = refRow?.detalhe?.match(/\d{4}-\d{2}/)?.[0] || null;
  const directIsNewer =
    !!directRow &&
    (!refRow || (directRow.corteFonte || '') > (refRow.corteFonte || ''));

  const toPct100 = (raw: number | null | undefined): number | null => {
    if (!okNum(raw)) return null;
    return raw > 0 && raw <= 1 ? Math.round(raw * 10000) / 100 : raw;
  };

  if (directIsNewer && directRow) {
    return {
      value: okNum(lastM.share) ? lastM.share : toPct100(directRow.valor),
      competence: targetMonth,
      selectedMonth: targetMonth,
      isCarriedForward: false,
    };
  }

  if (refCompMatch && refCompMatch < targetMonth) {
    const refMonthObj = dataset.months.find((x) => x.month === refCompMatch);
    const val =
      (okNum(refMonthObj?.share) ? refMonthObj!.share : null) ??
      (okNum(lastM.share) ? lastM.share : null) ??
      toPct100(refRow?.valor);
    return {
      value: val,
      competence: refCompMatch,
      selectedMonth: targetMonth,
      isCarriedForward: true,
    };
  }

  if (refCompMatch && refCompMatch === targetMonth) {
    const resolvedVal = okNum(lastM.share) ? lastM.share : toPct100(refRow?.valor);
    if (okNum(resolvedVal)) {
      return {
        value: resolvedVal,
        competence: targetMonth,
        selectedMonth: targetMonth,
        isCarriedForward: false,
      };
    }
  }

  if (okNum(lastM.share)) {
    return {
      value: lastM.share,
      competence: targetMonth,
      selectedMonth: targetMonth,
      isCarriedForward: false,
    };
  }

  const prevValidated = dataset.months
    .filter((m) => m.month <= targetMonth && okNum(m.share))
    .at(-1);
  if (prevValidated) {
    return {
      value: prevValidated.share,
      competence: prevValidated.month,
      selectedMonth: targetMonth,
      isCarriedForward: prevValidated.month !== targetMonth,
    };
  }

  return {
    value: null,
    competence: null,
    selectedMonth: targetMonth,
    isCarriedForward: false,
  };
}

export interface ExecWeekLpInfo {
  traffic: number | null;
  conv: number | null;
  source: string;
  rows: [number | null, number | null][] | null;
  rdVisits: number | null;
  gaSessions: number | null;
  gaByLp: [number, number, number, number, number] | null;
  leads: number | null;
  cards: number | null;
  mql: number | null;
  leadToMql: number | null;
  funnelRows: [number | null, number | null, number | null][] | null;
}

export function getExecWeekLP(w: ExecWeek | null, unit: ExecUnitFilter): ExecWeekLpInfo {
  if (!w) {
    return {
      traffic: null,
      conv: null,
      source: 'Sem dados',
      rows: null,
      rdVisits: null,
      gaSessions: null,
      gaByLp: null,
      leads: null,
      cards: null,
      mql: null,
      leadToMql: null,
      funnelRows: null,
    };
  }

  const rdFiltered = w.lpRDWeek
    ? w.lpRDWeek.filter((_, i) => unit === 'all' || EXEC_LP_ORDER[i].unit === unit)
    : null;
  const rdVisits = rdFiltered ? sumPartial(rdFiltered.map((r) => r[0])) : null;
  const conv = rdFiltered ? sumPartial(rdFiltered.map((r) => r[1])) : null;

  const gaFiltered = w.gaLP
    ? w.gaLP.filter((_, i) => unit === 'all' || EXEC_LP_ORDER[i].unit === unit)
    : null;
  const gaSessions = gaFiltered ? sumPartial(gaFiltered) : null;

  const funnelFiltered = w.lpFunnelWeek
    ? w.lpFunnelWeek.filter((_, i) => unit === 'all' || EXEC_LP_ORDER[i].unit === unit)
    : null;
  const leads = funnelFiltered ? sumPartial(funnelFiltered.map((r) => r[0])) : null;
  const cards = funnelFiltered ? sumPartial(funnelFiltered.map((r) => r[1])) : null;
  const mql = funnelFiltered ? sumPartial(funnelFiltered.map((r) => r[2])) : null;
  const leadToMql = divStrict(mql, leads);

  if (w.lpRDWeek && okNum(rdVisits)) {
    return {
      traffic: rdVisits,
      conv,
      source: 'Visitas RD',
      rows: w.lpRDWeek,
      rdVisits,
      gaSessions,
      gaByLp: w.gaLP,
      leads,
      cards,
      mql,
      leadToMql,
      funnelRows: w.lpFunnelWeek,
    };
  }
  if (w.gaLP && okNum(gaSessions)) {
    return {
      traffic: gaSessions,
      conv,
      source: 'Sessões GA4',
      rows: w.lpRDWeek,
      rdVisits,
      gaSessions,
      gaByLp: w.gaLP,
      leads,
      cards,
      mql,
      leadToMql,
      funnelRows: w.lpFunnelWeek,
    };
  }
  return {
    traffic: null,
    conv: null,
    source: 'Sem dados',
    rows: w.lpRDWeek,
    rdVisits,
    gaSessions,
    gaByLp: w.gaLP,
    leads,
    cards,
    mql,
    leadToMql,
    funnelRows: w.lpFunnelWeek,
  };
}

export function formatExecWeekName(dataset: ExecDataset, weekStart: string): string {
  const end = addDaysIso(weekStart, 6);
  const clamped = end > dataset.cut ? dataset.cut : end;
  return `${fmtDateDdMm(weekStart)} a ${fmtDateDdMm(clamped)}`;
}

export function formatExecPeriodLabel(view: ExecViewMode, selectedMonths: ExecMonth[]): string {
  if (!selectedMonths.length) return '';
  if ((view === 'ytd' || view === 'range') && selectedMonths.length > 1) {
    const first = fmtMonthShort(selectedMonths[0].month);
    const last = fmtMonthShort(selectedMonths[selectedMonths.length - 1].month);
    const yr = selectedMonths[selectedMonths.length - 1].month.slice(0, 4);
    return `${first} a ${last} / ${yr}`;
  }
  const m = selectedMonths[selectedMonths.length - 1];
  return `${fmtMonthOnlyName(m.month)} de ${m.month.slice(0, 4)}`;
}

// ---------- Recruitment Investment Analytics (isolated from official media / CAC / budget) ----------

const round2 = (n: number): number => Math.round(n * 100) / 100;

function normalizeRecruitmentPlatform(raw: string): string {
  const norm = normalizeHeader(raw);
  if (norm.includes('google')) return 'Google Ads';
  if (norm.includes('meta') || norm.includes('facebook')) return 'Meta Ads';
  return raw.trim() || 'Plataforma';
}

function normalizeRecruitmentUnit(raw: string): string {
  const clean = (raw || '').trim().toUpperCase();
  if (clean === 'PD' || clean === 'PP') return clean;
  return clean || 'PD';
}

function isValidRecruitmentStatus(status: string): boolean {
  const norm = normalizeHeader(status);
  if (!norm) return true;
  return !(
    norm.includes('invalid') ||
    norm.includes('excluid') ||
    norm.includes('cancel') ||
    norm.includes('descart') ||
    norm.includes('substituid') ||
    norm.includes('obsolet') ||
    norm.includes('teste')
  );
}

function splitPlatformAndCampaign(detalhe: string): { platform: string; campaign: string } {
  const raw = (detalhe || '').trim();
  const slashIdx = raw.indexOf('/');
  if (slashIdx < 0) {
    return { platform: normalizeRecruitmentPlatform(raw), campaign: raw || 'Campanha' };
  }
  const left = raw.slice(0, slashIdx).trim();
  const right = raw.slice(slashIdx + 1).trim();
  return {
    platform: normalizeRecruitmentPlatform(left),
    campaign: right || raw,
  };
}

function compareIsoDateOrEmpty(a: string | null | undefined, b: string | null | undefined): number {
  const sa = (a || '').slice(0, 10);
  const sb = (b || '').slice(0, 10);
  if (sa === sb) return 0;
  return sa < sb ? -1 : 1;
}

function compareRecruitmentRecency(a: BaseDiariaRow, b: BaseDiariaRow): number {
  const c1 = compareIsoDateOrEmpty(a.fimPeriodo || a.dataReferencia, b.fimPeriodo || b.dataReferencia);
  if (c1 !== 0) return c1;
  const c2 = compareIsoDateOrEmpty(a.corteFonte, b.corteFonte);
  if (c2 !== 0) return c2;
  const c3 = compareIsoDateOrEmpty(a.atualizadoEm, b.atualizadoEm);
  if (c3 !== 0) return c3;
  const c4 = compareIsoDateOrEmpty(a.dataReferencia, b.dataReferencia);
  if (c4 !== 0) return c4;
  return (a.rowIndex ?? -1) - (b.rowIndex ?? -1);
}

export function extractExecRecruitmentData(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  cutIso: string
): ExecRecruitmentData {
  const cutMonth = cutIso ? cutIso.slice(0, 7) : '';

  const withinCutoff = (r: BaseDiariaRow): boolean => {
    if (!okNum(r.valor)) return false;
    if (!isValidRecruitmentStatus(r.status)) return false;
    const comp = r.competencia || (r.inicioPeriodo ? r.inicioPeriodo.slice(0, 7) : '');
    if (!comp || !/^\d{4}-\d{2}$/.test(comp)) return false;
    if (cutIso) {
      if (comp > cutMonth) return false;
      if (r.inicioPeriodo && r.inicioPeriodo > cutIso) return false;
      if (r.fimPeriodo && r.fimPeriodo > cutIso) return false;
      if (r.dataReferencia && r.dataReferencia > cutIso) return false;
    }
    return true;
  };

  // 1. Monthly campaigns: ACUM_MES, indicador = investimento_recrutamento_campanha, Agregação = ULTIMO
  const acumRows = baseDiariaByTipo['ACUM_MES'] || [];
  const monthlyLatestMap = new Map<string, BaseDiariaRow>();

  for (const r of acumRows) {
    if (normalizeHeader(r.indicador) !== 'investimento_recrutamento_campanha') continue;
    if (!withinCutoff(r)) continue;
    const comp = r.competencia || (r.inicioPeriodo ? r.inicioPeriodo.slice(0, 7) : '');
    const unit = normalizeRecruitmentUnit(r.unidade);
    const { platform, campaign } = splitPlatformAndCampaign(r.detalhe);
    const dedupKey = `${comp}|${unit}|${normalizeHeader(platform)}|${normalizeHeader(campaign)}`;
    const prev = monthlyLatestMap.get(dedupKey);
    if (!prev || compareRecruitmentRecency(r, prev) >= 0) {
      monthlyLatestMap.set(dedupKey, r);
    }
  }

  const monthlyCampaigns: RecruitmentMonthlyCampaignRow[] = Array.from(monthlyLatestMap.values()).map((r) => {
    const comp = r.competencia || (r.inicioPeriodo ? r.inicioPeriodo.slice(0, 7) : '');
    const { platform, campaign } = splitPlatformAndCampaign(r.detalhe);
    return {
      competencia: comp,
      unit: normalizeRecruitmentUnit(r.unidade),
      platform,
      campaign,
      invest: round2(r.valor!),
      dataReferencia: r.dataReferencia,
      inicioPeriodo: r.inicioPeriodo,
      fimPeriodo: r.fimPeriodo,
      corteFonte: r.corteFonte,
      status: r.status,
      atualizadoEm: r.atualizadoEm ?? null,
    };
  });

  // 2. Weekly platform rows: DIF_INTERVALO, indicador = investimento_recrutamento_plataforma, Agregação = SOMA
  // Deduplicate exact (competencia, unit, platform, inicioPeriodo, fimPeriodo), and supersede older partial slices
  // sharing (competencia, unit, platform, semanaInicio, inicioPeriodo) with wider/newer fimPeriodo.
  const difRows = baseDiariaByTipo['DIF_INTERVALO'] || [];
  const exactIntervalMap = new Map<string, BaseDiariaRow>();

  for (const r of difRows) {
    if (normalizeHeader(r.indicador) !== 'investimento_recrutamento_plataforma') continue;
    if (!withinCutoff(r)) continue;
    const ini = r.inicioPeriodo || r.dataReferencia;
    const fim = r.fimPeriodo || r.dataReferencia || ini;
    if (!ini || !fim) continue;
    const comp = r.competencia || ini.slice(0, 7);
    const unit = normalizeRecruitmentUnit(r.unidade);
    const platform = normalizeRecruitmentPlatform(r.detalhe);
    const exactKey = `${comp}|${unit}|${normalizeHeader(platform)}|${ini}|${fim}`;
    const prev = exactIntervalMap.get(exactKey);
    if (!prev || compareRecruitmentRecency(r, prev) >= 0) {
      exactIntervalMap.set(exactKey, r);
    }
  }

  const startSliceMap = new Map<string, BaseDiariaRow>();
  for (const r of exactIntervalMap.values()) {
    const ini = r.inicioPeriodo || r.dataReferencia || '';
    const comp = r.competencia || ini.slice(0, 7);
    const semIni = r.semanaInicio || ini;
    const unit = normalizeRecruitmentUnit(r.unidade);
    const platform = normalizeRecruitmentPlatform(r.detalhe);
    const startKey = `${comp}|${unit}|${normalizeHeader(platform)}|${semIni}|${ini}`;
    const prev = startSliceMap.get(startKey);
    if (!prev || compareRecruitmentRecency(r, prev) >= 0) {
      startSliceMap.set(startKey, r);
    }
  }

  const weeklyPlatformRows: RecruitmentWeeklyPlatformRow[] = Array.from(startSliceMap.values())
    .map((r) => {
      const ini = r.inicioPeriodo || r.dataReferencia || '';
      const fim = r.fimPeriodo || r.dataReferencia || ini;
      const comp = r.competencia || ini.slice(0, 7);
      const semIni = r.semanaInicio || ini;
      return {
        chave: r.chave,
        competencia: comp,
        semanaInicio: semIni,
        inicioPeriodo: ini,
        fimPeriodo: fim,
        unit: normalizeRecruitmentUnit(r.unidade),
        platform: normalizeRecruitmentPlatform(r.detalhe),
        invest: round2(r.valor!),
        corteFonte: r.corteFonte,
        status: r.status,
        atualizadoEm: r.atualizadoEm ?? null,
      };
    })
    .sort((a, b) =>
      a.competencia.localeCompare(b.competencia) ||
      a.semanaInicio.localeCompare(b.semanaInicio) ||
      a.inicioPeriodo.localeCompare(b.inicioPeriodo) ||
      a.platform.localeCompare(b.platform)
    );

  const platformCutoffByPlatform: Record<string, string | null> = {};
  for (const row of weeklyPlatformRows) {
    const refEnd = row.fimPeriodo || row.corteFonte || null;
    if (!refEnd) continue;
    const prev = platformCutoffByPlatform[row.platform];
    if (!prev || refEnd > prev) {
      platformCutoffByPlatform[row.platform] = refEnd;
    }
  }

  const availableCompetences = Array.from(
    new Set([
      ...monthlyCampaigns.map((r) => r.competencia),
      ...weeklyPlatformRows.map((r) => r.competencia),
    ])
  ).sort((a, b) => a.localeCompare(b));

  return {
    monthlyCampaigns,
    weeklyPlatformRows,
    platformCutoffByPlatform,
    availableCompetences,
  };
}

export function getRecruitmentMonthlySeries(
  dataset: ExecDataset,
  unit: ExecUnitFilter,
  maxMonth?: string
): RecruitmentMonthlyPoint[] {
  const capMonth = maxMonth || dataset.months.at(-1)?.month || dataset.cut.slice(0, 7);
  const compSet = new Set<string>();
  for (const m of dataset.months) {
    if (m.month <= capMonth) compSet.add(m.month);
  }
  for (const c of dataset.recruitment.availableCompetences) {
    if (c <= capMonth) compSet.add(c);
  }
  const comps = Array.from(compSet).sort((a, b) => a.localeCompare(b));

  return comps.map((month) => {
    const rows = dataset.recruitment.monthlyCampaigns.filter(
      (r) => r.competencia === month && (unit === 'all' || r.unit === unit)
    );
    const hasPd = rows.some((r) => r.unit === 'PD');
    const hasPp = rows.some((r) => r.unit === 'PP');
    const gRows = rows.filter((r) => r.platform === 'Google Ads');
    const mRows = rows.filter((r) => r.platform === 'Meta Ads');

    const googleAds = gRows.length > 0 ? round2(gRows.reduce((acc, r) => acc + r.invest, 0)) : null;
    const metaAds = mRows.length > 0 ? round2(mRows.reduce((acc, r) => acc + r.invest, 0)) : null;
    const totalRaw = sumPartial([googleAds, metaAds]);
    const totalAvailable = okNum(totalRaw) ? round2(totalRaw) : null;

    const latestCut = rows.reduce<string | null>((best, r) => {
      const c = r.fimPeriodo || r.dataReferencia || r.corteFonte || null;
      return !best || (c && c > best) ? c : best;
    }, null);

    const hasParcialStatus = rows.some((r) => normalizeHeader(r.status).includes('parcial'));
    const missingPlatform = (googleAds === null) !== (metaAds === null);
    const unitPartial = unit === 'all' && hasPd && !hasPp;
    const isPartialCoverage =
      rows.length === 0 || missingPlatform || unitPartial || hasParcialStatus;

    let coverageNote = '';
    if (rows.length === 0) {
      coverageNote = unit === 'PP' ? 'Sem cobertura PP' : 'Sem dados no período';
    } else {
      const tags: string[] = [];
      if (hasParcialStatus && latestCut) tags.push(`Parcial até ${fmtDateDdMm(latestCut)}`);
      if (googleAds === null) tags.push('Google Ads indisponível');
      if (metaAds === null) tags.push('Meta Ads indisponível');
      if (unit === 'all' && hasPd && !hasPp) tags.push('Somente PD');
      coverageNote = tags.length ? tags.join(' · ') : 'Completa';
    }

    return {
      month,
      googleAds,
      metaAds,
      totalAvailable,
      hasPd,
      hasPp,
      isPartialCoverage,
      coverageNote,
      latestCut,
    };
  });
}

export function getRecruitmentWeeklySeries(
  dataset: ExecDataset,
  month: string,
  unit: ExecUnitFilter
): RecruitmentWeeklyPoint[] {
  const rows = dataset.recruitment.weeklyPlatformRows.filter(
    (r) => r.competencia === month && (unit === 'all' || r.unit === unit)
  );
  if (!rows.length) return [];

  const buckets = new Map<string, RecruitmentWeeklyPlatformRow[]>();
  for (const r of rows) {
    const list = buckets.get(r.semanaInicio) || [];
    list.push(r);
    buckets.set(r.semanaInicio, list);
  }

  const monthFirst = `${month}-01`;
  const monthLast = monthLastCalendarDay(month);
  const sortedKeys = Array.from(buckets.keys()).sort((a, b) => a.localeCompare(b));

  return sortedKeys.map((semanaInicio) => {
    const items = buckets.get(semanaInicio)!;
    const startIso = items.reduce(
      (min, r) => (r.inicioPeriodo < min ? r.inicioPeriodo : min),
      items[0].inicioPeriodo
    );
    const endIso = items.reduce(
      (max, r) => (r.fimPeriodo > max ? r.fimPeriodo : max),
      items[0].fimPeriodo
    );
    const gRows = items.filter((r) => r.platform === 'Google Ads');
    const mRows = items.filter((r) => r.platform === 'Meta Ads');

    const googleAds = gRows.length > 0 ? round2(gRows.reduce((acc, r) => acc + r.invest, 0)) : null;
    const metaAds = mRows.length > 0 ? round2(mRows.reduce((acc, r) => acc + r.invest, 0)) : null;
    const totalRaw = sumPartial([googleAds, metaAds]);
    const totalAvailable = okNum(totalRaw) ? round2(totalRaw) : null;

    const googleEndIso = gRows.length
      ? gRows.reduce((max, r) => (r.fimPeriodo > max ? r.fimPeriodo : max), gRows[0].fimPeriodo)
      : null;
    const metaEndIso = mRows.length
      ? mRows.reduce((max, r) => (r.fimPeriodo > max ? r.fimPeriodo : max), mRows[0].fimPeriodo)
      : null;
    const googleCut = gRows.length
      ? gRows.reduce((max, r) => (r.corteFonte > max ? r.corteFonte : max), gRows[0].corteFonte)
      : null;
    const metaCut = mRows.length
      ? mRows.reduce((max, r) => (r.corteFonte > max ? r.corteFonte : max), mRows[0].corteFonte)
      : null;

    const hasPd = items.some((r) => r.unit === 'PD');
    const hasPp = items.some((r) => r.unit === 'PP');
    const fullWeekCalEnd = addDaysIso(semanaInicio, 6);
    const isMonthClipped =
      (startIso === monthFirst && startIso > semanaInicio) ||
      (endIso === monthLast && endIso < fullWeekCalEnd);
    const hasParcialStatus = items.some((r) => normalizeHeader(r.status).includes('parcial'));
    const googleEndedEarly = !!(googleEndIso && googleEndIso < endIso);
    const metaEndedEarly = !!(metaEndIso && metaEndIso < endIso);
    const isPartialSource =
      hasParcialStatus ||
      googleEndedEarly ||
      metaEndedEarly ||
      (endIso < fullWeekCalEnd && endIso < monthLast);

    const tags: string[] = [];
    if (isMonthClipped) tags.push('Recorte mensal');
    if (googleEndedEarly && googleEndIso) {
      tags.push(`Parcial · Google até ${fmtDateDdMm(googleEndIso)}`);
    } else if (hasParcialStatus) {
      tags.push(`Parcial até ${fmtDateDdMm(endIso)}`);
    }
    if (googleAds === null) tags.push('Sem Google Ads');
    if (metaAds === null) tags.push('Sem Meta Ads');
    if (unit === 'all' && hasPd && !hasPp) tags.push('Somente PD');

    const coverageLabel =
      tags.length > 0 ? tags.join(' · ') : 'Completa';

    return {
      competencia: month,
      semanaInicio,
      startIso,
      endIso,
      googleAds,
      metaAds,
      totalAvailable,
      googleEndIso,
      metaEndIso,
      googleCut,
      metaCut,
      hasPd,
      hasPp,
      isMonthClipped,
      isPartialSource,
      coverageLabel,
    };
  });
}

export function getRecruitmentCampaignBreakdown(
  dataset: ExecDataset,
  months: string[],
  unit: ExecUnitFilter
): { rows: RecruitmentCampaignSummaryRow[]; totalAvailable: number | null } {
  const monthSet = new Set(months);
  const filtered = dataset.recruitment.monthlyCampaigns.filter(
    (r) => monthSet.has(r.competencia) && (unit === 'all' || r.unit === unit)
  );
  if (!filtered.length) return { rows: [], totalAvailable: null };

  const agg = new Map<string, { unit: string; platform: string; campaign: string; invest: number }>();
  for (const r of filtered) {
    const key = `${r.unit}|${normalizeHeader(r.platform)}|${normalizeHeader(r.campaign)}`;
    const prev = agg.get(key);
    if (prev) {
      prev.invest = round2(prev.invest + r.invest);
    } else {
      agg.set(key, {
        unit: r.unit,
        platform: r.platform,
        campaign: r.campaign,
        invest: r.invest,
      });
    }
  }

  const totalAvailable = round2(
    Array.from(agg.values()).reduce((acc, r) => acc + r.invest, 0)
  );

  const rows: RecruitmentCampaignSummaryRow[] = Array.from(agg.values())
    .sort(
      (a, b) =>
        b.invest - a.invest ||
        a.platform.localeCompare(b.platform) ||
        a.campaign.localeCompare(b.campaign)
    )
    .map((r) => ({
      ...r,
      share: totalAvailable > 0 ? r.invest / totalAvailable : null,
    }));

  return { rows, totalAvailable };
}

export function getRecruitmentPeriodSummary(
  dataset: ExecDataset,
  view: ExecViewMode,
  selectedMonths: ExecMonth[],
  selectedWeekStart: string,
  unit: ExecUnitFilter
): RecruitmentPeriodSummary {
  const targetMonth =
    selectedMonths.at(-1)?.month || dataset.months.at(-1)?.month || dataset.cut.slice(0, 7);
  const yearPrefix = targetMonth.slice(0, 4);

  const monthlyUpToSelected = getRecruitmentMonthlySeries(dataset, unit, targetMonth);
  const ytdMonths = monthlyUpToSelected.filter(
    (p) => p.month.startsWith(yearPrefix) && p.month <= targetMonth
  );

  const ytdGoogleVals = ytdMonths.map((p) => p.googleAds).filter(okNum);
  const ytdMetaVals = ytdMonths.map((p) => p.metaAds).filter(okNum);
  const ytdGoogleAds = ytdGoogleVals.length ? round2(ytdGoogleVals.reduce((a, b) => a + b, 0)) : null;
  const ytdMetaAds = ytdMetaVals.length ? round2(ytdMetaVals.reduce((a, b) => a + b, 0)) : null;
  const ytdRaw = sumPartial([ytdGoogleAds, ytdMetaAds]);
  const ytdTotal = okNum(ytdRaw) ? round2(ytdRaw) : null;

  const ytdHasPd = ytdMonths.some((p) => p.hasPd);
  const ytdHasPp = ytdMonths.some((p) => p.hasPp);
  const ytdMissingPlatform = ytdMonths.some((p) => (p.googleAds === null) !== (p.metaAds === null));
  const ytdHasParcial = ytdMonths.some((p) => p.isPartialCoverage);
  const ytdPartial = ytdHasParcial || ytdMissingPlatform || (unit === 'all' && ytdHasPd && !ytdHasPp);

  let ytdCoverageNote = '';
  if (!okNum(ytdTotal)) {
    ytdCoverageNote = unit === 'PP' ? 'Ausência de cobertura PP no ano' : 'Sem dados no ano';
  } else {
    const notes: string[] = [
      `${fmtMonthShort(ytdMonths[0]?.month || targetMonth)} a ${fmtMonthShort(targetMonth)}/${yearPrefix}`,
    ];
    if (ytdMonths.some((p) => p.googleAds === null && p.metaAds !== null)) {
      notes.push('parcial (Google Ads sem cobertura em todo o período)');
    }
    if (unit === 'all' && ytdHasPd && !ytdHasPp) notes.push('somente PD');
    ytdCoverageNote = notes.join(' · ');
  }

  // Weekly view uses weekly slice clipped to targetMonth
  if (view === 'week' && selectedWeekStart) {
    const weeklyRows = getRecruitmentWeeklySeries(dataset, targetMonth, unit);
    const match = weeklyRows.find((w) => w.semanaInicio === selectedWeekStart) || null;
    if (!match) {
      return {
        periodTotal: null,
        googleAds: null,
        metaAds: null,
        ytdTotal,
        ytdGoogleAds,
        ytdMetaAds,
        periodPartial: true,
        periodCoverageNote:
          unit === 'PP'
            ? 'Ausência de cobertura de recrutamento para PP nesta semana'
            : 'Sem registros semanais de recrutamento nesta semana',
        ytdPartial,
        ytdCoverageNote,
        hasAnyUnitData: ytdHasPd || ytdHasPp,
        hasPd: false,
        hasPp: false,
        isWeeklyGranularity: true,
        weeklySliceLabel: null,
      };
    }

    const sliceLabel = `${fmtDateDdMm(match.startIso)} a ${fmtDateDdMm(match.endIso)}`;
    return {
      periodTotal: match.totalAvailable,
      googleAds: match.googleAds,
      metaAds: match.metaAds,
      ytdTotal,
      ytdGoogleAds,
      ytdMetaAds,
      periodPartial: match.isPartialSource || (match.googleAds === null) !== (match.metaAds === null) || (unit === 'all' && match.hasPd && !match.hasPp),
      periodCoverageNote: `${sliceLabel} · ${match.coverageLabel}`,
      ytdPartial,
      ytdCoverageNote,
      hasAnyUnitData: match.hasPd || match.hasPp,
      hasPd: match.hasPd,
      hasPp: match.hasPp,
      isWeeklyGranularity: true,
      weeklySliceLabel: sliceLabel,
    };
  }

  // Monthly / YTD / Range uses monthly campaign series over selectedMonths
  const selSet = new Set(selectedMonths.map((x) => x.month));
  const selPoints = monthlyUpToSelected.filter((p) => selSet.has(p.month));
  const gVals = selPoints.map((p) => p.googleAds).filter(okNum);
  const mVals = selPoints.map((p) => p.metaAds).filter(okNum);
  const googleAds = gVals.length ? round2(gVals.reduce((a, b) => a + b, 0)) : null;
  const metaAds = mVals.length ? round2(mVals.reduce((a, b) => a + b, 0)) : null;
  const pRaw = sumPartial([googleAds, metaAds]);
  const periodTotal = okNum(pRaw) ? round2(pRaw) : null;

  const hasPd = selPoints.some((p) => p.hasPd);
  const hasPp = selPoints.some((p) => p.hasPp);
  const anyPartial = selPoints.some((p) => p.isPartialCoverage);
  const missingG = googleAds === null && metaAds !== null;
  const missingM = metaAds === null && googleAds !== null;
  const someMissingG = !missingG && selPoints.some((p) => p.googleAds === null);
  const someMissingM = !missingM && selPoints.some((p) => p.metaAds === null);
  const periodPartial =
    anyPartial ||
    missingG ||
    missingM ||
    someMissingG ||
    someMissingM ||
    (unit === 'all' && hasPd && !hasPp);

  let periodCoverageNote = '';
  if (!okNum(periodTotal)) {
    periodCoverageNote =
      unit === 'PP' ? 'Ausência de cobertura PP no período' : 'Sem registros de recrutamento no período';
  } else {
    const notes: string[] = [];
    if (selPoints.length === 1 && selPoints[0].coverageNote !== 'Completa') {
      notes.push(selPoints[0].coverageNote);
    } else {
      if (missingG) notes.push('Google Ads indisponível');
      else if (someMissingG) notes.push('Google Ads parcial no período');
      if (missingM) notes.push('Meta Ads indisponível');
      else if (someMissingM) notes.push('Meta Ads parcial no período');
      if (unit === 'all' && hasPd && !hasPp) notes.push('Cobertura somente PD');
    }
    periodCoverageNote = notes.length ? notes.join(' · ') : 'Cobertura completa';
  }

  return {
    periodTotal,
    googleAds,
    metaAds,
    ytdTotal,
    ytdGoogleAds,
    ytdMetaAds,
    periodPartial,
    periodCoverageNote,
    ytdPartial,
    ytdCoverageNote,
    hasAnyUnitData: hasPd || hasPp,
    hasPd,
    hasPp,
    isWeeklyGranularity: false,
    weeklySliceLabel: null,
  };
}

export interface ExecSqlPeriodSummary {
  total: number | null;
  coveredCount: number;
  totalSelectedCount: number;
  hasMissingMonths: boolean;
  firstCoveredMonth: string | null;
  lastCoveredMonth: string | null;
}

/**
 * Aggregates official SQL across selected months using strictly one official value per competence
 * (never recalculates from CRM/MQL/meetings and never duplicates ACUM_MES snapshots).
 */
export function getExecSqlPeriodSummary(selectedMonths: ExecMonth[]): ExecSqlPeriodSummary {
  const seen = new Set<string>();
  const uniqueMonths: ExecMonth[] = [];
  for (const m of selectedMonths) {
    if (!m?.month || seen.has(m.month)) continue;
    seen.add(m.month);
    uniqueMonths.push(m);
  }
  const covered = uniqueMonths.filter((m) => okNum(m.sql));
  const total = sumPartial(covered.map((m) => m.sql));
  return {
    total,
    coveredCount: covered.length,
    totalSelectedCount: uniqueMonths.length,
    hasMissingMonths: covered.length > 0 && covered.length < uniqueMonths.length,
    firstCoveredMonth: covered[0]?.month ?? null,
    lastCoveredMonth: covered.at(-1)?.month ?? null,
  };
}

// ---------- Share of Search Expansion: Redes Estratégicas (REDES_EMAIL_V1) & Concorrentes por UF ----------

function safeParseJsonObj(raw: string | null | undefined): Record<string, any> | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function getExecShareBrandsForCompetence(
  dataset: ExecDataset,
  competence?: string | null
): { brand: string; volume: number; competence: string }[] {
  if (dataset.fontesERegras && dataset.fontesERegras.length > 0) {
    const res = getShareBrands(dataset.fontesERegras, competence || undefined);
    if (res.length > 0) return res;
  }
  return dataset.brands;
}

export interface ShareRedesBrandMeta {
  brand: string;
  isPd: boolean;
  termo: string;
  cesta: string;
  site: string;
  unidadesEmail: number | null;
  presencaEmail: string;
  ressalva: string;
  metodo: string;
  unitDivergence: string | null;
}

export interface ShareRedesMonthPoint {
  month: string;
  totalVolume: number | null;
  byBrand: Record<
    string,
    {
      volume: number | null;
      sharePct: number | null;
      numerator: number | null;
      denominator: number | null;
    }
  >;
}

export interface ShareRedesBrandStanding {
  meta: ShareRedesBrandMeta;
  rank: number;
  isTie: boolean;
  volume: number | null;
  sharePct: number | null;
  prevMonthSharePct: number | null;
  deltaPrevMonthPp: number | null;
  janSharePct: number | null;
  deltaJanPp: number | null;
}

export interface ExecShareRedesData {
  hasData: boolean;
  cesta: string;
  metodo: string;
  months: ShareRedesMonthPoint[];
  defaultCompetence: string | null;
  brands: ShareRedesBrandMeta[];
  standingsByMonth: Record<string, ShareRedesBrandStanding[]>;
}

export function getExecShareRedesData(
  dataset: ExecDataset,
  selectedMonth?: string | null
): ExecShareRedesData {
  const bd = dataset.baseDiariaByTipo || {};
  const cut = dataset.cut || null;
  const volRows = getBaseFotografiaRows(bd, 'share_of_search_redes_volume', undefined, cut);
  const partRows = getBaseFotografiaRows(bd, 'share_of_search_redes_participacao', undefined, cut);
  const totRows = getBaseFotografiaRows(bd, 'share_of_search_redes_total', undefined, cut);
  const cadRows = getBaseFotografiaRows(bd, 'share_of_search_cadastro_uf', undefined, cut);

  if (!volRows.length && !partRows.length) {
    return {
      hasData: false,
      cesta: 'REDES_EMAIL_V1',
      metodo: '',
      months: [],
      defaultCompetence: null,
      brands: [],
      standingsByMonth: {},
    };
  }

  // Pull unit divergence notes from cadastro_uf by normalized brand name
  const divergenceByBrand = new Map<string, string>();
  for (const r of cadRows) {
    const obs = safeParseJsonObj(r.observacoes);
    if (!obs) continue;
    const div = typeof obs.divergencia === 'string' ? obs.divergencia.trim() : '';
    const brandName = String(obs.email?.marca || obs.Concorrente || r.detalhe || '').trim();
    if (div && brandName) {
      divergenceByBrand.set(normalizeHeader(brandName), div);
    }
  }

  const brandMetaMap = new Map<string, ShareRedesBrandMeta>();
  const monthSet = new Set<string>();
  const volLookup = new Map<string, number | null>(); // `${month}|${normBrand}`
  const partLookup = new Map<
    string,
    { sharePct: number | null; numerator: number | null; denominator: number | null }
  >();
  const totLookup = new Map<string, number | null>();
  let globalCesta = 'REDES_EMAIL_V1';
  let globalMetodo = '';

  const upsertBrandMeta = (brandName: string, obs: Record<string, any> | null) => {
    const norm = normalizeHeader(brandName);
    if (!norm) return;
    const prev = brandMetaMap.get(norm);
    const parsedName = String(obs?.marca || brandName).trim();
    const isPd = norm.includes('proximo degrau');
    const unidadesRaw = obs?.unidades_email;
    const unidadesEmail =
      unidadesRaw === null || unidadesRaw === undefined || unidadesRaw === ''
        ? null
        : okNum(Number(unidadesRaw))
          ? Number(unidadesRaw)
          : null;
    if (obs?.cesta) globalCesta = String(obs.cesta);
    if (obs?.metodo) globalMetodo = String(obs.metodo);

    brandMetaMap.set(norm, {
      brand: parsedName || prev?.brand || brandName,
      isPd,
      termo: String(obs?.termo || prev?.termo || ''),
      cesta: String(obs?.cesta || prev?.cesta || globalCesta),
      site: String(obs?.site || prev?.site || ''),
      unidadesEmail: unidadesEmail ?? prev?.unidadesEmail ?? null,
      presencaEmail: String(obs?.presenca_email || prev?.presencaEmail || ''),
      ressalva: String(obs?.ressalva || prev?.ressalva || ''),
      metodo: String(obs?.metodo || prev?.metodo || globalMetodo),
      unitDivergence: divergenceByBrand.get(norm) ?? prev?.unitDivergence ?? null,
    });
  };

  for (const r of volRows) {
    const comp = (r.competencia || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(comp)) continue;
    monthSet.add(comp);
    const obs = safeParseJsonObj(r.observacoes);
    const brandName = String(obs?.marca || r.detalhe || '').trim();
    if (!brandName) continue;
    upsertBrandMeta(brandName, obs);
    volLookup.set(`${comp}|${normalizeHeader(brandName)}`, okNum(r.valor) ? r.valor : null);
  }

  for (const r of partRows) {
    const comp = (r.competencia || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(comp)) continue;
    monthSet.add(comp);
    const obs = safeParseJsonObj(r.observacoes);
    const brandName = String(obs?.marca || r.detalhe || '').trim();
    if (!brandName) continue;
    upsertBrandMeta(brandName, obs);
    const sharePct = okNum(r.valor)
      ? r.valor <= 1
        ? r.valor * 100
        : r.valor
      : okNum(r.numerador) && okNum(r.denominador) && r.denominador > 0
        ? (r.numerador / r.denominador) * 100
        : null;
    partLookup.set(`${comp}|${normalizeHeader(brandName)}`, {
      sharePct,
      numerator: okNum(r.numerador) ? r.numerador : null,
      denominator: okNum(r.denominador) ? r.denominador : null,
    });
  }

  for (const r of totRows) {
    const comp = (r.competencia || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(comp)) continue;
    monthSet.add(comp);
    if (okNum(r.valor)) totLookup.set(comp, r.valor);
  }

  const sortedMonths = Array.from(monthSet).sort();
  const brands = Array.from(brandMetaMap.values());

  const months: ShareRedesMonthPoint[] = sortedMonths.map((comp) => {
    const byBrand: ShareRedesMonthPoint['byBrand'] = {};
    let computedTotal = 0;
    let hasComputedTotal = false;

    for (const b of brands) {
      const k = `${comp}|${normalizeHeader(b.brand)}`;
      const p = partLookup.get(k);
      const vol = volLookup.get(k) ?? p?.numerator ?? null;
      if (okNum(vol)) {
        computedTotal += vol;
        hasComputedTotal = true;
      }
      byBrand[b.brand] = {
        volume: vol,
        sharePct: p?.sharePct ?? null,
        numerator: p?.numerator ?? vol,
        denominator: p?.denominator ?? totLookup.get(comp) ?? null,
      };
    }

    const totalVolume = totLookup.get(comp) ?? (hasComputedTotal ? computedTotal : null);
    if (okNum(totalVolume) && totalVolume > 0) {
      for (const b of brands) {
        const entry = byBrand[b.brand];
        if (!okNum(entry.sharePct) && okNum(entry.volume)) {
          entry.sharePct = (entry.volume / totalVolume) * 100;
          entry.denominator = totalVolume;
        }
      }
    }

    return {
      month: comp,
      totalVolume,
      byBrand,
    };
  });

  const janPoint = months.find((m) => m.month.endsWith('-01')) || months[0] || null;
  const standingsByMonth: Record<string, ShareRedesBrandStanding[]> = {};

  months.forEach((pt, mIdx) => {
    const prevPt = mIdx > 0 ? months[mIdx - 1] : null;
    const rawItems = brands.map((meta) => {
      const cur = pt.byBrand[meta.brand];
      const prev = prevPt?.byBrand[meta.brand];
      const jan = janPoint?.byBrand[meta.brand];
      const sharePct = cur?.sharePct ?? null;
      const prevShare = prev?.sharePct ?? null;
      const janShare = jan?.sharePct ?? null;
      return {
        meta,
        volume: cur?.volume ?? null,
        sharePct,
        prevMonthSharePct: prevShare,
        deltaPrevMonthPp:
          okNum(sharePct) && okNum(prevShare) ? sharePct - prevShare : null,
        janSharePct: janShare,
        deltaJanPp: okNum(sharePct) && okNum(janShare) ? sharePct - janShare : null,
      };
    });

    // Sort descending by volume (then PD first, then brand name) for deterministic ranking
    rawItems.sort((a, b) => {
      const av = okNum(a.volume) ? a.volume : -1;
      const bv = okNum(b.volume) ? b.volume : -1;
      if (bv !== av) return bv - av;
      if (a.meta.isPd !== b.meta.isPd) return a.meta.isPd ? -1 : 1;
      return a.meta.brand.localeCompare(b.meta.brand, 'pt-BR');
    });

    const ranked: ShareRedesBrandStanding[] = rawItems.map((item, idx) => {
      const prevRankItem = idx > 0 ? rawItems[idx - 1] : null;
      const tiedWithPrev =
        !!prevRankItem && okNum(item.volume) && okNum(prevRankItem.volume) && item.volume === prevRankItem.volume;
      const tiedWithNext =
        idx + 1 < rawItems.length &&
        okNum(item.volume) &&
        okNum(rawItems[idx + 1].volume) &&
        item.volume === rawItems[idx + 1].volume;
      return {
        ...item,
        rank: 0,
        isTie: Boolean(tiedWithPrev || tiedWithNext),
      };
    });

    for (let i = 0; i < ranked.length; i++) {
      if (
        i > 0 &&
        okNum(ranked[i].volume) &&
        okNum(ranked[i - 1].volume) &&
        ranked[i].volume === ranked[i - 1].volume
      ) {
        ranked[i].rank = ranked[i - 1].rank;
      } else {
        ranked[i].rank = i + 1;
      }
    }

    standingsByMonth[pt.month] = ranked;
  });

  const targetShort = selectedMonth ? selectedMonth.slice(0, 7) : '';
  const defaultCompetence =
    (targetShort && months.filter((m) => m.month <= targetShort).at(-1)?.month) ||
    months.at(-1)?.month ||
    null;

  // Order master brand list according to latest standings so legend & tables stay coherent
  const latestStandings = (defaultCompetence && standingsByMonth[defaultCompetence]) || [];
  const orderedBrands =
    latestStandings.length > 0 ? latestStandings.map((s) => s.meta) : brands;

  return {
    hasData: months.length > 0 && orderedBrands.length > 0,
    cesta: globalCesta,
    metodo: globalMetodo,
    months,
    defaultCompetence,
    brands: orderedBrands,
    standingsByMonth,
  };
}

export const BR_UF_NAMES: Record<string, string> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AP: 'Amapá',
  AM: 'Amazonas',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais',
  PA: 'Pará',
  PB: 'Paraíba',
  PR: 'Paraná',
  PE: 'Pernambuco',
  PI: 'Piauí',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul',
  RO: 'Rondônia',
  RR: 'Roraima',
  SC: 'Santa Catarina',
  SP: 'São Paulo',
  SE: 'Sergipe',
  TO: 'Tocantins',
};

export type ShareUfVolumeAvailability =
  | 'with_volume'
  | 'zero_estimated'
  | 'no_semrush_return'
  | 'excluded_or_unmapped';

export interface ShareExpandedTermRow {
  id: string;
  marca: string;
  ufs: string[];
  termoOriginal: string;
  termo: string;
  classe: 'TERMO_SUGERIDO' | 'VARIANTE_NAO_ADITIVA' | string;
  isVariant: boolean;
  volume: number | null;
  status: string; // VOLUME_ESTIMADO_SEMRUSH | ZERO_ESTIMADO_SEMRUSH | SEM_RETORNO_SEMRUSH
  availability: 'with_volume' | 'zero_estimated' | 'no_semrush_return';
  trend: number[] | null;
  cpcUsd: number | null;
  concorrenciaAds: number | null;
  dificuldadeSeo: number | null;
  nota: string;
  fonte: string;
  corteFonte: string;
}

export interface ShareTermHistoryRow {
  id: string;
  competencia: string;
  dataReferencia: string;
  marca: string;
  ufs: string[];
  termo: string;
  volume: number | null;
  status: string; // HISTORICO_ESTIMADO | ZERO_ESTIMADO_SEMRUSH | SEM_RETORNO_SEMRUSH
  availability: 'with_volume' | 'zero_estimated' | 'no_semrush_return';
  nota: string;
  fonte: string;
}

export interface ShareSeoHistoryPoint {
  competencia: string;
  dataReferencia: string;
  marca: string;
  dominio: string;
  escopo: string;
  rank: number | null;
  organicKeywords: number | null;
  top3: number | null;
  top4to10: number | null;
  top10: number | null;
  organicTraffic: number | null;
  paidKeywords: number | null;
  paidTraffic: number | null;
  status: string;
  nota: string;
  fonte: string;
}

export interface ShareSeoCurrentDomainRow {
  id: string;
  marca: string;
  dominio: string;
  alvoRetornado: string | null;
  escopo: string;
  isOwnDomainScope: boolean;
  rank: number | null;
  organicKeywords: number | null;
  top3: number | null;
  top4to10: number | null;
  top10: number | null;
  organicTraffic: number | null;
  paidKeywords: number | null;
  paidTraffic: number | null;
  status: string; // CONSULTA_ATUAL_ESTIMADA | SEM_RETORNO_SEMRUSH | SEM_DOMINIO_PROPRIO_CONFIRMADO
  availability: 'with_data' | 'zero_estimated' | 'no_semrush_return' | 'no_own_domain';
  retorno: string | null;
  nota: string;
  fonte: string;
  corteFonte: string;
}

export interface ExecShareExpansionData {
  hasData: boolean;
  expandedTerms: ShareExpandedTermRow[];
  expandedSummary: {
    total: number;
    returnedCount: number;
    positiveCount: number;
    zeroCount: number;
    noReturnCount: number;
    primaryCount: number;
    variantCount: number;
  };
  termHistoryRows: ShareTermHistoryRow[];
  termHistoryCompetences: string[];
  seoHistoryRows: ShareSeoHistoryPoint[];
  seoHistoryDomains: { dominio: string; marca: string; escopo: string }[];
  seoHistoryMonths: string[];
  seoCurrentRows: ShareSeoCurrentDomainRow[];
  seoSummary: {
    totalRows: number;
    queriedDomainsCount: number;
    withTrafficCount: number;
    withPositiveTrafficCount: number;
    noReturnCount: number;
    noOwnDomainCount: number;
    ownDomainCount: number;
  };
  qualityNotes: { title: string; detail: string; source: string }[];
}

function normalizeBrandMatchKey(raw: string): string {
  return normalizeHeader(
    String(raw || '')
      .replace(/\(baseline\)/gi, '')
      .trim()
  );
}

function normalizeUrlHostOrPath(raw: string): string {
  const cleaned = String(raw || '')
    .split(/\s+\(/)[0]
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\d?\./, '')
    .replace(/\/+$/, '');
  return cleaned;
}

function toOptNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function getExecShareExpansionData(dataset: ExecDataset): ExecShareExpansionData {
  const bd = dataset.baseDiariaByTipo || {};
  const cut = dataset.cut || null;

  const cleanCut = cut ? cut.slice(0, 10) : '';
  const fotoPool = bd['FOTOGRAFIA'] || [];
  // Preserve accented vs unaccented terms in share_of_search_termo_expandido (Semrush treats accents distinctly)
  const expDedupMap = new Map<string, BaseDiariaRow>();
  for (const r of fotoPool) {
    if (normalizeHeader(r.indicador) !== 'share_of_search_termo_expandido') continue;
    if (cleanCut && r.corteFonte && r.corteFonte.slice(0, 10) > cleanCut) continue;
    const obs = safeParseJsonObj(r.observacoes) || {};
    const exactTerm = String(obs.termo || r.detalhe || '').trim().toLowerCase();
    const classe = String(obs.classe || '').trim().toUpperCase();
    const key = `${r.competencia}|${exactTerm}|${classe}`;
    const prev = expDedupMap.get(key);
    if (!prev || (r.corteFonte || '') >= (prev.corteFonte || '')) {
      expDedupMap.set(key, r);
    }
  }
  const expRows = Array.from(expDedupMap.values());
  const histRows = getBaseFotografiaRows(bd, 'share_of_search_mapeado_historico', undefined, cut);
  const seoHistRowsRaw = getBaseFotografiaRows(bd, 'share_of_search_seo_dominio', undefined, cut);
  const seoCurrRowsRaw = getBaseFotografiaRows(bd, 'share_of_search_seo_dominio_atual', undefined, cut);

  const expandedTerms: ShareExpandedTermRow[] = expRows.map((r, idx) => {
    const obs = safeParseJsonObj(r.observacoes) || {};
    const marca = String(obs.marca || '').trim();
    const ufs = Array.isArray(obs.ufs) ? obs.ufs.map((u: unknown) => String(u).trim()).filter(Boolean) : [];
    const termoOriginal = String(obs.termo_original || '').trim();
    const termo = String(obs.termo || r.detalhe || '').trim();
    const classe = String(obs.classe || 'TERMO_SUGERIDO').trim();
    const volume = okNum(r.valor) ? r.valor : toOptNum(obs.volume);
    const status =
      r.status ||
      (okNum(volume)
        ? volume === 0
          ? 'ZERO_ESTIMADO_SEMRUSH'
          : 'VOLUME_ESTIMADO_SEMRUSH'
        : 'SEM_RETORNO_SEMRUSH');
    const availability: ShareExpandedTermRow['availability'] =
      status === 'ZERO_ESTIMADO_SEMRUSH' || volume === 0
        ? 'zero_estimated'
        : status === 'SEM_RETORNO_SEMRUSH' || volume === null
          ? 'no_semrush_return'
          : 'with_volume';
    const trend = Array.isArray(obs.trend)
      ? obs.trend.map((t: unknown) => (Number.isFinite(Number(t)) ? Number(t) : 0))
      : null;

    return {
      id: `exp-${idx}-${termo}`,
      marca,
      ufs,
      termoOriginal,
      termo,
      classe,
      isVariant: normalizeHeader(classe).includes('variante'),
      volume,
      status,
      availability,
      trend,
      cpcUsd: toOptNum(obs.cpc_usd),
      concorrenciaAds: toOptNum(obs.concorrencia_ads),
      dificuldadeSeo: toOptNum(obs.dificuldade_seo),
      nota: String(obs.nota || '').trim(),
      fonte: r.fonte || 'Semrush Keyword Overview BR',
      corteFonte: r.corteFonte || '',
    };
  });

  const termHistoryRows: ShareTermHistoryRow[] = histRows
    .map((r, idx) => {
      const obs = safeParseJsonObj(r.observacoes) || {};
      const volume = okNum(r.valor) ? r.valor : null;
      const status =
        r.status ||
        (okNum(volume) ? (volume === 0 ? 'ZERO_ESTIMADO_SEMRUSH' : 'HISTORICO_ESTIMADO') : 'SEM_RETORNO_SEMRUSH');
      const availability: ShareTermHistoryRow['availability'] =
        status === 'ZERO_ESTIMADO_SEMRUSH' || volume === 0
          ? 'zero_estimated'
          : status === 'SEM_RETORNO_SEMRUSH' || volume === null
            ? 'no_semrush_return'
            : 'with_volume';
      return {
        id: `th-${idx}-${r.competencia}-${r.detalhe}`,
        competencia: (r.competencia || '').slice(0, 7),
        dataReferencia: r.dataReferencia || '',
        marca: String(obs.marca || '').trim(),
        ufs: Array.isArray(obs.ufs) ? obs.ufs.map((u: unknown) => String(u).trim()).filter(Boolean) : [],
        termo: String(obs.termo || r.detalhe || '').trim(),
        volume,
        status,
        availability,
        nota: String(obs.nota || '').trim(),
        fonte: r.fonte || 'Semrush Keyword Overview BR',
      };
    })
    .filter((x) => /^\d{4}-\d{2}$/.test(x.competencia))
    .sort((a, b) => a.competencia.localeCompare(b.competencia) || a.termo.localeCompare(b.termo, 'pt-BR'));

  const seoHistoryRows: ShareSeoHistoryPoint[] = seoHistRowsRaw
    .map((r) => {
      const obs = safeParseJsonObj(r.observacoes) || {};
      const comp = String(obs.competencia || r.competencia || '').slice(0, 7);
      return {
        competencia: comp,
        dataReferencia: r.dataReferencia || '',
        marca: String(obs.marca || '').trim(),
        dominio: String(obs.dominio || r.detalhe || '').trim(),
        escopo: String(obs.escopo || '').trim(),
        rank: toOptNum(obs.rank),
        organicKeywords: toOptNum(obs.organic_keywords),
        top3: toOptNum(obs.top3),
        top4to10: toOptNum(obs.top4to10),
        top10: toOptNum(obs.top10),
        organicTraffic: toOptNum(obs.organic_traffic) ?? (okNum(r.valor) ? r.valor : null),
        paidKeywords: toOptNum(obs.paid_keywords),
        paidTraffic: toOptNum(obs.paid_traffic),
        status: r.status || 'HISTORICO_ESTIMADO_SEMRUSH',
        nota: String(obs.nota || '').trim(),
        fonte: r.fonte || 'Semrush Domain Overview History BR',
      };
    })
    .filter((x) => /^\d{4}-\d{2}$/.test(x.competencia))
    .sort((a, b) => a.competencia.localeCompare(b.competencia) || a.marca.localeCompare(b.marca, 'pt-BR'));

  const seoCurrRows: ShareSeoCurrentDomainRow[] = seoCurrRowsRaw.map((r, idx) => {
    const obs = safeParseJsonObj(r.observacoes) || {};
    const marca = String(obs.marca || '').trim();
    const dominio = String(obs.dominio || r.detalhe || '').trim();
    const escopo = String(obs.escopo || '').trim();
    const organicTraffic = toOptNum(obs.organic_traffic) ?? (okNum(r.valor) ? r.valor : null);
    const status = r.status || 'CONSULTA_ATUAL_ESTIMADA';
    let availability: ShareSeoCurrentDomainRow['availability'] = 'with_data';
    if (status === 'SEM_DOMINIO_PROPRIO_CONFIRMADO') {
      availability = 'no_own_domain';
    } else if (status === 'SEM_RETORNO_SEMRUSH' || organicTraffic === null) {
      availability = 'no_semrush_return';
    } else if (organicTraffic === 0) {
      availability = 'zero_estimated';
    }
    const escNorm = normalizeHeader(escopo);
    const isOwnDomainScope =
      availability !== 'no_own_domain' &&
      !escNorm.includes('sem dominio') &&
      (escNorm.includes('dominio proprio') ||
        escNorm.includes('rede propria') ||
        escNorm === 'pagina de clinica');

    return {
      id: `seo-cur-${idx}-${dominio || marca}`,
      marca,
      dominio,
      alvoRetornado: obs.alvo_retornado ? String(obs.alvo_retornado) : null,
      escopo,
      isOwnDomainScope,
      rank: toOptNum(obs.rank),
      organicKeywords: toOptNum(obs.organic_keywords),
      top3: toOptNum(obs.top3),
      top4to10: toOptNum(obs.top4to10),
      top10: toOptNum(obs.top10),
      organicTraffic,
      paidKeywords: toOptNum(obs.paid_keywords),
      paidTraffic: toOptNum(obs.paid_traffic),
      status,
      availability,
      retorno: obs.retorno ? String(obs.retorno) : null,
      nota: String(obs.nota || '').trim(),
      fonte: r.fonte || 'Semrush Domain Overview BR',
      corteFonte: r.corteFonte || '',
    };
  });

  // Deduplicate domain list for SEO history
  const domainMetaMap = new Map<string, { dominio: string; marca: string; escopo: string }>();
  for (const row of seoHistoryRows) {
    if (row.dominio && !domainMetaMap.has(row.dominio)) {
      domainMetaMap.set(row.dominio, {
        dominio: row.dominio,
        marca: row.marca || row.dominio,
        escopo: row.escopo,
      });
    }
  }

  const termHistoryCompetences = Array.from(new Set(termHistoryRows.map((x) => x.competencia))).sort();
  const seoHistoryMonths = Array.from(new Set(seoHistoryRows.map((x) => x.competencia))).sort();

  const positiveCount = expandedTerms.filter((t) => t.availability === 'with_volume').length;
  const zeroCount = expandedTerms.filter((t) => t.availability === 'zero_estimated').length;
  const noReturnCount = expandedTerms.filter((t) => t.availability === 'no_semrush_return').length;

  const queriedDomainsCount = seoCurrRows.filter(
    (s) => s.status !== 'SEM_DOMINIO_PROPRIO_CONFIRMADO'
  ).length;
  const withTrafficCount = seoCurrRows.filter(
    (s) => s.status === 'CONSULTA_ATUAL_ESTIMADA' && okNum(s.organicTraffic)
  ).length;
  const withPositiveTrafficCount = seoCurrRows.filter(
    (s) => okNum(s.organicTraffic) && s.organicTraffic > 0
  ).length;

  const qualityNotes: { title: string; detail: string; source: string }[] = [];
  for (const f of dataset.fontesERegras || []) {
    if (normalizeHeader(f.categoria) === 'share of search' && f.observacoes) {
      const ck = normalizeHeader(f.chave);
      if (
        ck.includes('redes estrategicas') ||
        ck.includes('cadastro') ||
        ck.includes('termos ampliados') ||
        ck.includes('historico dos termos') ||
        ck.includes('pd / cinco marcas')
      ) {
        qualityNotes.push({
          title: f.chave,
          detail: f.observacoes,
          source: f.fonte || 'DASH FONTES E REGRAS',
        });
      }
    }
  }

  return {
    hasData:
      expandedTerms.length > 0 ||
      termHistoryRows.length > 0 ||
      seoHistoryRows.length > 0 ||
      seoCurrRows.length > 0,
    expandedTerms,
    expandedSummary: {
      total: expandedTerms.length,
      returnedCount: positiveCount + zeroCount,
      positiveCount,
      zeroCount,
      noReturnCount,
      primaryCount: expandedTerms.filter((t) => !t.isVariant).length,
      variantCount: expandedTerms.filter((t) => t.isVariant).length,
    },
    termHistoryRows,
    termHistoryCompetences,
    seoHistoryRows,
    seoHistoryDomains: Array.from(domainMetaMap.values()),
    seoHistoryMonths,
    seoCurrentRows: seoCurrRows.sort(
      (a, b) => (b.organicTraffic ?? -1) - (a.organicTraffic ?? -1) || a.marca.localeCompare(b.marca, 'pt-BR')
    ),
    seoSummary: {
      totalRows: seoCurrRows.length,
      queriedDomainsCount,
      withTrafficCount,
      withPositiveTrafficCount,
      noReturnCount: seoCurrRows.filter((s) => s.availability === 'no_semrush_return').length,
      noOwnDomainCount: seoCurrRows.filter((s) => s.availability === 'no_own_domain').length,
      ownDomainCount: seoCurrRows.filter((s) => s.isOwnDomainScope).length,
    },
    qualityNotes,
  };
}

export interface ShareUfCoverageRow {
  uf: string;
  ufName: string;
  regiao: string;
  linhasMapeadas: number;
  competitorCount: number;
  distinctCompetitorCount: number;
  termsConsultedCount: number;
  termsWithVolumeCount: number;
  termsZeroCount: number;
  termsNoReturnCount: number;
  seoWithTrafficCount: number;
  status: string; // 'Coberto' | 'Parcial' | 'Lacuna crítica' | 'Lacuna'
  proximoPasso: string;
  linhasOriginal: number | null;
  linhasEmail: number | null;
  linhasAtual: number | null;
  nota: string;
}

export interface ShareUfVariantInfo {
  termoOriginal: string;
  termoAlternativo: string;
  volume: number | null;
  status: string; // PROXY_ALTERNATIVA_NAO_ADITIVA
  nota: string;
}

export interface ShareUfCompetitorRow {
  id: string;
  uf: string;
  regiao: string;
  isNationalScope: boolean;
  ufCoverageStatus: string | null;
  concorrente: string;
  prioridade: string;
  termoSugerido: string;
  presencaEstado: string;
  tipoClinica: string;
  ambiguity: string;
  confiancaEvidencia: string;
  observacao: string;
  fonte: string;
  urlFonte: string;
  siteClinica: string;
  rowStatus: string; // BASELINE | CADASTRO_FONTE | EXCLUIR_DO_DENOMINADOR | COMPLEMENTO_EMAIL
  incluirNaCestaAmpliada: boolean;
  isExcludedFromDenominator: boolean;
  divergenciaUnidades: string | null;
  emailUnidades: number | null;
  emailMarca: string | null;
  emailPresenca: string | null;
  // Semrush BR national volume mapped from share_of_search_mapeado_volume
  volume: number | null;
  volumeStatus: string; // VOLUME_ESTIMADO_SEMRUSH | ZERO_ESTIMADO_SEMRUSH | SEM_RETORNO_SEMRUSH | SEM_TERMO_OU_EXCLUIDO
  volumeAvailability: ShareUfVolumeAvailability;
  volumeFonte: string;
  volumeNota: string;
  matchedByVariantTerm: boolean;
  variantProxy: ShareUfVariantInfo | null;
  // Display resolution for "Buscas mensais BR" (uses validated alternative only when primary has no data)
  displayVolume: number | null;
  displayTerm: string;
  displayIsAlternative: boolean;
  displaySourceLabel: string | null;
  displayPrimaryNoDataReason: string | null;
  // Enriched SEO & Expanded Keyword intelligence
  seoCurrent: ShareSeoCurrentDomainRow | null;
  seoHistory: ShareSeoHistoryPoint[];
  termHistory: ShareTermHistoryRow[];
  expandedTerms: ShareExpandedTermRow[];
  // Multi-UF deduplication
  brandDedupKey: string;
  ufsForBrand: string[];
  isMultiUf: boolean;
}

export interface ExecShareCadastroUfData {
  hasData: boolean;
  coverageRows: ShareUfCoverageRow[];
  competitors: ShareUfCompetitorRow[];
  distinctBrandCount: number;
  distinctEligibleBrandCount: number;
  multiUfBrandCount: number;
  excludedRowCount: number;
  termsTotalCount: number;
  termsWithVolumeCount: number;
  termsZeroEstimatedCount: number;
  termsNoReturnCount: number;
  variantProxyCount: number;
  filterOptions: {
    ufs: string[];
    regions: string[];
    priorities: string[];
    types: string[];
    confidences: string[];
    coverageStatuses: string[];
  };
}

export function getExecShareCadastroUfData(dataset: ExecDataset): ExecShareCadastroUfData {
  const bd = dataset.baseDiariaByTipo || {};
  const cut = dataset.cut || null;
  const cadRows = getBaseFotografiaRows(bd, 'share_of_search_cadastro_uf', undefined, cut);
  const covRows = getBaseFotografiaRows(bd, 'share_of_search_cobertura_uf', undefined, cut);
  const volRows = getBaseFotografiaRows(bd, 'share_of_search_mapeado_volume', undefined, cut);
  const varRows = getBaseFotografiaRows(bd, 'share_of_search_mapeado_variante', undefined, cut);
  const redesVolRows = getBaseFotografiaRows(bd, 'share_of_search_redes_volume', undefined, cut);
  const expansion = getExecShareExpansionData(dataset);

  // Validated terms from REDES_EMAIL_V1 (used only to verify whether a 'Validar' proxy term was curated)
  const validatedRedesTermsByBrand = new Map<string, Set<string>>();
  for (const r of redesVolRows) {
    const obs = safeParseJsonObj(r.observacoes) || {};
    const brandKey = normalizeBrandMatchKey(String(obs.marca || r.detalhe || ''));
    const termNorm = normalizeHeader(String(obs.termo || ''));
    if (brandKey && termNorm && okNum(r.valor) && r.valor > 0) {
      const set = validatedRedesTermsByBrand.get(brandKey) || new Set<string>();
      set.add(termNorm);
      validatedRedesTermsByBrand.set(brandKey, set);
    }
  }

  // Build lookup maps for SEO current, SEO history, Term history, and Expanded terms
  const seoCurrByBrand = new Map<string, ShareSeoCurrentDomainRow>();
  const seoCurrByDomain = new Map<string, ShareSeoCurrentDomainRow>();
  for (const s of expansion.seoCurrentRows) {
    const bKey = normalizeBrandMatchKey(s.marca);
    if (bKey && !seoCurrByBrand.has(bKey)) seoCurrByBrand.set(bKey, s);
    const dKey = normalizeUrlHostOrPath(s.dominio);
    if (dKey && !seoCurrByDomain.has(dKey)) seoCurrByDomain.set(dKey, s);
  }

  const seoHistByBrand = new Map<string, ShareSeoHistoryPoint[]>();
  const seoHistByDomain = new Map<string, ShareSeoHistoryPoint[]>();
  for (const h of expansion.seoHistoryRows) {
    const bKey = normalizeBrandMatchKey(h.marca);
    if (bKey) {
      const list = seoHistByBrand.get(bKey) || [];
      list.push(h);
      seoHistByBrand.set(bKey, list);
    }
    const dKey = normalizeUrlHostOrPath(h.dominio);
    if (dKey) {
      const list = seoHistByDomain.get(dKey) || [];
      list.push(h);
      seoHistByDomain.set(dKey, list);
    }
  }

  const termHistByTerm = new Map<string, ShareTermHistoryRow[]>();
  const termHistByBrand = new Map<string, ShareTermHistoryRow[]>();
  for (const th of expansion.termHistoryRows) {
    const tKey = normalizeHeader(th.termo);
    if (tKey) {
      const list = termHistByTerm.get(tKey) || [];
      list.push(th);
      termHistByTerm.set(tKey, list);
    }
    const bKey = normalizeBrandMatchKey(th.marca);
    if (bKey) {
      const list = termHistByBrand.get(bKey) || [];
      list.push(th);
      termHistByBrand.set(bKey, list);
    }
  }

  const expByOrigTerm = new Map<string, ShareExpandedTermRow[]>();
  const expByBrand = new Map<string, ShareExpandedTermRow[]>();
  for (const ex of expansion.expandedTerms) {
    const tKey = normalizeHeader(ex.termoOriginal);
    if (tKey) {
      const list = expByOrigTerm.get(tKey) || [];
      list.push(ex);
      expByOrigTerm.set(tKey, list);
    }
    const bKey = normalizeBrandMatchKey(ex.marca);
    if (bKey) {
      const list = expByBrand.get(bKey) || [];
      list.push(ex);
      expByBrand.set(bKey, list);
    }
  }

  const baseCoverageRows: ShareUfCoverageRow[] = covRows
    .map((r) => {
      const obs = safeParseJsonObj(r.observacoes) || {};
      const uf = String(obs.UF || r.unidade || '').trim().toUpperCase();
      return {
        uf,
        ufName: BR_UF_NAMES[uf] || uf,
        regiao: String(obs['Região'] || obs.Regiao || '').trim(),
        linhasMapeadas: okNum(obs['Linhas mapeadas'])
          ? Number(obs['Linhas mapeadas'])
          : okNum(r.valor)
            ? r.valor
            : 0,
        competitorCount: 0,
        distinctCompetitorCount: 0,
        termsConsultedCount: 0,
        termsWithVolumeCount: 0,
        termsZeroCount: 0,
        termsNoReturnCount: 0,
        seoWithTrafficCount: 0,
        status: String(obs.Status || '').trim(),
        proximoPasso: String(obs['Próximo passo'] || obs['Proximo passo'] || '').trim(),
        linhasOriginal: okNum(obs.linhas_catalogo_original) ? Number(obs.linhas_catalogo_original) : null,
        linhasEmail: okNum(obs.linhas_complementares_email) ? Number(obs.linhas_complementares_email) : null,
        linhasAtual: okNum(obs.linhas_catalogo_atual) ? Number(obs.linhas_catalogo_atual) : null,
        nota: String(obs.nota || '').trim(),
      };
    })
    // Strictly keep only real Brazilian UFs (never Brasil / Todas / Nacional)
    .filter((c) => !!c.uf && normalizeHeader(c.uf) !== 'brasil' && normalizeHeader(c.uf) !== 'todas' && normalizeHeader(c.uf) !== 'nacional')
    .sort((a, b) => b.linhasMapeadas - a.linhasMapeadas || a.uf.localeCompare(b.uf, 'pt-BR'));

  const coverageByUf = new Map<string, ShareUfCoverageRow>();
  for (const c of baseCoverageRows) {
    coverageByUf.set(c.uf.toUpperCase(), c);
  }

  // Index Semrush mapped volumes by normalized term & brand
  interface VolEntry {
    termo: string;
    marca: string;
    volume: number | null;
    status: string;
    fonte: string;
    nota: string;
  }
  const volByTerm = new Map<string, VolEntry>();
  const volByBrand = new Map<string, VolEntry>();
  for (const r of volRows) {
    const obs = safeParseJsonObj(r.observacoes) || {};
    const termo = String(obs.termo || r.detalhe || '').trim();
    const marca = String(obs.marca || '').trim();
    const entry: VolEntry = {
      termo,
      marca,
      volume: okNum(r.valor) ? r.valor : null,
      status: r.status || (okNum(r.valor) ? (r.valor === 0 ? 'ZERO_ESTIMADO_SEMRUSH' : 'VOLUME_ESTIMADO_SEMRUSH') : 'SEM_RETORNO_SEMRUSH'),
      fonte: r.fonte || '',
      nota: String(obs.nota || '').trim(),
    };
    const tNorm = normalizeHeader(termo);
    if (tNorm) volByTerm.set(tNorm, entry);
    const bNorm = normalizeHeader(marca);
    if (bNorm && !volByBrand.has(bNorm)) volByBrand.set(bNorm, entry);
  }

  // Index non-additive alternative proxy variants by original term AND by alternative term
  const varByOrig = new Map<string, ShareUfVariantInfo>();
  const varByAlt = new Map<string, ShareUfVariantInfo>();
  for (const r of varRows) {
    const obs = safeParseJsonObj(r.observacoes) || {};
    const termoOriginal = String(obs.termo_original || '').trim();
    const termoAlternativo = String(obs.termo_alternativo || '').trim();
    const info: ShareUfVariantInfo = {
      termoOriginal,
      termoAlternativo,
      volume: okNum(r.valor) ? r.valor : null,
      status: r.status || 'PROXY_ALTERNATIVA_NAO_ADITIVA',
      nota: String(obs.nota || '').trim(),
    };
    if (termoOriginal) varByOrig.set(normalizeHeader(termoOriginal), info);
    if (termoAlternativo) varByAlt.set(normalizeHeader(termoAlternativo), info);
  }

  const rawCompetitors = cadRows.map((r, idx) => {
    const obs = safeParseJsonObj(r.observacoes) || {};
    const uf = String(obs.UF || r.unidade || '').trim();
    const isNationalScope = normalizeHeader(uf) === 'nacional' || normalizeHeader(uf) === 'brasil';
    const cov = coverageByUf.get(uf.toUpperCase());
    const regiao = cov?.regiao || (isNationalScope ? 'Nacional' : '');
    const concorrente = String(obs.Concorrente || r.detalhe || '').trim();
    const prioridade = String(obs['Prioridade p/ SoS'] || '').trim();
    const termoSugerido = String(obs['Termo de busca sugerido'] || '').trim();
    const presencaEstado = String(obs['Presença no estado'] || obs['Presenca no estado'] || '').trim();
    const tipoClinica = String(obs.Tipo || '').trim();
    const ambiguity = String(obs['Ambiguidade do termo'] || '').trim();
    const confiancaEvidencia = String(obs['Confiança da evidência'] || obs['Confianca da evidencia'] || '').trim();
    const observacao = String(obs['Observação'] || obs['Observacao'] || '').trim();
    const fonte = String(obs.Fonte || r.fonte || '').trim();
    const urlFonte = String(obs['URL da fonte'] || '').trim();
    const siteClinica = String(obs['Site da clínica'] || obs['Site da clinica'] || obs.email?.site || '').trim();
    const incluirNaCestaAmpliada = obs.incluir_na_cesta_ampliada !== false;
    const isExcludedFromDenominator =
      r.status === 'EXCLUIR_DO_DENOMINADOR' ||
      !incluirNaCestaAmpliada ||
      normalizeHeader(prioridade) === 'excluir';

    const tNorm = normalizeHeader(termoSugerido);
    const hasTerm = !!tNorm && termoSugerido !== '—' && termoSugerido !== '-';
    const directVol = hasTerm ? volByTerm.get(tNorm) : undefined;
    const directVar = hasTerm ? varByOrig.get(tNorm) : undefined;
    const altVar = !directVol && hasTerm ? varByAlt.get(tNorm) : undefined;
    const fallbackVol =
      !directVol && !isExcludedFromDenominator && hasTerm
        ? volByBrand.get(normalizeHeader(concorrente)) ||
          (altVar ? volByTerm.get(normalizeHeader(altVar.termoOriginal)) : undefined)
        : undefined;

    const matchedVol = directVol || fallbackVol;
    const variantProxy = directVar || altVar || null;
    const matchedByVariantTerm = Boolean(!directVol && altVar);

    let volume: number | null = null;
    let volumeStatus = 'SEM_TERMO_OU_EXCLUIDO';
    let volumeAvailability: ShareUfVolumeAvailability = 'excluded_or_unmapped';
    let volumeFonte = '';
    let volumeNota = '';

    if (isExcludedFromDenominator || !hasTerm) {
      volume = null;
      volumeStatus = isExcludedFromDenominator ? 'EXCLUIR_DO_DENOMINADOR' : 'SEM_TERMO';
      volumeAvailability = 'excluded_or_unmapped';
    } else if (matchedVol) {
      volume = matchedVol.volume;
      volumeStatus = matchedVol.status;
      volumeFonte = matchedVol.fonte;
      volumeNota = matchedVol.nota;
      if (volumeStatus === 'ZERO_ESTIMADO_SEMRUSH' || volume === 0) {
        volumeAvailability = 'zero_estimated';
      } else if (volumeStatus === 'SEM_RETORNO_SEMRUSH' || volume === null) {
        volumeAvailability = 'no_semrush_return';
      } else {
        volumeAvailability = 'with_volume';
      }
    }

    const emailObj = obs.email && typeof obs.email === 'object' ? obs.email : null;
    const emailUnidades =
      emailObj && emailObj.unidades !== null && emailObj.unidades !== undefined && okNum(Number(emailObj.unidades))
        ? Number(emailObj.unidades)
        : null;

    const brandDedupKey = hasTerm
      ? `term:${tNorm}`
      : `name:${normalizeHeader(concorrente)}`;

    const brandMatchKey = normalizeBrandMatchKey(concorrente);
    const siteHostKey = normalizeUrlHostOrPath(siteClinica);

    const seoCurrent =
      seoCurrByBrand.get(brandMatchKey) ||
      (siteHostKey ? seoCurrByDomain.get(siteHostKey) : undefined) ||
      null;

    const seoHistory =
      seoHistByBrand.get(brandMatchKey) ||
      (seoCurrent ? seoHistByDomain.get(normalizeUrlHostOrPath(seoCurrent.dominio)) : undefined) ||
      [];

    const termHistory =
      (hasTerm ? termHistByTerm.get(tNorm) : undefined) ||
      termHistByBrand.get(brandMatchKey) ||
      [];

    const expandedTermsList =
      (hasTerm ? expByOrigTerm.get(tNorm) : undefined) ||
      expByBrand.get(brandMatchKey) ||
      [];

    // Resolve "Buscas mensais BR" display:
    // Strictly preserve confirmed 0 (zero_estimated) and positive primary volume.
    // Only when primary has NO Semrush return (no_semrush_return / null) and !isExcludedFromDenominator,
    // promote a validated, non-ambiguous alternative term with valid positive volume.
    const ambNorm = normalizeHeader(ambiguity);
    const isHighAmbiguity = ambNorm === 'alta';
    const needsValidation = ambNorm === 'validar';
    const validatedBrandTerms = validatedRedesTermsByBrand.get(brandMatchKey);

    let displayVolume: number | null = volume;
    let displayTerm = hasTerm ? termoSugerido : '';
    let displayIsAlternative = false;
    let displaySourceLabel: string | null = null;
    let displayPrimaryNoDataReason: string | null = null;

    if (!isExcludedFromDenominator && volumeAvailability === 'no_semrush_return') {
      const proxyTerm = variantProxy?.termoAlternativo?.trim() || '';
      const proxyVol = variantProxy?.volume ?? null;
      const proxyValidated =
        Boolean(proxyTerm && okNum(proxyVol) && proxyVol > 0) &&
        !isHighAmbiguity &&
        (!needsValidation ||
          Boolean(validatedBrandTerms?.has(normalizeHeader(proxyTerm))) ||
          normalizeHeader(termoSugerido) === normalizeHeader(proxyTerm));

      if (proxyValidated && proxyTerm && okNum(proxyVol)) {
        displayVolume = proxyVol;
        displayTerm = proxyTerm;
        displayIsAlternative = true;
        displaySourceLabel = 'Termo alternativo';
        displayPrimaryNoDataReason =
          variantProxy?.termoOriginal || (hasTerm ? termoSugerido : null);
      } else if (!isHighAmbiguity && !needsValidation) {
        const expAlt = expandedTermsList.find(
          (ex) =>
            ex.isVariant &&
            ex.availability === 'with_volume' &&
            okNum(ex.volume) &&
            ex.volume > 0 &&
            Boolean(ex.termo.trim())
        );
        if (expAlt && okNum(expAlt.volume)) {
          displayVolume = expAlt.volume;
          displayTerm = expAlt.termo.trim();
          displayIsAlternative = true;
          displaySourceLabel = 'Termo alternativo';
          displayPrimaryNoDataReason = hasTerm ? termoSugerido : null;
        }
      }
    }

    return {
      id: `${uf}-${concorrente}-${idx}`,
      uf,
      regiao,
      isNationalScope,
      ufCoverageStatus: cov?.status ?? (isNationalScope ? 'Nacional' : null),
      concorrente,
      prioridade,
      termoSugerido,
      presencaEstado,
      tipoClinica,
      ambiguity,
      confiancaEvidencia,
      observacao,
      fonte,
      urlFonte,
      siteClinica,
      rowStatus: r.status || '',
      incluirNaCestaAmpliada,
      isExcludedFromDenominator,
      divergenciaUnidades: typeof obs.divergencia === 'string' && obs.divergencia.trim() ? obs.divergencia.trim() : null,
      emailUnidades,
      emailMarca: emailObj?.marca ? String(emailObj.marca) : null,
      emailPresenca: emailObj?.presenca ? String(emailObj.presenca) : null,
      volume,
      volumeStatus,
      volumeAvailability,
      volumeFonte,
      volumeNota,
      matchedByVariantTerm,
      variantProxy,
      displayVolume,
      displayTerm,
      displayIsAlternative,
      displaySourceLabel,
      displayPrimaryNoDataReason,
      seoCurrent,
      seoHistory,
      termHistory,
      expandedTerms: expandedTermsList,
      brandDedupKey,
      ufsForBrand: [] as string[],
      isMultiUf: false,
    };
  });

  // Compute unique UF lists per deduplicated brand key (prevents double-counting multi-UF networks)
  const ufsByBrandKey = new Map<string, string[]>();
  for (const row of rawCompetitors) {
    const arr = ufsByBrandKey.get(row.brandDedupKey) || [];
    if (row.uf && !arr.includes(row.uf)) arr.push(row.uf);
    ufsByBrandKey.set(row.brandDedupKey, arr);
  }

  const competitors: ShareUfCompetitorRow[] = rawCompetitors.map((row) => {
    const ufsForBrand = ufsByBrandKey.get(row.brandDedupKey) || (row.uf ? [row.uf] : []);
    return {
      ...row,
      ufsForBrand,
      isMultiUf: ufsForBrand.length > 1,
    };
  });

  // Aggregate per-UF stats onto coverageRows
  const coverageRows: ShareUfCoverageRow[] = baseCoverageRows.map((cov) => {
    const ufRows = competitors.filter((c) => c.uf.toUpperCase() === cov.uf.toUpperCase());
    const distinctKeys = new Set(ufRows.map((c) => c.brandDedupKey));
    const consulted = ufRows.filter((c) => c.volumeAvailability !== 'excluded_or_unmapped');
    const withVol = ufRows.filter((c) => c.volumeAvailability === 'with_volume');
    const zeros = ufRows.filter((c) => c.volumeAvailability === 'zero_estimated');
    const noRet = ufRows.filter((c) => c.volumeAvailability === 'no_semrush_return');
    const seoWithTraffic = ufRows.filter(
      (c) => c.seoCurrent && okNum(c.seoCurrent.organicTraffic)
    ).length;

    return {
      ...cov,
      competitorCount: ufRows.length,
      distinctCompetitorCount: distinctKeys.size,
      termsConsultedCount: consulted.length,
      termsWithVolumeCount: withVol.length,
      termsZeroCount: zeros.length,
      termsNoReturnCount: noRet.length,
      seoWithTrafficCount: seoWithTraffic,
    };
  });

  const eligibleBrandKeys = new Set<string>();
  for (const row of competitors) {
    if (!row.isExcludedFromDenominator) eligibleBrandKeys.add(row.brandDedupKey);
  }
  const multiUfBrandCount = Array.from(ufsByBrandKey.values()).filter((ufs) => ufs.length > 1).length;

  const uniqueSorted = (vals: (string | null | undefined)[]) =>
    Array.from(new Set(vals.map((v) => (v || '').trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'pt-BR')
    );

  const volList = Array.from(volByTerm.values());
  const termsWithVolumeCount = volList.filter(
    (v) => v.status === 'VOLUME_ESTIMADO_SEMRUSH' || (okNum(v.volume) && v.volume > 0)
  ).length;
  const termsZeroEstimatedCount = volList.filter(
    (v) => v.status === 'ZERO_ESTIMADO_SEMRUSH' || v.volume === 0
  ).length;
  const termsNoReturnCount = volList.filter(
    (v) => v.status === 'SEM_RETORNO_SEMRUSH' || v.volume === null
  ).length;

  // Strictly list real UFs (27 UFs, never 'Nacional', 'Brasil', or 'Todas')
  const validUfCodes = coverageRows.length > 0
    ? coverageRows.map((c) => c.uf)
    : Object.keys(BR_UF_NAMES);
  const ufList = uniqueSorted(
    validUfCodes.filter((u) => normalizeHeader(u) !== 'nacional' && normalizeHeader(u) !== 'brasil')
  );

  return {
    hasData: competitors.length > 0 || coverageRows.length > 0,
    coverageRows,
    competitors,
    distinctBrandCount: ufsByBrandKey.size,
    distinctEligibleBrandCount: eligibleBrandKeys.size,
    multiUfBrandCount,
    excludedRowCount: competitors.filter((c) => c.isExcludedFromDenominator).length,
    termsTotalCount: volList.length,
    termsWithVolumeCount,
    termsZeroEstimatedCount,
    termsNoReturnCount,
    variantProxyCount: varRows.length,
    filterOptions: {
      ufs: ufList,
      regions: uniqueSorted(competitors.map((c) => c.regiao).concat(coverageRows.map((c) => c.regiao))),
      priorities: uniqueSorted(competitors.map((c) => c.prioridade)),
      types: uniqueSorted(competitors.map((c) => c.tipoClinica)),
      confidences: uniqueSorted(competitors.map((c) => c.confiancaEvidencia)),
      coverageStatuses: ['Coberto', 'Parcial', 'Lacuna crítica', 'Lacuna', 'Nacional'].filter((st) =>
        coverageRows.some((c) => c.status === st) || competitors.some((c) => c.ufCoverageStatus === st)
      ),
    },
  };
}




