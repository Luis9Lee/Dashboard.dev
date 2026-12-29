import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Search,
} from 'lucide-react';
import {
  ExecDataset,
  ExecMonth,
  ExecUnitFilter,
  ExecWeek,
  ExecWeekLpInfo,
  EXEC_LP_ORDER,
  formatExecWeekName,
  getExecLpPeriodRows,
  getExecLpPeriodTotals,
  getExecLpTrafficInfo,
} from '../../data/execEngine';
import {
  csvEscape,
  divStrict,
  downloadCsvFile,
  fmtDateDdMm,
  fmtDurationMmSs,
  fmtMonthOnlyName,
  fmtMonthShort,
  fmtNum,
  fmtPct100,
  fmtPctFrac,
  okNum,
  sumPartial,
} from '../../data/dashUtils';
import {
  buildGa4Overview,
  buildGa4RecruitmentData,
  getClinicalLpGa4Metrics,
} from '../../data/ga4Engine';
import { DashEvolutionChart } from '../shared/DashSvgChart';
import { ExternalPageLink } from '../shared/ExternalPageLink';
import { ExecDetailId } from './ExecAnswersView';

export type VisitorsDrawerTab = 'overview' | 'lps' | 'recruitment';

type SortKey = 'views' | 'events' | 'keyEvents' | 'engagement';
type Ga4PeriodScope = 'panel' | 'all' | string;

interface Props {
  dataset: ExecDataset;
  detailId: ExecDetailId;
  unit: ExecUnitFilter;
  selectedMonths: ExecMonth[];
  selectedWeek: ExecWeek | null;
  periodLabel: string;
  scopeLabel: string;
  lp: [number | null, number | null, number | null];
  lpRows: { name: string; unit: 'PD' | 'PP'; idx: number; counts: [number | null, number | null, number | null] }[];
  lpTraffic: ExecWeekLpInfo;
  lpPeriodTraffic?: {
    traffic: number | null;
    conv: number | null;
    gaSessions: number | null;
    source: string;
  };
  sv: number | null;
  onToast: (msg: string) => void;
  renderLinks: (keys: string[]) => React.ReactNode;
}

