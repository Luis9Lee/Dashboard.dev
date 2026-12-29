import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BR_UF_NAMES,
  ExecDataset,
  ExecMonth,
  ExecShareOfSearchInfo,
  ShareSeoHistoryPoint,
  ShareRedesMonthPoint,
  ShareUfCompetitorRow,
  ShareUfVolumeAvailability,
  getExecShareBrandsForCompetence,
  getExecShareCadastroUfData,
  getExecShareExpansionData,
  getExecShareRedesData,
} from '../../data/execEngine';
import {
  csvEscape,
  divStrict,
  downloadCsvFile,
  fmtMonthOnlyName,
  fmtMonthShort,
  fmtNum,
  fmtPctFrac,
  okNum,
} from '../../data/dashUtils';
import { normalizeHeader } from '../../data/parse';
import { DashEvolutionChart } from '../shared/DashSvgChart';
import { BrazilUfMap, MapCountFilter, MapViewMode, getStatusCssKey } from './BrazilUfMap';
import { ShareCompetitorModal } from './ShareCompetitorModal';

export type ShareDrawerTab = 'overview' | 'map' | 'redes' | 'seo';

const REDES_PALETTE = [
  '#17468e',
  '#0d9488',
  '#d97706',
  '#7c3aed',
  '#e11d48',
  '#0284c7',
  '#475569',
];

const AVAILABILITY_LABELS: Record<ShareUfVolumeAvailability, string> = {
  with_volume: 'Com volume > 0',
  zero_estimated: 'Zero estimado (0)',
  no_semrush_return: 'Sem retorno Semrush (—)',
  excluded_or_unmapped: 'Sem termo / excluído',
};

function isHttpUrl(url: string | null | undefined): boolean {
  return !!url && /^https?:\/\//i.test(url.trim());
}

function formatPpDelta(delta: number | null | undefined): string {
  if (!okNum(delta)) return '—';
  const sign = delta > 0 ? '+' : '';
  return `${sign}${fmtNum(delta, 2)} p.p.`;
}

function getCoverageTagClass(status: string | null | undefined): string {
  const k = getStatusCssKey(status);
  if (k === 'Coberto') return 'sos-tag--good';
  if (k === 'Parcial') return 'sos-tag--info';
  if (k === 'Lacuna crítica') return 'sos-tag--crit';
  return 'sos-tag--neutral';
}

interface Props {
  dataset: ExecDataset;
  selectedMonths: ExecMonth[];
  shareInfo: ExecShareOfSearchInfo;
  onToast: (msg: string) => void;
  renderHistoryPanel: () => React.ReactNode;
  renderLinks: (keys: string[]) => React.ReactNode;
}

