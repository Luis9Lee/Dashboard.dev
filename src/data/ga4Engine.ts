import { normalizeHeader } from './parse';
import { ExecLpRow, FonteRegraRow, Ga4PageRow } from './dashTabs';
import { divStrict, okNum } from './dashUtils';

export type UrlStatusKind =
  | 'confirmed_public'
  | 'confirmed_rd'
  | 'provisional'
  | 'user_reported'
  | 'candidate'
  | 'pending';

export interface UrlCatalogEntry {
  key: string;
  label: string;
  url: string;
  status: string;
  statusKind: UrlStatusKind;
  isClickable: boolean;
  isProvisional: boolean;
  isPending: boolean;
  idLpRd?: string;
  chavePagina?: string;
  destinoAlternativo?: string;
  chaveDestino?: string;
  dataAlteracaoRd?: string;
}

export interface UrlCatalog {
  entries: UrlCatalogEntry[];
  byIdLpRd: Record<string, UrlCatalogEntry>;
  byChave: Record<string, UrlCatalogEntry>;
  byPath: Record<string, UrlCatalogEntry>;
  byName: Record<string, UrlCatalogEntry>;
  resolve: (query: {
    idLpRd?: string;
    chavePagina?: string;
    path?: string;
    name?: string;
  }) => UrlCatalogEntry | null;
}

export interface Ga4CoberturaSummary {
  competencia: string;
  titulo: string;
  status: string;
  visualizacoes: number | null;
  linhas: number | null;
  observacoes: string;
  isValidationPending: boolean;
}

export interface Ga4MonthSummary {
  month: string;
  rawViews: number;
  managerialViews: number;
  excludedViews: number;
  events: number;
  keyEvents: number;
  pageCount: number;
  isValidationPending: boolean;
  statusNote: string;
}

export interface Ga4CategorySummary {
  category: string;
  views: number;
  pctShare: number;
  events: number;
  keyEvents: number;
  pageCount: number;
  isOutros: boolean;
}

export interface Ga4PageSummary {
  key: string;
  title: string;
  path: string;
  chavePagina: string;
  category: string;
  unit: string;
  idLpRd: string;
  exibir: boolean;
  views: number;
  pctShare: number;
  events: number;
  keyEvents: number;
  activeUsersSingleMonth: number | null;
  viewsPerUserSingleMonth: number | null;
  avgEngagementSec: number | null;
  isSingleRowExact: boolean;
  hasValidationPendingMonth: boolean;
  urlInfo: UrlCatalogEntry | null;
  monthlyRows: Ga4PageRow[];
}

export interface Ga4OverviewFilter {
  months?: string[]; // empty/undefined = all
  category?: string; // 'ALL' or exact category
  search?: string;
  includeExcluded?: boolean;
}

export interface Ga4OverviewResult {
  hasData: boolean;
  rawTotalViews: number;
  managerialTotalViews: number;
  excludedViews: number;
  excludedRowsCount: number;
  filteredViews: number;
  filteredEvents: number;
  filteredKeyEvents: number;
  distinctPagesCount: number;
  availableMonths: string[];
  availableCategories: string[];
  coberturaRows: Ga4CoberturaSummary[];
  pendingMonths: string[];
  monthlySeries: Ga4MonthSummary[];
  categoryBreakdown: Ga4CategorySummary[];
  pageRankings: Ga4PageSummary[];
}

export interface Ga4RecruitmentActiveLp {
  idLpRd: string;
  nomeLpRd: string;
  chavePagina: string;
  dataAlteracaoRd: string;
  statusUrl: string;
  urlInfo: UrlCatalogEntry | null;
}

export interface Ga4RecruitmentPathRow {
  basePath: string;
  rawPaths: string[];
  title: string;
  views: number;
  pctRecruitment: number;
  events: number;
  keyEvents: number;
  avgEngagementSec: number | null;
  statusUrl: string;
  destinoAlternativo: string;
  chaveDestino: string;
  isProvisional: boolean;
  historicalEquivalenceNote: string;
  urlInfo: UrlCatalogEntry | null;
  monthlyRows: Ga4PageRow[];
}

export interface Ga4RecruitmentResult {
  hasData: boolean;
  activeLps: Ga4RecruitmentActiveLp[];
  totals: {
    views: number;
    events: number;
    keyEvents: number;
    shareOfManagerialPct: number | null;
    activeLpsCount: number;
    pendingValidationViews: number;
    pendingValidationMonths: string[];
  };
  monthlySeries: {
    month: string;
    views: number;
    events: number;
    keyEvents: number;
    isValidationPending: boolean;
    statusNote: string;
  }[];
  comparativePaths: Ga4RecruitmentPathRow[];
  gupyPortal: {
    label: string;
    url: string;
    status: string;
    observacoes: string;
  } | null;
  imprensaVagasViews: number;
}