export const ExecVisitorsDrawer: React.FC<Props> = ({
  dataset,
  detailId,
  unit,
  selectedMonths,
  selectedWeek,
  periodLabel,
  scopeLabel,
  lp,
  lpRows,
  lpTraffic,
  lpPeriodTraffic,
  sv,
  onToast,
  renderLinks,
}) => {
  const defaultTab: VisitorsDrawerTab = detailId === 'lp' ? 'overview' : 'lps';
  const [activeTab, setActiveTab] = useState<VisitorsDrawerTab>(defaultTab);

  useEffect(() => {
    setActiveTab(detailId === 'lp' ? 'overview' : 'lps');
  }, [detailId]);

  const periodLp = useMemo(
    () => lpPeriodTraffic ?? getExecLpTrafficInfo(dataset, selectedMonths, unit),
    [lpPeriodTraffic, dataset, selectedMonths, unit]
  );

  const isAll = unit === 'all';
  const m = selectedMonths[selectedMonths.length - 1] || dataset.months[dataset.months.length - 1];
  const selectedMonthCodes = useMemo(
    () => selectedMonths.map((x) => x.month),
    [selectedMonths]
  );

  // ---------- TAB 1 STATE: GA4 Overview ----------
  const [ga4Period, setGa4Period] = useState<Ga4PeriodScope>('panel');
  const [ga4Category, setGa4Category] = useState<string>('ALL');
  const [ga4Search, setGa4Search] = useState<string>('');
  const [ga4Sort, setGa4Sort] = useState<SortKey>('views');
  const [includeExcluded, setIncludeExcluded] = useState<boolean>(false);
  const [expandedPageKey, setExpandedPageKey] = useState<string | null>(null);

  const ga4FilterMonths = useMemo(() => {
    if (ga4Period === 'all') return undefined;
    if (ga4Period === 'panel') return selectedMonthCodes;
    return [ga4Period];
  }, [ga4Period, selectedMonthCodes]);

  const ga4Overview = useMemo(
    () =>
      buildGa4Overview(dataset.ga4Paginas, dataset.urlCatalog, {
        months: ga4FilterMonths,
        category: ga4Category,
        search: ga4Search,
        includeExcluded,
      }),
    [dataset.ga4Paginas, dataset.urlCatalog, ga4FilterMonths, ga4Category, ga4Search, includeExcluded]
  );

  const sortedRankings = useMemo(() => {
    const arr = ga4Overview.pageRankings.slice();
    arr.sort((a, b) => {
      if (ga4Sort === 'events') return b.events - a.events || b.views - a.views;
      if (ga4Sort === 'keyEvents') return b.keyEvents - a.keyEvents || b.views - a.views;
      if (ga4Sort === 'engagement') {
        return (b.avgEngagementSec ?? -1) - (a.avgEngagementSec ?? -1) || b.views - a.views;
      }
      return b.views - a.views;
    });
    return arr;
  }, [ga4Overview.pageRankings, ga4Sort]);

  const handleExportGa4Csv = () => {
    const header = [
      'Página / Título',
      'Caminho',
      'Categoria',
      'Exibir',
      'Visualizações',
      '% Participação',
      'Eventos',
      'Eventos principais',
      'Tempo médio',
      'Usuários ativos (mês único)',
      'URL pública',
      'Status URL',
    ];
    const rows = sortedRankings.map((p) => [
      p.title,
      p.path,
      p.category,
      p.exibir ? 'SIM' : 'NÃO',
      String(p.views),
      `${p.pctShare.toFixed(2).replace('.', ',')}%`,
      String(p.events),
      String(p.keyEvents),
      fmtDurationMmSs(p.avgEngagementSec),
      p.activeUsersSingleMonth !== null ? String(p.activeUsersSingleMonth) : '— (não aditivo)',
      p.urlInfo?.url || '',
      p.urlInfo?.status || '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
    downloadCsvFile(csv, `GA4_Paginas_${ga4Period}_${m?.month || '2026'}.csv`);
    onToast('CSV de páginas GA4 exportado');
  };

  // ---------- TAB 2 STATE: Clinical LPs ----------
  const [selectedLpKey, setSelectedLpKey] = useState<string>('ALL');
  const selectedLpMeta = EXEC_LP_ORDER.find((x) => x.rdId === selectedLpKey || x.name === selectedLpKey);

  // ---------- TAB 3: Recruitment & RH ----------
  const recData = useMemo(
    () => buildGa4RecruitmentData(dataset.ga4Paginas, dataset.urlCatalog),
    [dataset.ga4Paginas, dataset.urlCatalog]
  );

  const gupyFallbackUrl = useMemo(() => {
    if (recData.gupyPortal?.url) return recData.gupyPortal;
    const cat = dataset.urlCatalog.entries.find((e) =>
      e.url.toLowerCase().includes('gupy') || e.label.toLowerCase().includes('gupy')
    );
    return cat
      ? {
          label: cat.label || 'Portal oficial de vagas (Gupy)',
          url: cat.url,
          status: cat.status,
          observacoes: '',
        }
      : null;
  }, [recData.gupyPortal, dataset.urlCatalog.entries]);

  const singleMonthActive =
    (ga4FilterMonths && ga4FilterMonths.length === 1) ||
    (!ga4FilterMonths && ga4Overview.availableMonths.length === 1);

  return (
    <div className="vis-drawer-wrap">
      {/* Navegação interna em 3 abas dentro do detalhamento */}
      <div className="vis-tabs" role="tablist" aria-label="Detalhamento de visitantes e páginas">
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
          aria-selected={activeTab === 'lps'}
          className={`vis-tab-btn ${activeTab === 'lps' ? 'active' : ''}`}
          onClick={() => setActiveTab('lps')}
        >
          Landing pages e formulários
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'recruitment'}
          className={`vis-tab-btn ${activeTab === 'recruitment' ? 'active' : ''}`}
          onClick={() => setActiveTab('recruitment')}
        >
          Recrutamento e RH
        </button>
      </div>

      {/* ============================================================
          ABA 1: VISÃO GERAL (GA4 PÁGINAS)
         ============================================================ */}
      {activeTab === 'overview' && (
        <div className="vis-tab-panel" role="tabpanel">
          {!dataset.hasGa4Pages || !ga4Overview.hasData ? (
            <>
              <div className="note warn" style={{ marginBottom: 12 }}>
                <strong>Base detalhada por página (DASH GA4 PÁGINAS) aguardando sincronização.</strong>{' '}
                A aba complementar ainda não foi retornada pelo Apps Script conectado; exibindo os
                totais oficiais disponíveis no painel até a liberação do intervalo completo.
              </div>

              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>Visitas ao site geral</label>
                  <strong>{fmtNum(sv)}</strong>
                  <small>KPI oficial · {periodLabel}</small>
                </div>
                <div className="detail-stat">
                  <label>Visitas RD nas 5 LPs · período</label>
                  <strong>{fmtNum(periodLp.traffic)}</strong>
                  <small>
                    {periodLp.source}
                    {m?.lpRdCorte && m.lpRdCorte < (m.corte || dataset.cut)
                      ? ` (até ${fmtDateDdMm(m.lpRdCorte)})`
                      : ''}{' '}
                    · {scopeLabel}
                    {okNum(periodLp.gaSessions) ? ` · GA4 LPs: ${fmtNum(periodLp.gaSessions)}` : ''}
                  </small>
                </div>
              </div>

              <section className="panel">
                <h3>Séries de tráfego disponíveis</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th>Site geral KPI</th>
                        <th>LPs GA4 sessões</th>
                        <th>LPs RD visitas</th>
                        <th>MQLs LP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.months.map((x) => (
                        <tr key={x.month} className={x.month === m?.month ? 'selected' : ''}>
                          <td>{fmtMonthShort(x.month)}</td>
                          <td>{fmtNum(x.siteVisitsKpi)}</td>
                          <td>{fmtNum(x.sessoesLpGa4 ?? (x.gaLP ? x.gaLP.reduce((a, b) => a + b, 0) : null))}</td>
                          <td>{fmtNum(x.visitasLpRd)}</td>
                          <td>{fmtNum(x.lpMql)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {renderLinks(['kpi', 'lp', 'hub'])}
            </>
          ) : (
            <>
              {/* Aviso de cobertura a validar (ex.: novembro) */}
              {ga4Overview.pendingMonths.length > 0 && (
                <div className="note warn vis-warn-banner">
                  <AlertTriangle className="w-4 h-4 text-[#C2410C] shrink-0" />
                  <div>
                    <strong>Cobertura a validar:</strong>{' '}
                    {ga4Overview.pendingMonths.map(fmtMonthShort).join(', ')} possui registro marcado
                    como <em>COBERTURA A VALIDAR</em> ou coleta incompleta no GA4 — avaliar em separado
                    dos meses fechados.
                  </div>
                </div>
              )}

              {/* Indicadores de visão gerencial vs bruto vs excluídos */}
              <div className="detail-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                <div className="detail-stat">
                  <label>Visualizações no recorte</label>
                  <strong>{fmtNum(ga4Overview.filteredViews)}</strong>
                  <small>
                    {includeExcluded ? 'Inclui Exibir = NÃO' : 'Gerencial (Exibir = SIM)'}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Gerencial anual (SIM)</label>
                  <strong>{fmtNum(ga4Overview.managerialTotalViews)}</strong>
                  <small>
                    Bruto: {fmtNum(ga4Overview.rawTotalViews)} · Excluídas:{' '}
                    {fmtNum(ga4Overview.excludedViews)}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Eventos / Principais</label>
                  <strong>{fmtNum(ga4Overview.filteredKeyEvents)}</strong>
                  <small>{fmtNum(ga4Overview.filteredEvents)} eventos totais</small>
                </div>
                <div className="detail-stat">
                  <label>Páginas distintas</label>
                  <strong>{fmtNum(ga4Overview.distinctPagesCount)}</strong>
                  <small>
                    {singleMonthActive
                      ? 'Mês único: usuários ativos visíveis'
                      : 'Multimês: usuários ativos não somáveis'}
                  </small>
                </div>
              </div>

              <div className="note" style={{ marginBottom: 12 }}>
                <strong>Referências do período ({periodLabel}):</strong> Site geral KPI (usuários
                GA4): <strong>{fmtNum(sv)}</strong> · Sessões GA4 (5 LPs):{' '}
                <strong>{fmtNum(periodLp.gaSessions)}</strong> · Visitas RD (5 LPs):{' '}
                <strong>{fmtNum(periodLp.traffic)}</strong>
                {m?.lpRdCorte && m.lpRdCorte < (m.corte || dataset.cut)
                  ? ` (RD/CRM até ${fmtDateDdMm(m.lpRdCorte)} — corte preservado)`
                  : ''}
                . Escopos distintos — não somar sessões ou eventos como usuários.
              </div>

              {/* Filtros da aba Visão geral */}
              <section className="panel">
                <div className="vis-toolbar">
                  <div className="vis-search-box">
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={ga4Search}
                      onChange={(e) => setGa4Search(e.target.value)}
                      placeholder="Buscar página, URL ou categoria..."
                      aria-label="Buscar página no GA4"
                    />
                  </div>

                  <select
                    className="exec-control"
                    value={ga4Period}
                    onChange={(e) => setGa4Period(e.target.value)}
                    aria-label="Período GA4"
                  >
                    <option value="panel">Período do painel ({periodLabel})</option>
                    <option value="all">Todos os meses GA4</option>
                    {ga4Overview.availableMonths.map((mc) => (
                      <option key={mc} value={mc}>
                        {fmtMonthOnlyName(mc)} {mc.slice(0, 4)}
                        {ga4Overview.pendingMonths.includes(mc) ? ' (a validar)' : ''}
                      </option>
                    ))}
                  </select>

                  <select
                    className="exec-control"
                    value={ga4Category}
                    onChange={(e) => setGa4Category(e.target.value)}
                    aria-label="Categoria GA4"
                  >
                    <option value="ALL">Todas as categorias</option>
                    {ga4Overview.availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <select
                    className="exec-control"
                    value={ga4Sort}
                    onChange={(e) => setGa4Sort(e.target.value as SortKey)}
                    aria-label="Ordenar páginas por"
                  >
                    <option value="views">Ordenar: Visualizações</option>
                    <option value="keyEvents">Ordenar: Ev. principais</option>
                    <option value="events">Ordenar: Eventos</option>
                    <option value="engagement">Ordenar: Tempo médio</option>
                  </select>

                  <label className="vis-check-toggle">
                    <input
                      type="checkbox"
                      checked={includeExcluded}
                      onChange={(e) => setIncludeExcluded(e.target.checked)}
                    />
                    <span>Incluir excluídas ({ga4Overview.excludedRowsCount})</span>
                  </label>

                  <button type="button" className="exec-control" onClick={handleExportGa4Csv}>
                    <Download className="w-3.5 h-3.5 text-[#1F5FAD]" />
                    <span>CSV GA4</span>
                  </button>
                </div>

                {/* Gráfico mensal GA4 */}
                <h3 style={{ marginTop: 10 }}>Evolução mensal de visualizações (GA4)</h3>
                <DashEvolutionChart
                  data={ga4Overview.monthlySeries}
                  getLabel={(item) => fmtMonthShort(item.month)}
                  isSelected={(item) =>
                    ga4FilterMonths ? ga4FilterMonths.includes(item.month) : false
                  }
                  series={[
                    {
                      name: includeExcluded ? 'Visualizações totais' : 'Visualizações gerenciais (SIM)',
                      color: '#1f5fad',
                      get: (item) => (includeExcluded ? item.rawViews : item.managerialViews),
                    },
                  ]}
                  type="bar"
                />
              </section>

              {/* Quebra por categoria */}
              <section className="panel">
                <h3>Visualizações por categoria</h3>
                <div className="vis-cat-list">
                  {ga4Overview.categoryBreakdown.map((cat) => (
                    <button
                      key={cat.category}
                      type="button"
                      className={`vis-cat-row ${ga4Category === cat.category ? 'active' : ''} ${
                        cat.isOutros ? 'is-outros' : ''
                      }`}
                      onClick={() =>
                        setGa4Category((prev) => (prev === cat.category ? 'ALL' : cat.category))
                      }
                      title="Clique para filtrar a tabela por esta categoria"
                    >
                      <div className="vis-cat-top">
                        <span className="vis-cat-name">
                          {cat.category}
                          {cat.isOutros && <em className="vis-outros-tag">Residual</em>}
                        </span>
                        <span className="vis-cat-vals">
                          <b>{fmtNum(cat.views)}</b> ({fmtPct100(cat.pctShare, 1)}) ·{' '}
                          {cat.pageCount} pág.
                        </span>
                      </div>
                      <div className="vis-cat-track">
                        <div
                          className="vis-cat-fill"
                          style={{ width: `${Math.max(2, Math.min(100, cat.pctShare))}%` }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Tabela completa por página com drill-down mensal */}
              <section className="panel">
                <h3>Ranking de páginas ({sortedRankings.length})</h3>
                <div className="table-wrap" style={{ maxHeight: 400 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Página / Caminho</th>
                        <th>Categoria</th>
                        <th>Views</th>
                        <th>%</th>
                        <th>Eventos</th>
                        <th>Ev. princ.</th>
                        <th>Tempo méd.</th>
                        <th>Usuários at.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedRankings.slice(0, 120).map((page) => {
                        const isOpen = expandedPageKey === page.key;
                        return (
                          <React.Fragment key={page.key}>
                            <tr
                              className={`vis-page-row ${isOpen ? 'selected' : ''} ${
                                !page.exibir ? 'is-excluded' : ''
                              }`}
                              onClick={() =>
                                setExpandedPageKey((prev) => (prev === page.key ? null : page.key))
                              }
                            >
                              <td>
                                <div className="vis-page-cell">
                                  <span className="vis-expand-caret" aria-hidden="true">
                                    {isOpen ? (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    )}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="vis-page-title">
                                      <span>{page.title}</span>
                                      <ExternalPageLink entry={page.urlInfo} />
                                      {page.hasValidationPendingMonth && (
                                        <span className="eff-pill warn">A validar</span>
                                      )}
                                      {!page.exibir && (
                                        <span className="eff-pill">Exibir = NÃO</span>
                                      )}
                                    </div>
                                    <div className="vis-page-path">{page.path}</div>
                                  </div>
                                </div>
                              </td>
                              <td>{page.category}</td>
                              <td>
                                <b>{fmtNum(page.views)}</b>
                              </td>
                              <td>{fmtPct100(page.pctShare, 1)}</td>
                              <td>{fmtNum(page.events)}</td>
                              <td>{fmtNum(page.keyEvents)}</td>
                              <td>{fmtDurationMmSs(page.avgEngagementSec)}</td>
                              <td className={page.activeUsersSingleMonth === null ? 'missing' : ''}>
                                {page.activeUsersSingleMonth !== null
                                  ? fmtNum(page.activeUsersSingleMonth)
                                  : '—'}
                              </td>
                            </tr>
                            {isOpen && (
                              <tr className="vis-drilldown-row">
                                <td colSpan={8}>
                                  <div className="vis-drilldown">
                                    <div className="vis-drilldown-head">
                                      <strong>Histórico mensal · {page.path}</strong>
                                      <ExternalPageLink
                                        entry={page.urlInfo}
                                        showText
                                        showPendingBadge
                                        showStatusPill
                                      />
                                    </div>
                                    <table>
                                      <thead>
                                        <tr>
                                          <th>Mês</th>
                                          <th>Views</th>
                                          <th>Usuários ativos</th>
                                          <th>Views/usuário</th>
                                          <th>Tempo médio</th>
                                          <th>Eventos</th>
                                          <th>Ev. principais</th>
                                          <th>Cobertura</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {page.monthlyRows.map((mr, i) => (
                                          <tr key={`${mr.competencia}-${i}`}>
                                            <td>{fmtMonthShort(mr.competencia)}</td>
                                            <td>{fmtNum(mr.visualizacoes)}</td>
                                            <td>{fmtNum(mr.usuariosAtivos)}</td>
                                            <td>{fmtNum(mr.visualizacoesPorUsuario, 2)}</td>
                                            <td>{fmtDurationMmSs(mr.tempoMedioEngajamentoSeg)}</td>
                                            <td>{fmtNum(mr.contagemEventos)}</td>
                                            <td>{fmtNum(mr.eventosPrincipais)}</td>
                                            <td>
                                              {mr.coberturaStatus || (mr.exibir ? 'Regular' : 'Exibir = NÃO')}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {sortedRankings.length > 120 && (
                  <div className="note">
                    Exibindo as 120 principais páginas do recorte ({sortedRankings.length} no total).
                    Use a busca, categoria ou exporte o CSV para ver todas as linhas.
                  </div>
                )}
                <div className="note">
                  <strong>Regras metodológicas GA4:</strong> Usuários ativos e visualizações por
                  usuário não são somados entre meses ou páginas diferentes (exibidos como — fora
                  de competência única ou no drill-down mensal). O tempo médio agregado usa ponderação
                  por usuários ativos/visualizações do recorte.
                </div>
              </section>
              {renderLinks(['kpi', 'lp', 'hub'])}
            </>
          )}
        </div>
      )}

      {/* ============================================================
          ABA 2: LANDING PAGES E FORMULÁRIOS (5 LPs clínicas)
         ============================================================ */}
      {activeTab === 'lps' && (
        <div className="vis-tab-panel" role="tabpanel">
          <div className="detail-grid cols-2">
            <div className="detail-stat">
              <label>Visitas site geral</label>
              <strong>{fmtNum(sv)}</strong>
              <small>KPI · grupo</small>
            </div>
            <div className="detail-stat">
              <label>Leads identificados (5 LPs)</label>
              <strong>{fmtNum(lp[0])}</strong>
              <small>
                {selectedWeek && okNum(lpTraffic.leads)
                  ? `Conversão atribuída à LP · semana: ${fmtNum(lpTraffic.leads)}`
                  : 'Conversão atribuída à LP'}
              </small>
            </div>
            <div className="detail-stat">
              <label>Leads com card</label>
              <strong>{fmtNum(lp[1])}</strong>
              <small>
                {selectedWeek && okNum(lpTraffic.cards)
                  ? `Vínculo no CRM · semana: ${fmtNum(lpTraffic.cards)}`
                  : 'Vínculo no CRM'}
              </small>
            </div>
            <div className="detail-stat">
              <label>MQLs das LPs</label>
              <strong>{fmtNum(lp[2])}</strong>
              <small>
                {selectedWeek && okNum(lpTraffic.mql)
                  ? `Semana: ${fmtNum(lpTraffic.mql)} (${fmtPctFrac(lpTraffic.leadToMql, 2)})`
                  : `Taxa Lead → MQL: ${fmtPctFrac(divStrict(lp[2], lp[0]), 2)}`}
              </small>
            </div>
          </div>

          <section className="panel">
            <div className="vis-panel-head-row">
              <h3>Cinco LPs clínicas · RD Marketing, CRM e GA4</h3>
              <select
                className="exec-control"
                value={selectedLpKey}
                onChange={(e) => setSelectedLpKey(e.target.value)}
                aria-label="Filtrar landing page"
              >
                <option value="ALL">Todas as 5 LPs clínicas</option>
                {EXEC_LP_ORDER.filter((x) => isAll || x.unit === unit).map((x) => (
                  <option key={x.rdId} value={x.rdId}>
                    {x.name} ({x.unit} · ID {x.rdId})
                  </option>
                ))}
              </select>
            </div>

            <div className="lp-break-summary">
              <strong>{fmtNum(lp[2])} MQLs</strong>
              <span>
                {scopeLabel} · {periodLabel} · conversão atribuída às 5 LPs
                {m?.lpRdCorte && m.lpRdCorte < (m.corte || dataset.cut)
                  ? ` · RD e CRM até ${fmtDateDdMm(m.lpRdCorte)} (GA4 até ${fmtDateDdMm(m.corte || dataset.cut)})`
                  : ''}
              </span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Landing page</th>
                    <th>Visitas RD</th>
                    <th>Conv. RD</th>
                    <th>Views GA4</th>
                    <th>Leads</th>
                    <th>Com card</th>
                    <th>MQLs</th>
                    <th>Lead → MQL</th>
                  </tr>
                </thead>
                <tbody>
                  {lpRows
                    .filter((r) => {
                      if (selectedLpKey === 'ALL') return true;
                      const meta = EXEC_LP_ORDER.find((o) => o.name === r.name);
                      return meta?.rdId === selectedLpKey;
                    })
                    .map((r) => {
                      const lpMeta = EXEC_LP_ORDER.find((o) => o.name === r.name);
                      const lpSummary = dataset.lps.find((x) => x.name === r.name);
                      const rdVis = sumPartial(
                        selectedMonthCodes.map((mc) => lpSummary?.rdByMonth[mc]?.[0])
                      );
                      const rdConv = sumPartial(
                        selectedMonthCodes.map((mc) => lpSummary?.rdByMonth[mc]?.[1])
                      );
                      const ga4Metrics = lpMeta
                        ? getClinicalLpGa4Metrics(dataset.ga4Paginas, lpMeta, selectedMonthCodes)
                        : null;
                      const urlEntry = dataset.urlCatalog.resolve({
                        idLpRd: lpMeta?.rdId,
                        chavePagina: lpMeta?.chavePagina,
                        name: r.name,
                      });

                      return (
                        <tr
                          key={r.name}
                          className={selectedLpKey === lpMeta?.rdId ? 'selected' : ''}
                          style={{ cursor: 'pointer' }}
                          onClick={() =>
                            setSelectedLpKey((prev) =>
                              lpMeta && prev !== lpMeta.rdId ? lpMeta.rdId : 'ALL'
                            )
                          }
                        >
                          <td>
                            <div className="vis-lp-name-cell">
                              <span>{r.name}</span>
                              <ExternalPageLink entry={urlEntry} />
                            </div>
                          </td>
                          <td>{fmtNum(rdVis)}</td>
                          <td>{fmtNum(rdConv)}</td>
                          <td className={!okNum(ga4Metrics?.views) ? 'missing' : ''}>
                            {fmtNum(ga4Metrics?.views)}
                          </td>
                          <td>{fmtNum(r.counts[0])}</td>
                          <td>{fmtNum(r.counts[1])}</td>
                          <td>{fmtNum(r.counts[2])}</td>
                          <td>{fmtPctFrac(divStrict(r.counts[2], r.counts[0]), 2)}</td>
                        </tr>
                      );
                    })}
                  <tr className="total">
                    <td>Total ({isAll ? '5 LPs' : unit})</td>
                    <td>{fmtNum(periodLp.traffic)}</td>
                    <td>{fmtNum(periodLp.conv)}</td>
                    <td>
                      {fmtNum(
                        sumPartial(
                          EXEC_LP_ORDER.filter((o) => isAll || o.unit === unit).map(
                            (o) => getClinicalLpGa4Metrics(dataset.ga4Paginas, o, selectedMonthCodes).views
                          )
                        )
                      )}
                    </td>
                    <td>{fmtNum(lp[0])}</td>
                    <td>{fmtNum(lp[1])}</td>
                    <td>{fmtNum(lp[2])}</td>
                    <td>{fmtPctFrac(divStrict(lp[2], lp[0]), 2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="note">
              Visitas/conversões RD, visualizações GA4 e coortes CRM pertencem a universos distintos e
              não são somadas entre si. Clique em uma linha para abrir o histórico individual da LP.
            </div>
          </section>

          {/* Detalhe individual da LP selecionada */}
          {selectedLpMeta && (() => {
            const urlEntry = dataset.urlCatalog.resolve({
              idLpRd: selectedLpMeta.rdId,
              chavePagina: selectedLpMeta.chavePagina,
              name: selectedLpMeta.name,
            });
            const lpSummary = dataset.lps.find((x) => x.name === selectedLpMeta.name);
            const ga4AllMonths = getClinicalLpGa4Metrics(
              dataset.ga4Paginas,
              selectedLpMeta,
              []
            );
            const monthlyDetailed = dataset.months.map((mx) => {
              const rowArr = getExecLpPeriodRows(dataset, [mx], 'all', false).find(
                (r) => r.name === selectedLpMeta.name
              );
              const rd = lpSummary?.rdByMonth[mx.month];
              const gaRow = ga4AllMonths.monthlyRows.find((g) => g.competencia === mx.month);
              return {
                month: mx.month,
                rdVis: rd?.[0] ?? null,
                rdConv: rd?.[1] ?? null,
                gaViews: gaRow?.visualizacoes ?? null,
                gaEvents: gaRow?.eventosPrincipais ?? null,
                gaEngSec: gaRow?.tempoMedioEngajamentoSeg ?? null,
                leads: rowArr?.counts[0] ?? null,
                cards: rowArr?.counts[1] ?? null,
                mqls: rowArr?.counts[2] ?? null,
              };
            });

            return (
              <section className="panel">
                <div className="vis-panel-head-row">
                  <h3>Detalhe individual · {selectedLpMeta.name}</h3>
                  <ExternalPageLink
                    entry={urlEntry}
                    showText
                    showPendingBadge
                    showStatusPill
                  />
                </div>
                <div className="vis-lp-meta-strip">
                  <span>
                    <b>ID LP RD:</b> {selectedLpMeta.rdId}
                  </span>
                  <span>
                    <b>Chave:</b> {urlEntry?.chavePagina || selectedLpMeta.chavePagina}
                  </span>
                  <span>
                    <b>Unidade:</b> {selectedLpMeta.unit}
                  </span>
                </div>
                <div className="table-wrap" style={{ marginTop: 8 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th>Visitas RD</th>
                        <th>Conv. RD</th>
                        <th>Views GA4</th>
                        <th>Tempo GA4</th>
                        <th>Leads</th>
                        <th>Com card</th>
                        <th>MQL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyDetailed.map((row) => (
                        <tr
                          key={row.month}
                          className={row.month === m?.month ? 'selected' : ''}
                        >
                          <td>{fmtMonthShort(row.month)}</td>
                          <td className={!okNum(row.rdVis) ? 'missing' : ''}>{fmtNum(row.rdVis)}</td>
                          <td className={!okNum(row.rdConv) ? 'missing' : ''}>{fmtNum(row.rdConv)}</td>
                          <td className={!okNum(row.gaViews) ? 'missing' : ''}>{fmtNum(row.gaViews)}</td>
                          <td className={!okNum(row.gaEngSec) ? 'missing' : ''}>
                            {fmtDurationMmSs(row.gaEngSec)}
                          </td>
                          <td className={!okNum(row.leads) ? 'missing' : ''}>{fmtNum(row.leads)}</td>
                          <td className={!okNum(row.cards) ? 'missing' : ''}>{fmtNum(row.cards)}</td>
                          <td className={!okNum(row.mqls) ? 'missing' : ''}>{fmtNum(row.mqls)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })()}

          {selectedWeek && (selectedWeek.lpRDWeek || selectedWeek.gaLP || selectedWeek.lpFunnelWeek) && (
            <section className="panel">
              <h3>Atividade semanal das LPs · {formatExecWeekName(dataset, selectedWeek.week)}</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Landing page</th>
                      <th>Sessões GA4</th>
                      <th>Visitas RD</th>
                      <th>Conv. RD</th>
                      <th>Leads</th>
                      <th>Com card</th>
                      <th>MQLs</th>
                      <th>Lead → MQL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EXEC_LP_ORDER.filter((x) => isAll || x.unit === unit)
                      .filter((x) => selectedLpKey === 'ALL' || x.rdId === selectedLpKey)
                      .map((x) => {
                        const idx = EXEC_LP_ORDER.findIndex((o) => o.name === x.name);
                        const urlEntry = dataset.urlCatalog.resolve({
                          idLpRd: x.rdId,
                          chavePagina: x.chavePagina,
                          name: x.name,
                        });
                        const gaVal = selectedWeek.gaLP ? selectedWeek.gaLP[idx] : null;
                        const rdVis = selectedWeek.lpRDWeek ? selectedWeek.lpRDWeek[idx]?.[0] : null;
                        const rdConv = selectedWeek.lpRDWeek ? selectedWeek.lpRDWeek[idx]?.[1] : null;
                        const wLeads = selectedWeek.lpFunnelWeek ? selectedWeek.lpFunnelWeek[idx]?.[0] : null;
                        const wCards = selectedWeek.lpFunnelWeek ? selectedWeek.lpFunnelWeek[idx]?.[1] : null;
                        const wMql = selectedWeek.lpFunnelWeek ? selectedWeek.lpFunnelWeek[idx]?.[2] : null;
                        const wRate = divStrict(wMql, wLeads);
                        return (
                          <tr key={x.name}>
                            <td>
                              <div className="vis-lp-name-cell">
                                <span>{x.name}</span>
                                <ExternalPageLink entry={urlEntry} />
                              </div>
                            </td>
                            <td className={!okNum(gaVal) ? 'missing' : ''}>{fmtNum(gaVal)}</td>
                            <td className={!okNum(rdVis) ? 'missing' : ''}>{fmtNum(rdVis)}</td>
                            <td className={!okNum(rdConv) ? 'missing' : ''}>{fmtNum(rdConv)}</td>
                            <td className={!okNum(wLeads) ? 'missing' : ''}>{fmtNum(wLeads)}</td>
                            <td className={!okNum(wCards) ? 'missing' : ''}>{fmtNum(wCards)}</td>
                            <td className={!okNum(wMql) ? 'missing' : ''}>{fmtNum(wMql)}</td>
                            <td className={!okNum(wRate) ? 'missing' : ''}>{fmtPctFrac(wRate, 2)}</td>
                          </tr>
                        );
                      })}
                    <tr className="total">
                      <td>Total ({isAll ? '5 LPs' : unit})</td>
                      <td>{fmtNum(lpTraffic.gaSessions)}</td>
                      <td>{fmtNum(lpTraffic.rdVisits ?? lpTraffic.traffic)}</td>
                      <td>{fmtNum(lpTraffic.conv)}</td>
                      <td>{fmtNum(lpTraffic.leads)}</td>
                      <td>{fmtNum(lpTraffic.cards)}</td>
                      <td>{fmtNum(lpTraffic.mql)}</td>
                      <td>{fmtPctFrac(lpTraffic.leadToMql, 2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="note">
                Sessões GA4, visitas RD, eventos de conversão RD e funil CRM (leads únicos, com card e MQL) pertencem a métricas distintas e refletem exclusivamente os intervalos semanais consolidados (INTERVALO).
              </div>
            </section>
          )}

          <section className="panel">
            <h3>Evolução mensal · {scopeLabel} · coorte de conversão</h3>
            <DashEvolutionChart
              data={dataset.months}
              getLabel={(x) => fmtMonthShort(x.month)}
              isSelected={(x) => x.month === m?.month}
              series={[
                {
                  name: 'Leads únicos',
                  color: '#245da6',
                  get: (x) => getExecLpPeriodTotals(dataset, [x], unit, false)[0],
                },
                {
                  name: 'Com card',
                  color: '#63bdd1',
                  get: (x) => getExecLpPeriodTotals(dataset, [x], unit, false)[1],
                },
                {
                  name: 'MQL',
                  color: '#1e9671',
                  get: (x) => getExecLpPeriodTotals(dataset, [x], unit, false)[2],
                },
              ]}
              type="bar"
            />
          </section>

          <section className="panel">
            <h3>Séries de tráfego (escopos distintos)</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th>Site geral KPI</th>
                    <th>LPs GA4 sessões</th>
                    <th>LPs RD visitas</th>
                    <th>MQLs LP</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.months.map((x) => (
                    <tr key={x.month} className={x.month === m?.month ? 'selected' : ''}>
                      <td>{fmtMonthShort(x.month)}</td>
                      <td>{fmtNum(x.siteVisitsKpi)}</td>
                      <td>
                        {fmtNum(
                          x.sessoesLpGa4 ?? (x.gaLP ? x.gaLP.reduce((a, b) => a + b, 0) : null)
                        )}
                      </td>
                      <td>{fmtNum(x.visitasLpRd)}</td>
                      <td>{fmtNum(x.lpMql)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {renderLinks(['kpi', 'lp', 'hub'])}
        </div>
      )}

      {/* ============================================================
          ABA 3: RECRUTAMENTO E RH (Exatamente 5 seções ordenadas)
         ============================================================ */}
      {activeTab === 'recruitment' && (
        <div className="vis-tab-panel" role="tabpanel">
          {!dataset.hasGa4Pages || !recData.hasData ? (
            <>
              <div className="note warn" style={{ marginBottom: 12 }}>
                <strong>Base detalhada de Recrutamento (DASH GA4 PÁGINAS) aguardando sincronização.</strong>{' '}
                Assim que a aba estiver disponível no retorno do Apps Script, as LPs ativas (/talentos
                e /carreira), a série histórica mensal e os quatro caminhos históricos serão exibidos
                automaticamente aqui.
              </div>
              {gupyFallbackUrl && (
                <section className="panel">
                  <h3>5. Portal oficial de vagas</h3>
                  <div className="rec-gupy-card">
                    <div>
                      <strong>{gupyFallbackUrl.label}</strong>
                      <p>Portal externo onde as candidaturas são efetivamente submetidas.</p>
                    </div>
                    <a
                      href={gupyFallbackUrl.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="exec-control primary"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Acessar portal Gupy</span>
                    </a>
                  </div>
                </section>
              )}
              {renderLinks(['kpi', 'lp', 'hub'])}
            </>
          ) : (
            <>
              {/* 1. Landing pages ativas */}
              <section className="panel rec-section">
                <h3>1. Landing pages ativas</h3>
                <div className="rec-active-grid">
                  {recData.activeLps.map((alp) => (
                    <div key={alp.idLpRd || alp.chavePagina} className="rec-active-card">
                      <div className="rec-active-head">
                        <div>
                          <strong>{alp.nomeLpRd}</strong>
                          <div className="vis-page-path">
                            {alp.chavePagina} · ID RD {alp.idLpRd || '—'}
                          </div>
                        </div>
                        <ExternalPageLink
                          entry={alp.urlInfo}
                          showText
                          text="Abrir LP"
                          showPendingBadge
                        />
                      </div>
                      <div className="rec-active-meta">
                        <span className="eff-pill good">{alp.statusUrl || 'Publicada no RD'}</span>
                        {alp.dataAlteracaoRd && (
                          <span>Alteração RD: {alp.dataAlteracaoRd}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="note">
                  Apenas {recData.activeLps.length} landing pages ativas confirmadas no RD Marketing.
                  Caminhos legados ou redirecionados não inflam esta contagem.
                </div>
              </section>

              {/* 2. Indicadores consolidados */}
              <section className="panel rec-section">
                <h3>2. Indicadores consolidados</h3>
                <div className="detail-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                  <div className="detail-stat">
                    <label>Visualizações (GA4)</label>
                    <strong>{fmtNum(recData.totals.views)}</strong>
                    <small>Soma dos 4 caminhos de recrutamento</small>
                  </div>
                  <div className="detail-stat">
                    <label>Eventos principais</label>
                    <strong>{fmtNum(recData.totals.keyEvents)}</strong>
                    <small>Não equivalem a candidaturas</small>
                  </div>
                  <div className="detail-stat">
                    <label>% do tráfego gerencial</label>
                    <strong>
                      {okNum(recData.totals.shareOfManagerialPct)
                        ? fmtPct100(recData.totals.shareOfManagerialPct, 2)
                        : '—'}
                    </strong>
                    <small>Sobre total Exibir = SIM</small>
                  </div>
                  <div className="detail-stat">
                    <label>LPs ativas no RD</label>
                    <strong>{fmtNum(recData.totals.activeLpsCount)}</strong>
                    <small>/talentos e /carreira</small>
                  </div>
                </div>
                {recData.totals.pendingValidationViews > 0 && (
                  <div className="note warn">
                    <strong>Cobertura a validar:</strong>{' '}
                    {fmtNum(recData.totals.pendingValidationViews)} visualizações registradas em{' '}
                    {recData.totals.pendingValidationMonths.map(fmtMonthShort).join(', ')} estão
                    marcadas como <em>COBERTURA A VALIDAR</em>.
                  </div>
                )}
              </section>

              {/* 3. Evolução histórica */}
              <section className="panel rec-section">
                <h3>3. Evolução histórica</h3>
                <DashEvolutionChart
                  data={recData.monthlySeries}
                  getLabel={(item) => fmtMonthShort(item.month)}
                  isSelected={(item) => item.month === m?.month}
                  series={[
                    { name: 'Visualizações', color: '#1f5fad', get: (i) => i.views },
                    { name: 'Eventos principais', color: '#15803d', get: (i) => i.keyEvents },
                  ]}
                  type="bar"
                />
                <div className="table-wrap" style={{ marginTop: 10 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th>Visualizações</th>
                        <th>Eventos</th>
                        <th>Eventos principais</th>
                        <th>Cobertura</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recData.monthlySeries.map((ms) => (
                        <tr
                          key={ms.month}
                          className={ms.month === m?.month ? 'selected' : ''}
                        >
                          <td>{fmtMonthShort(ms.month)}</td>
                          <td>{fmtNum(ms.views)}</td>
                          <td>{fmtNum(ms.events)}</td>
                          <td>{fmtNum(ms.keyEvents)}</td>
                          <td>
                            {ms.isValidationPending ? (
                              <span className="eff-pill warn">{ms.statusNote}</span>
                            ) : (
                              ms.statusNote
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 4. Comparativo de páginas */}
              <section className="panel rec-section">
                <h3>4. Comparativo de páginas</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Caminho (Chave página)</th>
                        <th>Views</th>
                        <th>% Recrut.</th>
                        <th>Ev. princ.</th>
                        <th>Tempo méd.</th>
                        <th>Status URL / Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recData.comparativePaths.map((cp) => (
                        <tr key={cp.basePath}>
                          <td>
                            <div className="vis-lp-name-cell">
                              <div>
                                <b>{cp.basePath}</b>
                                {cp.rawPaths.length > 1 && (
                                  <div className="vis-page-path">
                                    Inclui variações: {cp.rawPaths.join(', ')}
                                  </div>
                                )}
                              </div>
                              <ExternalPageLink entry={cp.urlInfo} />
                            </div>
                          </td>
                          <td>
                            <b>{fmtNum(cp.views)}</b>
                          </td>
                          <td>{fmtPct100(cp.pctRecruitment, 1)}</td>
                          <td>{fmtNum(cp.keyEvents)}</td>
                          <td>{fmtDurationMmSs(cp.avgEngagementSec)}</td>
                          <td style={{ whiteSpace: 'normal', maxWidth: 260 }}>
                            {cp.isProvisional ? (
                              <span className="eff-pill warn" style={{ marginRight: 6 }}>
                                DESTINO PROVISÓRIO
                              </span>
                            ) : (
                              <span className="eff-pill blue" style={{ marginRight: 6 }}>
                                {cp.statusUrl || 'Confirmado'}
                              </span>
                            )}
                            {cp.historicalEquivalenceNote && (
                              <div className="vis-page-path" style={{ marginTop: 3 }}>
                                {cp.historicalEquivalenceNote}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="note">
                  Os quatro caminhos históricos permanecem separados para leitura temporal sem
                  mesclagem artificial; caminhos com redirecionamento provisório apontam para o
                  destino alternativo sem afirmar equivalência histórica.
                </div>
              </section>

              {/* 5. Portal oficial de vagas */}
              <section className="panel rec-section">
                <h3>5. Portal oficial de vagas</h3>
                {gupyFallbackUrl ? (
                  <div className="rec-gupy-card">
                    <div>
                      <strong>{gupyFallbackUrl.label}</strong>
                      <p>
                        Ambiente externo oficial de candidaturas (Gupy). Os{' '}
                        <em>eventos principais</em> de GA4 medem ações nas LPs do site/RD, e não
                        candidaturas finalizadas no portal.
                      </p>
                      <span className="eff-pill blue" style={{ marginTop: 6 }}>
                        {gupyFallbackUrl.status}
                      </span>
                    </div>
                    <a
                      href={gupyFallbackUrl.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="exec-control primary"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir portal Gupy</span>
                    </a>
                  </div>
                ) : (
                  <div className="note">Link do portal oficial Gupy não localizado na aba GA4.</div>
                )}

                <div className="note">
                  <strong>Separação editorial:</strong> O registro de categoria{' '}
                  <em>&ldquo;Imprensa - divulgação de vagas&rdquo;</em>{' '}
                  {recData.imprensaVagasViews > 0
                    ? `(${fmtNum(recData.imprensaVagasViews)} visualizações)`
                    : ''}{' '}
                  refere-se a matéria institucional na imprensa e permanece fora das métricas das
                  landing pages de Recrutamento e RH.
                </div>
              </section>
              {renderLinks(['kpi', 'lp', 'hub'])}
            </>
          )}
        </div>
      )}
    </div>
  );
};