export const ExecShareOfSearchDrawer: React.FC<Props> = ({
  dataset,
  selectedMonths,
  shareInfo,
  onToast,
  renderHistoryPanel,
  renderLinks,
}) => {
  const m = selectedMonths[selectedMonths.length - 1] || dataset.months[dataset.months.length - 1];
  const [activeTab, setActiveTab] = useState<ShareDrawerTab>('overview');

  // ---------- ORIGINAL 5-BRAND DATA ----------
  const originalCompetence = shareInfo.competence || m?.month || '';
  const originalBrands = useMemo(
    () => getExecShareBrandsForCompetence(dataset, originalCompetence),
    [dataset, originalCompetence]
  );
  const originalBrandsTotal = useMemo(
    () => originalBrands.reduce((acc, b) => acc + b.volume, 0),
    [originalBrands]
  );
  const janShare = dataset.months[0]?.share ?? null;
  const shareDeltaJan =
    okNum(shareInfo.value) && okNum(janShare) ? shareInfo.value - janShare : null;
  const [overviewBasketView, setOverviewBasketView] = useState<'original' | 'redes'>('original');

  // ---------- STRATEGIC NETWORKS (REDES_EMAIL_V1 — 7 MARCAS) ----------
  const redesData = useMemo(
    () => getExecShareRedesData(dataset, m?.month),
    [dataset, m?.month]
  );

  const [redesMonth, setRedesMonth] = useState<string>(redesData.defaultCompetence || '');
  const [redesMetric, setRedesMetric] = useState<'share' | 'volume'>('share');
  const [redesFrom, setRedesFrom] = useState<string>(redesData.months[0]?.month || '');
  const [redesTo, setRedesTo] = useState<string>(redesData.months.at(-1)?.month || '');
  const [redesSpan, setRedesSpan] = useState<3 | 6 | 12 | 'custom'>(12);
  const [selectedRedesBrands, setSelectedRedesBrands] = useState<string[]>(() =>
    redesData.brands.map((b) => b.brand)
  );
  const [showRedesTable, setShowRedesTable] = useState(false);

  useEffect(() => {
    if (redesData.defaultCompetence) setRedesMonth(redesData.defaultCompetence);
    if (redesData.months.length > 0) {
      setRedesFrom(redesData.months[0].month);
      setRedesTo(redesData.months[redesData.months.length - 1].month);
      setRedesSpan(12);
    }
    if (redesData.brands.length > 0) {
      setSelectedRedesBrands(redesData.brands.map((b) => b.brand));
    }
  }, [redesData.defaultCompetence, redesData.months.length, redesData.brands.length]);

  const activeRedesMonth =
    redesMonth && redesData.standingsByMonth[redesMonth]
      ? redesMonth
      : redesData.defaultCompetence || redesData.months.at(-1)?.month || '';
  const activeStandings = useMemo(
    () => (activeRedesMonth ? redesData.standingsByMonth[activeRedesMonth] || [] : []),
    [redesData.standingsByMonth, activeRedesMonth]
  );
  const activeRedesPoint = useMemo(
    () => redesData.months.find((pt) => pt.month === activeRedesMonth) || null,
    [redesData.months, activeRedesMonth]
  );
  const pdStanding = activeStandings.find((s) => s.meta.isPd) || null;

  const brandColorMap = useMemo(() => {
    const map = new Map<string, string>();
    let colorIdx = 1;
    for (const b of redesData.brands) {
      if (b.isPd) {
        map.set(b.brand, REDES_PALETTE[0]);
      } else {
        map.set(b.brand, REDES_PALETTE[colorIdx % REDES_PALETTE.length]);
        colorIdx++;
      }
    }
    return map;
  }, [redesData.brands]);

  const applyRedesSpan = (span: 3 | 6 | 12) => {
    setRedesSpan(span);
    if (!redesData.months.length) return;
    const endIdx = Math.max(
      0,
      redesData.months.findIndex((x) => x.month === activeRedesMonth)
    );
    const resolvedEndIdx = endIdx >= 0 ? endIdx : redesData.months.length - 1;
    const startIdx = span === 12 ? 0 : Math.max(0, resolvedEndIdx - (span - 1));
    setRedesFrom(redesData.months[startIdx].month);
    setRedesTo(
      span === 12
        ? redesData.months[redesData.months.length - 1].month
        : redesData.months[resolvedEndIdx].month
    );
  };

  const visibleRedesMonths = useMemo(
    () =>
      redesData.months.filter(
        (pt) => (!redesFrom || pt.month >= redesFrom) && (!redesTo || pt.month <= redesTo)
      ),
    [redesData.months, redesFrom, redesTo]
  );

  const toggleRedesBrand = (brandName: string) => {
    setSelectedRedesBrands((prev) => {
      if (prev.includes(brandName)) {
        if (prev.length === 1) return prev;
        return prev.filter((b) => b !== brandName);
      }
      return [...prev, brandName];
    });
  };

  // ---------- MAPA POR UF & CONCORRENTES ----------
  const ufData = useMemo(() => getExecShareCadastroUfData(dataset), [dataset]);
  const expData = useMemo(() => getExecShareExpansionData(dataset), [dataset]);

  const [ufSearch, setUfSearch] = useState('');
  const [ufFilter, setUfFilter] = useState('ALL');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [confidenceFilter, setConfidenceFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | ShareUfVolumeAvailability>('ALL');
  const [mapViewMode, setMapViewMode] = useState<MapViewMode>('count');
  const [mapStatusFilter, setMapStatusFilter] = useState('ALL');
  const [mapCountFilter, setMapCountFilter] = useState<MapCountFilter>('ALL');
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showDataQuality, setShowDataQuality] = useState(false);
  const [detailCompetitor, setDetailCompetitor] = useState<ShareUfCompetitorRow | null>(null);

  const advancedFiltersCount =
    (priorityFilter !== 'ALL' ? 1 : 0) +
    (typeFilter !== 'ALL' ? 1 : 0) +
    (confidenceFilter !== 'ALL' ? 1 : 0) +
    (availabilityFilter !== 'ALL' ? 1 : 0);

  const hasActiveFilters =
    ufSearch.trim() !== '' ||
    ufFilter !== 'ALL' ||
    regionFilter !== 'ALL' ||
    mapStatusFilter !== 'ALL' ||
    mapCountFilter !== 'ALL' ||
    advancedFiltersCount > 0;

  const resetUfFilters = () => {
    setUfSearch('');
    setUfFilter('ALL');
    setRegionFilter('ALL');
    setPriorityFilter('ALL');
    setTypeFilter('ALL');
    setConfidenceFilter('ALL');
    setAvailabilityFilter('ALL');
    setMapStatusFilter('ALL');
    setMapCountFilter('ALL');
  };

  const handleSelectUf = (uf: string) => {
    setUfFilter(uf);
    if (uf !== 'ALL') {
      setRegionFilter('ALL');
    }
  };

  const handleChangeMapViewMode = (mode: MapViewMode) => {
    setMapViewMode(mode);
    if (mode === 'count') {
      setMapStatusFilter('ALL');
    } else {
      setMapCountFilter('ALL');
    }
  };

  const selectedCoverageRow = useMemo(
    () =>
      ufFilter !== 'ALL'
        ? ufData.coverageRows.find((r) => r.uf.toUpperCase() === ufFilter.toUpperCase()) || null
        : null,
    [ufData.coverageRows, ufFilter]
  );

  const selectedUfCompetitors = useMemo(
    () =>
      ufFilter !== 'ALL'
        ? ufData.competitors.filter((c) => c.uf.toUpperCase() === ufFilter.toUpperCase())
        : [],
    [ufData.competitors, ufFilter]
  );

  const coverageSummary = useMemo(() => {
    const counts = { Coberto: 0, Parcial: 0, 'Lacuna crítica': 0, Lacuna: 0 };
    for (const r of ufData.coverageRows) {
      const k = getStatusCssKey(r.status);
      counts[k] += 1;
    }
    return counts;
  }, [ufData.coverageRows]);

  const nationalRecordsCount = useMemo(
    () => ufData.competitors.filter((c) => c.isNationalScope).length,
    [ufData.competitors]
  );

  const filteredCompetitors = useMemo(() => {
    const q = normalizeHeader(ufSearch.trim());
    return ufData.competitors.filter((row) => {
      if (ufFilter !== 'ALL' && row.uf.toUpperCase() !== ufFilter.toUpperCase()) return false;
      if (regionFilter !== 'ALL' && row.regiao !== regionFilter) return false;
      if (mapViewMode === 'coverage' && mapStatusFilter !== 'ALL') {
        if (row.isNationalScope) return false;
        if (getStatusCssKey(row.ufCoverageStatus) !== mapStatusFilter) return false;
      }
      if (mapViewMode === 'count' && mapCountFilter !== 'ALL') {
        if (mapCountFilter === 'mapped' && row.isNationalScope) return false;
        if (mapCountFilter === 'unmapped') return false;
      }
      if (priorityFilter !== 'ALL' && row.prioridade !== priorityFilter) return false;
      if (typeFilter !== 'ALL' && row.tipoClinica !== typeFilter) return false;
      if (confidenceFilter !== 'ALL' && row.confiancaEvidencia !== confidenceFilter) return false;
      if (availabilityFilter !== 'ALL' && row.volumeAvailability !== availabilityFilter) return false;
      if (q) {
        const hay = normalizeHeader(
          `${row.concorrente} ${row.termoSugerido} ${row.displayTerm} ${row.uf} ${BR_UF_NAMES[row.uf] || ''} ${row.regiao} ${row.presencaEstado} ${row.tipoClinica} ${row.observacao} ${row.variantProxy?.termoAlternativo || ''}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    ufData.competitors,
    ufSearch,
    ufFilter,
    regionFilter,
    mapViewMode,
    mapStatusFilter,
    mapCountFilter,
    priorityFilter,
    typeFilter,
    confidenceFilter,
    availabilityFilter,
  ]);

  const filteredDistinctCounts = useMemo(() => {
    const allKeys = new Set<string>();
    const eligibleKeys = new Set<string>();
    for (const c of filteredCompetitors) {
      allKeys.add(c.brandDedupKey);
      if (!c.isExcludedFromDenominator) eligibleKeys.add(c.brandDedupKey);
    }
    return {
      distinct: allKeys.size,
      eligible: eligibleKeys.size,
      excludedRows: filteredCompetitors.filter((c) => c.isExcludedFromDenominator).length,
    };
  }, [filteredCompetitors]);

  // Quality audit lists (ambiguous terms, unit divergences, gap UFs)
  const unitDivergences = useMemo(() => {
    const seen = new Set<string>();
    const list: { brand: string; uf: string; divergence: string }[] = [];
    for (const c of ufData.competitors) {
      if (!c.divergenciaUnidades) continue;
      if (seen.has(c.brandDedupKey)) continue;
      seen.add(c.brandDedupKey);
      list.push({ brand: c.concorrente, uf: c.ufsForBrand.join(', '), divergence: c.divergenciaUnidades });
    }
    return list;
  }, [ufData.competitors]);

  const ambiguousTerms = useMemo(() => {
    const seen = new Set<string>();
    const list: { brand: string; term: string; ambiguity: string; ufs: string }[] = [];
    for (const c of ufData.competitors) {
      const n = normalizeHeader(c.ambiguity);
      if (!n || n === 'baixa' || n === '-' || n === '—') continue;
      if (seen.has(c.brandDedupKey)) continue;
      seen.add(c.brandDedupKey);
      list.push({
        brand: c.concorrente,
        term: c.termoSugerido,
        ambiguity: c.ambiguity,
        ufs: c.ufsForBrand.join(', '),
      });
    }
    return list;
  }, [ufData.competitors]);

  const gapCoverageRows = useMemo(
    () =>
      ufData.coverageRows.filter((r) => {
        const k = getStatusCssKey(r.status);
        return k === 'Lacuna crítica' || k === 'Lacuna';
      }),
    [ufData.coverageRows]
  );

  // ---------- TAB 4: SEO E PALAVRAS-CHAVE ----------
  const [seoCompetitorFilter, setSeoCompetitorFilter] = useState('ALL');
  const [seoDataTypeFilter, setSeoDataTypeFilter] = useState<
    'ALL' | 'seo_current' | 'seo_history' | 'expanded_terms' | 'term_history'
  >('ALL');
  const [seoPeriodFilter, setSeoPeriodFilter] = useState('ALL');
  const [seoAvailabilityFilter, setSeoAvailabilityFilter] = useState<
    'ALL' | 'with_data' | 'zero_estimated' | 'no_return'
  >('ALL');
  const [includeBroadOperatorScopes, setIncludeBroadOperatorScopes] = useState(false);
  const [seoChartMetric, setSeoChartMetric] = useState<
    'organicTraffic' | 'organicKeywords' | 'top3' | 'top10'
  >('organicTraffic');
  const [selectedSeoDomains, setSelectedSeoDomains] = useState<string[]>(() =>
    expData.seoHistoryDomains.map((d) => d.dominio)
  );

  useEffect(() => {
    if (expData.seoHistoryDomains.length > 0 && selectedSeoDomains.length === 0) {
      setSelectedSeoDomains(expData.seoHistoryDomains.map((d) => d.dominio));
    }
  }, [expData.seoHistoryDomains.length]);

  const seoCompetitorOptions = useMemo(() => {
    const names = new Set<string>();
    for (const s of expData.seoCurrentRows) if (s.marca) names.add(s.marca);
    for (const e of expData.expandedTerms) if (e.marca) names.add(e.marca);
    for (const h of expData.termHistoryRows) if (h.marca) names.add(h.marca);
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [expData]);

  const seoPeriodOptions = useMemo(() => {
    const set = new Set<string>([
      ...expData.seoHistoryMonths,
      ...expData.termHistoryCompetences,
    ]);
    return Array.from(set).sort();
  }, [expData.seoHistoryMonths, expData.termHistoryCompetences]);

  const filteredSeoCurrent = useMemo(() => {
    return expData.seoCurrentRows.filter((row) => {
      if (!includeBroadOperatorScopes && !row.isOwnDomainScope && seoCompetitorFilter === 'ALL') {
        return false;
      }
      if (
        seoCompetitorFilter !== 'ALL' &&
        normalizeHeader(row.marca) !== normalizeHeader(seoCompetitorFilter)
      ) {
        return false;
      }
      if (seoAvailabilityFilter === 'with_data' && !(okNum(row.organicTraffic) && row.organicTraffic > 0)) {
        return false;
      }
      if (seoAvailabilityFilter === 'zero_estimated' && row.organicTraffic !== 0) {
        return false;
      }
      if (
        seoAvailabilityFilter === 'no_return' &&
        row.availability !== 'no_semrush_return' &&
        row.availability !== 'no_own_domain'
      ) {
        return false;
      }
      return true;
    });
  }, [expData.seoCurrentRows, includeBroadOperatorScopes, seoCompetitorFilter, seoAvailabilityFilter]);

  const seoChartPoints = useMemo(() => {
    const months =
      seoPeriodFilter !== 'ALL' && expData.seoHistoryMonths.includes(seoPeriodFilter)
        ? [seoPeriodFilter]
        : expData.seoHistoryMonths;

    return months.map((comp) => {
      const byDomain: Record<string, ShareSeoHistoryPoint> = {};
      for (const row of expData.seoHistoryRows) {
        if (row.competencia !== comp) continue;
        byDomain[row.dominio] = row;
      }
      return { month: comp, byDomain };
    });
  }, [expData.seoHistoryRows, expData.seoHistoryMonths, seoPeriodFilter]);

  const filteredExpandedTerms = useMemo(() => {
    return expData.expandedTerms.filter((row) => {
      if (
        seoCompetitorFilter !== 'ALL' &&
        !normalizeHeader(row.marca).includes(normalizeHeader(seoCompetitorFilter.replace(/\(baseline\)/gi, '')))
      ) {
        return false;
      }
      if (seoAvailabilityFilter === 'with_data' && row.availability !== 'with_volume') return false;
      if (seoAvailabilityFilter === 'zero_estimated' && row.availability !== 'zero_estimated') return false;
      if (seoAvailabilityFilter === 'no_return' && row.availability !== 'no_semrush_return') return false;
      return true;
    });
  }, [expData.expandedTerms, seoCompetitorFilter, seoAvailabilityFilter]);

  const filteredTermHistory = useMemo(() => {
    // Group by (termo, marca) across competences (jan/abr/jul/out)
    const map = new Map<
      string,
      {
        termo: string;
        marca: string;
        ufs: string[];
        byComp: Record<string, { volume: number | null; availability: string }>;
      }
    >();
    for (const r of expData.termHistoryRows) {
      if (
        seoCompetitorFilter !== 'ALL' &&
        !normalizeHeader(r.marca).includes(normalizeHeader(seoCompetitorFilter.replace(/\(baseline\)/gi, '')))
      ) {
        continue;
      }
      if (seoPeriodFilter !== 'ALL' && r.competencia !== seoPeriodFilter) continue;
      if (seoAvailabilityFilter === 'with_data' && r.availability !== 'with_volume') continue;
      if (seoAvailabilityFilter === 'zero_estimated' && r.availability !== 'zero_estimated') continue;
      if (seoAvailabilityFilter === 'no_return' && r.availability !== 'no_semrush_return') continue;

      const key = `${normalizeHeader(r.termo)}|${normalizeHeader(r.marca)}`;
      const entry = map.get(key) || { termo: r.termo, marca: r.marca, ufs: r.ufs, byComp: {} };
      entry.byComp[r.competencia] = { volume: r.volume, availability: r.availability };
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.marca.localeCompare(b.marca, 'pt-BR'));
  }, [expData.termHistoryRows, seoCompetitorFilter, seoPeriodFilter, seoAvailabilityFilter]);

  // ---------- CSV EXPORTERS ----------
  const handleExportRedesCsv = () => {
    const header = [
      'Competência',
      'Posição',
      'Empate',
      'Marca',
      'Termo pesquisado',
      'Volume estimado (BR)',
      'Participação (%)',
      'Total da cesta (7 marcas)',
      'Variação mês ant. (p.p.)',
      'Variação jan (p.p.)',
      'Unidades (e-mail)',
      'Divergência unidades',
      'Presença (e-mail)',
      'Site',
      'Ressalva metodológica',
    ];
    const rows: string[][] = [];
    for (const pt of redesData.months) {
      const standings = redesData.standingsByMonth[pt.month] || [];
      for (const s of standings) {
        rows.push([
          pt.month,
          String(s.rank),
          s.isTie ? 'SIM' : 'NÃO',
          s.meta.brand,
          s.meta.termo,
          okNum(s.volume) ? String(s.volume) : '',
          okNum(s.sharePct) ? fmtNum(s.sharePct, 2) : '',
          okNum(pt.totalVolume) ? String(pt.totalVolume) : '',
          formatPpDelta(s.deltaPrevMonthPp),
          formatPpDelta(s.deltaJanPp),
          okNum(s.meta.unidadesEmail) ? String(s.meta.unidadesEmail) : 'Não informado',
          s.meta.unitDivergence || '',
          s.meta.presencaEmail,
          s.meta.site,
          s.meta.ressalva,
        ]);
      }
    }
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
    downloadCsvFile(csv, `ShareOfSearch_RedesEstrategicas_${activeRedesMonth || '2026'}.csv`);
    onToast('CSV de Redes Estratégicas exportado');
  };

  const handleExportCompetitorsCsv = (rowsToExport: ShareUfCompetitorRow[]) => {
    const header = [
      'UF',
      'Região',
      'Status cobertura UF',
      'Concorrente',
      'Multi-UF',
      'UFs mapeadas',
      'Prioridade p/ SoS',
      'Incluir cesta ampliada',
      'Tipo de clínica',
      'Confiança da evidência',
      'Presença no estado',
      'Termo de busca sugerido',
      'Ambiguidade do termo',
      'Volume nacional BR (termo principal)',
      'Buscas mensais BR (card)',
      'Termo exibido no card',
      'Termo alternativo ativo no card',
      'Status retorno Semrush',
      'Tráfego orgânico SEO',
      'Palavras-chave SEO',
      'Top 3 SEO',
      'Top 10 SEO',
      'Escopo SEO',
      'Variante alternativa (não aditiva)',
      'Volume variante (não aditiva)',
      'Site da clínica',
      'Fonte',
      'URL da fonte',
      'Observação',
    ];
    const rows = rowsToExport.map((c) => [
      c.uf,
      c.regiao,
      c.ufCoverageStatus || '',
      c.concorrente,
      c.isMultiUf ? 'SIM' : 'NÃO',
      c.ufsForBrand.join(', '),
      c.prioridade,
      c.incluirNaCestaAmpliada ? 'SIM' : 'NÃO (Excluir)',
      c.tipoClinica,
      c.confiancaEvidencia,
      c.presencaEstado,
      c.termoSugerido,
      c.ambiguity,
      c.isExcludedFromDenominator
        ? 'Excluído do denominador'
        : okNum(c.volume)
          ? String(c.volume)
          : 'Sem retorno',
      c.isExcludedFromDenominator
        ? 'Excluído do denominador'
        : okNum(c.displayVolume)
          ? String(c.displayVolume)
          : 'Sem retorno',
      c.displayTerm,
      c.displayIsAlternative ? 'SIM' : 'NÃO',
      c.volumeStatus,
      okNum(c.seoCurrent?.organicTraffic) ? String(c.seoCurrent!.organicTraffic) : '',
      okNum(c.seoCurrent?.organicKeywords) ? String(c.seoCurrent!.organicKeywords) : '',
      okNum(c.seoCurrent?.top3) ? String(c.seoCurrent!.top3) : '',
      okNum(c.seoCurrent?.top10) ? String(c.seoCurrent!.top10) : '',
      c.seoCurrent?.escopo || '',
      c.variantProxy ? c.variantProxy.termoAlternativo : '',
      c.variantProxy && okNum(c.variantProxy.volume) ? String(c.variantProxy.volume) : '',
      c.siteClinica,
      c.fonte,
      c.urlFonte,
      c.observacao,
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
    downloadCsvFile(csv, `ShareOfSearch_Concorrentes_UF_${m?.month || '2026'}.csv`);
    onToast(`CSV com ${rowsToExport.length} registros por UF exportado`);
  };

  const handleExportCoverageCsv = () => {
    const header = [
      'UF',
      'Nome do Estado',
      'Região',
      'Status',
      'Linhas mapeadas',
      'Marcas distintas',
      'Termos com volume BR > 0',
      'Próximo passo',
      'Nota',
    ];
    const rows = ufData.coverageRows.map((c) => [
      c.uf,
      c.ufName,
      c.regiao,
      c.status,
      String(c.linhasMapeadas),
      String(c.distinctCompetitorCount),
      String(c.termsWithVolumeCount),
      c.proximoPasso,
      c.nota,
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
    downloadCsvFile(csv, `ShareOfSearch_Cobertura_27UFs_${m?.month || '2026'}.csv`);
    onToast('CSV de cobertura dos 27 estados exportado');
  };

  const handleExportSeoCsv = () => {
    const header = [
      'Marca',
      'Domínio / Alvo',
      'Escopo',
      'Status',
      'Rank BR',
      'Tráfego orgânico est.',
      'Palavras-chave orgânicas',
      'Top 3',
      'Top 4-10',
      'Top 10 (inclui Top 3)',
      'Tráfego pago est.',
      'Palavras-chave pagas',
      'Nota',
    ];
    const rows = expData.seoCurrentRows.map((s) => [
      s.marca,
      s.dominio,
      s.escopo,
      s.status,
      okNum(s.rank) ? String(s.rank) : '',
      okNum(s.organicTraffic) ? String(s.organicTraffic) : '',
      okNum(s.organicKeywords) ? String(s.organicKeywords) : '',
      okNum(s.top3) ? String(s.top3) : '',
      okNum(s.top4to10) ? String(s.top4to10) : '',
      okNum(s.top10) ? String(s.top10) : '',
      okNum(s.paidTraffic) ? String(s.paidTraffic) : '',
      okNum(s.paidKeywords) ? String(s.paidKeywords) : '',
      s.nota,
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
    downloadCsvFile(csv, `ShareOfSearch_SEO_Dominios_${m?.month || '2026'}.csv`);
    onToast('CSV de SEO por domínio exportado');
  };

  const handleExportExpandedTermsCsv = () => {
    const header = [
      'Marca',
      'UFs',
      'Termo original',
      'Termo consultado',
      'Classe',
      'Volume BR',
      'Status',
      'CPC (USD)',
      'Concorrência Ads (0-1)',
      'Dificuldade SEO (0-100)',
      'Tendência (12 pos.)',
      'Nota',
    ];
    const rows = filteredExpandedTerms.map((t) => [
      t.marca,
      t.ufs.join(', '),
      t.termoOriginal,
      t.termo,
      t.classe,
      okNum(t.volume) ? String(t.volume) : '',
      t.status,
      okNum(t.cpcUsd) ? fmtNum(t.cpcUsd, 2) : '',
      okNum(t.concorrenciaAds) ? fmtNum(t.concorrenciaAds, 2) : '',
      okNum(t.dificuldadeSeo) ? fmtNum(t.dificuldadeSeo, 0) : '',
      t.trend ? t.trend.join(' | ') : '',
      t.nota,
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
    downloadCsvFile(csv, `ShareOfSearch_PalavrasChave_Ampliadas_${m?.month || '2026'}.csv`);
    onToast(`CSV com ${filteredExpandedTerms.length} termos exportado`);
  };

  // Max helpers for horizontal bars
  const maxOriginalVol = Math.max(...originalBrands.map((b) => b.volume), 1);
  const maxRedesVol = Math.max(...activeStandings.map((s) => s.volume || 0), 1);
  const maxSeoTraffic = Math.max(
    ...filteredSeoCurrent.map((s) => (okNum(s.organicTraffic) ? s.organicTraffic : 0)),
    1
  );

  return (
    <div className="vis-drawer-wrap sos-drawer-wrap">
      {/* 4 INTERNAL TABS */}
      <div className="vis-tabs" role="tablist" aria-label="Central de inteligência competitiva — Share of Search">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          className={`vis-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Visão geral
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'map'}
          className={`vis-tab-btn ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => setActiveTab('map')}
        >
          Mapa por UF
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'redes'}
          className={`vis-tab-btn ${activeTab === 'redes' ? 'active' : ''}`}
          onClick={() => setActiveTab('redes')}
        >
          Redes estratégicas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'seo'}
          className={`vis-tab-btn ${activeTab === 'seo' ? 'active' : ''}`}
          onClick={() => setActiveTab('seo')}
        >
          SEO e Palavras-chave
        </button>
      </div>

      {/* =====================================================================
          ABA 1 — VISÃO GERAL
         ===================================================================== */}
      {activeTab === 'overview' && (
        <div className="vis-tab-panel" role="tabpanel" aria-label="Visão geral">
          {/* Executive Intelligence Summary Cards */}
          <div className="sos-kpi-grid">
            <div className="detail-stat sos-kpi-accent">
              <label>Share of Search original (5 marcas)</label>
              <strong className="tabular-nums">
                {okNum(shareInfo.value) ? `${fmtNum(shareInfo.value, 2)}%` : '—'}
              </strong>
              <small>
                {shareInfo.competence
                  ? `${fmtMonthOnlyName(shareInfo.competence)}/${shareInfo.competence.slice(0, 4)}`
                  : fmtMonthOnlyName(m?.month || '')}
                {okNum(shareDeltaJan)
                  ? ` · ${shareDeltaJan >= 0 ? '+' : ''}${fmtNum(shareDeltaJan, 2)} p.p. vs jan`
                  : ''}
              </small>
            </div>

            <div className="detail-stat">
              <label>Redes estratégicas (7 redes · cesta independente)</label>
              <strong className="tabular-nums">
                {okNum(pdStanding?.sharePct) ? `${fmtNum(pdStanding!.sharePct, 2)}%` : '—'}
              </strong>
              <small>
                {pdStanding
                  ? `PD ${pdStanding.rank}º de ${redesData.brands.length}${pdStanding.isTie ? ' (empate)' : ''} · ${fmtMonthShort(activeRedesMonth)}/${activeRedesMonth.slice(0, 4)}`
                  : 'Cesta REDES_EMAIL_V1'}
              </small>
            </div>

            <div className="detail-stat">
              <label>Concorrentes cadastrados</label>
              <strong className="tabular-nums">{fmtNum(ufData.competitors.length)}</strong>
              <small>
                {fmtNum(ufData.distinctBrandCount)} marcas distintas ·{' '}
                {fmtNum(ufData.distinctEligibleBrandCount)} elegíveis
              </small>
            </div>

            <div className="detail-stat">
              <label>UFs monitoradas</label>
              <strong className="tabular-nums">{fmtNum(ufData.coverageRows.length)}</strong>
              <small>
                {coverageSummary.Coberto} Coberto · {coverageSummary.Parcial} Parcial ·{' '}
                {coverageSummary['Lacuna crítica']} Crítica · {coverageSummary.Lacuna} Lacuna
              </small>
            </div>

            <div className="detail-stat">
              <label>Termos pesquisados (Semrush BR)</label>
              <strong className="tabular-nums">
                {fmtNum(expData.expandedSummary.total || ufData.termsTotalCount)}
              </strong>
              <small>
                {fmtNum(ufData.termsTotalCount)} principais ({fmtNum(ufData.termsWithVolumeCount)} c/ vol &gt; 0) ·{' '}
                {fmtNum(expData.expandedSummary.returnedCount)} c/ retorno no expandido
              </small>
            </div>

            <div className="detail-stat">
              <label>Sites analisados (SEO BR)</label>
              <strong className="tabular-nums">{fmtNum(expData.seoSummary.queriedDomainsCount)}</strong>
              <small>
                {fmtNum(expData.seoSummary.withPositiveTrafficCount)} com tráfego orgânico &gt; 0 ·{' '}
                {fmtNum(expData.seoSummary.ownDomainCount)} domínios próprios
              </small>
            </div>
          </div>

          {/* State Coverage Hero Callout + CTA to Map */}
          <section className="panel sos-overview-map-banner">
            <div className="sos-overview-banner-head">
              <div>
                <h3>Cobertura competitiva estadual ({fmtNum(ufData.coverageRows.length)} UFs)</h3>
                <p className="sos-helper-copy" style={{ marginBottom: 0 }}>
                  Visualize a cobertura por estado no mapa do Brasil e clique em qualquer UF para inspecionar os concorrentes locais.
                </p>
              </div>
              <button
                type="button"
                className="sos-primary-cta"
                onClick={() => setActiveTab('map')}
              >
                <MapPin size={14} /> Abrir mapa interativo por UF <ArrowRight size={14} />
              </button>
            </div>

            <div className="sos-cov-meter" aria-label="Distribuição de cobertura das 27 UFs">
              {[
                { key: 'Coberto', count: coverageSummary.Coberto, cls: 'is-coberto' },
                { key: 'Parcial', count: coverageSummary.Parcial, cls: 'is-parcial' },
                { key: 'Lacuna crítica', count: coverageSummary['Lacuna crítica'], cls: 'is-critica' },
                { key: 'Lacuna', count: coverageSummary.Lacuna, cls: 'is-lacuna' },
              ].map((seg) => {
                const pct = ufData.coverageRows.length
                  ? (seg.count / ufData.coverageRows.length) * 100
                  : 0;
                if (seg.count === 0) return null;
                return (
                  <div
                    key={seg.key}
                    className={`sos-cov-seg ${seg.cls}`}
                    style={{ width: `${pct}%` }}
                    title={`${seg.key}: ${seg.count} UFs (${fmtNum(pct, 1)}%)`}
                  />
                );
              })}
            </div>

            <div className="sos-cov-stats-row">
              <span>
                <i className="sos-legend-box is-coberto" /> Coberto: <b>{coverageSummary.Coberto}</b> UFs
              </span>
              <span>
                <i className="sos-legend-box is-parcial" /> Parcial: <b>{coverageSummary.Parcial}</b> UFs
              </span>
              <span>
                <i className="sos-legend-box is-critica" /> Lacuna crítica: <b>{coverageSummary['Lacuna crítica']}</b> UFs
              </span>
              <span>
                <i className="sos-legend-box is-lacuna" /> Lacuna: <b>{coverageSummary.Lacuna}</b> UFs
              </span>
            </div>
          </section>

          {/* Brand Comparative Chart — strictly separated baskets */}
          <section className="panel">
            <div className="vis-panel-head-row">
              <div>
                <h3>
                  {overviewBasketView === 'original'
                    ? `Comparativo de marcas — Cesta original (${fmtNum(originalBrands.length)} marcas)`
                    : `Comparativo de marcas — Redes estratégicas (${fmtNum(redesData.brands.length)} redes)`}
                </h3>
                <p className="sos-helper-copy" style={{ marginBottom: 0 }}>
                  {overviewBasketView === 'original'
                    ? `Metodologia original preservada (${fmtMonthShort(originalCompetence)}/${originalCompetence.slice(0, 4)} · soma ${fmtNum(originalBrandsTotal)} buscas BR). Não somar à cesta estratégica.`
                    : `Cesta permanente REDES_EMAIL_V1 (${fmtMonthShort(activeRedesMonth)}/${activeRedesMonth.slice(0, 4)} · soma ${fmtNum(activeRedesPoint?.totalVolume)} buscas BR). Cesta independente da série histórica original.`}
                </p>
              </div>
              <div className="exec-view-tabs" role="group" aria-label="Selecionar cesta do comparativo">
                <button
                  type="button"
                  className={overviewBasketView === 'original' ? 'active' : ''}
                  onClick={() => setOverviewBasketView('original')}
                >
                  Original (5 marcas)
                </button>
                <button
                  type="button"
                  className={overviewBasketView === 'redes' ? 'active' : ''}
                  onClick={() => setOverviewBasketView('redes')}
                >
                  Estratégicas (7 redes)
                </button>
              </div>
            </div>

            {overviewBasketView === 'original' ? (
              <div className="sos-hbar-list">
                {originalBrands
                  .slice()
                  .sort((a, b) => b.volume - a.volume)
                  .map((b, idx) => {
                    const isPd = normalizeHeader(b.brand).includes('proximo degrau');
                    const shareFrac = divStrict(b.volume, originalBrandsTotal);
                    const widthPct = Math.max(2, (b.volume / maxOriginalVol) * 100);
                    return (
                      <div key={b.brand} className={`sos-hbar-row ${isPd ? 'is-pd' : ''}`}>
                        <div className="sos-hbar-label">
                          <span className="sos-hbar-rank">{idx + 1}º</span>
                          <strong>{b.brand}</strong>
                        </div>
                        <div className="sos-hbar-track">
                          <div
                            className="sos-hbar-fill"
                            style={{ width: `${widthPct}%`, background: isPd ? '#17468e' : '#64748b' }}
                          />
                        </div>
                        <div className="sos-hbar-vals tabular-nums">
                          <b>{fmtNum(b.volume)}</b>
                          <span>{fmtPctFrac(shareFrac, 2)}</span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="sos-hbar-list">
                {activeStandings.map((s) => {
                  const vol = s.volume || 0;
                  const widthPct = Math.max(2, (vol / maxRedesVol) * 100);
                  return (
                    <div key={s.meta.brand} className={`sos-hbar-row ${s.meta.isPd ? 'is-pd' : ''}`}>
                      <div className="sos-hbar-label">
                        <span className="sos-hbar-rank">
                          {s.rank}º{s.isTie ? '*' : ''}
                        </span>
                        <strong>{s.meta.brand}</strong>
                      </div>
                      <div className="sos-hbar-track">
                        <div
                          className="sos-hbar-fill"
                          style={{
                            width: `${widthPct}%`,
                            background: brandColorMap.get(s.meta.brand) || '#475569',
                          }}
                        />
                      </div>
                      <div className="sos-hbar-vals tabular-nums">
                        <b>{okNum(s.volume) ? fmtNum(s.volume) : '—'}</b>
                        <span>{okNum(s.sharePct) ? `${fmtNum(s.sharePct, 2)}%` : '—'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Preserved 5-brand monthly history */}
          {renderHistoryPanel()}
          {renderLinks(['kpi', 'exec'])}
        </div>
      )}

      {/* =====================================================================
          ABA 2 — MAPA POR UF (MAPA DO BRASIL + PAINEL DE ESTADO + CARDS)
         ===================================================================== */}
      {activeTab === 'map' && (
        <div className="vis-tab-panel" role="tabpanel" aria-label="Mapa por UF">
          {!ufData.hasData ? (
            <div className="note warn" style={{ marginTop: 0 }}>
              Não há registros de concorrentes por UF ou cobertura estadual disponíveis até o corte atual.
            </div>
          ) : (
            <>
              {/* Hero Map + State Details Split */}
              <div className="sos-map-workspace">
                <BrazilUfMap
                  coverageRows={ufData.coverageRows}
                  selectedUf={ufFilter}
                  viewMode={mapViewMode}
                  statusFilter={mapStatusFilter}
                  countFilter={mapCountFilter}
                  onSelectUf={handleSelectUf}
                  onChangeViewMode={handleChangeMapViewMode}
                  onChangeStatusFilter={setMapStatusFilter}
                  onChangeCountFilter={setMapCountFilter}
                  nationalRecordsCount={nationalRecordsCount}
                />

                {/* Dynamic Selected State Panel */}
                <aside className="sos-state-panel" aria-label="Detalhes do estado selecionado">
                  {selectedCoverageRow ? (
                    <>
                      <div className="sos-state-panel-head">
                        <div>
                          <span className="sos-state-region">{selectedCoverageRow.regiao}</span>
                          <h3>
                            {selectedCoverageRow.ufName} ({selectedCoverageRow.uf})
                          </h3>
                        </div>
                        <span className={`sos-tag ${getCoverageTagClass(selectedCoverageRow.status)}`}>
                          {selectedCoverageRow.status}
                        </span>
                      </div>

                      <div className="sos-state-kpis">
                        <div className="sos-state-kpi">
                          <span>Concorrentes</span>
                          <strong className="tabular-nums">
                            {fmtNum(selectedCoverageRow.distinctCompetitorCount)}
                          </strong>
                          <small>
                            {fmtNum(selectedCoverageRow.competitorCount || selectedCoverageRow.linhasMapeadas)} registro(s)
                          </small>
                        </div>
                        <div className="sos-state-kpi">
                          <span>Buscas mensais BR</span>
                          <strong className="tabular-nums">
                            {fmtNum(selectedCoverageRow.termsWithVolumeCount)}
                          </strong>
                          <small>
                            de {fmtNum(selectedCoverageRow.termsConsultedCount)} com termo
                            {selectedCoverageRow.termsZeroCount > 0
                              ? ` · ${selectedCoverageRow.termsZeroCount} zero(s)`
                              : ''}
                          </small>
                        </div>
                        <div className="sos-state-kpi">
                          <span>Sites c/ SEO est.</span>
                          <strong className="tabular-nums">
                            {fmtNum(selectedCoverageRow.seoWithTrafficCount)}
                          </strong>
                          <small>Domínios analisados</small>
                        </div>
                      </div>

                      {/* Registered competitors + key indicators directly in the selected state panel */}
                      <div className="sos-state-block">
                        <label>
                          Concorrentes cadastrados ({fmtNum(selectedUfCompetitors.length)})
                        </label>
                        {selectedUfCompetitors.length === 0 ? (
                          <div className="sos-state-empty-note">
                            Nenhum concorrente cadastrado para {selectedCoverageRow.ufName} ({selectedCoverageRow.uf}) na pesquisa atual. Isso <strong>não significa ausência de concorrência</strong> nesse estado.
                          </div>
                        ) : (
                          <div className="sos-state-comp-list">
                            {selectedUfCompetitors.map((comp) => {
                              const volLabel = comp.isExcludedFromDenominator
                                ? 'Excluído'
                                : comp.displayIsAlternative && okNum(comp.displayVolume)
                                  ? `${fmtNum(comp.displayVolume)} (alt.)`
                                  : comp.volumeAvailability === 'with_volume'
                                    ? fmtNum(comp.volume)
                                    : comp.volumeAvailability === 'zero_estimated'
                                      ? '0 (est.)'
                                      : '—';
                              const seoTraffic = comp.seoCurrent && okNum(comp.seoCurrent.organicTraffic)
                                ? fmtNum(comp.seoCurrent.organicTraffic)
                                : '—';
                              return (
                                <button
                                  key={comp.id}
                                  type="button"
                                  className="sos-state-comp-item"
                                  onClick={() => setDetailCompetitor(comp)}
                                >
                                  <div className="sos-state-comp-top">
                                    <strong>{comp.concorrente}</strong>
                                    <span className="sos-state-comp-prior">{comp.prioridade || '—'}</span>
                                  </div>
                                  <div className="sos-state-comp-meta tabular-nums">
                                    <span>
                                      Buscas BR: <b>{volLabel}</b>
                                      {comp.displayTerm ? ` (${comp.displayTerm})` : ''}
                                    </span>
                                    <span>·</span>
                                    <span>SEO: <b>{seoTraffic}</b></span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="sos-state-block">
                        <label>Próximo passo</label>
                        <p>{selectedCoverageRow.proximoPasso || '—'}</p>
                      </div>

                      <div className="sos-state-block">
                        <label>Observações principais e origem</label>
                        <p>{selectedCoverageRow.nota || 'Cobertura cadastral monitorada.'}</p>
                        {(okNum(selectedCoverageRow.linhasOriginal) || okNum(selectedCoverageRow.linhasEmail)) && (
                          <small className="sos-muted-line">
                            Catálogo original: {fmtNum(selectedCoverageRow.linhasOriginal)} · Complementares e-mail:{' '}
                            {fmtNum(selectedCoverageRow.linhasEmail)} · Atual: {fmtNum(selectedCoverageRow.linhasAtual)}
                          </small>
                        )}
                      </div>

                      <div className="sos-state-actions">
                        <button
                          type="button"
                          className="exec-control"
                          onClick={() => handleSelectUf('ALL')}
                        >
                          Voltar para visão nacional (27 UFs)
                        </button>
                        <button
                          type="button"
                          className="exec-control"
                          onClick={handleExportCoverageCsv}
                        >
                          <Download size={13} /> CSV 27 UFs
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="sos-state-panel-head">
                        <div>
                          <span className="sos-state-region">Visão consolidada nacional</span>
                          <h3>Brasil · Todas as UFs ({fmtNum(ufData.coverageRows.length)} UFs)</h3>
                        </div>
                        <span className="sos-tag sos-tag--info">Consolidado</span>
                      </div>

                      <div className="sos-state-kpis">
                        <div className="sos-state-kpi">
                          <span>Marcas distintas</span>
                          <strong className="tabular-nums">{fmtNum(ufData.distinctBrandCount)}</strong>
                          <small>
                            {fmtNum(ufData.distinctEligibleBrandCount)} elegíveis · {fmtNum(ufData.multiUfBrandCount)} multi-UF
                          </small>
                        </div>
                        <div className="sos-state-kpi">
                          <span>Registros mapeados</span>
                          <strong className="tabular-nums">{fmtNum(ufData.competitors.length)}</strong>
                          <small>
                            {fmtNum(nationalRecordsCount)} nacionais · {fmtNum(ufData.excludedRowCount)} excluídos
                          </small>
                        </div>
                        <div className="sos-state-kpi">
                          <span>Termos c/ retorno BR</span>
                          <strong className="tabular-nums">
                            {fmtNum(ufData.termsWithVolumeCount + ufData.termsZeroEstimatedCount)}
                          </strong>
                          <small>
                            de {fmtNum(ufData.termsTotalCount)} ({ufData.termsZeroEstimatedCount} zeros est.)
                          </small>
                        </div>
                      </div>

                      <div className="sos-state-block">
                        <label>Como navegar no mapa</label>
                        <p>
                          Clique em qualquer estado no mapa para filtrar os concorrentes presentes naquela UF, visualizar lacunas regionais e inspecionar SEO e histórico de busca por marca.
                        </p>
                      </div>

                      <div className="sos-state-block">
                        <label>Resumo da cobertura estadual</label>
                        <p>
                          {coverageSummary.Coberto} estados com cobertura consolidada, {coverageSummary.Parcial} parciais,{' '}
                          {coverageSummary['Lacuna crítica']} em lacuna crítica e {coverageSummary.Lacuna} sem mapeamento inicial.
                        </p>
                      </div>

                      <div className="sos-state-actions">
                        <button
                          type="button"
                          className="exec-control"
                          onClick={handleExportCoverageCsv}
                        >
                          <Download size={13} /> Exportar cobertura (27 UFs)
                        </button>
                      </div>
                    </>
                  )}
                </aside>
              </div>

              {/* Competitor Cards Section */}
              <section className="panel">
                <div className="vis-panel-head-row">
                  <div>
                    <h3>
                      {selectedCoverageRow
                        ? `Concorrentes em ${selectedCoverageRow.ufName} (${selectedCoverageRow.uf})`
                        : 'Concorrentes mapeados no Brasil'}
                    </h3>
                    <p className="sos-helper-copy" style={{ marginBottom: 0 }}>
                      Exibindo <b className="tabular-nums">{fmtNum(filteredCompetitors.length)}</b> de{' '}
                      <b className="tabular-nums">{fmtNum(ufData.competitors.length)}</b> registros (
                      <b className="tabular-nums">{fmtNum(filteredDistinctCounts.distinct)}</b> marcas distintas ·{' '}
                      <b className="tabular-nums">{fmtNum(filteredDistinctCounts.eligible)}</b> elegíveis) · Volumes de busca e SEO são estimativas nacionais (BR).
                    </p>
                  </div>

                  <div className="sos-inline-actions">
                    <button
                      type="button"
                      className={`exec-control ${showMoreFilters || advancedFiltersCount > 0 ? 'active' : ''}`}
                      onClick={() => setShowMoreFilters((v) => !v)}
                      aria-expanded={showMoreFilters}
                    >
                      <SlidersHorizontal size={13} /> Mais filtros
                      {advancedFiltersCount > 0 ? ` (${advancedFiltersCount})` : ''}
                    </button>
                    {hasActiveFilters && (
                      <button type="button" className="exec-control" onClick={resetUfFilters}>
                        <RotateCcw size={13} /> Limpar
                      </button>
                    )}
                    <button
                      type="button"
                      className="exec-control"
                      onClick={() => handleExportCompetitorsCsv(filteredCompetitors)}
                    >
                      <Download size={13} /> CSV ({fmtNum(filteredCompetitors.length)})
                    </button>
                  </div>
                </div>

                {/* Primary Filters: Search, UF, Região */}
                <div className="sos-filters-primary">
                  <div className="vis-search-box sos-filter-search-main">
                    <Search size={14} color="#64748b" />
                    <input
                      type="text"
                      value={ufSearch}
                      onChange={(e) => setUfSearch(e.target.value)}
                      placeholder="Buscar concorrente, termo ou cidade..."
                      aria-label="Buscar concorrente, termo ou cidade"
                    />
                  </div>

                  <label className="sos-filter-field">
                    <span>UF</span>
                    <select
                      className="exec-control"
                      value={ufFilter}
                      onChange={(e) => handleSelectUf(e.target.value)}
                    >
                      <option value="ALL">Brasil / Todas ({ufData.filterOptions.ufs.length} UFs)</option>
                      {ufData.filterOptions.ufs.map((u) => (
                        <option key={u} value={u}>
                          {u} — {BR_UF_NAMES[u] || u}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sos-filter-field">
                    <span>Região</span>
                    <select
                      className="exec-control"
                      value={regionFilter}
                      onChange={(e) => setRegionFilter(e.target.value)}
                    >
                      <option value="ALL">Todas as regiões</option>
                      {ufData.filterOptions.regions.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Collapsible Advanced Filters ("Mais filtros") */}
                {showMoreFilters && (
                  <div className="sos-filters-advanced">
                    <label className="sos-filter-field">
                      <span>Prioridade</span>
                      <select
                        className="exec-control"
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                      >
                        <option value="ALL">Todas</option>
                        {ufData.filterOptions.priorities.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="sos-filter-field">
                      <span>Tipo de clínica</span>
                      <select
                        className="exec-control"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                      >
                        <option value="ALL">Todos</option>
                        {ufData.filterOptions.types.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="sos-filter-field">
                      <span>Confiança da evidência</span>
                      <select
                        className="exec-control"
                        value={confidenceFilter}
                        onChange={(e) => setConfidenceFilter(e.target.value)}
                      >
                        <option value="ALL">Todas</option>
                        {ufData.filterOptions.confidences.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="sos-filter-field">
                      <span>Disponibilidade de volume</span>
                      <select
                        className="exec-control"
                        value={availabilityFilter}
                        onChange={(e) =>
                          setAvailabilityFilter(e.target.value as 'ALL' | ShareUfVolumeAvailability)
                        }
                      >
                        <option value="ALL">Todas</option>
                        <option value="with_volume">{AVAILABILITY_LABELS.with_volume}</option>
                        <option value="zero_estimated">{AVAILABILITY_LABELS.zero_estimated}</option>
                        <option value="no_semrush_return">{AVAILABILITY_LABELS.no_semrush_return}</option>
                        <option value="excluded_or_unmapped">{AVAILABILITY_LABELS.excluded_or_unmapped}</option>
                      </select>
                    </label>
                  </div>
                )}

                {/* Competitor Cards Grid */}
                {filteredCompetitors.length === 0 ? (
                  <div className="sos-empty-state">
                    <p>
                      {selectedCoverageRow && selectedUfCompetitors.length === 0
                        ? `Nenhum concorrente cadastrado para ${selectedCoverageRow.ufName} (${selectedCoverageRow.uf}) até o momento. Isso não significa ausência de concorrência nesse estado — apenas que ainda não há registros mapeados na pesquisa atual.`
                        : `Nenhum concorrente encontrado para os filtros aplicados${selectedCoverageRow ? ` em ${selectedCoverageRow.ufName} (${selectedCoverageRow.uf})` : ''}.`}
                    </p>
                    <button type="button" className="exec-control" onClick={resetUfFilters}>
                      <RotateCcw size={13} /> Limpar filtros e ver todos
                    </button>
                  </div>
                ) : (
                  <div className="sos-comp-cards-grid">
                    {filteredCompetitors.map((c) => {
                      const cleanSiteUrl = c.siteClinica.split(/\s+\(/)[0].trim();
                      const siteValid = isHttpUrl(cleanSiteUrl);
                      const seo = c.seoCurrent;
                      return (
                        <article
                          key={c.id}
                          className={`sos-comp-card ${c.isExcludedFromDenominator ? 'is-excluded' : ''}`}
                        >
                          <div className="sos-comp-card-top">
                            <div className="sos-comp-title-wrap">
                              <h4>{c.concorrente}</h4>
                              <div className="sos-comp-subline">
                                <span>{c.uf}{c.regiao && c.regiao !== c.uf ? ` · ${c.regiao}` : ''}</span>
                                <span aria-hidden="true">·</span>
                                <span>{c.tipoClinica || 'Clínica'}</span>
                                <span aria-hidden="true">·</span>
                                <span>Prioridade {c.prioridade || '—'}</span>
                                {okNum(c.emailUnidades) && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">{fmtNum(c.emailUnidades)} unid.</span>
                                  </>
                                )}
                              </div>
                            </div>

                            {c.isExcludedFromDenominator ? (
                              <span className="sos-tag sos-tag--crit">Excluir</span>
                            ) : c.isMultiUf ? (
                              <span className="sos-tag sos-tag--info">
                                Multi-UF ({c.ufsForBrand.length})
                              </span>
                            ) : null}
                          </div>

                          <div className="sos-comp-presence">
                            <span>Presença: {c.presencaEstado || 'Não especificada'}</span>
                            {c.isMultiUf && (
                              <span className="sos-muted-inline"> · UFs: {c.ufsForBrand.join(', ')}</span>
                            )}
                          </div>

                          <div className="sos-comp-metrics">
                            <div className="sos-comp-metric">
                              <label>Buscas mensais BR</label>
                              {c.displayIsAlternative && okNum(c.displayVolume) ? (
                                <>
                                  <div className="sos-comp-metric-val">
                                    <strong className="tabular-nums">{fmtNum(c.displayVolume)}</strong>
                                    <span
                                      className="sos-alt-badge"
                                      title={`Termo principal (${c.displayPrimaryNoDataReason || c.termoSugerido}) sem dados no Semrush; exibindo volume estimado do termo alternativo (${c.displayTerm}).`}
                                    >
                                      Termo alternativo
                                    </span>
                                  </div>
                                  <small
                                    title={`${c.displayTerm} (termo principal ${c.displayPrimaryNoDataReason || c.termoSugerido} sem dados)`}
                                  >
                                    {c.displayTerm}
                                  </small>
                                </>
                              ) : (
                                <>
                                  <div className="sos-comp-metric-val">
                                    <strong className="tabular-nums">
                                      {c.isExcludedFromDenominator
                                        ? 'Excluído'
                                        : c.volumeAvailability === 'with_volume'
                                          ? fmtNum(c.volume)
                                          : c.volumeAvailability === 'zero_estimated'
                                            ? '0 (zero est.)'
                                            : '—'}
                                    </strong>
                                  </div>
                                  <small title={c.termoSugerido}>
                                    {c.termoSugerido && c.termoSugerido !== '—'
                                      ? c.termoSugerido
                                      : 'Sem termo sugerido'}
                                  </small>
                                </>
                              )}
                            </div>

                            <div className="sos-comp-metric">
                              <label>Tráfego orgânico (SEO)</label>
                              <strong className="tabular-nums">
                                {seo && okNum(seo.organicTraffic) ? fmtNum(seo.organicTraffic) : '—'}
                              </strong>
                              <small>
                                {seo
                                  ? seo.isOwnDomainScope
                                    ? 'Domínio próprio'
                                    : seo.escopo || 'Escopo amplo'
                                  : 'Sem dado SEO'}
                              </small>
                            </div>

                            <div className="sos-comp-metric">
                              <label>Palavras-chave SEO</label>
                              <strong className="tabular-nums">
                                {seo && okNum(seo.organicKeywords) ? fmtNum(seo.organicKeywords) : '—'}
                              </strong>
                              <small className="tabular-nums">
                                {seo && okNum(seo.top3) && okNum(seo.top10)
                                  ? `Top 3: ${fmtNum(seo.top3)} · Top 10: ${fmtNum(seo.top10)}`
                                  : 'Sem ranking SEO'}
                              </small>
                            </div>
                          </div>

                          <div className="sos-comp-card-foot">
                            <div className="sos-comp-links">
                              {siteValid ? (
                                <a
                                  href={cleanSiteUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="sos-ext-link"
                                >
                                  Site <ExternalLink size={11} />
                                </a>
                              ) : (
                                <span className="sos-muted-inline">Site não informado</span>
                              )}
                              {c.displayIsAlternative ? (
                                <span
                                  className="sos-muted-inline"
                                  title={`Termo principal sem dados no Semrush: ${c.displayPrimaryNoDataReason || c.termoSugerido}`}
                                >
                                  · Principal sem dados ({c.displayPrimaryNoDataReason || c.termoSugerido})
                                </span>
                              ) : (
                                c.variantProxy && (
                                  <span
                                    className="sos-muted-inline"
                                    title={`Variante alternativa não aditiva: ${c.variantProxy.termoAlternativo} (${fmtNum(c.variantProxy.volume)})`}
                                  >
                                    · Var. não aditiva: {fmtNum(c.variantProxy.volume)}
                                  </span>
                                )
                              )}
                            </div>

                            <button
                              type="button"
                              className="exec-control sos-detail-btn"
                              onClick={() => setDetailCompetitor(c)}
                            >
                              Ver detalhes
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Secondary Collapsible Section: Qualidade dos dados */}
              <section className="panel sos-quality-panel">
                <button
                  type="button"
                  className="sos-quality-toggle"
                  aria-expanded={showDataQuality}
                  onClick={() => setShowDataQuality((v) => !v)}
                >
                  <div>
                    <h3>Qualidade dos dados, metodologia e lacunas</h3>
                    <span>
                      Notas sobre volume nacional vs. estadual, confiança da evidência, lacunas por UF, divergências de unidades e ambiguidade de termos.
                    </span>
                  </div>
                  {showDataQuality ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>

                {showDataQuality && (
                  <div className="sos-quality-body">
                    <div className="sos-quality-grid">
                      <div className="sos-quality-block">
                        <h4>Escopo geográfico (volume nacional ≠ estadual)</h4>
                        <p>
                          Os volumes do Semrush são estimativas <strong>nacionais (Brasil)</strong> para cada termo de marca. O mapa e os filtros por UF representam <strong>presença e cobertura cadastral</strong> nos 27 estados, nunca volume local ou market share estadual. Mensuração por UF exige Keyword Planner ou Google Trends com âncora.
                        </p>
                      </div>

                      <div className="sos-quality-block">
                        <h4>Metodologia e separação de cestas</h4>
                        <p>
                          A cesta original (5 marcas) permanece isolada da cesta estratégica (<code>REDES_EMAIL_V1</code>, 7 marcas) e do cadastro ampliado ({fmtNum(ufData.competitors.length)} linhas / {fmtNum(ufData.distinctBrandCount)} marcas distintas). Redes multi-UF ({fmtNum(ufData.multiUfBrandCount)}) não são somadas em duplicidade, variantes alternativas não são somadas ao termo principal e {fmtNum(ufData.excludedRowCount)} registros marcados como <code>Excluir</code> ficam fora do denominador.
                        </p>
                      </div>
                    </div>

                    {unitDivergences.length > 0 && (
                      <div className="sos-quality-block">
                        <h4>Divergências de unidades preservadas entre fontes ({fmtNum(unitDivergences.length)})</h4>
                        <ul className="sos-quality-list">
                          {unitDivergences.map((d) => (
                            <li key={d.brand}>
                              <strong>{d.brand}</strong> ({d.uf}): {d.divergence}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {ambiguousTerms.length > 0 && (
                      <div className="sos-quality-block">
                        <h4>Avisos de termos ambíguos ({fmtNum(ambiguousTerms.length)})</h4>
                        <ul className="sos-quality-list">
                          {ambiguousTerms.map((a) => (
                            <li key={a.brand}>
                              <strong>{a.brand}</strong> (<code>{a.term}</code> · {a.ufs}): ambiguidade <b>{a.ambiguity}</b>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {gapCoverageRows.length > 0 && (
                      <div className="sos-quality-block">
                        <h4>Lacunas do mapeamento estadual ({fmtNum(gapCoverageRows.length)} UFs)</h4>
                        <div className="sos-gap-list">
                          {gapCoverageRows.map((g) => (
                            <div key={g.uf} className="sos-gap-item">
                              <strong>
                                {g.uf} · {g.ufName} ({g.status})
                              </strong>
                              <span>{g.proximoPasso || g.nota || 'Mapear concorrentes locais'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {expData.qualityNotes.length > 0 && (
                      <div className="sos-quality-block">
                        <h4>Registros metodológicos da planilha</h4>
                        <ul className="sos-quality-list">
                          {expData.qualityNotes.map((n) => (
                            <li key={n.title}>
                              <strong>{n.title}:</strong> {n.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          ABA 3 — REDES ESTRATÉGICAS (REDES_EMAIL_V1 — 7 MARCAS)
         ===================================================================== */}
      {activeTab === 'redes' && (
        <div className="vis-tab-panel" role="tabpanel" aria-label="Redes estratégicas">
          {!redesData.hasData ? (
            <div className="note warn" style={{ marginTop: 0 }}>
              Não há registros de acompanhamento da cesta estratégica disponíveis até o corte atual.
            </div>
          ) : (
            <>
              <div className="note vis-warn-banner">
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1, color: '#b45309' }} />
                <div>
                  <strong>Cesta estratégica permanente ({redesData.cesta} · {redesData.brands.length} redes):</strong>{' '}
                  {redesData.metodo ||
                    'Volumes estimados pelo Semrush (BR) por termo de marca fixo, sem somar variantes e sem misturar com a cesta original de 5 marcas.'}
                </div>
              </div>

              <div className="sos-toolbar-row">
                <div className="sos-inline-field">
                  <label htmlFor="sosRedesMonthSel">Competência:</label>
                  <select
                    id="sosRedesMonthSel"
                    className="exec-control"
                    value={activeRedesMonth}
                    onChange={(e) => setRedesMonth(e.target.value)}
                  >
                    {redesData.months.map((pt) => (
                      <option key={pt.month} value={pt.month}>
                        {fmtMonthOnlyName(pt.month)} de {pt.month.slice(0, 4)}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="button" className="exec-control" onClick={handleExportRedesCsv}>
                  <Download size={13} /> Exportar CSV · Redes
                </button>
              </div>

              {/* Summary Cards */}
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>Share PD · redes estratégicas</label>
                  <strong className="tabular-nums">
                    {okNum(pdStanding?.sharePct) ? `${fmtNum(pdStanding!.sharePct, 2)}%` : '—'}
                  </strong>
                  <small>
                    {okNum(pdStanding?.volume) && okNum(activeRedesPoint?.totalVolume)
                      ? `${fmtNum(pdStanding!.volume)} / ${fmtNum(activeRedesPoint!.totalVolume)} buscas est. · ${fmtMonthShort(activeRedesMonth)}/${activeRedesMonth.slice(0, 4)}`
                      : fmtMonthOnlyName(activeRedesMonth)}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Ranking do PD na cesta</label>
                  <strong className="tabular-nums">
                    {pdStanding
                      ? `${pdStanding.rank}º de ${redesData.brands.length}${pdStanding.isTie ? ' (empate)' : ''}`
                      : '—'}
                  </strong>
                  <small>Ordenado por volume mensal estimado</small>
                </div>
                <div className="detail-stat">
                  <label>Variação PD em pontos percentuais</label>
                  <strong className="tabular-nums">{formatPpDelta(pdStanding?.deltaJanPp)}</strong>
                  <small>
                    Desde jan/26 · vs. mês anterior: {formatPpDelta(pdStanding?.deltaPrevMonthPp)}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Volume total da cesta ({redesData.brands.length} redes)</label>
                  <strong className="tabular-nums">{fmtNum(activeRedesPoint?.totalVolume)}</strong>
                  <small>Soma exata dos termos principais (sem variantes)</small>
                </div>
              </div>

              {/* Horizontal Bar Ranking */}
              <section className="panel">
                <div className="vis-panel-head-row">
                  <h3>
                    Ranking por volume e participação — {fmtMonthOnlyName(activeRedesMonth).toLowerCase()} de {activeRedesMonth.slice(0, 4)}
                  </h3>
                  <span className="sos-submeta">Semrush BR · {redesData.brands.length} marcas</span>
                </div>

                <div className="sos-redes-bars">
                  {activeStandings.map((s) => {
                    const vol = s.volume || 0;
                    const widthPct = Math.max(2, (vol / maxRedesVol) * 100);
                    const color = brandColorMap.get(s.meta.brand) || '#475569';
                    return (
                      <div
                        key={s.meta.brand}
                        className={`sos-redes-bar-item ${s.meta.isPd ? 'is-pd' : ''}`}
                      >
                        <div className="sos-redes-bar-head">
                          <div className="sos-redes-bar-title">
                            <span className="sos-hbar-rank tabular-nums">
                              {s.rank}º{s.isTie ? '*' : ''}
                            </span>
                            <strong>{s.meta.brand}</strong>
                            {isHttpUrl(s.meta.site) && (
                              <a
                                href={s.meta.site}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="sos-ext-link"
                              >
                                Site <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                          <div className="sos-redes-bar-metrics tabular-nums">
                            <b>{okNum(s.volume) ? fmtNum(s.volume) : '—'}</b>
                            <span className="sos-redes-pct">
                              {okNum(s.sharePct) ? `${fmtNum(s.sharePct, 2)}%` : '—'}
                            </span>
                            <span className="sos-muted-inline">
                              Mês ant.: {formatPpDelta(s.deltaPrevMonthPp)} · Jan: {formatPpDelta(s.deltaJanPp)}
                            </span>
                          </div>
                        </div>

                        <div className="sos-hbar-track sos-hbar-track--lg">
                          <div className="sos-hbar-fill" style={{ width: `${widthPct}%`, background: color }} />
                        </div>

                        <div className="sos-redes-bar-foot">
                          <span>
                            Termo: <code>{s.meta.termo || '—'}</code>
                          </span>
                          <span>·</span>
                          <span>{s.meta.presencaEmail || 'Regiões não informadas'}</span>
                          <span>·</span>
                          <span>
                            {okNum(s.meta.unidadesEmail)
                              ? `${fmtNum(s.meta.unidadesEmail)} unid. (e-mail)`
                              : 'Unid. não informadas'}
                          </span>
                          {s.meta.unitDivergence && (
                            <span className="sos-div-note">Divergência: {s.meta.unitDivergence}</span>
                          )}
                          {s.meta.ressalva && (
                            <span className="sos-muted-inline">· {s.meta.ressalva}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {activeStandings.some((s) => s.isTie) && (
                  <p className="sos-footnote">
                    * Asterisco indica empate exato no volume mensal estimado.
                  </p>
                )}
              </section>

              {/* Historical Evolution Line Chart */}
              <section className="panel">
                <div className="vis-panel-head-row">
                  <h3>Evolução histórica — redes estratégicas</h3>
                  <div className="exec-view-tabs" role="group" aria-label="Métrica do gráfico">
                    <button
                      type="button"
                      className={redesMetric === 'share' ? 'active' : ''}
                      onClick={() => setRedesMetric('share')}
                    >
                      Participação (%)
                    </button>
                    <button
                      type="button"
                      className={redesMetric === 'volume' ? 'active' : ''}
                      onClick={() => setRedesMetric('volume')}
                    >
                      Volume estimado
                    </button>
                  </div>
                </div>

                <div className="history-controls">
                  <label style={{ fontSize: 11, color: '#62758a' }}>De:</label>
                  <select
                    className="exec-control"
                    value={redesFrom}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRedesFrom(v);
                      if (v > redesTo) setRedesTo(v);
                      setRedesSpan('custom');
                    }}
                  >
                    {redesData.months.map((pt) => (
                      <option key={pt.month} value={pt.month}>
                        {fmtMonthOnlyName(pt.month)} de {pt.month.slice(0, 4)}
                      </option>
                    ))}
                  </select>
                  <label style={{ fontSize: 11, color: '#62758a' }}>Até:</label>
                  <select
                    className="exec-control"
                    value={redesTo}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRedesTo(v);
                      if (v < redesFrom) setRedesFrom(v);
                      setRedesSpan('custom');
                    }}
                  >
                    {redesData.months.map((pt) => (
                      <option key={pt.month} value={pt.month}>
                        {fmtMonthOnlyName(pt.month)} de {pt.month.slice(0, 4)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={`exec-control ${redesSpan === 3 ? 'active' : ''}`}
                    onClick={() => applyRedesSpan(3)}
                  >
                    Últimos 3 meses
                  </button>
                  <button
                    type="button"
                    className={`exec-control ${redesSpan === 6 ? 'active' : ''}`}
                    onClick={() => applyRedesSpan(6)}
                  >
                    Últimos 6 meses
                  </button>
                  <button
                    type="button"
                    className={`exec-control ${redesSpan === 12 ? 'active' : ''}`}
                    onClick={() => applyRedesSpan(12)}
                  >
                    Tudo
                  </button>
                </div>

                <div className="sos-brand-toggles" aria-label="Selecionar redes a comparar">
                  {redesData.brands.map((b) => {
                    const checked = selectedRedesBrands.includes(b.brand);
                    const color = brandColorMap.get(b.brand) || '#245da6';
                    return (
                      <label key={b.brand} className={`sos-brand-check ${checked ? 'is-on' : ''}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRedesBrand(b.brand)}
                        />
                        <span className="sos-color-swatch" style={{ background: color }} />
                        <span>{b.brand}</span>
                      </label>
                    );
                  })}
                </div>

                <DashEvolutionChart<ShareRedesMonthPoint>
                  data={visibleRedesMonths}
                  getLabel={(pt) => fmtMonthShort(pt.month)}
                  isSelected={(pt) => pt.month === activeRedesMonth}
                  series={redesData.brands
                    .filter((b) => selectedRedesBrands.includes(b.brand))
                    .map((b) => ({
                      name: b.brand,
                      color: brandColorMap.get(b.brand) || '#245da6',
                      get: (pt: ShareRedesMonthPoint) =>
                        redesMetric === 'share'
                          ? pt.byBrand[b.brand]?.sharePct ?? null
                          : pt.byBrand[b.brand]?.volume ?? null,
                    }))}
                  type="line"
                  leftMargin={redesMetric === 'share' ? 58 : 64}
                  formatY={(v) => (redesMetric === 'share' ? `${fmtNum(v, 1)}%` : fmtNum(v, 0))}
                  formatTooltip={(v) => (redesMetric === 'share' ? `${fmtNum(v, 2)}%` : fmtNum(v, 0))}
                  ariaLabel="Evolução mensal de Share of Search entre redes estratégicas"
                />

                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="exec-control"
                    onClick={() => setShowRedesTable((v) => !v)}
                  >
                    {showRedesTable ? 'Ocultar matriz mensal' : 'Ver matriz mensal completa'}
                  </button>
                </div>

                {showRedesTable && (
                  <div className="table-wrap" style={{ marginTop: 10 }}>
                    <table aria-label="Série mensal das redes estratégicas">
                      <thead>
                        <tr>
                          <th>Mês</th>
                          <th>Total cesta</th>
                          {redesData.brands
                            .filter((b) => selectedRedesBrands.includes(b.brand))
                            .map((b) => (
                              <th key={b.brand}>{b.brand}</th>
                            ))}
                        </tr>
                      </thead>
                      <tbody>
                        {visibleRedesMonths.map((pt) => (
                          <tr key={pt.month} className={pt.month === activeRedesMonth ? 'selected' : ''}>
                            <td>{fmtMonthShort(pt.month)}</td>
                            <td>{fmtNum(pt.totalVolume)}</td>
                            {redesData.brands
                              .filter((b) => selectedRedesBrands.includes(b.brand))
                              .map((b) => {
                                const entry = pt.byBrand[b.brand];
                                const val = redesMetric === 'share' ? entry?.sharePct : entry?.volume;
                                return (
                                  <td key={b.brand} className={!okNum(val) ? 'missing' : ''}>
                                    {!okNum(val)
                                      ? '—'
                                      : redesMetric === 'share'
                                        ? `${fmtNum(val, 2)}%`
                                        : fmtNum(val)}
                                  </td>
                                );
                              })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          ABA 4 — SEO E PALAVRAS-CHAVE
         ===================================================================== */}
      {activeTab === 'seo' && (
        <div className="vis-tab-panel" role="tabpanel" aria-label="SEO e Palavras-chave">
          {!expData.hasData ? (
            <div className="note warn" style={{ marginTop: 0 }}>
              Não há registros de SEO de domínios ou termos ampliados disponíveis até o corte atual.
            </div>
          ) : (
            <>
              <div className="note vis-warn-banner">
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1, color: '#b45309' }} />
                <div>
                  <strong>SEO e palavras-chave (Semrush BR):</strong> tráfego orgânico e palavras-chave ranqueadas medem visibilidade orgânica do domínio, <strong>não</strong> são sessões GA4 nem substituem o Share of Search. Top 10 inclui Top 3. Não misturar domínios próprios TEA com subpastas/domínios amplos de operadoras. Trend é índice relativo de 12 posições, não volume mensal.
                </div>
              </div>

              {/* KPIs */}
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>Domínios consultados (SEO atual)</label>
                  <strong className="tabular-nums">{fmtNum(expData.seoSummary.queriedDomainsCount)}</strong>
                  <small>
                    {fmtNum(expData.seoSummary.withTrafficCount)} com retorno ·{' '}
                    {fmtNum(expData.seoSummary.ownDomainCount)} domínios próprios ·{' '}
                    {fmtNum(expData.seoSummary.noOwnDomainCount)} sem domínio próprio
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Termos ampliados analisados</label>
                  <strong className="tabular-nums">{fmtNum(expData.expandedSummary.total)}</strong>
                  <small>
                    {fmtNum(expData.expandedSummary.positiveCount)} positivos ·{' '}
                    {fmtNum(expData.expandedSummary.zeroCount)} zeros ·{' '}
                    {fmtNum(expData.expandedSummary.noReturnCount)} ausentes
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Fotografias SEO mensais (7 redes)</label>
                  <strong className="tabular-nums">{fmtNum(expData.seoHistoryRows.length)}</strong>
                  <small>
                    {expData.seoHistoryMonths.length > 0
                      ? `${fmtMonthShort(expData.seoHistoryMonths[0])} a ${fmtMonthShort(expData.seoHistoryMonths.at(-1)!)}`
                      : 'Série mensal'} · sem interpolar meses
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Histórico de termos (Jan/Abr/Jul/Out)</label>
                  <strong className="tabular-nums">{fmtNum(expData.termHistoryRows.length)}</strong>
                  <small>
                    {expData.termHistoryCompetences.map((c) => fmtMonthShort(c)).join(', ')} ·{' '}
                    {fmtNum(expData.expandedSummary.variantCount)} variantes não aditivas
                  </small>
                </div>
              </div>

              {/* 4 Required Filters for SEO & Keywords */}
              <section className="panel">
                <div className="sos-filters-grid">
                  <label className="sos-filter-field">
                    <span>Concorrente</span>
                    <select
                      className="exec-control"
                      value={seoCompetitorFilter}
                      onChange={(e) => setSeoCompetitorFilter(e.target.value)}
                    >
                      <option value="ALL">Todos ({seoCompetitorOptions.length})</option>
                      {seoCompetitorOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sos-filter-field">
                    <span>Tipo de dado</span>
                    <select
                      className="exec-control"
                      value={seoDataTypeFilter}
                      onChange={(e) =>
                        setSeoDataTypeFilter(
                          e.target.value as 'ALL' | 'seo_current' | 'seo_history' | 'expanded_terms' | 'term_history'
                        )
                      }
                    >
                      <option value="ALL">Todas as visões</option>
                      <option value="seo_current">SEO atual por domínio</option>
                      <option value="seo_history">Evolução SEO mensal (7 redes)</option>
                      <option value="expanded_terms">Termos ampliados, CPC e Trend</option>
                      <option value="term_history">Histórico de termos (Jan/Abr/Jul/Out)</option>
                    </select>
                  </label>

                  <label className="sos-filter-field">
                    <span>Período</span>
                    <select
                      className="exec-control"
                      value={seoPeriodFilter}
                      onChange={(e) => setSeoPeriodFilter(e.target.value)}
                    >
                      <option value="ALL">Todos os períodos</option>
                      {seoPeriodOptions.map((comp) => (
                        <option key={comp} value={comp}>
                          {fmtMonthOnlyName(comp)}/{comp.slice(0, 4)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sos-filter-field">
                    <span>Disponibilidade dos dados</span>
                    <select
                      className="exec-control"
                      value={seoAvailabilityFilter}
                      onChange={(e) =>
                        setSeoAvailabilityFilter(
                          e.target.value as 'ALL' | 'with_data' | 'zero_estimated' | 'no_return'
                        )
                      }
                    >
                      <option value="ALL">Todas</option>
                      <option value="with_data">Com dados estimados (&gt; 0)</option>
                      <option value="zero_estimated">Zero confirmado (0)</option>
                      <option value="no_return">Sem retorno / sem domínio</option>
                    </select>
                  </label>
                </div>
              </section>

              {/* 1. SEO Atual por Domínio */}
              {(seoDataTypeFilter === 'ALL' || seoDataTypeFilter === 'seo_current') && (
                <section className="panel">
                  <div className="vis-panel-head-row">
                    <div>
                      <h3>Tráfego orgânico, palavras-chave, Top 3 e Top 10 por domínio</h3>
                      <p className="sos-helper-copy" style={{ marginBottom: 0 }}>
                        {includeBroadOperatorScopes
                          ? 'Exibindo todos os escopos (domínios próprios TEA + operadoras/subpastas amplas).'
                          : 'Exibindo domínios próprios / páginas de clínicas TEA para escala comparável (use o filtro para incluir operadoras amplas).'}
                      </p>
                    </div>
                    <div className="sos-inline-actions">
                      <button
                        type="button"
                        className={`exec-control ${includeBroadOperatorScopes ? 'active' : ''}`}
                        onClick={() => setIncludeBroadOperatorScopes((v) => !v)}
                      >
                        {includeBroadOperatorScopes ? 'Ocultar operadoras amplas' : 'Incluir operadoras / subpastas'}
                      </button>
                      <button type="button" className="exec-control" onClick={handleExportSeoCsv}>
                        <Download size={13} /> CSV SEO
                      </button>
                    </div>
                  </div>

                  {filteredSeoCurrent.length === 0 ? (
                    <div className="sos-empty-state">
                      <p>Nenhum domínio encontrado para os filtros aplicados.</p>
                    </div>
                  ) : (
                    <div className="sos-seo-cards-grid">
                      {filteredSeoCurrent.map((s) => {
                        const traffic = okNum(s.organicTraffic) ? s.organicTraffic : 0;
                        const barPct = okNum(s.organicTraffic) && s.organicTraffic > 0
                          ? Math.max(3, (traffic / maxSeoTraffic) * 100)
                          : 0;
                        return (
                          <article key={s.id} className="sos-seo-card">
                            <div className="sos-seo-card-head">
                              <div>
                                <strong>{s.marca}</strong>
                                <div className="sos-seo-domain">{s.dominio}</div>
                              </div>
                              <span
                                className={`sos-tag ${
                                  s.isOwnDomainScope ? 'sos-tag--good' : 'sos-tag--warn'
                                }`}
                              >
                                {s.isOwnDomainScope ? 'Domínio próprio' : 'Escopo amplo / sem site'}
                              </span>
                            </div>

                            <div className="sos-hbar-track">
                              <div
                                className="sos-hbar-fill"
                                style={{
                                  width: `${barPct}%`,
                                  background: normalizeHeader(s.marca).includes('proximo degrau')
                                    ? '#17468e'
                                    : '#0d9488',
                                }}
                              />
                            </div>

                            <div className="sos-seo-metrics-row tabular-nums">
                              <div>
                                <label>Tráfego orgânico</label>
                                <b>{okNum(s.organicTraffic) ? fmtNum(s.organicTraffic) : '—'}</b>
                              </div>
                              <div>
                                <label>Keywords org.</label>
                                <b>{okNum(s.organicKeywords) ? fmtNum(s.organicKeywords) : '—'}</b>
                              </div>
                              <div>
                                <label>Top 3</label>
                                <b>{okNum(s.top3) ? fmtNum(s.top3) : '—'}</b>
                              </div>
                              <div>
                                <label>Top 10</label>
                                <b>{okNum(s.top10) ? fmtNum(s.top10) : '—'}</b>
                              </div>
                            </div>

                            <div className="sos-seo-card-foot">
                              <span>Escopo: {s.escopo || '—'}</span>
                              {okNum(s.rank) && <span className="tabular-nums"> · Rank BR #{fmtNum(s.rank)}</span>}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* 2. Evolução Histórica SEO (7 Redes) */}
              {(seoDataTypeFilter === 'ALL' || seoDataTypeFilter === 'seo_history') &&
                expData.seoHistoryDomains.length > 0 && (
                  <section className="panel">
                    <div className="vis-panel-head-row">
                      <div>
                        <h3>Evolução histórica SEO — redes estratégicas</h3>
                        <p className="sos-helper-copy" style={{ marginBottom: 0 }}>
                          Fotografias mensais reais da fonte (Jan–Nov/2026), sem preencher meses ausentes. Top 10 inclui Top 3.
                        </p>
                      </div>
                      <div className="exec-view-tabs" role="group" aria-label="Métrica SEO histórica">
                        {[
                          { id: 'organicTraffic', label: 'Tráfego' },
                          { id: 'organicKeywords', label: 'Keywords' },
                          { id: 'top3', label: 'Top 3' },
                          { id: 'top10', label: 'Top 10' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={seoChartMetric === opt.id ? 'active' : ''}
                            onClick={() =>
                              setSeoChartMetric(
                                opt.id as 'organicTraffic' | 'organicKeywords' | 'top3' | 'top10'
                              )
                            }
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sos-brand-toggles">
                      {expData.seoHistoryDomains.map((d, idx) => {
                        const checked = selectedSeoDomains.includes(d.dominio);
                        const color = REDES_PALETTE[idx % REDES_PALETTE.length];
                        return (
                          <label key={d.dominio} className={`sos-brand-check ${checked ? 'is-on' : ''}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setSelectedSeoDomains((prev) => {
                                  if (prev.includes(d.dominio)) {
                                    return prev.length === 1 ? prev : prev.filter((x) => x !== d.dominio);
                                  }
                                  return [...prev, d.dominio];
                                });
                              }}
                            />
                            <span className="sos-color-swatch" style={{ background: color }} />
                            <span>{d.marca}</span>
                          </label>
                        );
                      })}
                    </div>

                    <DashEvolutionChart<{
                      month: string;
                      byDomain: Record<string, ShareSeoHistoryPoint>;
                    }>
                      data={seoChartPoints}
                      getLabel={(pt) => fmtMonthShort(pt.month)}
                      series={expData.seoHistoryDomains
                        .filter((d) => selectedSeoDomains.includes(d.dominio))
                        .map((d, idx) => ({
                          name: d.marca,
                          color: REDES_PALETTE[idx % REDES_PALETTE.length],
                          get: (pt) => pt.byDomain[d.dominio]?.[seoChartMetric] ?? null,
                        }))}
                      type="line"
                      leftMargin={64}
                      formatY={(v) => fmtNum(v, 0)}
                      ariaLabel="Evolução histórica de SEO das sete redes estratégicas"
                    />
                  </section>
                )}

              {/* 3. Termos Ampliados, CPC, Concorrência Paga, Dificuldade SEO & Trend */}
              {(seoDataTypeFilter === 'ALL' || seoDataTypeFilter === 'expanded_terms') && (
                <section className="panel">
                  <div className="vis-panel-head-row">
                    <div>
                      <h3>Termos ampliados, CPC, dificuldade SEO e tendência de busca</h3>
                      <p className="sos-helper-copy" style={{ marginBottom: 0 }}>
                        Exibindo <b className="tabular-nums">{fmtNum(filteredExpandedTerms.length)}</b> termos · Variantes marcadas como não aditivas não devem ser somadas ao termo principal.
                      </p>
                    </div>
                    <button type="button" className="exec-control" onClick={handleExportExpandedTermsCsv}>
                      <Download size={13} /> CSV Termos ({fmtNum(filteredExpandedTerms.length)})
                    </button>
                  </div>

                  {filteredExpandedTerms.length === 0 ? (
                    <div className="sos-empty-state">
                      <p>Nenhum termo ampliado encontrado para os filtros aplicados.</p>
                    </div>
                  ) : (
                    <div className="sos-exp-cards-grid">
                      {filteredExpandedTerms.map((t) => {
                        const maxTrend = t.trend && t.trend.length ? Math.max(...t.trend, 1) : 1;
                        return (
                          <article key={t.id} className="sos-term-card">
                            <div className="sos-term-card-head">
                              <div>
                                <code>{t.termo}</code>
                                <div className="sos-comp-subline">
                                  <span>{t.marca || 'Marca'}</span>
                                  {t.ufs.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{t.ufs.join(', ')}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`sos-tag ${
                                  t.isVariant ? 'sos-tag--warn' : 'sos-tag--info'
                                }`}
                              >
                                {t.isVariant ? 'Variante não aditiva' : 'Principal'}
                              </span>
                            </div>

                            <div className="sos-term-metrics-row tabular-nums">
                              <div>
                                <label>Volume BR</label>
                                <b>
                                  {t.availability === 'with_volume'
                                    ? fmtNum(t.volume)
                                    : t.availability === 'zero_estimated'
                                      ? '0 (zero est.)'
                                      : '—'}
                                </b>
                              </div>
                              <div>
                                <label>CPC (USD)</label>
                                <b>{okNum(t.cpcUsd) ? `US$ ${fmtNum(t.cpcUsd, 2)}` : '—'}</b>
                              </div>
                              <div>
                                <label>Conc. paga</label>
                                <b>{okNum(t.concorrenciaAds) ? fmtNum(t.concorrenciaAds, 2) : '—'}</b>
                              </div>
                              <div>
                                <label>Dif. SEO</label>
                                <b>{okNum(t.dificuldadeSeo) ? `${fmtNum(t.dificuldadeSeo, 0)}/100` : '—'}</b>
                              </div>
                            </div>

                            <div className="sos-term-trend-row">
                              <span>Tendência relativa (12 pos.):</span>
                              {t.trend && t.trend.length > 0 ? (
                                <div className="sos-trend-bars" title="Índice relativo de 12 posições (não é volume mensal)">
                                  {t.trend.map((v, idx) => (
                                    <span
                                      key={idx}
                                      className="sos-trend-bar"
                                      style={{ height: `${Math.max(10, Math.round((v / maxTrend) * 100))}%` }}
                                    />
                                  ))}
                                </div>
                              ) : (
                                <span className="sos-muted-inline">—</span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* 4. Histórico de Termos Mapeados (Jan / Abr / Jul / Out) */}
              {(seoDataTypeFilter === 'ALL' || seoDataTypeFilter === 'term_history') &&
                filteredTermHistory.length > 0 && (
                  <section className="panel">
                    <div className="vis-panel-head-row">
                      <div>
                        <h3>Histórico trimestral de termos mapeados (sem interpolação)</h3>
                        <p className="sos-helper-copy" style={{ marginBottom: 0 }}>
                          Fotografias históricas nacionais Semrush BR ({expData.termHistoryCompetences.map((c) => fmtMonthShort(c)).join(' · ')}).
                        </p>
                      </div>
                    </div>
                    <div className="sos-hist-cards-list">
                      {filteredTermHistory.map((row) => (
                        <div key={`${row.marca}-${row.termo}`} className="sos-hist-row-card">
                          <div className="sos-hist-row-title">
                            <code>{row.termo}</code>
                            <span>
                              {row.marca} · {row.ufs.join(', ')}
                            </span>
                          </div>
                          <div className="sos-hist-row-points tabular-nums">
                            {expData.termHistoryCompetences
                              .filter((c) => seoPeriodFilter === 'ALL' || c === seoPeriodFilter)
                              .map((comp) => {
                                const pt = row.byComp[comp];
                                return (
                                  <div key={comp} className="sos-hist-mini">
                                    <span>{fmtMonthShort(comp)}</span>
                                    <b>{pt && okNum(pt.volume) ? fmtNum(pt.volume) : '—'}</b>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
            </>
          )}
        </div>
      )}

      {/* Competitor Detail Modal */}
      <ShareCompetitorModal
        competitor={detailCompetitor}
        onClose={() => setDetailCompetitor(null)}
      />
    </div>
  );
};