export interface ClinicalLpGa4Metrics {
  idLpRd: string;
  chavePagina: string;
  views: number | null;
  events: number | null;
  keyEvents: number | null;
  avgEngagementSec: number | null;
  activeUsersSingleMonth: number | null;
  viewsPerUserSingleMonth: number | null;
  monthlyRows: Ga4PageRow[];
}

export function normalizePathKey(raw: string): string {
  const txt = (raw || '').trim();
  if (!txt) return '';
  let path = txt;
  try {
    if (/^https?:\/\//i.test(txt)) {
      path = new URL(txt).pathname;
    }
  } catch {
    // keep original
  }
  path = path.split('?')[0].split('#')[0].trim().toLowerCase();
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path;
}

export function classifyUrlStatus(status: string, url: string): {
  statusKind: UrlStatusKind;
  isClickable: boolean;
  isProvisional: boolean;
  isPending: boolean;
} {
  const norm = normalizeHeader(status || '');
  const hasHttpUrl = /^https?:\/\//i.test((url || '').trim());

  if (norm.includes('pendente') || !hasHttpUrl) {
    return {
      statusKind: 'pending',
      isClickable: false,
      isProvisional: norm.includes('provisorio'),
      isPending: true,
    };
  }
  if (norm.includes('destino provisorio') || norm.includes('provisorio')) {
    return {
      statusKind: 'provisional',
      isClickable: hasHttpUrl,
      isProvisional: true,
      isPending: false,
    };
  }
  if (norm.includes('publicada no rd')) {
    return {
      statusKind: 'confirmed_rd',
      isClickable: hasHttpUrl,
      isProvisional: false,
      isPending: false,
    };
  }
  if (norm.includes('confirmado')) {
    return {
      statusKind: 'confirmed_public',
      isClickable: hasHttpUrl,
      isProvisional: false,
      isPending: false,
    };
  }
  if (norm.includes('informado pelo usuario')) {
    return {
      statusKind: 'user_reported',
      isClickable: hasHttpUrl,
      isProvisional: false,
      isPending: false,
    };
  }
  if (norm.includes('candidato')) {
    return {
      statusKind: 'candidate',
      isClickable: hasHttpUrl,
      isProvisional: false,
      isPending: false,
    };
  }
  return {
    statusKind: hasHttpUrl ? 'confirmed_public' : 'pending',
    isClickable: hasHttpUrl,
    isProvisional: false,
    isPending: !hasHttpUrl,
  };
}

function statusPriority(kind: UrlStatusKind): number {
  switch (kind) {
    case 'confirmed_public':
      return 6;
    case 'confirmed_rd':
      return 5;
    case 'user_reported':
      return 4;
    case 'candidate':
      return 3;
    case 'provisional':
      return 2;
    default:
      return 1;
  }
}

