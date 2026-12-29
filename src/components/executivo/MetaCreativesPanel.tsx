import React, { useMemo, useRef, useState } from 'react';
import {
  MetaCriativoRow,
  deduplicateMetaCriativos,
  getMetaCreativeSnapshotKey,
  listMetaCreativeSnapshots,
  normalizeIsoDateOnly,
  parseCsvRowsWithNewlines,
  parseMetaCriativosGrid,
  selectLatestMetaCreativeSnapshots,
} from '../../data/dashTabs';
import {
  ExecDataset,
  ExecMonth,
  buildFallbackPpMetaCriativos,
  getExecPpAds,
  summarizeMetaCreatives,
} from '../../data/execEngine';
import { fmtMoney, fmtNum, okNum } from '../../data/dashUtils';

interface MetaCreativesPanelProps {
  dataset: ExecDataset;
  selectedMonth: ExecMonth;
  selectedMonths: ExecMonth[];
  unitFilter: 'all' | 'PD' | 'PP';
  loadError?: string | null;
}

const MISSING_CSV = 'Não fornecido no CSV';
const MISSING_SOURCE = 'Não fornecido pela fonte';

function missingLabelForRow(row: Pick<MetaCriativoRow, 'isManualSource'>): string {
  return row.isManualSource ? MISSING_CSV : MISSING_SOURCE;
}

function safeExternalUrl(raw: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  return null;
}

function csvEscape(val: any): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatTextOrMissing(val: string | null | undefined, missingText: string): string {
  const s = (val || '').trim();
  return s ? s : missingText;
}

function formatCtrOrMissing(val: number | null | undefined, missingText: string): string {
  if (!okNum(val)) return missingText;
  return `${fmtNum(val, 2)}%`;
}

function CreativeThumb({
  url,
  alt,
  missingText,
}: {
  url: string;
  alt: string;
  missingText: string;
}) {
  const [failed, setFailed] = useState(false);
  const safeUrl = safeExternalUrl(url);
  if (!safeUrl) {
    return (
      <div className="mc-thumb mc-thumb-empty">
        <span>Miniatura: {missingText}</span>
      </div>
    );
  }
  return (
    <div className="mc-thumb-wrap">
      {!failed ? (
        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="mc-thumb-link">
          <img
            src={safeUrl}
            alt={alt || 'Miniatura do criativo'}
            className="mc-thumb"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
          />
        </a>
      ) : (
        <div className="mc-thumb mc-thumb-empty">
          <span>Imagem inacessível no navegador</span>
        </div>
      )}
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mc-url-mini"
        title={safeUrl}
      >
        URL da miniatura ↗
      </a>
    </div>
  );
}