export function buildUrlCatalog(
  execLps: ExecLpRow[],
  ga4Paginas: Ga4PageRow[],
  _fontesERegras: FonteRegraRow[] = []
): UrlCatalog {
  const byIdLpRd: Record<string, UrlCatalogEntry> = {};
  const byChave: Record<string, UrlCatalogEntry> = {};
  const byPath: Record<string, UrlCatalogEntry> = {};
  const byName: Record<string, UrlCatalogEntry> = {};
  const entries: UrlCatalogEntry[] = [];

  const register = (entry: UrlCatalogEntry, rawPaths: string[], names: string[]) => {
    const put = (map: Record<string, UrlCatalogEntry>, key: string) => {
      if (!key) return;
      const existing = map[key];
      if (!existing || statusPriority(entry.statusKind) > statusPriority(existing.statusKind)) {
        map[key] = entry;
      }
    };

    entries.push(entry);
    if (entry.idLpRd) put(byIdLpRd, entry.idLpRd.trim());
    if (entry.chavePagina) {
      put(byChave, normalizePathKey(entry.chavePagina));
      put(byChave, normalizeHeader(entry.chavePagina));
    }
    for (const p of rawPaths) {
      if (p) put(byPath, normalizePathKey(p));
    }
    for (const n of names) {
      if (n) put(byName, normalizeHeader(n));
    }
  };

  // 1. Register from DASH EXECUTIVO LPS (all rows including SEM MÊS)
  for (const row of execLps) {
    if (!row.urlPublica && !row.idLpRd && !row.chavePagina) continue;
    const url = (row.urlPublica || '').trim();
    const status = row.statusUrl || (url ? 'CONFIRMADO - página pública' : 'PENDENTE');
    const cls = classifyUrlStatus(status, url);
    register(
      {
        key: row.idLpRd || row.chavePagina || row.landingPage,
        label: row.landingPage,
        url,
        status,
        ...cls,
        idLpRd: row.idLpRd,
        chavePagina: row.chavePagina,
      },
      [row.chavePagina, url],
      [row.landingPage]
    );
  }

  // 2. Register from DASH GA4 PÁGINAS (PAGINA + LINK)
  for (const row of ga4Paginas) {
    if (row.tipoRegistro === 'COBERTURA') continue;
    const rawUrl = (row.urlPublica || row.destinoAlternativo || '').trim();
    if (!rawUrl && !row.statusUrl && !row.idLpRd && !row.chavePagina) continue;
    const status = row.statusUrl || (rawUrl ? 'CONFIRMADO - página pública' : 'PENDENTE');
    const cls = classifyUrlStatus(status, rawUrl);
    register(
      {
        key: row.idLpRd || row.chavePagina || row.caminhoOriginal || row.tituloPagina,
        label: row.nomeLpRd || row.tituloPagina || row.chavePagina || row.caminhoOriginal,
        url: rawUrl,
        status,
        ...cls,
        idLpRd: row.idLpRd,
        chavePagina: row.chavePagina,
        destinoAlternativo: row.destinoAlternativo,
        chaveDestino: row.chaveDestino,
        dataAlteracaoRd: row.dataAlteracaoRd,
      },
      [row.chavePagina, row.caminhoOriginal, rawUrl],
      [row.nomeLpRd, row.tituloPagina]
    );
  }

  const resolve = (query: {
    idLpRd?: string;
    chavePagina?: string;
    path?: string;
    name?: string;
  }): UrlCatalogEntry | null => {
    if (query.idLpRd && byIdLpRd[query.idLpRd.trim()]) {
      return byIdLpRd[query.idLpRd.trim()];
    }
    if (query.chavePagina) {
      const kNorm = normalizePathKey(query.chavePagina);
      if (byChave[kNorm]) return byChave[kNorm];
      const hNorm = normalizeHeader(query.chavePagina);
      if (byChave[hNorm]) return byChave[hNorm];
    }
    if (query.path) {
      const pNorm = normalizePathKey(query.path);
      if (byPath[pNorm]) return byPath[pNorm];
      if (byChave[pNorm]) return byChave[pNorm];
    }
    if (query.name) {
      const nNorm = normalizeHeader(query.name);
      if (byName[nNorm]) return byName[nNorm];
    }
    return null;
  };

  return { entries, byIdLpRd, byChave, byPath, byName, resolve };
}

function computeWeightedEngagementSec(rows: Ga4PageRow[]): number | null {
  const validRows = rows.filter((r) => okNum(r.tempoMedioEngajamentoSeg));
  if (!validRows.length) return null;
  if (validRows.length === 1) return validRows[0].tempoMedioEngajamentoSeg;

  let weightedSum = 0;
  let weightTotal = 0;
  for (const r of validRows) {
    const w = okNum(r.usuariosAtivos) && r.usuariosAtivos > 0 ? r.usuariosAtivos : 0;
    if (w > 0) {
      weightedSum += r.tempoMedioEngajamentoSeg! * w;
      weightTotal += w;
    }
  }
  if (weightTotal > 0) return weightedSum / weightTotal;

  // Fallback weighted by views if active users absent
  let viewWeightTotal = 0;
  let viewWeightedSum = 0;
  for (const r of validRows) {
    const w = okNum(r.visualizacoes) && r.visualizacoes > 0 ? r.visualizacoes : 0;
    if (w > 0) {
      viewWeightedSum += r.tempoMedioEngajamentoSeg! * w;
      viewWeightTotal += w;
    }
  }
  return viewWeightTotal > 0 ? viewWeightedSum / viewWeightTotal : null;
}

export function isValidationPendingText(statusText: string): boolean {
  const norm = normalizeHeader(statusText || '');
  return norm.includes('validar') || norm.includes('incompleta');
}