export const MetaCreativesPanel: React.FC<MetaCreativesPanelProps> = ({
  dataset,
  selectedMonth,
  selectedMonths,
  unitFilter,
  loadError = null,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [manualRows, setManualRows] = useState<MetaCriativoRow[] | null>(null);
  const [manualFileName, setManualFileName] = useState('');
  const [manualError, setManualError] = useState('');

  const [brandFilter, setBrandFilter] = useState<string>(
    unitFilter === 'PD' ? 'PD' : unitFilter === 'PP' ? 'PP' : 'all'
  );
  const [periodFilter, setPeriodFilter] = useState<string>('dashboard');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedCopy, setExpandedCopy] = useState<Record<string, boolean>>({});

  const selectedCompSet = useMemo(
    () => new Set(selectedMonths.map((x) => x.month)),
    [selectedMonths]
  );

  // Determine active data source cleanly — never mix fabricated rows!
  const { activeRows, sourceMode, baseSourceDescription } = useMemo(() => {
    if (manualRows && manualRows.length > 0) {
      return {
        activeRows: manualRows,
        sourceMode: 'manual_csv' as const,
        baseSourceDescription: `Importação manual local: ${manualFileName} (${manualRows.length} registros no histórico após deduplicação segura)`,
      };
    }
    if (dataset.hasMetaCriativos && dataset.metaCriativos.length > 0) {
      return {
        activeRows: dataset.metaCriativos,
        sourceMode: 'sheet_official' as const,
        baseSourceDescription: `Planilha oficial Metas de KPIs · aba HUB META CRIATIVOS`,
      };
    }
    // Honest fallback: show real manual PP CSV rows already exported in DASH META PP
    const ppFallback = buildFallbackPpMetaCriativos(
      getExecPpAds(dataset, selectedMonth.month),
      selectedMonth.month
    );
    return {
      activeRows: ppFallback,
      sourceMode: 'sheet_fallback_pp' as const,
      baseSourceDescription: `A aba HUB META CRIATIVOS ainda não está incluída na resposta atual de view=all do Apps Script. Exibindo as ${ppFallback.length} linhas manuais de PP já disponíveis em DASH META PP.`,
    };
  }, [dataset, manualRows, manualFileName, selectedMonth.month]);

  // Distinct snapshots preserved in the base (never summed across overlapping cumulative extracts)
  const snapshotOptions = useMemo(() => listMetaCreativeSnapshots(activeRows), [activeRows]);

  // Snapshot-scoped rows BEFORE brand/campaign/type/search filters
  const periodScopedRows = useMemo(() => {
    if (periodFilter === 'dashboard') {
      return selectLatestMetaCreativeSnapshots(activeRows, selectedCompSet);
    }
    if (periodFilter === 'all') {
      return selectLatestMetaCreativeSnapshots(activeRows);
    }
    if (periodFilter.startsWith('snap:')) {
      const targetKey = periodFilter.slice(5);
      return activeRows.filter((r) => getMetaCreativeSnapshotKey(r) === targetKey);
    }
    // Fallback for any period label match: still pick latest extraction per brand within that period
    const matched = activeRows.filter((r) => (r.periodo || r.competencia) === periodFilter);
    return selectLatestMetaCreativeSnapshots(matched);
  }, [activeRows, periodFilter, selectedCompSet]);

  const sourceDescription = useMemo(() => {
    if (sourceMode !== 'sheet_official') return baseSourceDescription;
    const pdCount = periodScopedRows.filter((r) => r.marca === 'PD').length;
    const ppCount = periodScopedRows.filter((r) => r.marca === 'PP').length;
    const isHistorySingle = periodFilter.startsWith('snap:');
    const modeLabel = isHistorySingle
      ? 'na fotografia histórica selecionada'
      : 'na fotografia mais recente por marca';
    const histSuffix =
      activeRows.length > periodScopedRows.length
        ? ` · ${activeRows.length} registros totais preservados no histórico (sem somar extrações cumulativas)`
        : '';
    return `${baseSourceDescription} (${periodScopedRows.length} registros ${modeLabel}: ${pdCount} PD + ${ppCount} PP${histSuffix})`;
  }, [sourceMode, baseSourceDescription, periodScopedRows, activeRows.length, periodFilter]);

  // Available filter options
  const brandOptions = useMemo(() => {
    const s = new Set<string>();
    periodScopedRows.forEach((r) => {
      if (r.marca && r.marca !== 'Indisponível') s.add(r.marca);
    });
    return Array.from(s).sort();
  }, [periodScopedRows]);

  const campaignOptions = useMemo(() => {
    const s = new Set<string>();
    periodScopedRows.forEach((r) => {
      if (r.campanha) s.add(r.campanha);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [periodScopedRows]);

  const typeOptions = useMemo(() => {
    const s = new Set<string>();
    periodScopedRows.forEach((r) => {
      if (r.tipoCriativo) s.add(r.tipoCriativo);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [periodScopedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodScopedRows.filter((r) => {
      if (brandFilter !== 'all' && r.marca !== brandFilter) return false;
      if (campaignFilter !== 'all' && r.campanha !== campaignFilter) return false;
      if (typeFilter !== 'all' && r.tipoCriativo !== typeFilter) return false;
      if (q) {
        const hay = `${r.nomeAnuncio} ${r.nomeCriativo} ${r.idAnuncio} ${r.idCriativo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [periodScopedRows, brandFilter, campaignFilter, typeFilter, searchQuery]);

  const kpiPdForSummary = useMemo(() => {
    if (periodFilter === 'dashboard') {
      const vals = selectedMonths.map((x) => x.creativePD);
      if (vals.every((v) => v === null || v === undefined)) return null;
      return vals.reduce<number>((acc, v) => acc + (okNum(v) ? v : 0), 0);
    }
    return selectedMonth.creativePD;
  }, [periodFilter, selectedMonths, selectedMonth.creativePD]);

  const summary = useMemo(
    () =>
      summarizeMetaCreatives(filteredRows, kpiPdForSummary, {
        tabNotExported: sourceMode === 'sheet_fallback_pp',
        loadError,
      }),
    [filteredRows, kpiPdForSummary, sourceMode, loadError]
  );

  const handleFileUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setManualError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const content = String(reader.result || '');
        const grid = parseCsvRowsWithNewlines(content);
        if (grid.length < 2) {
          setManualError('Arquivo CSV vazio ou sem linhas de dados.');
          return;
        }
        const parsed = parseMetaCriativosGrid(grid, {
          defaultSource: `Manual (CSV) · ${file.name}`,
          forceManual: true,
        });
        if (parsed.length === 0) {
          setManualError(
            'Nenhum registro reconhecido. Verifique se o CSV contém cabeçalhos compatíveis com HUB META CRIATIVOS ou exportação Meta Ads.'
          );
          return;
        }
        // Merge safely with existing official rows when importing only PP CSV
        const hasOnlyPp = parsed.every((r) => r.marca === 'PP');
        const base =
          hasOnlyPp && dataset.hasMetaCriativos
            ? [...dataset.metaCriativos, ...parsed]
            : parsed;
        setManualRows(deduplicateMetaCriativos(base));
        setManualFileName(file.name);
        setPeriodFilter('all');
      } catch (err: any) {
        setManualError(`Falha ao ler CSV: ${err?.message || 'erro desconhecido'}`);
      } finally {
        ev.target.value = '';
      }
    };
    reader.onerror = () => {
      setManualError('Não foi possível abrir o arquivo selecionado.');
      ev.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleExportFilteredCsv = () => {
    const header = [
      'Marca',
      'Conta',
      'ID do anúncio',
      'ID do criativo',
      'Nome do anúncio',
      'Nome do criativo',
      'Tipo de criativo',
      'Status',
      'Campanha',
      'Conjunto de anúncios',
      'Data de criação',
      'Última edição significativa',
      'Texto principal',
      'Título',
      'CTA',
      'URL de destino',
      'URL da miniatura',
      'ID do vídeo',
      'Investimento',
      'Impressões',
      'Alcance',
      'Cliques',
      'CTR (%)',
      'Leads',
      'Resultados',
      'Indicador de resultados',
      'Custo por resultado',
      'Configuração de atribuição',
      'Classificação de qualidade',
      'Classificação de engajamento',
      'Classificação de conversão',
      'Período',
      'Fonte',
      'Data de extração',
      'Registro de origem',
      'Demonstrativo (evidência)',
      'Observações',
    ];
    const lines = [
      header.map(csvEscape).join(';'),
      ...filteredRows.map((r) => {
        const miss = missingLabelForRow(r);
        return [
          r.marca || miss,
          r.conta || miss,
          r.idAnuncio || miss,
          r.idCriativo || miss,
          r.nomeAnuncio || miss,
          r.nomeCriativo || miss,
          r.tipoCriativo || miss,
          r.status || miss,
          r.campanha || miss,
          r.conjuntoAnuncios || miss,
          r.dataCriacao || miss,
          r.ultimaEdicao || miss,
          r.textoPrincipal || miss,
          r.titulo || miss,
          r.cta || miss,
          r.urlDestino || miss,
          r.urlMiniatura || miss,
          r.idVideo || miss,
          okNum(r.investimento) ? fmtNum(r.investimento, 2) : miss,
          okNum(r.impressoes) ? fmtNum(r.impressoes, 0) : miss,
          okNum(r.alcance) ? fmtNum(r.alcance, 0) : miss,
          okNum(r.cliques) ? fmtNum(r.cliques, 0) : miss,
          okNum(r.ctr) ? fmtNum(r.ctr, 2) : miss,
          okNum(r.leads) ? fmtNum(r.leads, 0) : miss,
          okNum(r.resultados) ? fmtNum(r.resultados, 0) : miss,
          r.indicadorResultados || miss,
          okNum(r.custoPorResultado) ? fmtNum(r.custoPorResultado, 2) : miss,
          r.configuracaoAtribuicao || miss,
          r.classificacaoQualidade || miss,
          r.classificacaoEngajamento || miss,
          r.classificacaoConversao || miss,
          r.periodo || r.competencia || miss,
          r.fonte || miss,
          r.dataExtracao || miss,
          r.registroOrigem || miss,
          r.isDemonstrativo ? r.demonstrativoEvidence || 'Sim' : 'Não',
          r.observacoes || miss,
        ]
          .map(csvEscape)
          .join(';');
      }),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meta-criativos-${selectedMonth.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="panel mc-panel">
      <div className="mc-head">
        <div>
          <h3>Detalhamento individual dos criativos — Meta Ads</h3>
          <p className="mc-sub">
            Fonte oficial: <strong>HUB META CRIATIVOS</strong> · PD deduplicado por conta + ID do
            anúncio + período; PP preservado por <code>registro_origem</code> (sem deduplicar por
            nome).
          </p>
        </div>
        <div className="mc-head-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />
          <button
            type="button"
            className="mc-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Carregar CSV exportado da aba HUB META CRIATIVOS ou exportação manual de PP"
          >
            Importar CSV manual
          </button>
          {manualRows && (
            <button
              type="button"
              className="mc-btn mc-btn-muted"
              onClick={() => {
                setManualRows(null);
                setManualFileName('');
                setManualError('');
              }}
            >
              Limpar CSV
            </button>
          )}
          <button
            type="button"
            className="mc-btn"
            onClick={handleExportFilteredCsv}
            disabled={filteredRows.length === 0}
          >
            ↓ CSV filtrado
          </button>
        </div>
      </div>

      {/* Honest source & limitation banner */}
      <div
        className={`mc-banner ${
          sourceMode === 'sheet_official'
            ? 'is-official'
            : sourceMode === 'manual_csv'
              ? 'is-manual'
              : 'is-warning'
        }`}
      >
        <strong>
          {sourceMode === 'sheet_official'
            ? 'Planilha oficial conectada:'
            : sourceMode === 'manual_csv'
              ? 'Visualização com CSV manual (local):'
              : 'Limitação de exportação atual:'}
        </strong>{' '}
        {sourceDescription}
        {sourceMode === 'sheet_fallback_pp' && (
          <div className="mc-banner-detail">
            {loadError ? (
              <>
                <strong>Erro de carregamento:</strong> {loadError}.
              </>
            ) : (
              <>
                O endpoint <code>view=all</code> do Apps Script ainda não retornou a aba{' '}
                <code>HUB META CRIATIVOS</code>. Isso <strong>não indica</strong> falta de
                conexão com o Meta Ads nem ausência de registros de PD na planilha. Assim que o
                Apps Script incluir essa aba na resposta de <code>view=all</code>, os registros de
                PD e PP serão exibidos automaticamente aqui. Enquanto isso, você pode usar{' '}
                <strong>Importar CSV manual</strong> para inspecionar o arquivo exportado.
              </>
            )}
          </div>
        )}
        {manualError && <div className="mc-banner-error">{manualError}</div>}
      </div>

      {/* Reconciliation & validation status */}
      {summary.reconciliationMessage && (
        <div
          className={`mc-banner ${
            summary.validationStatus === 'validated' ? 'is-official' : 'is-warning'
          }`}
        >
          <strong>
            {summary.validationStatus === 'validated'
              ? 'Status: Validado'
              : summary.validationStatus === 'pending_reconciliation'
                ? 'Status: Não validado (pendência de conciliação)'
                : summary.validationStatus === 'tab_not_exported'
                  ? 'Status: Aba aguardando exportação no Apps Script'
                  : 'Status: Sem registros individuais de PD no filtro atual'}
          </strong>{' '}
          — {summary.reconciliationMessage}
        </div>
      )}

      {/* Ingestion / future updates note */}
      <div className="mc-update-note">
        <strong>Atualização da base:</strong> PD mantém a conexão Meta Ads existente que alimenta
        a aba <code>HUB META CRIATIVOS</code> (chave: conta + ID do anúncio + período, com data de
        extração e histórico). Para <strong>PP</strong>, sem conexão direta à API confirmada neste
        app, a importação por CSV permanece <strong>manual</strong> (chave:{' '}
        <code>registro_origem</code>, sem deduplicar por nome — preservando linhas repetidas como{' '}
        <em>Luppa</em> e <em>Luppa corte 1</em>).
      </div>

      {/* Filters */}
      <div className="mc-filters" role="group" aria-label="Filtros de criativos Meta Ads">
        <label className="mc-filter">
          <span>Marca</span>
          <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
            <option value="all">Todas</option>
            {brandOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>

        <label className="mc-filter">
          <span>Período / Fotografia</span>
          <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)}>
            <option value="dashboard">Período do dashboard (última fotografia por marca)</option>
            <option value="all">Todos os períodos (última fotografia por marca)</option>
            {snapshotOptions.map((s) => {
              const iniBr = normalizeIsoDateOnly(s.inicioPeriodo).split('-').reverse().join('/');
              const fimBr = normalizeIsoDateOnly(s.fimPeriodo).split('-').reverse().join('/');
              const extBr = normalizeIsoDateOnly(s.dataExtracao).split('-').reverse().join('/');
              const label =
                iniBr && fimBr
                  ? `${s.marca} · ${iniBr} a ${fimBr}${extBr ? ` (extr. ${extBr})` : ''} · ${s.count} reg.${s.isLatestForBrand ? ' ★ atual' : ' · histórico'}`
                  : `${s.marca} · ${s.periodoLabel} · ${s.count} reg.${s.isLatestForBrand ? ' ★ atual' : ' · histórico'}`;
              return (
                <option key={s.key} value={`snap:${s.key}`}>
                  {label}
                </option>
              );
            })}
          </select>
        </label>

        <label className="mc-filter">
          <span>Campanha</span>
          <select value={campaignFilter} onChange={(e) => setCampaignFilter(e.target.value)}>
            <option value="all">Todas</option>
            {campaignOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="mc-filter">
          <span>Tipo de criativo</span>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">Todos</option>
            {typeOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label className="mc-filter mc-filter-search">
          <span>Pesquisar anúncio ou criativo</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Nome do anúncio, criativo ou ID…"
          />
        </label>
      </div>

      {/* Separated counts strip */}
      <div className="mc-kpi-strip">
        <div className="mc-kpi">
          <span>Registros exibidos</span>
          <b>{fmtNum(summary.totalRows, 0)}</b>
          <small>
            {sourceMode === 'sheet_fallback_pp'
              ? `PD aguardando view=all · ${fmtNum(summary.ppRows, 0)} PP`
              : `${fmtNum(summary.pdRawRows, 0)} PD · ${fmtNum(summary.ppRows, 0)} PP`}
          </small>
        </div>
        <div className="mc-kpi">
          <span>PD · IDs de anúncio distintos</span>
          <b>
            {sourceMode === 'sheet_fallback_pp' ? '—' : fmtNum(summary.pdDistinctAdIds, 0)}
          </b>
          <small>
            {sourceMode === 'sheet_fallback_pp'
              ? 'Aguardando aba no Apps Script'
              : 'Desempenho por anúncio'}
          </small>
        </div>
        <div className="mc-kpi">
          <span>PD · IDs de criativo distintos</span>
          <b>
            {sourceMode === 'sheet_fallback_pp'
              ? '—'
              : summary.pdRawRows > 0
                ? fmtNum(summary.pdEffectiveCount, 0)
                : '—'}
          </b>
          <small>
            {summary.pdDemoExcludedRows.length > 0
              ? `${summary.pdDemoExcludedRows.length} demo excluído c/ evidência`
              : okNum(summary.kpiPdCount)
                ? `KPI mensal: ${fmtNum(summary.kpiPdCount, 0)}`
                : 'Separado do ID do anúncio'}
          </small>
        </div>
        <div className="mc-kpi">
          <span>PP · Linhas preservadas</span>
          <b>{fmtNum(summary.ppRows, 0)}</b>
          <small>Sem deduplicar por nome</small>
        </div>
      </div>

      {/* Results grouped STRICTLY by indicador_resultados */}
      {summary.resultsByIndicator.length > 0 && (
        <div className="mc-ind-block">
          <div className="mc-ind-title">
            Subtotais de resultados por indicador (não somar indicadores diferentes)
          </div>
          <div className="mc-ind-grid">
            {summary.resultsByIndicator.map((bucket) => (
              <div key={bucket.indicador} className="mc-ind-card">
                <div className="mc-ind-name">{bucket.indicador}</div>
                <div className="mc-ind-val">
                  {bucket.linhasComResultado > 0
                    ? fmtNum(bucket.totalResultados, 0)
                    : MISSING_SOURCE}
                </div>
                <div className="mc-ind-meta">
                  {bucket.linhasComResultado} linha(s) · {fmtMoney(bucket.totalInvestimento)} ·{' '}
                  {fmtNum(bucket.totalImpressoes, 0)} impr.
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Individual cards list */}
      {filteredRows.length === 0 ? (
        <div className="note">Nenhum registro encontrado para os filtros selecionados.</div>
      ) : (
        <div className="mc-list">
          {filteredRows.map((r, idx) => {
            const cardKey = `${r.marca}|${r.idAnuncio || r.registroOrigem || idx}|${r.inicioPeriodo}|${r.fimPeriodo}|${idx}`;
            const destUrl = safeExternalUrl(r.urlDestino);
            const isLongCopy = r.textoPrincipal.length > 260;
            const showFullCopy = !isLongCopy || Boolean(expandedCopy[cardKey]);
            const displayCopy = showFullCopy
              ? r.textoPrincipal
              : `${r.textoPrincipal.slice(0, 260)}…`;

            const miss = missingLabelForRow(r);
            return (
              <article
                key={cardKey}
                className={`mc-card ${r.isDemonstrativo ? 'is-demo' : ''}`}
              >
                <div className="mc-card-top">
                  <CreativeThumb
                    url={r.urlMiniatura}
                    alt={r.nomeCriativo || r.nomeAnuncio}
                    missingText={miss}
                  />
                  <div className="mc-card-header-info">
                    <div className="mc-badges">
                      <span className={`mc-badge ${r.marca === 'PD' ? 'is-pd' : 'is-pp'}`}>
                        {r.marca || miss}
                      </span>
                      <span className={`mc-badge ${r.isManualSource ? 'is-manual' : 'is-auto'}`}>
                        {r.isManualSource ? 'Manual (CSV)' : 'Planilha oficial'}
                      </span>
                      {r.status && <span className="mc-badge is-neutral">{r.status}</span>}
                      {r.tipoCriativo && (
                        <span className="mc-badge is-neutral">{r.tipoCriativo}</span>
                      )}
                      {r.isDemonstrativo && (
                        <span
                          className="mc-badge is-demo"
                          title={r.demonstrativoEvidence}
                        >
                          Demonstrativo (evidência)
                        </span>
                      )}
                    </div>

                    <div className="mc-titles">
                      <div>
                        <span className="mc-lbl">Nome do anúncio</span>
                        <strong>{formatTextOrMissing(r.nomeAnuncio, miss)}</strong>
                      </div>
                      <div>
                        <span className="mc-lbl">Nome do criativo</span>
                        <strong>{formatTextOrMissing(r.nomeCriativo, miss)}</strong>
                      </div>
                    </div>

                    <div className="mc-meta-grid">
                      <div>
                        <span className="mc-lbl">Marca / Conta</span>
                        <span>
                          {formatTextOrMissing(r.marca, miss)} ·{' '}
                          {formatTextOrMissing(r.conta, miss)}
                        </span>
                      </div>
                      <div>
                        <span className="mc-lbl">ID do anúncio</span>
                        <span className="mc-mono">{formatTextOrMissing(r.idAnuncio, miss)}</span>
                      </div>
                      <div>
                        <span className="mc-lbl">ID do criativo</span>
                        <span className="mc-mono">{formatTextOrMissing(r.idCriativo, miss)}</span>
                      </div>
                      <div>
                        <span className="mc-lbl">Status do anúncio</span>
                        <span>{formatTextOrMissing(r.status, miss)}</span>
                      </div>
                      <div>
                        <span className="mc-lbl">Tipo / formato do criativo</span>
                        <span>{formatTextOrMissing(r.tipoCriativo, miss)}</span>
                      </div>
                      <div>
                        <span className="mc-lbl">Campanha</span>
                        <span>{formatTextOrMissing(r.campanha, miss)}</span>
                      </div>
                      <div>
                        <span className="mc-lbl">Conjunto de anúncios</span>
                        <span>{formatTextOrMissing(r.conjuntoAnuncios, miss)}</span>
                      </div>
                      <div>
                        <span className="mc-lbl">Data de criação</span>
                        <span>{formatTextOrMissing(r.dataCriacao, miss)}</span>
                      </div>
                      <div>
                        <span className="mc-lbl">Última edição significativa</span>
                        <span>{formatTextOrMissing(r.ultimaEdicao, miss)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Primary copy (preserves line breaks) */}
                <div className="mc-copy-box">
                  <div className="mc-lbl-row">
                    <span className="mc-lbl">Texto principal</span>
                    {isLongCopy && (
                      <button
                        type="button"
                        className="mc-link-btn"
                        onClick={() =>
                          setExpandedCopy((prev) => ({
                            ...prev,
                            [cardKey]: !prev[cardKey],
                          }))
                        }
                      >
                        {showFullCopy ? 'Recolher texto' : 'Ver texto completo'}
                      </button>
                    )}
                  </div>
                  <div className="mc-copy">
                    {r.textoPrincipal ? displayCopy : miss}
                  </div>
                </div>

                {/* Creative elements */}
                <div className="mc-meta-grid mc-section-sep">
                  <div>
                    <span className="mc-lbl">Título</span>
                    <span>{formatTextOrMissing(r.titulo, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">CTA</span>
                    <span>{formatTextOrMissing(r.cta, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">ID do vídeo</span>
                    <span className="mc-mono">{formatTextOrMissing(r.idVideo, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">URL de destino</span>
                    {destUrl ? (
                      <a
                        href={destUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mc-ext-link"
                        title={destUrl}
                      >
                        {destUrl}
                      </a>
                    ) : (
                      <span>{miss}</span>
                    )}
                  </div>
                </div>

                {/* Performance metrics (strictly at ad ID level) */}
                <div className="mc-perf-grid">
                  <div>
                    <span className="mc-lbl">Investimento</span>
                    <b>{okNum(r.investimento) ? fmtMoney(r.investimento) : miss}</b>
                  </div>
                  <div>
                    <span className="mc-lbl">Impressões</span>
                    <b>{okNum(r.impressoes) ? fmtNum(r.impressoes, 0) : miss}</b>
                  </div>
                  <div>
                    <span className="mc-lbl">Alcance</span>
                    <b>{okNum(r.alcance) ? fmtNum(r.alcance, 0) : miss}</b>
                  </div>
                  <div>
                    <span className="mc-lbl">Cliques</span>
                    <b>{okNum(r.cliques) ? fmtNum(r.cliques, 0) : miss}</b>
                  </div>
                  <div>
                    <span className="mc-lbl">CTR</span>
                    <b>{formatCtrOrMissing(r.ctr, miss)}</b>
                  </div>
                  <div>
                    <span className="mc-lbl">Leads</span>
                    <b>{okNum(r.leads) ? fmtNum(r.leads, 0) : miss}</b>
                  </div>
                  <div className="mc-perf-result">
                    <span className="mc-lbl">Resultados + indicador</span>
                    <b>
                      {okNum(r.resultados) ? fmtNum(r.resultados, 0) : miss}{' '}
                      <small className="mc-res-ind">
                        ({formatTextOrMissing(r.indicadorResultados, miss)})
                      </small>
                    </b>
                  </div>
                  <div>
                    <span className="mc-lbl">Custo por resultado</span>
                    <b>
                      {okNum(r.custoPorResultado) ? fmtMoney(r.custoPorResultado) : miss}
                    </b>
                  </div>
                </div>

                {/* Attribution & Rankings */}
                <div className="mc-meta-grid mc-section-sep">
                  <div>
                    <span className="mc-lbl">Configuração de atribuição</span>
                    <span>{formatTextOrMissing(r.configuracaoAtribuicao, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">Classificação de qualidade</span>
                    <span>{formatTextOrMissing(r.classificacaoQualidade, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">Classificação de engajamento</span>
                    <span>{formatTextOrMissing(r.classificacaoEngajamento, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">Classificação de conversão</span>
                    <span>{formatTextOrMissing(r.classificacaoConversao, miss)}</span>
                  </div>
                </div>

                {/* Provenance & Notes */}
                <div className="mc-meta-grid mc-section-sep">
                  <div>
                    <span className="mc-lbl">Período</span>
                    <span>{formatTextOrMissing(r.periodo || r.competencia, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">Fonte</span>
                    <span>{formatTextOrMissing(r.fonte, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">Data de extração</span>
                    <span>{formatTextOrMissing(r.dataExtracao, miss)}</span>
                  </div>
                  <div>
                    <span className="mc-lbl">Chave de origem</span>
                    <span className="mc-mono">{formatTextOrMissing(r.registroOrigem, miss)}</span>
                  </div>
                </div>

                {r.isDemonstrativo && r.demonstrativoEvidence && (
                  <div className="mc-demo-ev">
                    <strong>Evidência de registro demonstrativo:</strong> {r.demonstrativoEvidence}
                  </div>
                )}

                <div className="mc-obs">
                  <span className="mc-lbl">Observações</span>
                  <div className="mc-obs-text">{formatTextOrMissing(r.observacoes, miss)}</div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