export function buildGa4Overview(
  ga4Paginas: Ga4PageRow[],
  urlCatalog: UrlCatalog,
  filter: Ga4OverviewFilter = {}
): Ga4OverviewResult {
  const pageRows = ga4Paginas.filter((r) => r.tipoRegistro === 'PAGINA');
  const coberturaRawRows = ga4Paginas.filter((r) => r.tipoRegistro === 'COBERTURA');

  if (!pageRows.length && !coberturaRawRows.length) {
    return {
      hasData: false,
      rawTotalViews: 0,
      managerialTotalViews: 0,
      excludedViews: 0,
      excludedRowsCount: 0,
      filteredViews: 0,
      filteredEvents: 0,
      filteredKeyEvents: 0,
      distinctPagesCount: 0,
      availableMonths: [],
      availableCategories: [],
      coberturaRows: [],
      pendingMonths: [],
      monthlySeries: [],
      categoryBreakdown: [],
      pageRankings: [],
    };
  }

  const rawTotalViews = pageRows.reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);
  const managerialRows = pageRows.filter((r) => r.exibir);
  const managerialTotalViews = managerialRows.reduce(
    (acc, r) => acc + (r.visualizacoes ?? 0),
    0
  );
  const hiddenPageRows = pageRows.filter((r) => !r.exibir);
  const hiddenViewsFromPages = hiddenPageRows.reduce(
    (acc, r) => acc + (r.visualizacoes ?? 0),
    0
  );

  // Cobertura rows summary
  const coberturaRows: Ga4CoberturaSummary[] = coberturaRawRows.map((c) => {
    const statusStr = c.coberturaStatus || c.statusUrl || c.observacoes;
    return {
      competencia: c.competencia,
      titulo: c.tituloPagina || c.chavePagina || c.categoria || 'Cobertura GA4',
      status: statusStr,
      visualizacoes: c.visualizacoes,
      linhas: c.contagemEventos ?? null,
      observacoes: c.observacoes,
      isValidationPending:
        isValidationPendingText(c.coberturaStatus) || isValidationPendingText(c.observacoes),
    };
  });

  // Excluded views: prefer explicit excluded count if hidden rows only cover part, else compute
  const cobExclRow = coberturaRawRows.find((c) => {
    const n = normalizeHeader(`${c.tituloPagina} ${c.chavePagina} ${c.categoria} ${c.observacoes}`);
    return n.includes('exclu') || n.includes('omitid') || n.includes('nao exib');
  });
  const excludedViews = okNum(cobExclRow?.visualizacoes)
    ? cobExclRow!.visualizacoes!
    : hiddenViewsFromPages || Math.max(0, rawTotalViews - managerialTotalViews);
  const excludedRowsCount = hiddenPageRows.length;

  const availableMonths = Array.from(
    new Set(pageRows.map((r) => r.competencia).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const availableCategories = Array.from(
    new Set(pageRows.map((r) => r.categoria || 'Outros').filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const pendingMonthSet = new Set<string>();
  for (const r of pageRows) {
    if (r.competencia && isValidationPendingText(r.coberturaStatus)) {
      pendingMonthSet.add(r.competencia);
    }
  }
  for (const c of coberturaRows) {
    if (c.competencia && c.isValidationPending) {
      pendingMonthSet.add(c.competencia);
    }
  }

  // Filter rows for ranking, categories, and monthly chart
  const monthFilterSet =
    filter.months && filter.months.length > 0 ? new Set(filter.months) : null;
  const searchNorm = normalizeHeader(filter.search || '');
  const catFilter = filter.category && filter.category !== 'ALL' ? filter.category : null;

  const scopeRows = pageRows.filter((r) => {
    if (!filter.includeExcluded && !r.exibir) return false;
    if (catFilter && (r.categoria || 'Outros') !== catFilter) return false;
    if (searchNorm) {
      const hay = normalizeHeader(
        `${r.tituloPagina} ${r.caminhoOriginal} ${r.chavePagina} ${r.nomeLpRd} ${r.categoria}`
      );
      if (!hay.includes(searchNorm)) return false;
    }
    return true;
  });

  // Monthly series respects category/search filter across all available months
  const monthlyMap = new Map<string, Ga4MonthSummary>();
  for (const m of availableMonths) {
    monthlyMap.set(m, {
      month: m,
      rawViews: 0,
      managerialViews: 0,
      excludedViews: 0,
      events: 0,
      keyEvents: 0,
      pageCount: 0,
      isValidationPending: pendingMonthSet.has(m),
      statusNote: pendingMonthSet.has(m) ? 'Cobertura a validar' : 'Cobertura mensal GA4',
    });
  }
  for (const r of pageRows) {
    if (!r.competencia) continue;
    if (catFilter && (r.categoria || 'Outros') !== catFilter) continue;
    if (searchNorm) {
      const hay = normalizeHeader(
        `${r.tituloPagina} ${r.caminhoOriginal} ${r.chavePagina} ${r.nomeLpRd} ${r.categoria}`
      );
      if (!hay.includes(searchNorm)) continue;
    }
    const bucket = monthlyMap.get(r.competencia);
    if (!bucket) continue;
    bucket.rawViews += r.visualizacoes ?? 0;
    if (r.exibir) {
      bucket.managerialViews += r.visualizacoes ?? 0;
      bucket.events += r.contagemEventos ?? 0;
      bucket.keyEvents += r.eventosPrincipais ?? 0;
      bucket.pageCount += 1;
    } else {
      bucket.excludedViews += r.visualizacoes ?? 0;
      if (filter.includeExcluded) {
        bucket.events += r.contagemEventos ?? 0;
        bucket.keyEvents += r.eventosPrincipais ?? 0;
        bucket.pageCount += 1;
      }
    }
  }
  const monthlySeries = Array.from(monthlyMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  // Period-filtered rows for category breakdown & page rankings
  const activeRows = scopeRows.filter(
    (r) => !monthFilterSet || (r.competencia && monthFilterSet.has(r.competencia))
  );

  const filteredViews = activeRows.reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);
  const filteredEvents = activeRows.reduce((acc, r) => acc + (r.contagemEventos ?? 0), 0);
  const filteredKeyEvents = activeRows.reduce((acc, r) => acc + (r.eventosPrincipais ?? 0), 0);

  // Category aggregation
  const catMap = new Map<
    string,
    { views: number; events: number; keyEvents: number; pageKeys: Set<string> }
  >();
  for (const r of activeRows) {
    const cat = r.categoria || 'Outros';
    const b = catMap.get(cat) || { views: 0, events: 0, keyEvents: 0, pageKeys: new Set() };
    b.views += r.visualizacoes ?? 0;
    b.events += r.contagemEventos ?? 0;
    b.keyEvents += r.eventosPrincipais ?? 0;
    b.pageKeys.add(normalizePathKey(r.chavePagina || r.caminhoOriginal) || r.tituloPagina);
    catMap.set(cat, b);
  }
  const categoryBreakdown: Ga4CategorySummary[] = Array.from(catMap.entries())
    .map(([category, b]) => ({
      category,
      views: b.views,
      pctShare: filteredViews > 0 ? (100 * b.views) / filteredViews : 0,
      events: b.events,
      keyEvents: b.keyEvents,
      pageCount: b.pageKeys.size,
      isOutros: normalizeHeader(category) === 'outros',
    }))
    .sort((a, b) => b.views - a.views);

  // Page aggregation (group by Chave página / normalized path)
  const pageMap = new Map<string, Ga4PageRow[]>();
  for (const r of activeRows) {
    const groupKey =
      normalizePathKey(r.chavePagina || r.caminhoOriginal) ||
      normalizeHeader(r.tituloPagina) ||
      'sem-chave';
    const arr = pageMap.get(groupKey) || [];
    arr.push(r);
    pageMap.set(groupKey, arr);
  }

  const pageRankings: Ga4PageSummary[] = Array.from(pageMap.entries())
    .map(([key, rows]) => {
      const sortedRows = rows.slice().sort((a, b) => a.competencia.localeCompare(b.competencia));
      const latest = sortedRows[sortedRows.length - 1];
      const views = sortedRows.reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);
      const events = sortedRows.reduce((acc, r) => acc + (r.contagemEventos ?? 0), 0);
      const keyEvents = sortedRows.reduce((acc, r) => acc + (r.eventosPrincipais ?? 0), 0);

      // Strict non-additivity rule: active users & views/user only valid on a single exact row
      const isSingleRowExact = sortedRows.length === 1;
      const activeUsersSingleMonth = isSingleRowExact ? sortedRows[0].usuariosAtivos : null;
      const viewsPerUserSingleMonth = isSingleRowExact
        ? sortedRows[0].visualizacoesPorUsuario
        : null;

      const idLpRd = sortedRows.find((r) => r.idLpRd)?.idLpRd || '';
      const chavePagina = sortedRows.find((r) => r.chavePagina)?.chavePagina || latest.caminhoOriginal;
      const path = latest.caminhoOriginal || chavePagina;
      const title =
        sortedRows.find((r) => r.nomeLpRd)?.nomeLpRd ||
        sortedRows.find((r) => r.tituloPagina)?.tituloPagina ||
        path;

      const directRowUrl = sortedRows.find((r) => r.urlPublica || r.statusUrl);
      const resolved =
        urlCatalog.resolve({
          idLpRd,
          chavePagina,
          path,
          name: title,
        }) ||
        (directRowUrl
          ? {
              key,
              label: title,
              url: directRowUrl.urlPublica || directRowUrl.destinoAlternativo,
              status: directRowUrl.statusUrl || 'PENDENTE',
              ...classifyUrlStatus(
                directRowUrl.statusUrl,
                directRowUrl.urlPublica || directRowUrl.destinoAlternativo
              ),
              idLpRd,
              chavePagina,
            }
          : null);

      return {
        key,
        title,
        path,
        chavePagina,
        category: latest.categoria || 'Outros',
        unit: latest.unidade,
        idLpRd,
        exibir: sortedRows.some((r) => r.exibir),
        views,
        pctShare: filteredViews > 0 ? (100 * views) / filteredViews : 0,
        events,
        keyEvents,
        activeUsersSingleMonth,
        viewsPerUserSingleMonth,
        avgEngagementSec: computeWeightedEngagementSec(sortedRows),
        isSingleRowExact,
        hasValidationPendingMonth: sortedRows.some((r) =>
          pendingMonthSet.has(r.competencia)
        ),
        urlInfo: resolved,
        monthlyRows: sortedRows,
      };
    })
    .sort((a, b) => b.views - a.views);

  return {
    hasData: true,
    rawTotalViews,
    managerialTotalViews,
    excludedViews,
    excludedRowsCount,
    filteredViews,
    filteredEvents,
    filteredKeyEvents,
    distinctPagesCount: pageRankings.length,
    availableMonths,
    availableCategories,
    coberturaRows,
    pendingMonths: Array.from(pendingMonthSet).sort(),
    monthlySeries,
    categoryBreakdown,
    pageRankings,
  };
}

const RECRUITMENT_PATH_KEYS = [
  '/talentos',
  '/carreira',
  '/lp-recrutamento-v2',
  '/trabalhe-conosco',
];

function isPressJobArticleRow(r: Ga4PageRow): boolean {
  const cat = normalizeHeader(r.categoria);
  return cat.includes('imprensa') || cat.includes('divulgacao de vagas');
}

function matchesDirectRecruitmentRow(r: Ga4PageRow): boolean {
  if (r.tipoRegistro !== 'PAGINA') return false;
  if (isPressJobArticleRow(r)) return false;
  const keyNorm = normalizePathKey(r.chavePagina || r.caminhoOriginal);
  const pathNorm = normalizePathKey(r.caminhoOriginal);
  if (RECRUITMENT_PATH_KEYS.includes(keyNorm) || RECRUITMENT_PATH_KEYS.includes(pathNorm)) {
    return true;
  }
  const catNorm = normalizeHeader(r.categoria);
  return catNorm === 'recrutamento' || catNorm === 'recrutamento e rh';
}

export function buildGa4RecruitmentData(
  ga4Paginas: Ga4PageRow[],
  urlCatalog: UrlCatalog
): Ga4RecruitmentResult {
  const pageRows = ga4Paginas.filter((r) => r.tipoRegistro === 'PAGINA');
  const managerialTotalViews = pageRows
    .filter((r) => r.exibir)
    .reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);

  const imprensaVagasViews = pageRows
    .filter(isPressJobArticleRow)
    .reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);

  const recRows = pageRows.filter(matchesDirectRecruitmentRow);

  if (!recRows.length && !ga4Paginas.some((r) => r.tipoRegistro === 'LINK')) {
    return {
      hasData: false,
      activeLps: [],
      totals: {
        views: 0,
        events: 0,
        keyEvents: 0,
        shareOfManagerialPct: null,
        activeLpsCount: 0,
        pendingValidationViews: 0,
        pendingValidationMonths: [],
      },
      monthlySeries: [],
      comparativePaths: [],
      gupyPortal: null,
      imprensaVagasViews,
    };
  }

  // 1. Active published RD LPs (strictly distinct confirmed RD LPs, never counting provisional destinations)
  const activeMap = new Map<string, Ga4RecruitmentActiveLp>();
  for (const r of recRows) {
    const statusNorm = normalizeHeader(r.statusUrl);
    const isConfirmedRd =
      statusNorm.includes('confirmado') &&
      (statusNorm.includes('publicada no rd') || statusNorm.includes('pagina publica')) &&
      !statusNorm.includes('provisorio');
    if (!isConfirmedRd) continue;

    const dedupKey = r.idLpRd?.trim() || normalizePathKey(r.chavePagina || r.caminhoOriginal);
    if (!dedupKey || activeMap.has(dedupKey)) continue;

    const urlInfo =
      urlCatalog.resolve({
        idLpRd: r.idLpRd,
        chavePagina: r.chavePagina,
        path: r.caminhoOriginal,
        name: r.nomeLpRd || r.tituloPagina,
      }) || null;

    activeMap.set(dedupKey, {
      idLpRd: r.idLpRd,
      nomeLpRd: r.nomeLpRd || r.tituloPagina || r.chavePagina,
      chavePagina: normalizePathKey(r.chavePagina || r.caminhoOriginal),
      dataAlteracaoRd: r.dataAlteracaoRd,
      statusUrl: r.statusUrl,
      urlInfo,
    });
  }
  const activeLps = Array.from(activeMap.values());

  // 2. Consolidated totals
  const views = recRows.reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);
  const events = recRows.reduce((acc, r) => acc + (r.contagemEventos ?? 0), 0);
  const keyEvents = recRows.reduce((acc, r) => acc + (r.eventosPrincipais ?? 0), 0);
  const shareOfManagerialPct =
    managerialTotalViews > 0 ? (100 * views) / managerialTotalViews : null;

  const pendingMonthSet = new Set<string>();
  for (const r of ga4Paginas) {
    if (
      r.competencia &&
      (isValidationPendingText(r.coberturaStatus) ||
        (r.tipoRegistro === 'COBERTURA' && isValidationPendingText(r.observacoes)))
    ) {
      pendingMonthSet.add(r.competencia);
    }
  }
  const pendingValidationViews = recRows
    .filter((r) => pendingMonthSet.has(r.competencia))
    .reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);

  // 3. Historical monthly series
  const monthBuckets = new Map<
    string,
    { views: number; events: number; keyEvents: number; isValidationPending: boolean; notes: Set<string> }
  >();
  for (const r of recRows) {
    if (!r.competencia) continue;
    const b = monthBuckets.get(r.competencia) || {
      views: 0,
      events: 0,
      keyEvents: 0,
      isValidationPending: pendingMonthSet.has(r.competencia),
      notes: new Set<string>(),
    };
    b.views += r.visualizacoes ?? 0;
    b.events += r.contagemEventos ?? 0;
    b.keyEvents += r.eventosPrincipais ?? 0;
    if (r.coberturaStatus) b.notes.add(r.coberturaStatus);
    monthBuckets.set(r.competencia, b);
  }
  const monthlySeries = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, b]) => ({
      month,
      views: b.views,
      events: b.events,
      keyEvents: b.keyEvents,
      isValidationPending: b.isValidationPending,
      statusNote: Array.from(b.notes).join(' · ') || (b.isValidationPending ? 'Cobertura a validar' : 'Mensal GA4'),
    }));

  // 4. Comparative paths (4 paths kept strictly unmerged; trailing slashes like /talentos/ grouped under /talentos)
  const pathGroups = new Map<string, Ga4PageRow[]>();
  for (const k of RECRUITMENT_PATH_KEYS) {
    pathGroups.set(k, []);
  }
  for (const r of recRows) {
    const basePath = normalizePathKey(r.chavePagina || r.caminhoOriginal);
    if (!basePath) continue;
    const arr = pathGroups.get(basePath) || [];
    arr.push(r);
    pathGroups.set(basePath, arr);
  }

  const comparativePaths: Ga4RecruitmentPathRow[] = Array.from(pathGroups.entries())
    .filter(([, rows]) => rows.length > 0)
    .map(([basePath, rows]) => {
      const sorted = rows.slice().sort((a, b) => a.competencia.localeCompare(b.competencia));
      const pViews = sorted.reduce((acc, r) => acc + (r.visualizacoes ?? 0), 0);
      const pEvents = sorted.reduce((acc, r) => acc + (r.contagemEventos ?? 0), 0);
      const pKeyEvents = sorted.reduce((acc, r) => acc + (r.eventosPrincipais ?? 0), 0);
      const rawPaths = Array.from(new Set(sorted.map((r) => r.caminhoOriginal || basePath)));
      const metaRow = sorted.find((r) => r.urlPublica || r.statusUrl || r.destinoAlternativo) || sorted[sorted.length - 1];
      const statusUrl = metaRow.statusUrl || '';
      const isProvisional = normalizeHeader(statusUrl).includes('provisorio');
      const destinoAlternativo = metaRow.destinoAlternativo || '';
      const chaveDestino = metaRow.chaveDestino || '';

      const urlInfo =
        urlCatalog.resolve({
          idLpRd: metaRow.idLpRd,
          chavePagina: basePath,
          path: basePath,
          name: metaRow.nomeLpRd || metaRow.tituloPagina,
        }) ||
        (metaRow.urlPublica || destinoAlternativo
          ? {
              key: basePath,
              label: metaRow.nomeLpRd || metaRow.tituloPagina || basePath,
              url: metaRow.urlPublica || destinoAlternativo,
              status: statusUrl,
              ...classifyUrlStatus(statusUrl, metaRow.urlPublica || destinoAlternativo),
              idLpRd: metaRow.idLpRd,
              chavePagina: basePath,
              destinoAlternativo,
              chaveDestino,
            }
          : null);

      let historicalEquivalenceNote = '';
      if (isProvisional) {
        historicalEquivalenceNote =
          metaRow.observacoes ||
          `Destino alternativo (${chaveDestino || destinoAlternativo || 'Carreira'}); não comprova equivalência histórica com ${basePath}.`;
      }

      return {
        basePath,
        rawPaths,
        title: metaRow.nomeLpRd || metaRow.tituloPagina || basePath,
        views: pViews,
        pctRecruitment: views > 0 ? (100 * pViews) / views : 0,
        events: pEvents,
        keyEvents: pKeyEvents,
        avgEngagementSec: computeWeightedEngagementSec(sorted),
        statusUrl,
        destinoAlternativo,
        chaveDestino,
        isProvisional,
        historicalEquivalenceNote,
        urlInfo,
        monthlyRows: sorted,
      };
    })
    .sort((a, b) => b.views - a.views);

  // 5. Gupy LINK row
  const linkRow = ga4Paginas.find((r) => {
    if (r.tipoRegistro !== 'LINK') return false;
    const text = normalizeHeader(`${r.tituloPagina} ${r.nomeLpRd} ${r.chavePagina} ${r.urlPublica}`);
    return text.includes('gupy') || text.includes('vaga') || text.includes('portal');
  }) || ga4Paginas.find((r) => r.tipoRegistro === 'LINK' && Boolean(r.urlPublica));

  const gupyPortal = linkRow
    ? {
        label: linkRow.tituloPagina || linkRow.nomeLpRd || 'Portal oficial de vagas (Gupy)',
        url: linkRow.urlPublica || linkRow.destinoAlternativo,
        status: linkRow.statusUrl || 'CONFIRMADO - página pública',
        observacoes: linkRow.observacoes,
      }
    : null;

  return {
    hasData: recRows.length > 0 || Boolean(gupyPortal),
    activeLps,
    totals: {
      views,
      events,
      keyEvents,
      shareOfManagerialPct,
      activeLpsCount: activeLps.length,
      pendingValidationViews,
      pendingValidationMonths: Array.from(pendingMonthSet).sort(),
    },
    monthlySeries,
    comparativePaths,
    gupyPortal,
    imprensaVagasViews,
  };
}

export function getClinicalLpGa4Metrics(
  ga4Paginas: Ga4PageRow[],
  lpMeta: { rdId: string; name: string; chavePagina?: string },
  months: string[]
): ClinicalLpGa4Metrics {
  const monthSet = new Set(months);
  const matching = ga4Paginas.filter((r) => {
    if (r.tipoRegistro !== 'PAGINA') return false;
    if (monthSet.size > 0 && r.competencia && !monthSet.has(r.competencia)) return false;
    if (lpMeta.rdId && r.idLpRd && r.idLpRd.trim() === lpMeta.rdId.trim()) return true;
    if (lpMeta.chavePagina) {
      const k1 = normalizePathKey(lpMeta.chavePagina);
      const k2 = normalizePathKey(r.chavePagina || r.caminhoOriginal);
      if (k1 && k2 && k1 === k2) return true;
    }
    if (r.nomeLpRd && normalizeHeader(r.nomeLpRd) === normalizeHeader(lpMeta.name)) return true;
    return false;
  });

  if (!matching.length) {
    return {
      idLpRd: lpMeta.rdId,
      chavePagina: lpMeta.chavePagina || '',
      views: null,
      events: null,
      keyEvents: null,
      avgEngagementSec: null,
      activeUsersSingleMonth: null,
      viewsPerUserSingleMonth: null,
      monthlyRows: [],
    };
  }

  const viewsArr = matching.map((r) => r.visualizacoes).filter(okNum);
  const eventsArr = matching.map((r) => r.contagemEventos).filter(okNum);
  const keyArr = matching.map((r) => r.eventosPrincipais).filter(okNum);
  const isSingleRow = matching.length === 1;

  return {
    idLpRd: lpMeta.rdId,
    chavePagina: matching[0].chavePagina || lpMeta.chavePagina || '',
    views: viewsArr.length ? viewsArr.reduce((a, b) => a + b, 0) : null,
    events: eventsArr.length ? eventsArr.reduce((a, b) => a + b, 0) : null,
    keyEvents: keyArr.length ? keyArr.reduce((a, b) => a + b, 0) : null,
    avgEngagementSec: computeWeightedEngagementSec(matching),
    activeUsersSingleMonth: isSingleRow ? matching[0].usuariosAtivos : null,
    viewsPerUserSingleMonth: isSingleRow ? matching[0].visualizacoesPorUsuario : null,
    monthlyRows: matching.slice().sort((a, b) => a.competencia.localeCompare(b.competencia)),
  };
}
