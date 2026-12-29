import { normalizeHeader } from './parse';
import { RawValueRange } from './sheets';
import {
  createHeaderReader,
  okNum,
  parseBoolCell,
  parseCompetenceCell,
  parseDurationSecondsCell,
  parseIsoDateCell,
  parseNumCell,
  parsePercent100Cell,
  parseTextCell,
} from './dashUtils';

export interface HistoricoFullRow {
  competencia: string; // 'YYYY-MM'
  label: string;
  status: string;
  seguidoresGanhos: number | null;
  engajamento: number | null;
  taxaEngajamento: number | null;
  visitasSiteKpi: number | null;
  top3Seo: number | null;
  baseTotalOrigem: number | null;
  organico: number | null;
  pctOrganico: number | null;
  pago: number | null;
  pctPago: number | null;
  diferencaBaseCanais: number | null;
  leadsQualificadosKpi: number | null;
  taxaQualificacao: number | null;
  leadsExtraDigital: number | null;
  reunioes: number | null;
  reunioesPd: number | null;
  reunioesPp: number | null;
  cardsEnviados: number | null;
  cardsPd: number | null;
  cardsPp: number | null;
  investimentoTotal: number | null;
  investimentoCaptura: number | null;
  investimentoSemCaptura: number | null;
  cacRegistrado: number | null;
  investimentoPd: number | null;
  investimentoPp: number | null;
  capturaPd: number | null;
  capturaPp: number | null;
  semCapturaPd: number | null;
  semCapturaPp: number | null;
  observacoes: string;
}

export interface GestaoMensalRow {
  competencia: string;
  corteMqlsCards: string | null;
  status: string;
  mqlsOperacionais: number | null;
  cardsEnviados: number | null;
  cardsPd: number | null;
  cardsPp: number | null;
  capturaOperacional: number | null;
  cacCalculado: number | null;
  cacRegistrado: number | null;
  conversaoMqlCardRatio: number | null; // 0..1
  mqlsPagosCrm: number | null;
  mqlsOrganicosCrm: number | null;
  mqlsSemFonteNoOrganico: number | null;
  totalMqlsCrmOrigem: number | null;
  pctMqlsPagos: number | null;
  pctMqlsOrganicos: number | null;
  diferencaCrmKpi: number | null;
  amostraTempoComercial: number | null;
  tempoMedioDias: number | null;
  medianaTempoDias: number | null;
  p75TempoDias: number | null;
  maxTempoDias: number | null;
  shareOfSearchPdPct: number | null; // 0..100 e.g. 8.65
  horasEconomizadas: number | null;
  registrosProdutividade: number | null;
  corteCaptura: string | null;
  corteCrmOrigemTempo: string | null;
  corteCrmOrigem?: string | null;
  corteCrmTempo?: string | null;
  observacoes: string;
  capturaPlataformas: number | null;
  cacPlataformas: number | null;
  cortePlataformas: string | null;
  diferencaCapturaVsKpi: number | null;
  statusConciliacaoMidia: string;
}

export interface ExecMensalRow {
  competencia: string;
  corte: string | null;
  status: string;
  leadsRdMarketing: number | null;
  negociacoesCrm: number | null;
  mqlOficial: number | null;
  sql: number | null;
  reunioesPd: number | null;
  reunioesPp: number | null;
  reunioesTotal: number | null;
  consultasPd: number | null;
  consultasPp: number | null;
  consultasTotal: number | null;
  consultasAgendadas?: number | null;
  cardsPd: number | null;
  cardsPp: number | null;
  cardsTotal: number | null;
  mqlOperacional: number | null;
  reunioesOperacionais: number | null;
  cardsOperacionais: number | null;
  capturaOperacional: number | null;
  cacRegistradoV6: number | null;
  investimentoKpi: number | null;
  metaAdsPd: number | null;
  googleAdsPd: number | null;
  metaAdsPp: number | null;
  googleAdsPp: number | null;
  investimentoPlataformas: number | null;
  entradasAdvPd: number | null;
  entradasAdvPp: number | null;
  ganhosAdvPd: number | null;
  ganhosAdvPp: number | null;
  perdasAdvPd: number | null;
  perdasAdvPp: number | null;
  desistenciasAdvPd: number | null;
  desistenciasAdvPp: number | null;
  novosClinicosPd: number | null;
  retornosClinicosPd: number | null;
  desistenciasLiminarPd: number | null;
  estoqueAdvHistorico: number | null;
  estoqueAdvReconstruido: number | null;
  estoqueFamiliasConciliado: number | null;
  estoqueCrmSemStandby: number | null;
  estoqueCrmPd: number | null;
  estoqueCrmPp: number | null;
  shareOfSearchPdPct: number | null; // 0..100
  criativosPd: number | null;
  criativosPp: number | null;
  leadsLp: number | null;
  leadsLpComCard: number | null;
  mqlLp: number | null;
  visitasGeraisSiteKpi: number | null;
  sessoesLpGa4: number | null;
  visitasLpRd: number | null;
  conversoesLpRd: number | null;
  atendimentosMes: number | null;
  tmeMes: number | null;
  tmaMes: number | null;
  atendimentos4Semanas: number | null;
  tme4Semanas: number | null;
  tma4Semanas: number | null;
  inicio4SemAtend: string | null;
  fim4SemAtend: string | null;
  captura4Semanas: number | null;
  cards4Semanas: number | null;
  cacMovel4Semanas: number | null;
  inicioJanelaCac: string | null;
  fimJanelaCac: string | null;
  fonteCacMovel: string;
  amostraAdvClinica: number | null;
  mediaAdvClinicaDias: number | null;
  amostraDocClinica: number | null;
  mediaDocClinicaDias: number | null;
  mqlKpiAtual: number | null;
  reunioesKpiAtual: number | null;
  cardsKpiAtual: number | null;
  capturaKpiAtual: number | null;
  investimentoKpiAtual: number | null;
  cacKpiAtualRegistrado: number | null;
  corteKpiAtual: string | null;
  projecaoMql: number | null;
  observacoes: string;
  novosIdsAnunciosPdProxy: number | null;
  novosIdsAnunciosPpProxy: number | null;
  sessoesGa4Lp: [number, number, number, number, number] | null; // PP, PC, T21, Centro, Autismo
  capturaMovelBackup: number | null;
  cardsMoveisBackup: number | null;
}

export interface ExecSemanalRow {
  semanaInicio: string; // YYYY-MM-DD
  semanaFimCalendario: string;
  corteDisponivel: string | null;
  comercialCompleto: boolean;
  cargaAcumuladaInicial: boolean;
  mqlOperacional: number | null;
  reunioesTotal: number | null;
  reunioesPd: number | null;
  reunioesPp: number | null;
  cardsTotal: number | null;
  cardsPd: number | null;
  cardsPp: number | null;
  capturaKpi: number | null;
  capturaTagBackup: number | null;
  metaAdsPdBackup: number | null;
  googleAdsPdBackup: number | null;
  metaAdsPpBackup: number | null;
  googleAdsPpBackup: number | null;
  entradasAdvPd: number | null;
  entradasAdvPp: number | null;
  ganhosAdvPd: number | null;
  ganhosAdvPp: number | null;
  perdasAdvPd: number | null;
  perdasAdvPp: number | null;
  desistenciasPd: number | null;
  desistenciasPp: number | null;
  novosClinicosPd: number | null;
  retornosClinicosPd: number | null;
  desistenciasLiminarPd: number | null;
  atendimentos: number | null;
  tme: number | null;
  tma: number | null;
  criativosPdPrimeiraVeic: number | null;
  novosIdsAnunciosPdProxy: number | null;
  novosIdsAnunciosPpProxy: number | null;
  visitasSiteKpi: number | null;
  sessoesGa4Lp: [number, number, number, number, number] | null;
  capturaMovelBackup: number | null;
  cardsMoveisBackup: number | null;
  observacoes: string;
}

export interface ExecLpRow {
  competencia: string; // 'YYYY-MM' | 'SEM MÊS'
  landingPage: string;
  unidade: 'PD' | 'PP' | string;
  leadsUnicos: number | null;
  leadsComCard: number | null;
  mql: number | null;
  leadToMql: number | null;
  sessoesGa4: number | null;
  visitasRd: number | null;
  conversoesRd: number | null;
  corte: string | null;
  observacoes: string;
  idLpRd: string;
  urlPublica: string;
  statusUrl: string;
  chavePagina: string;
}

export type Ga4RecordType = 'PAGINA' | 'COBERTURA' | 'LINK' | string;

export interface Ga4PageRow {
  tipoRegistro: Ga4RecordType;
  competencia: string;
  chavePagina: string;
  caminhoOriginal: string;
  tituloPagina: string;
  categoria: string;
  unidade: string;
  exibir: boolean;
  exibirRaw: string;
  coberturaStatus: string;
  visualizacoes: number | null;
  usuariosAtivos: number | null;
  visualizacoesPorUsuario: number | null;
  tempoMedioEngajamentoSeg: number | null;
  contagemEventos: number | null;
  eventosPrincipais: number | null;
  taxaEventosPrincipais: number | null;
  idLpRd: string;
  nomeLpRd: string;
  dataAlteracaoRd: string;
  urlPublica: string;
  statusUrl: string;
  destinoAlternativo: string;
  chaveDestino: string;
  fonte: string;
  observacoes: string;
}

export interface TempoComercialRow {
  competencia: string;
  sequencia: number | null;
  duracaoDias: number;
  corte: string | null;
  metodologia: string;
  fonte: string;
}

export interface AquisicaoClinicaRow {
  dataInicioClinico: string;
  competencia: string;
  nAdv: number;
  somaDiasAdv: number;
  mediaDiasAdv: number | null;
  nDoc: number;
  somaDiasDoc: number;
  mediaDiasDoc: number | null;
  corteClinico: string | null;
  fonte: string;
}

export interface MetaPpRow {
  competencia: string;
  inicioRelatorio: string;
  fimRelatorio: string;
  nivel: 'Campanha' | 'Anúncio' | string;
  unidade: string;
  nome: string;
  conjuntoAnuncios?: string;
  objetivo: string;
  status: string;
  investimento: number;
  impressoes: number | null;
  alcance: number | null;
  resultados: number | null;
  tipoResultado: string;
  tipoInvestimento: string;
  ultimaEdicao: string;
  fonte: string;
  observacoes: string;
}

export interface FonteRegraRow {
  categoria: string;
  chave: string;
  competenciaOuCorte: string;
  escopo: string;
  valorNumerico: number | null;
  valorTexto: string;
  fonte: string;
  observacoes: string;
}

export interface BaseDiariaRow {
  chave: string;
  dataReferencia: string | null;
  competencia: string;
  semanaInicio: string | null;
  indicador: string;
  unidade: string;
  detalhe: string;
  tipoRegistro: string;
  valor: number | null;
  unidadeMedida: string;
  agregacao: string;
  inicioPeriodo: string | null;
  fimPeriodo: string | null;
  fonte: string;
  corteFonte: string;
  status: string;
  numerador: number | null;
  denominador: number | null;
  observacoes: string;
  atualizadoEm?: string | null;
  rowIndex?: number;
}

export interface MetaCriativoRow {
  marca: string; // 'PD' | 'PP' | string
  conta: string;
  idAnuncio: string;
  idCriativo: string;
  nomeAnuncio: string;
  nomeCriativo: string;
  tipoCriativo: string;
  status: string;
  campanha: string;
  conjuntoAnuncios: string;
  dataCriacao: string;
  ultimaEdicao: string;
  textoPrincipal: string; // preserves \n line breaks
  titulo: string;
  cta: string;
  urlDestino: string;
  urlMiniatura: string;
  idVideo: string;
  investimento: number | null;
  impressoes: number | null;
  alcance: number | null;
  cliques: number | null;
  ctr: number | null; // percentage 0..100 when present
  leads: number | null;
  resultados: number | null;
  indicadorResultados: string;
  custoPorResultado: number | null;
  configuracaoAtribuicao: string;
  classificacaoQualidade: string;
  classificacaoEngajamento: string;
  classificacaoConversao: string;
  competencia: string;
  inicioPeriodo: string;
  fimPeriodo: string;
  periodo: string;
  fonte: string;
  dataExtracao: string;
  observacoes: string;
  registroOrigem: string;
  isDemonstrativo: boolean;
  demonstrativoEvidence: string;
  isManualSource: boolean;
  rowIndex: number;
}

export interface FunilComercialStockRow {
  total: number | null;
  pd: number | null;
  pp: number | null;
  competencia?: string | null;
  corte?: string | null;
  note: string;
  apiDiagTotal: number | null;
  apiDiagPd: number | null;
  apiDiagPp: number | null;
  apiDiagNote: string;
}

export interface ParsedAllTabs {
  historicoRows: HistoricoFullRow[];
  gestaoMensal: GestaoMensalRow[];
  execMensal: ExecMensalRow[];
  execSemanal: ExecSemanalRow[];
  execLps: ExecLpRow[];
  temposComerciais: TempoComercialRow[];
  aquisicaoClinica: AquisicaoClinicaRow[];
  fontesERegras: FonteRegraRow[];
  funilComercialEstoque?: FunilComercialStockRow | null;
  metaCriativos?: MetaCriativoRow[];
  hasMetaCriativos?: boolean;
  metaPpLatest: {
    campanhas: MetaPpRow[];
    anuncios: MetaPpRow[];
    all: MetaPpRow[];
  };
  baseDiaria: BaseDiariaRow[];
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>;
  ga4Paginas: Ga4PageRow[];
  hasGa4Pages: boolean;
  hasComplementaryTabs: boolean;
  hasBaseDiaria: boolean;
}

function findGridByTabName(rawAllRanges: RawValueRange[], ...candidates: string[]): any[][] {
  for (const cand of candidates) {
    const normCand = normalizeHeader(cand);
    const match = rawAllRanges.find((vr) => {
      const sheetName = (vr.range || '').split('!')[0].replace(/'/g, '');
      const normSheet = normalizeHeader(sheetName);
      return normSheet === normCand || normSheet.includes(normCand);
    });
    if (match && Array.isArray(match.values) && match.values.length > 0) {
      return match.values;
    }
  }
  return [];
}

function findDataStartRow(grid: any[][], requiredHeaderKeywords: string[]): number {
  for (let i = 0; i < Math.min(grid.length, 10); i++) {
    const row = grid[i] || [];
    const normCells = row.map((c) => normalizeHeader(String(c || '')));
    if (requiredHeaderKeywords.every((kw) => normCells.some((c) => c.includes(normalizeHeader(kw))))) {
      return i;
    }
  }
  return 0;
}

export function parseAllComplementaryTabs(rawAllRanges: RawValueRange[] = []): ParsedAllTabs {
  // 1. HISTÓRICO KPIs 2026
  const hkGrid = findGridByTabName(rawAllRanges, 'HISTÓRICO KPIs 2026', 'HISTORICO KPIs 2026');
  const historicoRows: HistoricoFullRow[] = [];
  if (hkGrid.length > 1) {
    const hIdx = findDataStartRow(hkGrid, ['mês', 'investimento']);
    const hr = createHeaderReader(hkGrid[hIdx]);
    for (let i = hIdx + 1; i < hkGrid.length; i++) {
      const row = hkGrid[i] || [];
      const rawComp = hr.text(row, 'Mês', 'Competência');
      if (!rawComp) continue;
      if (normalizeHeader(rawComp) === 'indicadores globais') break;
      const comp = parseCompetenceCell(rawComp);
      if (!comp) continue;
      historicoRows.push({
        competencia: comp,
        label: rawComp,
        status: hr.text(row, 'Status'),
        seguidoresGanhos: hr.num(row, 'Seguidores ganhos'),
        engajamento: hr.num(row, 'Engajamento'),
        taxaEngajamento: hr.num(row, 'Taxa de engajamento'),
        visitasSiteKpi: hr.num(row, 'Visitas no site (KPI)', 'Visitas no site'),
        top3Seo: hr.num(row, 'Top 3 SEO'),
        baseTotalOrigem: hr.num(row, 'Base total (origem)'),
        organico: hr.num(row, 'Orgânico / não pago'),
        pctOrganico: hr.num(row, '% Orgânico'),
        pago: hr.num(row, 'Pago'),
        pctPago: hr.num(row, '% Pago'),
        diferencaBaseCanais: hr.num(row, 'Diferença base - canais'),
        leadsQualificadosKpi: hr.num(row, 'Leads qualificados (KPI)'),
        taxaQualificacao: hr.num(row, 'Taxa de qualificação'),
        leadsExtraDigital: hr.num(row, 'Leads extra digital'),
        reunioes: hr.num(row, 'Reuniões'),
        reunioesPd: hr.num(row, 'Reuniões PD'),
        reunioesPp: hr.num(row, 'Reuniões PP'),
        cardsEnviados: hr.num(row, 'Cards enviados'),
        cardsPd: hr.num(row, 'Cards PD'),
        cardsPp: hr.num(row, 'Cards PP'),
        investimentoTotal: hr.num(row, 'Investimento total (R$)'),
        investimentoCaptura: hr.num(row, 'Investimento captura (R$)'),
        investimentoSemCaptura: hr.num(row, 'Investimento sem captura (R$)'),
        cacRegistrado: hr.num(row, 'CAC registrado (R$)'),
        investimentoPd: hr.num(row, 'Investimento PD (R$)'),
        investimentoPp: hr.num(row, 'Investimento PP (R$)'),
        capturaPd: hr.num(row, 'Captura PD (R$)'),
        capturaPp: hr.num(row, 'Captura PP (R$)'),
        semCapturaPd: hr.num(row, 'Sem captura PD (R$)'),
        semCapturaPp: hr.num(row, 'Sem captura PP (R$)'),
        observacoes: hr.text(row, 'Observações / qualidade', 'Observações'),
      });
    }
  }

  // 2. DASH GESTÃO MENSAL
  const gmGrid = findGridByTabName(rawAllRanges, 'DASH GESTÃO MENSAL', 'DASH GESTAO MENSAL');
  const gestaoMensal: GestaoMensalRow[] = [];
  if (gmGrid.length > 1) {
    const r = createHeaderReader(gmGrid[0]);
    for (let i = 1; i < gmGrid.length; i++) {
      const row = gmGrid[i] || [];
      const comp = r.comp(row, 'Competência');
      if (!comp) continue;
      gestaoMensal.push({
        competencia: comp,
        corteMqlsCards: r.date(row, 'Corte dos MQLs/cards'),
        status: r.text(row, 'Status'),
        mqlsOperacionais: r.num(row, 'MQLs operacionais'),
        cardsEnviados: r.num(row, 'Cards enviados'),
        cardsPd: r.num(row, 'Cards PD'),
        cardsPp: r.num(row, 'Cards PP'),
        capturaOperacional: r.num(row, 'Captura operacional (R$)'),
        cacCalculado: r.num(row, 'CAC calculado (R$)'),
        cacRegistrado: r.num(row, 'CAC registrado (R$)'),
        conversaoMqlCardRatio: r.num(row, 'Conversão MQL → Card (razão)', 'Conversão MQL -> Card (razão)'),
        mqlsPagosCrm: r.num(row, 'MQLs pagos CRM'),
        mqlsOrganicosCrm: r.num(row, 'MQLs orgânicos CRM (regra)'),
        mqlsSemFonteNoOrganico: r.num(row, 'MQLs sem fonte incluídos no orgânico'),
        totalMqlsCrmOrigem: r.num(row, 'Total MQLs CRM (origem)'),
        pctMqlsPagos: r.num(row, '% MQLs pagos'),
        pctMqlsOrganicos: r.num(row, '% MQLs orgânicos'),
        diferencaCrmKpi: r.num(row, 'Diferença CRM - KPI'),
        amostraTempoComercial: r.num(row, 'Amostra tempo comercial (n)'),
        tempoMedioDias: r.num(row, 'Tempo médio (dias)'),
        medianaTempoDias: r.num(row, 'Mediana tempo (dias)'),
        p75TempoDias: r.num(row, 'P75 tempo (dias)'),
        maxTempoDias: r.num(row, 'Máximo tempo (dias)'),
        shareOfSearchPdPct: r.pct100(row, 'Share of Search PD'),
        horasEconomizadas: r.num(row, 'Horas economizadas'),
        registrosProdutividade: r.num(row, 'Registros produtividade'),
        corteCaptura: r.date(row, 'Corte captura'),
        corteCrmOrigemTempo: r.date(row, 'Corte CRM origem/tempo'),
        corteCrmOrigem: r.date(row, 'Corte CRM origem'),
        corteCrmTempo: r.date(row, 'Corte CRM tempo'),
        observacoes: r.text(row, 'Observações'),
        capturaPlataformas: r.num(row, 'Captura plataformas (R$)'),
        cacPlataformas: r.num(row, 'CAC plataformas (R$)'),
        cortePlataformas: r.date(row, 'Corte plataformas'),
        diferencaCapturaVsKpi: r.num(row, 'Diferença captura vs KPI (R$)'),
        statusConciliacaoMidia: r.text(row, 'Status conciliação de mídia'),
      });
    }
  }

  // 3. DASH EXECUTIVO MENSAL
  const emGrid = findGridByTabName(rawAllRanges, 'DASH EXECUTIVO MENSAL');
  const execMensal: ExecMensalRow[] = [];
  if (emGrid.length > 1) {
    const r = createHeaderReader(emGrid[0]);
    for (let i = 1; i < emGrid.length; i++) {
      const row = emGrid[i] || [];
      const comp = r.comp(row, 'Competência');
      if (!comp) continue;
      const gaPP = r.num(row, 'Sessões GA4 LP PP');
      const gaPC = r.num(row, 'Sessões GA4 LP PC');
      const gaT21 = r.num(row, 'Sessões GA4 LP T21');
      const gaCentro = r.num(row, 'Sessões GA4 LP Centro');
      const gaAut = r.num(row, 'Sessões GA4 LP Autismo');
      const hasGaCols =
        okNum(gaPP) || okNum(gaPC) || okNum(gaT21) || okNum(gaCentro) || okNum(gaAut);

      execMensal.push({
        competencia: comp,
        corte: r.date(row, 'Corte V6', 'Corte'),
        status: r.text(row, 'Status'),
        leadsRdMarketing: r.num(row, 'Leads RD Marketing'),
        negociacoesCrm: r.num(row, 'Negociações CRM'),
        mqlOficial: r.num(row, 'MQL oficial V6', 'MQL oficial'),
        sql: r.num(row, 'SQL'),
        reunioesPd: r.num(row, 'Reuniões PD V6', 'Reuniões PD'),
        reunioesPp: r.num(row, 'Reuniões PP V6', 'Reuniões PP'),
        reunioesTotal: r.num(row, 'Reuniões total V6', 'Reuniões total'),
        consultasPd: r.num(row, 'Consultas PD'),
        consultasPp: r.num(row, 'Consultas PP'),
        consultasTotal: r.num(row, 'Consultas total'),
        consultasAgendadas: r.num(
          row,
          'Consultas agendadas (HUB AGENDA DIÁRIA)',
          'Consultas agendadas (HUB AGENDA DIARIA)',
          'Consultas agendadas'
        ),
        cardsPd: r.num(row, 'Cards PD V6', 'Cards PD'),
        cardsPp: r.num(row, 'Cards PP V6', 'Cards PP'),
        cardsTotal: r.num(row, 'Cards total V6', 'Cards total'),
        mqlOperacional: r.num(row, 'MQL operacional V6', 'MQL operacional'),
        reunioesOperacionais: r.num(row, 'Reuniões operacionais V6', 'Reuniões operacionais'),
        cardsOperacionais: r.num(row, 'Cards operacionais V6', 'Cards operacionais'),
        capturaOperacional: r.num(row, 'Captura operacional V6 (R$)', 'Captura operacional (R$)'),
        cacRegistradoV6: r.num(row, 'CAC registrado V6 (R$)', 'CAC registrado (R$)'),
        investimentoKpi: r.num(row, 'Investimento KPI V6 (R$)', 'Investimento KPI (R$)'),
        metaAdsPd: r.num(row, 'Meta Ads PD (R$)'),
        googleAdsPd: r.num(row, 'Google Ads PD (R$)'),
        metaAdsPp: r.num(row, 'Meta Ads PP (R$)'),
        googleAdsPp: r.num(row, 'Google Ads PP (R$)'),
        investimentoPlataformas: r.num(row, 'Investimento plataformas (R$)'),
        entradasAdvPd: r.num(row, 'Entradas ADV PD'),
        entradasAdvPp: r.num(row, 'Entradas ADV PP'),
        ganhosAdvPd: r.num(row, 'Ganhos ADV PD'),
        ganhosAdvPp: r.num(row, 'Ganhos ADV PP'),
        perdasAdvPd: r.num(row, 'Perdas ADV PD'),
        perdasAdvPp: r.num(row, 'Perdas ADV PP'),
        desistenciasAdvPd: r.num(row, 'Desistências ADV PD'),
        desistenciasAdvPp: r.num(row, 'Desistências ADV PP'),
        novosClinicosPd: r.num(row, 'Novos clínicos PD'),
        retornosClinicosPd: r.num(row, 'Retornos clínicos PD'),
        desistenciasLiminarPd: r.num(row, 'Desistências liminar PD'),
        estoqueAdvHistorico: r.num(row, 'Estoque ADV histórico'),
        estoqueAdvReconstruido: r.num(row, 'Estoque ADV reconstruído'),
        estoqueFamiliasConciliado: r.num(row, 'Estoque famílias conciliado'),
        estoqueCrmSemStandby: r.num(row, 'Estoque CRM sem standby'),
        estoqueCrmPd: r.num(row, 'Estoque CRM PD'),
        estoqueCrmPp: r.num(row, 'Estoque CRM PP'),
        shareOfSearchPdPct: r.pct100(row, 'Share of Search PD'),
        criativosPd: r.num(row, 'Criativos PD'),
        criativosPp: r.num(row, 'Criativos PP'),
        leadsLp: r.num(row, 'Leads LP'),
        leadsLpComCard: r.num(row, 'Leads LP com card'),
        mqlLp: r.num(row, 'MQL LP'),
        visitasGeraisSiteKpi: r.num(row, 'Visitas gerais site KPI'),
        sessoesLpGa4: r.num(row, 'Sessões LP GA4'),
        visitasLpRd: r.num(row, 'Visitas LP RD'),
        conversoesLpRd: r.num(row, 'Conversões LP RD'),
        atendimentosMes: r.num(row, 'Atendimentos mês'),
        tmeMes: r.num(row, 'TME mês (h)'),
        tmaMes: r.num(row, 'TMA mês (h)'),
        atendimentos4Semanas: r.num(row, 'Atendimentos 4 semanas'),
        tme4Semanas: r.num(row, 'TME 4 semanas (h)'),
        tma4Semanas: r.num(row, 'TMA 4 semanas (h)'),
        inicio4SemAtend: r.date(row, 'Início 4 semanas atendimento'),
        fim4SemAtend: r.date(row, 'Fim 4 semanas atendimento'),
        captura4Semanas: r.num(row, 'Captura 4 semanas (R$)'),
        cards4Semanas: r.num(row, 'Cards 4 semanas'),
        cacMovel4Semanas: r.num(row, 'CAC móvel 4 semanas (R$)'),
        inicioJanelaCac: r.date(row, 'Início janela CAC'),
        fimJanelaCac: r.date(row, 'Fim janela CAC'),
        fonteCacMovel: r.text(row, 'Fonte CAC móvel'),
        amostraAdvClinica: r.num(row, 'Amostra ADV → clínica', 'Amostra ADV -> clínica'),
        mediaAdvClinicaDias: r.num(row, 'Média ADV → clínica (dias)', 'Média ADV -> clínica (dias)'),
        amostraDocClinica: r.num(row, 'Amostra doc → clínica', 'Amostra doc -> clínica'),
        mediaDocClinicaDias: r.num(row, 'Média doc → clínica (dias)', 'Média doc -> clínica (dias)'),
        mqlKpiAtual: r.num(row, 'MQL KPI atual'),
        reunioesKpiAtual: r.num(row, 'Reuniões KPI atual'),
        cardsKpiAtual: r.num(row, 'Cards KPI atual'),
        capturaKpiAtual: r.num(row, 'Captura KPI atual (R$)'),
        investimentoKpiAtual: r.num(row, 'Investimento KPI atual (R$)'),
        cacKpiAtualRegistrado: r.num(row, 'CAC KPI atual registrado (R$)'),
        corteKpiAtual: r.date(row, 'Corte KPI atual'),
        projecaoMql: r.num(row, 'Projeção MQL V6', 'Projeção MQL'),
        observacoes: r.text(row, 'Observações'),
        novosIdsAnunciosPdProxy: r.num(row, 'Novos IDs anúncios PD (proxy)'),
        novosIdsAnunciosPpProxy: r.num(row, 'Novos IDs anúncios PP (proxy)'),
        sessoesGa4Lp: hasGaCols
          ? [gaPP ?? 0, gaPC ?? 0, gaT21 ?? 0, gaCentro ?? 0, gaAut ?? 0]
          : null,
        capturaMovelBackup: r.num(row, 'Captura móvel backup (R$)'),
        cardsMoveisBackup: r.num(row, 'Cards móveis backup'),
      });
    }
  }

  // 4. DASH EXECUTIVO SEMANAL
  const esGrid = findGridByTabName(rawAllRanges, 'DASH EXECUTIVO SEMANAL');
  const execSemanal: ExecSemanalRow[] = [];
  if (esGrid.length > 1) {
    const r = createHeaderReader(esGrid[0]);
    for (let i = 1; i < esGrid.length; i++) {
      const row = esGrid[i] || [];
      const semIni = r.date(row, 'Semana início');
      if (!semIni) continue;
      const gaPP = r.num(row, 'Sessões GA4 LP PP');
      const gaPC = r.num(row, 'Sessões GA4 LP PC');
      const gaT21 = r.num(row, 'Sessões GA4 LP T21');
      const gaCentro = r.num(row, 'Sessões GA4 LP Centro');
      const gaAut = r.num(row, 'Sessões GA4 LP Autismo');
      const hasGaCols =
        okNum(gaPP) || okNum(gaPC) || okNum(gaT21) || okNum(gaCentro) || okNum(gaAut);

      execSemanal.push({
        semanaInicio: semIni,
        semanaFimCalendario: r.date(row, 'Semana fim calendário') || semIni,
        corteDisponivel: r.date(row, 'Corte disponível'),
        comercialCompleto: r.bool(row, 'Comercial completo'),
        cargaAcumuladaInicial: r.bool(row, 'Carga acumulada inicial'),
        mqlOperacional: r.num(row, 'MQL operacional'),
        reunioesTotal: r.num(row, 'Reuniões total'),
        reunioesPd: r.num(row, 'Reuniões PD'),
        reunioesPp: r.num(row, 'Reuniões PP'),
        cardsTotal: r.num(row, 'Cards total'),
        cardsPd: r.num(row, 'Cards PD'),
        cardsPp: r.num(row, 'Cards PP'),
        capturaKpi: r.num(row, 'Captura KPI (R$)'),
        capturaTagBackup: r.num(row, 'Captura tag backup (R$)'),
        metaAdsPdBackup: r.num(row, 'Meta Ads PD backup (R$)'),
        googleAdsPdBackup: r.num(row, 'Google Ads PD backup (R$)'),
        metaAdsPpBackup: r.num(row, 'Meta Ads PP backup (R$)'),
        googleAdsPpBackup: r.num(row, 'Google Ads PP backup (R$)'),
        entradasAdvPd: r.num(row, 'Entradas ADV PD'),
        entradasAdvPp: r.num(row, 'Entradas ADV PP'),
        ganhosAdvPd: r.num(row, 'Ganhos ADV PD'),
        ganhosAdvPp: r.num(row, 'Ganhos ADV PP'),
        perdasAdvPd: r.num(row, 'Perdas ADV PD'),
        perdasAdvPp: r.num(row, 'Perdas ADV PP'),
        desistenciasPd: r.num(row, 'Desistências PD'),
        desistenciasPp: r.num(row, 'Desistências PP'),
        novosClinicosPd: r.num(row, 'Novos clínicos PD'),
        retornosClinicosPd: r.num(row, 'Retornos clínicos PD'),
        desistenciasLiminarPd: r.num(row, 'Desistências liminar PD'),
        atendimentos: r.num(row, 'Atendimentos'),
        tme: r.num(row, 'TME (h)'),
        tma: r.num(row, 'TMA (h)'),
        criativosPdPrimeiraVeic: r.num(row, 'Criativos PD primeira veiculação'),
        novosIdsAnunciosPdProxy: r.num(row, 'Novos IDs anúncios PD (proxy)'),
        novosIdsAnunciosPpProxy: r.num(row, 'Novos IDs anúncios PP (proxy)'),
        visitasSiteKpi: r.num(row, 'Visitas site KPI'),
        sessoesGa4Lp: hasGaCols
          ? [gaPP ?? 0, gaPC ?? 0, gaT21 ?? 0, gaCentro ?? 0, gaAut ?? 0]
          : null,
        capturaMovelBackup: r.num(row, 'Captura móvel backup (R$)'),
        cardsMoveisBackup: r.num(row, 'Cards móveis backup'),
        observacoes: r.text(row, 'Observações'),
      });
    }
  }

  // 5. DASH EXECUTIVO LPS
  const lpGrid = findGridByTabName(rawAllRanges, 'DASH EXECUTIVO LPS');
  const execLps: ExecLpRow[] = [];
  if (lpGrid.length > 1) {
    const r = createHeaderReader(lpGrid[0]);
    for (let i = 1; i < lpGrid.length; i++) {
      const row = lpGrid[i] || [];
      const rawComp = r.text(row, 'Competência da conversão', 'Competência');
      if (!rawComp) continue;
      const isSemMes = normalizeHeader(rawComp) === 'sem mes';
      const comp = isSemMes ? 'SEM MÊS' : parseCompetenceCell(rawComp) || rawComp;
      execLps.push({
        competencia: comp,
        landingPage: r.text(row, 'LP', 'Landing page'),
        unidade: r.text(row, 'Unidade'),
        leadsUnicos: r.num(row, 'Leads únicos'),
        leadsComCard: r.num(row, 'Com card CRM', 'Leads com card'),
        mql: r.num(row, 'MQLs', 'MQL'),
        leadToMql: r.num(row, 'Lead → MQL (razão)', 'Lead → MQL', 'Lead -> MQL'),
        sessoesGa4: r.num(row, 'Sessões GA4'),
        visitasRd: r.num(row, 'Visitas RD'),
        conversoesRd: r.num(row, 'Eventos conversão RD', 'Conversões RD'),
        corte: r.date(row, 'Corte V6', 'Corte'),
        observacoes: r.text(row, 'Observações'),
        idLpRd: r.text(row, 'ID LP RD', 'ID RD'),
        urlPublica: r.text(row, 'URL pública', 'URL publica', 'URL'),
        statusUrl: r.text(row, 'Status URL', 'Status da URL'),
        chavePagina: r.text(row, 'Chave página', 'Chave pagina', 'Chave'),
      });
    }
  }

  // 6. DASH TEMPOS COMERCIAIS
  const tcGrid = findGridByTabName(rawAllRanges, 'DASH TEMPOS COMERCIAIS');
  const temposComerciais: TempoComercialRow[] = [];
  if (tcGrid.length > 1) {
    const r = createHeaderReader(tcGrid[0]);
    for (let i = 1; i < tcGrid.length; i++) {
      const row = tcGrid[i] || [];
      const comp = r.comp(row, 'Competência fechamento SDR', 'Competência');
      const dur = r.num(row, 'Duração (dias)');
      if (!comp || !okNum(dur)) continue;
      temposComerciais.push({
        competencia: comp,
        sequencia: r.num(row, 'Sequência no mês'),
        duracaoDias: dur,
        corte: r.date(row, 'Corte'),
        metodologia: r.text(row, 'Metodologia'),
        fonte: r.text(row, 'Fonte'),
      });
    }
  }

  // 7. DASH AQUISIÇÃO CLÍNICA
  const aqGrid = findGridByTabName(rawAllRanges, 'DASH AQUISIÇÃO CLÍNICA', 'DASH AQUISICAO CLINICA');
  const aquisicaoClinica: AquisicaoClinicaRow[] = [];
  if (aqGrid.length > 1) {
    const r = createHeaderReader(aqGrid[0]);
    for (let i = 1; i < aqGrid.length; i++) {
      const row = aqGrid[i] || [];
      const dt = r.date(row, 'Data início clínico PD', 'Data');
      if (!dt) continue;
      aquisicaoClinica.push({
        dataInicioClinico: dt,
        competencia: r.comp(row, 'Competência') || dt.slice(0, 7),
        nAdv: r.num(row, 'N vinculados ADV') ?? 0,
        somaDiasAdv: r.num(row, 'Soma dias ADV → início', 'Soma dias ADV -> início') ?? 0,
        mediaDiasAdv: r.num(row, 'Média dias ADV → início', 'Média dias ADV -> início'),
        nDoc: r.num(row, 'N vinculados documentação') ?? 0,
        somaDiasDoc: r.num(row, 'Soma dias doc → início', 'Soma dias doc -> início') ?? 0,
        mediaDiasDoc: r.num(row, 'Média dias doc → início', 'Média dias doc -> início'),
        corteClinico: r.date(row, 'Corte clínico'),
        fonte: r.text(row, 'Fonte'),
      });
    }
  }

  // 8. DASH FONTES E REGRAS
  const frGrid = findGridByTabName(rawAllRanges, 'DASH FONTES E REGRAS');
  const fontesERegras: FonteRegraRow[] = [];
  if (frGrid.length > 1) {
    const r = createHeaderReader(frGrid[0]);
    for (let i = 1; i < frGrid.length; i++) {
      const row = frGrid[i] || [];
      const cat = r.text(row, 'Categoria');
      const chave = r.text(row, 'Chave');
      if (!cat && !chave) continue;
      fontesERegras.push({
        categoria: cat,
        chave,
        competenciaOuCorte: r.text(row, 'Competência ou corte'),
        escopo: r.text(row, 'Escopo'),
        valorNumerico: r.num(row, 'Valor numérico'),
        valorTexto: r.text(row, 'Valor textual / unidade'),
        fonte: r.text(row, 'Fonte'),
        observacoes: r.text(row, 'Regra / observações'),
      });
    }
  }

  // 9. DASH META PP (deduplicated by competência + conta/unidade + nível + max Fim do relatório)
  const mpGrid = findGridByTabName(rawAllRanges, 'DASH META PP');
  const rawMetaPp: MetaPpRow[] = [];
  if (mpGrid.length > 1) {
    const r = createHeaderReader(mpGrid[0]);
    for (let i = 1; i < mpGrid.length; i++) {
      const row = mpGrid[i] || [];
      const comp = r.comp(row, 'Competência');
      const fim = r.date(row, 'Fim do relatório');
      const nivel = r.text(row, 'Nível');
      if (!comp || !fim || !nivel) continue;
      rawMetaPp.push({
        competencia: comp,
        inicioRelatorio: r.date(row, 'Início do relatório') || `${comp}-01`,
        fimRelatorio: fim,
        nivel,
        unidade: r.text(row, 'Conta', 'Unidade'),
        nome: r.text(row, 'Campanha ou anúncio', 'Nome'),
        conjuntoAnuncios: r.text(row, 'Conjunto de anúncios', 'Nome do conjunto de anúncios'),
        objetivo: r.text(row, 'Classificação', 'Objetivo / grupo', 'Conjunto de anúncios'),
        status: r.text(row, 'Veiculação', 'Status'),
        investimento: r.num(row, 'Valor gasto (R$)', 'Investimento (R$)') ?? 0,
        impressoes: r.num(row, 'Impressões'),
        alcance: r.num(row, 'Alcance (não somar)', 'Alcance'),
        resultados: r.num(row, 'Resultados'),
        tipoResultado: r.text(row, 'Indicador de resultados', 'Tipo de resultado'),
        tipoInvestimento: r.text(row, 'Classificação', 'Tipo de investimento'),
        ultimaEdicao: r.text(row, 'Última edição significativa', 'Última edição'),
        fonte: r.text(row, 'Arquivo de origem', 'Fonte'),
        observacoes: r.text(row, 'Observação', 'Observações'),
      });
    }
  }

  // Pick latest Fim do relatório per (Competência, Conta/Unidade, Nível)
  const latestEndByCompNivel = new Map<string, string>();
  for (const m of rawMetaPp) {
    const unitKey = normalizeHeader(m.unidade || 'pp');
    const key = `${m.competencia}|${unitKey}|${normalizeHeader(m.nivel)}`;
    const prev = latestEndByCompNivel.get(key);
    if (!prev || m.fimRelatorio > prev) {
      latestEndByCompNivel.set(key, m.fimRelatorio);
    }
  }
  const dedupMetaPp = rawMetaPp.filter((m) => {
    const unitKey = normalizeHeader(m.unidade || 'pp');
    const key = `${m.competencia}|${unitKey}|${normalizeHeader(m.nivel)}`;
    return m.fimRelatorio === latestEndByCompNivel.get(key);
  });

  // 10. DASH BASE DIÁRIA
  const bdGrid = findGridByTabName(rawAllRanges, 'DASH BASE DIÁRIA', 'DASH BASE DIARIA');
  const baseDiaria: BaseDiariaRow[] = [];
  const baseDiariaByTipo: Record<string, BaseDiariaRow[]> = {};
  if (bdGrid.length > 1) {
    const r = createHeaderReader(bdGrid[0]);
    for (let i = 1; i < bdGrid.length; i++) {
      const row = bdGrid[i] || [];
      const indicador = r.text(row, 'Indicador');
      const tipo = r.text(row, 'Tipo de registro');
      if (!indicador || !tipo) continue;
      const item: BaseDiariaRow = {
        chave: r.text(row, 'Chave'),
        dataReferencia: r.date(row, 'Data de referência'),
        competencia: r.comp(row, 'Competência') || '',
        semanaInicio: r.date(row, 'Semana início'),
        indicador,
        unidade: r.text(row, 'Unidade'),
        detalhe: r.text(row, 'Detalhe'),
        tipoRegistro: tipo,
        valor: r.num(row, 'Valor'),
        unidadeMedida: r.text(row, 'Unidade de medida'),
        agregacao: r.text(row, 'Agregação'),
        inicioPeriodo: r.date(row, 'Início do período'),
        fimPeriodo: r.date(row, 'Fim do período'),
        fonte: r.text(row, 'Fonte'),
        corteFonte: r.date(row, 'Corte da fonte') || r.text(row, 'Corte da fonte'),
        status: r.text(row, 'Status'),
        numerador: r.num(row, 'Numerador'),
        denominador: r.num(row, 'Denominador'),
        observacoes: r.text(row, 'Observações'),
        atualizadoEm: r.date(row, 'Atualizado em'),
        rowIndex: i,
      };
      baseDiaria.push(item);
      if (!baseDiariaByTipo[tipo]) baseDiariaByTipo[tipo] = [];
      baseDiariaByTipo[tipo].push(item);
    }
  }

  // 11. DASH GA4 PÁGINAS (A:AA — PAGINA, COBERTURA, LINK)
  let ga4Grid = findGridByTabName(rawAllRanges, 'DASH GA4 PÁGINAS', 'DASH GA4 PAGINAS');
  if (ga4Grid.length === 0) {
    // Identify by header signature in case tab is renamed
    const byHeader = rawAllRanges.find((vr) => {
      const firstRow = vr.values?.[0] || [];
      const norms = firstRow.map((c) => normalizeHeader(String(c || '')));
      return (
        norms.some((h) => h.includes('tipo de registro') || h === 'tipo registro') &&
        norms.some((h) => h.includes('visualizacoes')) &&
        norms.some((h) => h.includes('chave pagina') || h.includes('caminho da pagina'))
      );
    });
    if (byHeader?.values) ga4Grid = byHeader.values;
  }

  const ga4Paginas: Ga4PageRow[] = [];
  if (ga4Grid.length > 1) {
    const hIdx = findDataStartRow(ga4Grid, ['visualizacoes', 'tipo']);
    const r = createHeaderReader(ga4Grid[hIdx] || ga4Grid[0]);

    const readText = (row: any[], aliases: string[], partials: string[] = []): string => {
      const exact = r.text(row, ...aliases);
      if (exact) return exact;
      if (partials.length > 0) return parseTextCell(r.getByPartial(row, ...partials));
      return '';
    };
    const readNum = (row: any[], aliases: string[], partials: string[] = []): number | null => {
      const exact = r.num(row, ...aliases);
      if (okNum(exact)) return exact;
      if (partials.length > 0) return parseNumCell(r.getByPartial(row, ...partials));
      return null;
    };

    for (let i = (hIdx || 0) + 1; i < ga4Grid.length; i++) {
      const row = ga4Grid[i] || [];
      const tipoRaw = readText(
        row,
        ['Tipo de registro', 'Tipo registro', 'Tipo'],
        ['tipo de registro']
      );
      const tipoNorm = normalizeHeader(tipoRaw);
      const tipoRegistro: Ga4RecordType =
        tipoNorm === 'pagina'
          ? 'PAGINA'
          : tipoNorm === 'cobertura'
            ? 'COBERTURA'
            : tipoNorm === 'link'
              ? 'LINK'
              : tipoRaw.toUpperCase() || 'PAGINA';

      const compRaw = readText(row, ['Competência', 'Competencia', 'Mês', 'Mes'], ['competencia']);
      const comp = compRaw ? parseCompetenceCell(compRaw) || compRaw : '';
      const chavePagina = readText(
        row,
        ['Chave página', 'Chave pagina', 'Chave', 'Caminho normalizado'],
        ['chave pagina']
      );
      const caminhoOriginal = readText(
        row,
        [
          'Caminho da página e classe da tela',
          'Caminho da página',
          'Caminho GA4',
          'Caminho',
          'Page path',
        ],
        ['caminho da pagina', 'caminho']
      );
      const tituloPagina = readText(
        row,
        [
          'Título da página e classe da tela',
          'Título da página',
          'Titulo da pagina',
          'Nome da página',
          'Nome amigável',
          'Página',
          'Pagina',
          'Título',
        ],
        ['titulo da pagina', 'nome da pagina', 'nome amigavel']
      );
      const exibirRaw = readText(
        row,
        ['Exibir', 'Exibir no gerencial', 'Exibir (gerencial)', 'Exibir público'],
        ['exibir']
      );
      const exibirNorm = normalizeHeader(exibirRaw);
      const exibir =
        tipoRegistro === 'PAGINA'
          ? exibirRaw
            ? exibirNorm === 'sim' || exibirNorm === 'true' || exibirNorm === '1'
            : true
          : false;

      const tempoRaw =
        r.get(
          row,
          'Tempo médio de engajamento por usuário ativo',
          'Tempo médio de engajamento por usuário ativo (s)',
          'Tempo médio de engajamento',
          'Tempo medio de engajamento (s)',
          'Tempo médio de engajamento (seg)',
          'Tempo engajamento (s)'
        ) ?? r.getByPartial(row, 'tempo medio de engajamento', 'engajamento');
      const tempoMedioEngajamentoSeg = parseDurationSecondsCell(tempoRaw);

      if (!tipoRaw && !chavePagina && !caminhoOriginal && !tituloPagina) continue;

      ga4Paginas.push({
        tipoRegistro,
        competencia: comp,
        chavePagina,
        caminhoOriginal,
        tituloPagina,
        categoria: readText(
          row,
          ['Categoria gerencial', 'Categoria', 'Grupo', 'Agrupamento'],
          ['categoria']
        ),
        unidade: readText(row, ['Unidade', 'Operação', 'Operacao'], ['unidade']),
        exibir,
        exibirRaw,
        coberturaStatus: readText(
          row,
          ['Status cobertura', 'Status da cobertura', 'Cobertura', 'Validação'],
          ['cobertura', 'validacao']
        ),
        visualizacoes: readNum(row, ['Visualizações', 'Visualizacoes', 'Views'], ['visualizacoes']),
        usuariosAtivos: readNum(
          row,
          ['Usuários ativos', 'Usuarios ativos', 'Active users'],
          ['usuarios ativos']
        ),
        visualizacoesPorUsuario: readNum(
          row,
          [
            'Visualizações por usuário ativo',
            'Visualizacoes por usuario ativo',
            'Views por usuário ativo',
          ],
          ['visualizacoes por usuario']
        ),
        tempoMedioEngajamentoSeg,
        contagemEventos: readNum(
          row,
          ['Contagem de eventos', 'Eventos', 'Event count'],
          ['contagem de eventos']
        ),
        eventosPrincipais: readNum(
          row,
          ['Eventos principais', 'Key events', 'Conversões GA4'],
          ['eventos principais']
        ),
        taxaEventosPrincipais: parsePercent100Cell(
          r.get(row, 'Taxa de eventos principais', 'Taxa eventos principais') ??
            r.getByPartial(row, 'taxa de eventos')
        ),
        idLpRd: readText(row, ['ID LP RD', 'ID RD'], ['id lp rd']),
        nomeLpRd: readText(row, ['Nome LP RD', 'LP RD', 'Nome da LP'], ['nome lp rd']),
        dataAlteracaoRd: readText(
          row,
          ['Data alteração RD', 'Última alteração RD', 'Alterada em RD', 'Data alteração'],
          ['alteracao rd']
        ),
        urlPublica: readText(row, ['URL pública', 'URL publica', 'URL', 'Link'], ['url publica']),
        statusUrl: readText(row, ['Status URL', 'Status da URL', 'Status link'], ['status url']),
        destinoAlternativo: readText(
          row,
          ['Destino alternativo', 'URL destino', 'Destino atual', 'URL alternativa'],
          ['destino alternativo', 'destino atual']
        ),
        chaveDestino: readText(
          row,
          ['Chave destino', 'Chave página destino', 'Chave destino atual'],
          ['chave destino']
        ),
        fonte: readText(row, ['Fonte', 'Origem'], ['fonte']),
        observacoes: readText(
          row,
          ['Observações', 'Observacoes', 'Regra / observações', 'Notas'],
          ['observacoes']
        ),
      });
    }
  }

  // 11. DASH FUNIL COMERCIAL (optional — when present in valueRanges)
  const fcGrid = findGridByTabName(rawAllRanges, 'DASH FUNIL COMERCIAL');
  let funilComercialEstoque: FunilComercialStockRow | null = null;
  if (fcGrid.length > 1) {
    const hIdx = findDataStartRow(fcGrid, ['indicador']);
    const r = createHeaderReader(fcGrid[hIdx]);
    let total: number | null = null;
    let pd: number | null = null;
    let pp: number | null = null;
    let comp: string | null = null;
    let corte: string | null = null;
    let note = '';
    let apiDiagTotal: number | null = null;
    let apiDiagPd: number | null = null;
    let apiDiagPp: number | null = null;
    let apiDiagNote = '';

    const parseSplitFromText = (txt: string, expectedTotal: number | null) => {
      if (!txt) return null;
      const mPd = txt.match(/(\d+)\s*PD\b/i);
      const mPp = txt.match(/(\d+)\s*PP\b/i);
      if (!mPd || !mPp) return null;
      const p = Number(mPd[1]);
      const q = Number(mPp[1]);
      if (!Number.isFinite(p) || !Number.isFinite(q)) return null;
      if (okNum(expectedTotal) && p + q !== expectedTotal) return null;
      return { pd: p, pp: q };
    };

    for (let i = hIdx + 1; i < fcGrid.length; i++) {
      const row = fcGrid[i] || [];
      const rowText = row.map((c) => String(c ?? '')).join(' ');
      const indNorm = normalizeHeader(
        r.text(row, 'Indicador', 'Métrica', 'Metrica', 'Descrição', 'Descricao', 'Item') || rowText
      );
      if (indNorm.includes('estoque atual para o app')) {
        const totVal =
          r.num(row, 'Total', 'Valor', 'Grupo', 'Valor numérico', 'Valor numerico') ??
          (() => {
            const m = rowText.match(/\b(\d{2,4})\b/);
            return m ? Number(m[1]) : null;
          })();
        const pdCol = r.num(row, 'PD');
        const ppCol = r.num(row, 'PP');
        const split =
          okNum(pdCol) && okNum(ppCol) && (!okNum(totVal) || pdCol + ppCol === totVal)
            ? { pd: pdCol, pp: ppCol }
            : parseSplitFromText(rowText, totVal);
        if (okNum(totVal) && split && split.pd + split.pp === totVal) {
          total = totVal;
          pd = split.pd;
          pp = split.pp;
          comp = r.comp(row, 'Competência', 'Competencia') || comp;
          corte = r.date(row, 'Corte', 'Data corte', 'Data de corte') || corte;
          note = r.text(row, 'Observações', 'Observacoes', 'Regra / observações', 'Nota') || rowText.trim();
        }
      } else if (indNorm.includes('adv bruto via api')) {
        const totVal =
          r.num(row, 'Total', 'Valor', 'Grupo', 'Valor numérico', 'Valor numerico') ??
          (() => {
            const m = rowText.match(/\b(\d{2,4})\b/);
            return m ? Number(m[1]) : null;
          })();
        const pdCol = r.num(row, 'PD');
        const ppCol = r.num(row, 'PP');
        const split =
          okNum(pdCol) && okNum(ppCol) && (!okNum(totVal) || pdCol + ppCol === totVal)
            ? { pd: pdCol, pp: ppCol }
            : parseSplitFromText(rowText, totVal);
        apiDiagTotal = okNum(totVal) ? totVal : apiDiagTotal;
        apiDiagPd = split?.pd ?? apiDiagPd;
        apiDiagPp = split?.pp ?? apiDiagPp;
        apiDiagNote = r.text(row, 'Observações', 'Observacoes', 'Regra / observações', 'Nota') || rowText.trim();
      }
    }

    if (okNum(total) && okNum(pd) && okNum(pp)) {
      funilComercialEstoque = {
        total,
        pd,
        pp,
        competencia: comp,
        corte,
        note,
        apiDiagTotal,
        apiDiagPd,
        apiDiagPp,
        apiDiagNote,
      };
    }
  }

  // 12. HUB META CRIATIVOS (official individual ads & creatives breakdown)
  const mcGrid = findGridByTabName(rawAllRanges, 'HUB META CRIATIVOS', 'META CRIATIVOS');
  const metaCriativos =
    mcGrid.length > 1
      ? deduplicateMetaCriativos(
          parseMetaCriativosGrid(mcGrid, {
            defaultSource: 'HUB META CRIATIVOS',
          })
        )
      : [];

  return {
    historicoRows,
    gestaoMensal,
    execMensal,
    execSemanal,
    execLps,
    temposComerciais,
    aquisicaoClinica,
    fontesERegras,
    funilComercialEstoque,
    metaCriativos,
    hasMetaCriativos: metaCriativos.length > 0,
    metaPpLatest: {
      campanhas: dedupMetaPp.filter((m) => normalizeHeader(m.nivel) === 'campanha'),
      anuncios: dedupMetaPp.filter((m) => normalizeHeader(m.nivel) === 'anuncio'),
      all: dedupMetaPp,
    },
    baseDiaria,
    baseDiariaByTipo,
    ga4Paginas,
    hasGa4Pages: ga4Paginas.length > 0,
    hasComplementaryTabs: execMensal.length > 0 || gestaoMensal.length > 0,
    hasBaseDiaria: baseDiaria.length > 0,
  };
}

/**
 * RFC-4180 compliant CSV/TSV/semicolon parser that preserves embedded newlines
 * inside quoted cells (essential for full Meta Ads primary copy text).
 */
export function parseCsvRowsWithNewlines(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const delimiter = tabCount > commaCount && tabCount >= semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else if (ch === '\n') {
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function preserveMultilineText(value: any): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

export function normalizeIsoDateOnly(val: string | null | undefined): string {
  const s = (val || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : s;
}

function normalizeMetaCtrPercent(
  rawCell: any,
  ctrParsed: number | null,
  cliques: number | null,
  impressoes: number | null
): number | null {
  if (!okNum(ctrParsed)) return null;
  if (ctrParsed === 0) return 0;
  const rawStr = rawCell === null || rawCell === undefined ? '' : String(rawCell).trim();
  // Explicit "%" sign means the cell is already expressed in percentage points (0..100).
  if (rawStr.includes('%')) return ctrParsed;

  // Cross-check against cliques / impressoes when both are available to detect fraction (0..1) vs percent (0..100).
  if (okNum(cliques) && okNum(impressoes) && impressoes > 0) {
    const ratio = cliques / impressoes;
    if (ratio > 0) {
      const errAsFraction = Math.abs(ctrParsed - ratio);
      const errAsPercent = Math.abs(ctrParsed / 100 - ratio);
      return errAsFraction < errAsPercent ? ctrParsed * 100 : ctrParsed;
    }
  }

  // Fallback for numeric values without "%" or clicks/impressions: Meta API stores CTR as a fraction (e.g. 0.0124 -> 1.24%).
  return Math.abs(ctrParsed) < 1 ? ctrParsed * 100 : ctrParsed;
}

const DEMO_NEGATION_OR_PENDING_PATTERNS = [
  /nao\s+identificad/,
  /ainda\s+nao/,
  /sem\s+identific/,
  /nao\s+reconciliad/,
  /nao\s+comprovad/,
  /a\s+identificar/,
  /pendente/,
  /conciliar/,
  /manter\s+a\s+linha/,
  /mantem\s+contagem/,
  /contagem\s+anterior/,
  /card\s+atual\s+informa/,
  /nao\s+excluid/,
  /nao\s+e\s+(um\s+)?(anuncio|criativo|registro)?\s*demonstrativo/,
  /nao\s+demonstrativo/,
];

function isNegatedOrPendingDemoClause(normClause: string): boolean {
  return DEMO_NEGATION_OR_PENDING_PATTERNS.some((re) => re.test(normClause));
}

function detectExplicitDemonstrativo(fields: {
  flagRaw: string;
  status: string;
  nomeAnuncio: string;
  nomeCriativo: string;
  tipoCriativo: string;
  observacoes: string;
}): { isDemo: boolean; evidence: string } {
  const normFlag = normalizeHeader(fields.flagRaw);
  if (normFlag && !isNegatedOrPendingDemoClause(normFlag)) {
    if (
      normFlag === 'sim' ||
      normFlag === 'true' ||
      normFlag === '1' ||
      normFlag === 'yes' ||
      normFlag.includes('excluido kpi') ||
      normFlag.includes('excluido do kpi') ||
      (normFlag.includes('demonstrativo') && !normFlag.includes('nao'))
    ) {
      return {
        isDemo: true,
        evidence: `Campo de marcação explícito: "${fields.flagRaw.trim()}"`,
      };
    }
  }

  // Only treat text as row-level evidence if an affirmative clause explicitly labels THIS record as demonstrativo.
  // Never trigger on negations/pending reconciliation notes like "Criativo demonstrativo não identificado".
  const genericAggregatePattern =
    /\b(1|um)\s+(anuncio|criativo|registro)\s+demonstrativo\s+excluido/i;
  const checkSpecific = (label: string, text: string): string => {
    const clean = preserveMultilineText(text);
    if (!clean) return '';
    const clauses = clean
      .split(/[.;\n]+/)
      .map((c) => c.trim())
      .filter(Boolean);

    for (const clause of clauses) {
      const norm = normalizeHeader(clause);
      if (
        !norm.includes('demonstrativo') &&
        !norm.includes('demo_ad') &&
        !norm.includes('anuncio teste')
      ) {
        continue;
      }
      if (isNegatedOrPendingDemoClause(norm)) {
        continue;
      }
      if (label === 'Observações') {
        if (genericAggregatePattern.test(norm)) {
          continue;
        }
        if (
          norm.includes('registro demonstrativo') &&
          !norm.includes('este registro') &&
          !norm.includes('excluido:')
        ) {
          continue;
        }
        // In free-form observation notes, require an explicit affirmative row-level marker
        const affirmativeObsPattern =
          /\b(este\s+(registro|anuncio|criativo)\s+(e|eh|foi)|marcado\s+como\s+demonstrativo|demonstrativo\s+(confirmado|excluido\s*:)|excluido\s+do\s+kpi\s*:|demo_ad|anuncio\s+teste\s+confirmado)/i;
        if (!affirmativeObsPattern.test(norm)) {
          continue;
        }
      }
      return `${label}: "${clause.slice(0, 140)}"`;
    }
    return '';
  };

  const candidates = [
    checkSpecific('Nome do anúncio', fields.nomeAnuncio),
    checkSpecific('Nome do criativo', fields.nomeCriativo),
    checkSpecific('Tipo', fields.tipoCriativo),
    checkSpecific('Status', fields.status),
    checkSpecific('Observações', fields.observacoes),
  ].filter(Boolean);

  if (candidates.length > 0) {
    return { isDemo: true, evidence: candidates[0] };
  }
  return { isDemo: false, evidence: '' };
}

function normalizeBrandCode(rawBrand: string, rawAccount: string, rawCampaign: string, rawSource: string): string {
  const combined = normalizeHeader(`${rawBrand} ${rawAccount} ${rawCampaign}`);
  if (rawBrand) {
    const b = normalizeHeader(rawBrand);
    if (b === 'pd' || b.includes('proximo degrau')) return 'PD';
    if (b === 'pp' || b.includes('proximos passos')) return 'PP';
  }
  if (combined.includes('proximos passos') || /\bpp\b/.test(combined)) return 'PP';
  if (combined.includes('proximo degrau') || /\bpd\b/.test(combined)) return 'PD';
  const s = normalizeHeader(rawSource);
  if (s.includes('proximos passos') || /\bpp\b/.test(s)) return 'PP';
  if (s.includes('proximo degrau') || /\bpd\b/.test(s)) return 'PD';
  return rawBrand.trim() || 'Indisponível';
}

function cleanIdText(val: any): string {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  const norm = normalizeHeader(s);
  if (
    !s ||
    /^[-—]+$/.test(s) ||
    norm === 'indisponivel' ||
    norm.startsWith('nao fornecido')
  ) {
    return '';
  }
  return s;
}

/**
 * Parses a HUB META CRIATIVOS (or compatible Meta Ads manual PP CSV) grid
 * while preserving line breaks in primary text, separating ad ID vs creative ID,
 * normalizing CTR fraction-vs-percent units, and NEVER merging PP rows by name.
 */
export function parseMetaCriativosGrid(
  grid: any[][],
  options: { defaultSource?: string; forceManual?: boolean } = {}
): MetaCriativoRow[] {
  if (!Array.isArray(grid) || grid.length < 2) return [];
  const hIdx = (() => {
    for (let i = 0; i < Math.min(grid.length, 10); i++) {
      const cells = (grid[i] || []).map((c) => normalizeHeader(String(c || '')));
      if (
        cells.some(
          (c) =>
            c.includes('anuncio') ||
            c.includes('criativo') ||
            c.includes('campanha') ||
            c.includes('investimento') ||
            c.includes('valor gasto') ||
            c.includes('ad id')
        )
      ) {
        return i;
      }
    }
    return 0;
  })();

  const headers = (grid[hIdx] || []).map((h) => normalizeHeader(String(h || '')));
  const r = createHeaderReader(grid[hIdx] || []);

  const readRawCell = (row: any[], ...aliases: string[]): any => {
    for (const a of aliases) {
      const normA = normalizeHeader(a);
      const idx = headers.indexOf(normA);
      if (idx >= 0) return row[idx];
    }
    return undefined;
  };

  const readRawCellGuarded = (
    row: any[],
    aliases: string[],
    excludeSubstrings: string[] = []
  ): any => {
    // 1. Exact normalized header name match first (column-order independent)
    for (const a of aliases) {
      const normA = normalizeHeader(a);
      const idx = headers.indexOf(normA);
      if (idx >= 0) return row[idx];
    }
    // 2. Guarded substring fallback only for unambiguous headers
    const normExcludes = excludeSubstrings.map((e) => normalizeHeader(e));
    for (const a of aliases) {
      const normA = normalizeHeader(a);
      if (normA.length < 5) continue;
      const idx = headers.findIndex(
        (h) => h.includes(normA) && !normExcludes.some((ex) => h.includes(ex))
      );
      if (idx >= 0) return row[idx];
    }
    return undefined;
  };

  const readExactText = (row: any[], ...aliases: string[]): string =>
    preserveMultilineText(readRawCell(row, ...aliases));

  const readGuardedText = (
    row: any[],
    aliases: string[],
    excludeSubstrings: string[] = []
  ): string => preserveMultilineText(readRawCellGuarded(row, aliases, excludeSubstrings));

  const readMultilineText = (row: any[], ...aliases: string[]): string =>
    preserveMultilineText(readRawCellGuarded(row, aliases));

  const readNumLoose = (
    row: any[],
    aliases: string[],
    excludeSubstrings: string[] = []
  ): number | null => {
    const raw = readRawCellGuarded(row, aliases, excludeSubstrings);
    if (raw === undefined) return null;
    return parseNumCell(raw);
  };

  const readDateStr = (
    row: any[],
    aliases: string[],
    excludeSubstrings: string[] = [],
    stripMidnightTime = false
  ): string => {
    const raw = readRawCellGuarded(row, aliases, excludeSubstrings);
    if (raw === undefined || raw === null || raw === '') return '';
    const rawStr = preserveMultilineText(raw);
    if (!rawStr) return '';
    // Preserve ISO timestamps verbatim when they include time (e.g. 2026-10-27T15:29:07-0300)
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(rawStr)) {
      return stripMidnightTime ? rawStr.slice(0, 10) : rawStr;
    }
    // Normalize space-separated midnight timestamps like "2026-12-01 00:00:00" to "2026-12-01"
    if (stripMidnightTime && /^\d{4}-\d{2}-\d{2}\s+00:00:00/.test(rawStr)) {
      return rawStr.slice(0, 10);
    }
    const iso = parseIsoDateCell(raw) || rawStr;
    return stripMidnightTime ? normalizeIsoDateOnly(iso) : iso;
  };

  const out: MetaCriativoRow[] = [];
  for (let i = hIdx + 1; i < grid.length; i++) {
    const row = grid[i] || [];
    if (!row.some((c) => String(c ?? '').trim() !== '')) continue;

    const rawSource =
      readGuardedText(row, ['fonte', 'origem', 'arquivo_origem', 'arquivo de origem', 'source']) ||
      options.defaultSource ||
      'HUB META CRIATIVOS';
    const rawBrand = readGuardedText(row, ['marca', 'unidade', 'brand', 'operacao']);
    const conta = readGuardedText(
      row,
      ['conta_ads', 'conta ads', 'conta', 'account', 'account_name', 'nome_da_conta', 'nome da conta'],
      ['id', 'anuncio', 'conjunto']
    );
    const campanha = readGuardedText(
      row,
      ['campanha', 'nome_campanha', 'nome da campanha', 'campaign_name', 'campaign name'],
      ['id', 'objetivo', 'status', 'veiculacao', 'anuncio']
    );
    const conjuntoAnuncios = readGuardedText(
      row,
      [
        'nome_conjunto_anuncios',
        'nome do conjunto de anuncios',
        'conjunto de anuncios',
        'conjunto_anuncios',
        'adset_name',
        'ad set name',
        'nome_conjunto',
      ],
      ['id', 'status', 'veiculacao']
    );
    const idAnuncio = cleanIdText(
      readRawCellGuarded(
        row,
        ['id_anuncio', 'id do anuncio', 'ad_id', 'ad id', 'anuncio_id'],
        ['conjunto', 'adset', 'campanha', 'criativo', 'video']
      )
    );
    const idCriativo = cleanIdText(
      readRawCellGuarded(
        row,
        ['id_criativo', 'id do criativo', 'creative_id', 'creative id', 'criativo_id'],
        ['anuncio', 'conjunto', 'video']
      )
    );
    // Strict mapping: NEVER let "Nome do conjunto de anúncios" or "Veiculação de anúncio" populate nomeAnuncio
    const nomeAnuncio = readGuardedText(
      row,
      ['nome_anuncio', 'nome do anuncio', 'ad_name', 'ad name', 'campanha ou anuncio', 'anuncio'],
      ['conjunto', 'adset', 'veiculacao', 'status', 'id do', 'id_']
    );
    const nomeCriativo = readGuardedText(
      row,
      ['nome_criativo', 'nome do criativo', 'creative_name', 'creative name', 'criativo'],
      ['id do', 'id_', 'tipo', 'formato']
    );
    // Separate creative type/format from delivery status; NEVER match "Tipo de resultado" or "Veiculação"
    const tipoCriativo = readExactText(
      row,
      'tipo_objeto_criativo',
      'tipo objeto criativo',
      'tipo_criativo',
      'tipo de criativo',
      'formato_criativo',
      'formato do criativo',
      'formato',
      'tipo',
      'creative_type',
      'object_type'
    );
    const status = readGuardedText(
      row,
      [
        'status_anuncio',
        'status anuncio',
        'veiculacao de anuncio',
        'veiculacao do anuncio',
        'status_veiculacao',
        'status do anuncio',
        'status',
        'veiculacao',
        'effective_status',
        'delivery',
      ],
      ['conjunto', 'campanha', 'resultado']
    );

    // Strictly creation date — NEVER fall back to "Início do relatório" / periodo_inicio / date_start
    const dataCriacao = readDateStr(
      row,
      [
        'data_criacao_anuncio',
        'data criacao anuncio',
        'data_criacao',
        'data de criacao',
        'data de criacao do anuncio',
        'criado_em',
        'created_time',
      ],
      ['relatorio', 'periodo', 'inicio', 'fim', 'extracao']
    );
    const ultimaEdicao = readDateStr(
      row,
      [
        'ultima_edicao_significativa',
        'ultima edicao significativa',
        'ultima_edicao',
        'ultima edicao',
        'updated_time',
      ],
      ['extracao', 'relatorio']
    );
    const textoPrincipal = readMultilineText(
      row,
      'texto_principal',
      'texto principal',
      'copy',
      'body',
      'primary_text',
      'mensagem'
    );
    const titulo = readGuardedText(
      row,
      ['titulo_criativo', 'titulo criativo', 'titulo', 'headline', 'title'],
      ['subtitulo']
    );
    const cta = readGuardedText(row, ['cta', 'call_to_action', 'chamada_para_acao', 'chamada para acao']);
    const urlDestino = readGuardedText(
      row,
      ['url_destino', 'url de destino', 'link_destino', 'destination_url', 'link_url'],
      ['miniatura', 'imagem', 'thumbnail']
    );
    const urlMiniatura = readGuardedText(
      row,
      ['url_miniatura', 'url da miniatura', 'miniatura', 'thumbnail_url', 'url_imagem', 'image_url'],
      ['destino']
    );
    const idVideo = cleanIdText(
      readRawCellGuarded(row, ['id_video', 'id do video', 'video_id', 'video id'])
    );

    const investimento = readNumLoose(
      row,
      [
        'investimento_brl',
        'investimento brl',
        'valor gasto (brl)',
        'valor gasto (r$)',
        'valor usado (brl)',
        'amount spent (brl)',
        'investimento',
        'valor_gasto',
        'valor gasto',
        'spend',
      ],
      ['custo por', 'cost per']
    );
    const impressoes = readNumLoose(row, ['impressoes', 'impressions']);
    // Strict reach metric — NEVER match "Nome do conjunto de anúncios" even when its value is "Alcance"
    const alcance = readNumLoose(
      row,
      ['alcance', 'alcance (nao somar)', 'reach'],
      ['conjunto', 'campanha', 'nome', 'anuncio']
    );
    const cliques = readNumLoose(row, ['cliques', 'cliques (todos)', 'clicks'], ['ctr']);
    const ctrRawCell = readRawCellGuarded(row, ['ctr', 'ctr (%)', 'ctr (todos)']);
    const ctrParsed = ctrRawCell === undefined ? null : parseNumCell(ctrRawCell);
    const ctr = normalizeMetaCtrPercent(ctrRawCell, ctrParsed, cliques, impressoes);

    const leads = readNumLoose(row, ['leads', 'lead'], ['indicador', 'custo', 'resultado', 'tipo']);
    const resultados = readNumLoose(
      row,
      ['resultados', 'results'],
      ['indicador', 'custo', 'tipo', 'inicial', 'iniciais']
    );
    const indicadorResultados = readGuardedText(
      row,
      [
        'indicador_resultados',
        'indicador de resultados',
        'result indicator',
        'result_indicator',
        'tipo de resultado',
        'tipo_resultado',
        'action_type',
      ],
      ['custo', 'inicial']
    );
    const custoPorResultado = readNumLoose(
      row,
      [
        'custo_por_resultado_brl',
        'custo por resultado brl',
        'custo_por_resultado',
        'custo por resultado',
        'custo por resultados',
        'cost_per_result',
      ]
    );
    const configuracaoAtribuicao = readExactText(
      row,
      'config_atribuicao',
      'config atribuicao',
      'configuracao_atribuicao',
      'configuracao de atribuicao',
      'atribuicao',
      'attribution_setting'
    );
    const classificacaoQualidade = readExactText(
      row,
      'classificacao_qualidade',
      'classificacao de qualidade',
      'quality_ranking'
    );
    const classificacaoEngajamento = readExactText(
      row,
      'classificacao_engajamento',
      'classificacao de taxa de engajamento',
      'classificacao de engajamento',
      'engagement_rate_ranking'
    );
    const classificacaoConversao = readExactText(
      row,
      'classificacao_conversao',
      'classificacao de taxa de conversao',
      'classificacao de conversao',
      'conversion_rate_ranking'
    );

    const inicioPeriodo = readDateStr(
      row,
      [
        'periodo_inicio',
        'periodo inicio',
        'inicio_periodo',
        'inicio do periodo',
        'inicio_relatorio',
        'inicio do relatorio',
        'inicio dos relatorios',
        'date_start',
      ],
      [],
      true
    );
    const fimPeriodo = readDateStr(
      row,
      [
        'periodo_fim',
        'periodo fim',
        'fim_periodo',
        'fim do periodo',
        'fim_relatorio',
        'fim do relatorio',
        'fim dos relatorios',
        'date_stop',
      ],
      [],
      true
    );
    const rawPeriodo = readExactText(row, 'periodo', 'intervalo');
    const periodo =
      rawPeriodo || (inicioPeriodo && fimPeriodo ? `${inicioPeriodo} a ${fimPeriodo}` : inicioPeriodo || fimPeriodo || '');
    const rawComp =
      r.comp(row, 'competencia', 'mes') ||
      (fimPeriodo && /^\d{4}-\d{2}/.test(fimPeriodo) ? fimPeriodo.slice(0, 7) : '') ||
      (inicioPeriodo && /^\d{4}-\d{2}/.test(inicioPeriodo) ? inicioPeriodo.slice(0, 7) : '');

    const dataExtracao = readDateStr(
      row,
      ['data_extracao', 'data de extracao', 'extraido_em', 'atualizado_em', 'extracted_at'],
      [],
      true
    );
    const observacoes = readMultilineText(row, 'observacao', 'observacoes', 'notas', 'notes');
    const registroOrigem = readExactText(
      row,
      'registro_origem',
      'chave_origem',
      'linha_origem',
      'origem_linha'
    );
    const demoFlagRaw = readExactText(
      row,
      'demonstrativo',
      'is_demonstrativo',
      'eh_demonstrativo',
      'anuncio_demonstrativo',
      'excluir_kpi',
      'status_kpi'
    );

    const marca = normalizeBrandCode(rawBrand, conta, campanha, rawSource);
    const { isDemo, evidence } = detectExplicitDemonstrativo({
      flagRaw: demoFlagRaw,
      status,
      nomeAnuncio,
      nomeCriativo,
      tipoCriativo,
      observacoes,
    });
    const normSrc = normalizeHeader(rawSource);
    const isManualSource =
      Boolean(options.forceManual) ||
      normSrc.includes('csv') ||
      normSrc.includes('manual') ||
      (marca === 'PP' && !idAnuncio && !idCriativo);

    out.push({
      marca,
      conta,
      idAnuncio,
      idCriativo,
      nomeAnuncio,
      nomeCriativo,
      tipoCriativo,
      status,
      campanha,
      conjuntoAnuncios,
      dataCriacao,
      ultimaEdicao,
      textoPrincipal,
      titulo,
      cta,
      urlDestino,
      urlMiniatura,
      idVideo,
      investimento,
      impressoes,
      alcance,
      cliques,
      ctr,
      leads,
      resultados,
      indicadorResultados,
      custoPorResultado,
      configuracaoAtribuicao,
      classificacaoQualidade,
      classificacaoEngajamento,
      classificacaoConversao,
      competencia: rawComp,
      inicioPeriodo,
      fimPeriodo,
      periodo,
      fonte: rawSource,
      dataExtracao,
      observacoes,
      registroOrigem,
      isDemonstrativo: isDemo,
      demonstrativoEvidence: evidence,
      isManualSource,
      rowIndex: i,
    });
  }
  return out;
}

/**
 * Deduplicates Meta Ads creative records using strict future-update rules:
 * - Records with idAnuncio (e.g. PD): keyed by conta + idAnuncio + inicioPeriodo + fimPeriodo
 *   (keeps the latest dataExtracao without collapsing different periods or snapshots).
 * - Records without idAnuncio (e.g. PP CSV): keyed strictly by registroOrigem (or rowIndex fallback).
 *   NEVER deduplicates by ad/creative name so repeated names like "Luppa" and "Luppa corte 1" remain distinct.
 */
export function deduplicateMetaCriativos(rows: MetaCriativoRow[]): MetaCriativoRow[] {
  const byKey = new Map<string, MetaCriativoRow>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const ini = normalizeIsoDateOnly(r.inicioPeriodo);
    const fim = normalizeIsoDateOnly(r.fimPeriodo);
    let key: string;
    if (r.idAnuncio) {
      const perKey = ini || fim ? `${ini}|${fim}` : r.periodo || r.competencia;
      key = `AD|${normalizeHeader(r.conta || r.marca)}|${r.idAnuncio}|${normalizeHeader(perKey)}`;
    } else if (r.registroOrigem) {
      key = `ORIG|${normalizeHeader(r.marca)}|${normalizeHeader(r.registroOrigem)}`;
    } else {
      key = `ROW|${normalizeHeader(r.marca)}|${normalizeHeader(r.conta)}|${ini}|${fim}|${r.rowIndex ?? i}`;
    }

    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, r);
    } else {
      const curExt = normalizeIsoDateOnly(r.dataExtracao);
      const prevExt = normalizeIsoDateOnly(prev.dataExtracao);
      if (curExt >= prevExt) {
        byKey.set(key, r);
      }
    }
  }
  return Array.from(byKey.values());
}

export interface MetaCreativeSnapshotOption {
  key: string;
  marca: string;
  conta: string;
  inicioPeriodo: string;
  fimPeriodo: string;
  dataExtracao: string;
  competencia: string;
  periodoLabel: string;
  count: number;
  isManualSource: boolean;
  isLatestForBrand: boolean;
}

export function getMetaCreativeSnapshotKey(r: MetaCriativoRow): string {
  const ini = normalizeIsoDateOnly(r.inicioPeriodo);
  const fim = normalizeIsoDateOnly(r.fimPeriodo);
  const ext = normalizeIsoDateOnly(r.dataExtracao);
  return `${r.marca || 'Indisponível'}|${ini}|${fim}|${ext}`;
}

/**
 * Lists distinct historical snapshots present in HUB META CRIATIVOS (per marca, period, and extraction date)
 * so overlapping cumulative exports can be inspected separately without ever being summed together.
 */
export function listMetaCreativeSnapshots(rows: MetaCriativoRow[]): MetaCreativeSnapshotOption[] {
  const map = new Map<string, MetaCreativeSnapshotOption>();
  for (const r of rows) {
    const ini = normalizeIsoDateOnly(r.inicioPeriodo);
    const fim = normalizeIsoDateOnly(r.fimPeriodo);
    const ext = normalizeIsoDateOnly(r.dataExtracao);
    const key = getMetaCreativeSnapshotKey(r);
    const existing = map.get(key);
    if (existing) {
      existing.count++;
    } else {
      const periodoLabel =
        ini && fim ? `${ini} a ${fim}` : r.periodo || r.competencia || 'Sem período';
      map.set(key, {
        key,
        marca: r.marca || 'Indisponível',
        conta: r.conta || '',
        inicioPeriodo: ini,
        fimPeriodo: fim,
        dataExtracao: ext,
        competencia: r.competencia || (fim || ini).slice(0, 7),
        periodoLabel,
        count: 1,
        isManualSource: Boolean(r.isManualSource),
        isLatestForBrand: false,
      });
    }
  }

  const list = Array.from(map.values()).sort((a, b) => {
    const fimCmp = b.fimPeriodo.localeCompare(a.fimPeriodo);
    if (fimCmp !== 0) return fimCmp;
    const extCmp = b.dataExtracao.localeCompare(a.dataExtracao);
    if (extCmp !== 0) return extCmp;
    return a.marca.localeCompare(b.marca);
  });

  // Mark the latest snapshot per (marca, competencia)
  const seenBrandComp = new Set<string>();
  for (const snap of list) {
    const bc = `${snap.marca}|${snap.competencia}`;
    if (!seenBrandComp.has(bc)) {
      seenBrandComp.add(bc);
      snap.isLatestForBrand = true;
    }
  }
  return list;
}

/**
 * Selects strictly the single latest compatible snapshot per marca (and competence when targetMonths is given),
 * preventing overlapping cumulative exports (e.g. 22/12, 23/12, 28/12, 29/12) from ever being mixed or summed.
 * Within the chosen snapshot, ALL rows are preserved (including repeated PP names like "Luppa" and "Luppa corte 1").
 */
export function selectLatestMetaCreativeSnapshots(
  rows: MetaCriativoRow[],
  targetMonths?: Set<string>
): MetaCriativoRow[] {
  const candidates = targetMonths
    ? rows.filter((r) => {
        const comp =
          r.competencia ||
          normalizeIsoDateOnly(r.fimPeriodo).slice(0, 7) ||
          normalizeIsoDateOnly(r.inicioPeriodo).slice(0, 7);
        return !comp || targetMonths.has(comp);
      })
    : rows;

  const winningKeyByBrandComp = new Map<
    string,
    { snapKey: string; fim: string; ext: string }
  >();

  for (const r of candidates) {
    const ini = normalizeIsoDateOnly(r.inicioPeriodo);
    const fim = normalizeIsoDateOnly(r.fimPeriodo);
    const ext = normalizeIsoDateOnly(r.dataExtracao);
    const comp = r.competencia || (fim || ini).slice(0, 7);
    const brandComp = `${r.marca || 'Indisponível'}|${comp}`;
    const snapKey = getMetaCreativeSnapshotKey(r);

    const prev = winningKeyByBrandComp.get(brandComp);
    if (
      !prev ||
      fim > prev.fim ||
      (fim === prev.fim && ext > prev.ext)
    ) {
      winningKeyByBrandComp.set(brandComp, { snapKey, fim, ext });
    }
  }

  const winningKeys = new Set(Array.from(winningKeyByBrandComp.values()).map((v) => v.snapKey));
  return candidates.filter((r) => winningKeys.has(getMetaCreativeSnapshotKey(r)));
}

/**
 * Helper: extracts configured target number from DASH FONTES E REGRAS ('Meta'), with KPI default fallback.
 */
export function getFontesTarget(
  fontesERegras: FonteRegraRow[],
  key: string,
  fallback: number
): number {
  const normKey = normalizeHeader(key);
  const row = fontesERegras.find(
    (r) =>
      normalizeHeader(r.categoria) === 'meta' && normalizeHeader(r.chave) === normKey
  );
  return okNum(row?.valorNumerico) ? row!.valorNumerico! : fallback;
}

/**
 * Helper: extracts source URL map from DASH FONTES E REGRAS ('Fonte').
 */
export function getFontesLinks(fontesERegras: FonteRegraRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of fontesERegras) {
    if (normalizeHeader(r.categoria) === 'fonte' && r.chave && r.valorTexto) {
      out[r.chave] = r.valorTexto;
    }
  }
  return out;
}

/**
 * Helper: extracts Share of Search brands table from DASH FONTES E REGRAS ('Share of Search').
 */
export function getShareBrands(
  fontesERegras: FonteRegraRow[],
  maxCompetence?: string
): { brand: string; volume: number; competence: string }[] {
  const allSos = fontesERegras.filter(
    (r) => normalizeHeader(r.categoria) === 'share of search' && okNum(r.valorNumerico)
  );
  const explicitBrandRows = allSos.filter((r) => {
    const vt = normalizeHeader(r.valorTexto);
    return vt.includes('volume estimado');
  });
  const baseCandidates =
    explicitBrandRows.length > 0
      ? explicitBrandRows
      : allSos.filter((r) => {
          const ck = normalizeHeader(r.chave);
          return (
            !ck.includes('consulta') &&
            !ck.includes('revisao') &&
            !ck.includes('referencia') &&
            !ck.includes('nota') &&
            !ck.includes('cinco marcas') &&
            !ck.includes('redes estrategicas') &&
            !ck.includes('cadastro') &&
            !ck.includes('volume termos') &&
            r.valorNumerico! > 1
          );
        });
  const maxCompShort = maxCompetence ? maxCompetence.slice(0, 7) : '';
  const scoped = maxCompShort
    ? baseCandidates.filter(
        (r) => !r.competenciaOuCorte || r.competenciaOuCorte.slice(0, 7) <= maxCompShort
      )
    : baseCandidates;
  const candidates = scoped.length > 0 ? scoped : baseCandidates;

  const dedup = new Map<string, { brand: string; volume: number; competence: string }>();
  for (const r of candidates) {
    const key = normalizeHeader(r.chave);
    if (!key) continue;
    const prev = dedup.get(key);
    if (!prev || (r.competenciaOuCorte || '') >= (prev.competence || '')) {
      dedup.set(key, {
        brand: r.chave,
        volume: r.valorNumerico!,
        competence: r.competenciaOuCorte,
      });
    }
  }
  return Array.from(dedup.values());
}

function isActiveBaseStatus(status: string): boolean {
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

function compareIsoStr(a: string | null | undefined, b: string | null | undefined): number {
  const sa = (a || '').slice(0, 10);
  const sb = (b || '').slice(0, 10);
  if (sa === sb) return 0;
  return sa < sb ? -1 : 1;
}

function compareBaseIntervalRecency(a: BaseDiariaRow, b: BaseDiariaRow): number {
  const c1 = compareIsoStr(a.corteFonte, b.corteFonte);
  if (c1 !== 0) return c1;
  const c2 = compareIsoStr(a.atualizadoEm, b.atualizadoEm);
  if (c2 !== 0) return c2;
  // Prefer DIF_INTERVALO / INTERVALO deterministically only as last tie-breaker before rowIndex
  return (a.rowIndex ?? -1) - (b.rowIndex ?? -1);
}

/**
 * Helper: retrieves deduplicated interval rows from DASH BASE DIÁRIA ('INTERVALO' + 'DIF_INTERVALO')
 * for a given period [startIso, endIso] and indicator. Preserves confirmed zero values.
 */
export function getBaseIntervalRows(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  startIso: string,
  endIso: string,
  indicador: string
): BaseDiariaRow[] {
  const pool = [
    ...(baseDiariaByTipo['INTERVALO'] || []),
    ...(baseDiariaByTipo['DIF_INTERVALO'] || []),
  ];
  const normInd = normalizeHeader(indicador);
  const matching = pool.filter(
    (r) =>
      r.inicioPeriodo === startIso &&
      r.fimPeriodo === endIso &&
      normalizeHeader(r.indicador) === normInd &&
      isActiveBaseStatus(r.status)
  );
  if (!matching.length) return [];

  const dedup = new Map<string, BaseDiariaRow>();
  for (const r of matching) {
    const key = `${normalizeHeader(r.indicador)}|${normalizeHeader(r.unidade)}|${normalizeHeader(r.detalhe)}`;
    const prev = dedup.get(key);
    if (!prev || compareBaseIntervalRecency(r, prev) >= 0) {
      dedup.set(key, r);
    }
  }
  return Array.from(dedup.values());
}

/**
 * Helper: parses value cleanly from BaseDiaria ('INTERVALO' + 'DIF_INTERVALO') by exact period + indicator (+ optional unit/detail).
 */
export function getBaseIntervalValue(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  startIso: string,
  endIso: string,
  indicador: string,
  unidade?: string,
  detalhe?: string
): number | null {
  const rows = getBaseIntervalRows(baseDiariaByTipo, startIso, endIso, indicador);
  const match = rows.find((r) => {
    if (unidade && normalizeHeader(r.unidade) !== normalizeHeader(unidade)) return false;
    if (detalhe && normalizeHeader(r.detalhe) !== normalizeHeader(detalhe)) return false;
    return true;
  });
  return okNum(match?.valor) ? match!.valor! : null;
}

function compareBaseSnapshotRecency(a: BaseDiariaRow, b: BaseDiariaRow): number {
  const c0 = compareIsoStr(a.fimPeriodo, b.fimPeriodo);
  if (c0 !== 0) return c0;
  return compareBaseIntervalRecency(a, b);
}

/**
 * Helper: retrieves deduplicated ACUM_MES snapshots for a competence (never summing successive snapshots).
 * Groups by (indicador, unidade, detalhe, competencia, inicioPeriodo) and keeps the latest valid snapshot <= cutIso.
 */
export function getBaseAcumMesRows(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  competencia: string,
  indicador?: string,
  cutIso?: string | null
): BaseDiariaRow[] {
  const pool = baseDiariaByTipo['ACUM_MES'] || [];
  const normInd = indicador ? normalizeHeader(indicador) : '';
  const cleanCut = cutIso ? cutIso.slice(0, 10) : '';
  const matching = pool.filter((r) => {
    if (r.competencia !== competencia) return false;
    if (normInd && normalizeHeader(r.indicador) !== normInd) return false;
    if (!isActiveBaseStatus(r.status)) return false;
    if (cleanCut && r.corteFonte && r.corteFonte.slice(0, 10) > cleanCut) return false;
    return true;
  });
  if (!matching.length) return [];

  const dedup = new Map<string, BaseDiariaRow>();
  for (const r of matching) {
    const key = `${normalizeHeader(r.indicador)}|${normalizeHeader(r.unidade)}|${normalizeHeader(r.detalhe)}|${r.competencia}|${r.inicioPeriodo}`;
    const prev = dedup.get(key);
    if (!prev || compareBaseSnapshotRecency(r, prev) >= 0) {
      dedup.set(key, r);
    }
  }
  return Array.from(dedup.values());
}

/**
 * Strips archived observation paragraphs appended after "Histórico anterior:" or
 * "Histórico do corte anterior:" so stale values are never parsed or surfaced as current.
 */
export function stripArchivedObservationHistory(text: string | null | undefined): string {
  if (!text) return '';
  const match = text.match(/\bhist[óo]rico\s+(?:do\s+corte\s+)?anterior\s*:/i);
  if (!match || match.index === undefined) return text.trim();
  return text.slice(0, match.index).trim();
}

/**
 * Selects the single latest ACUM_MES snapshot row with aggregation ULTIMO for a given
 * competence, indicator, unit (Grupo/PD/PP), and optional detail.
 * Never sums successive snapshots from different dates.
 */
export function getLatestBaseAcumMesUltimoRow(
  baseDiaria: BaseDiariaRow[],
  competencia: string,
  indicador: string,
  unidade: string,
  detalhe?: string,
  cutIso?: string | null
): BaseDiariaRow | null {
  const normInd = normalizeHeader(indicador);
  const normUnit = normalizeHeader(unidade);
  const normDet = detalhe ? normalizeHeader(detalhe) : '';
  const cleanCut = cutIso ? cutIso.slice(0, 10) : '';
  const isIso = (d: string | null | undefined): d is string =>
    !!d && /^\d{4}-\d{2}-\d{2}$/.test(d.slice(0, 10));

  let best: BaseDiariaRow | null = null;
  for (const r of baseDiaria) {
    if (r.competencia !== competencia) continue;
    if (normalizeHeader(r.tipoRegistro) !== 'acum_mes') continue;
    if (normalizeHeader(r.indicador) !== normInd) continue;
    if (normalizeHeader(r.unidade) !== normUnit) continue;
    if (normDet && normalizeHeader(r.detalhe) !== normDet) continue;
    if (normalizeHeader(r.agregacao) !== 'ultimo') continue;
    if (!isActiveBaseStatus(r.status)) continue;
    if (!okNum(r.valor)) continue;

    const snapDate = isIso(r.corteFonte)
      ? r.corteFonte.slice(0, 10)
      : isIso(r.dataReferencia)
        ? r.dataReferencia.slice(0, 10)
        : isIso(r.fimPeriodo)
          ? r.fimPeriodo.slice(0, 10)
          : '';
    if (cleanCut && snapDate && snapDate > cleanCut) continue;

    if (!best || compareBaseSnapshotRecency(r, best) >= 0) {
      best = r;
    }
  }
  return best;
}

export interface BaseStockAdvCardsSnapshot {
  total: number;
  pd: number;
  pp: number;
  corte: string;
  fonte: string;
  status: string;
  note: string;
  tipoRegistro: string;
}

/**
 * Selects the latest complete and consistent snapshot of indicator "estoque_adv_cards"
 * from DASH BASE DIÁRIA (supporting both ACUM_MES and FOTOGRAFIA rows, strictly ULTIMO).
 * Never sums snapshots from different dates and preserves historical rows untouched.
 */
export function getLatestBaseStockAdvCardsSnapshot(
  baseDiaria: BaseDiariaRow[],
  competencia: string,
  cutIso?: string | null
): BaseStockAdvCardsSnapshot | null {
  const cleanCut = cutIso ? cutIso.slice(0, 10) : '';
  const isIso = (d: string | null | undefined): d is string =>
    !!d && /^\d{4}-\d{2}-\d{2}$/.test(d.slice(0, 10));

  const candidates = baseDiaria.filter((r) => {
    if (r.competencia !== competencia) return false;
    if (normalizeHeader(r.indicador) !== 'estoque_adv_cards') return false;
    if (normalizeHeader(r.agregacao) !== 'ultimo') return false;
    if (!isActiveBaseStatus(r.status)) return false;
    if (!okNum(r.valor)) return false;
    const det = normalizeHeader(r.detalhe);
    if (det && det !== 'total') return false;
    const snapDate = isIso(r.corteFonte)
      ? r.corteFonte.slice(0, 10)
      : isIso(r.dataReferencia)
        ? r.dataReferencia.slice(0, 10)
        : isIso(r.fimPeriodo)
          ? r.fimPeriodo.slice(0, 10)
          : '';
    if (!snapDate) return false;
    if (cleanCut && snapDate > cleanCut) return false;
    return true;
  });

  if (!candidates.length) return null;

  // Group by snapshot date (using dataReferencia when present, falling back to corteFonte/fimPeriodo)
  const byDate = new Map<string, Map<string, BaseDiariaRow>>();
  for (const r of candidates) {
    const snapDate = isIso(r.dataReferencia)
      ? r.dataReferencia.slice(0, 10)
      : isIso(r.corteFonte)
        ? r.corteFonte.slice(0, 10)
        : (r.fimPeriodo || '').slice(0, 10);
    const unitKey = normalizeHeader(r.unidade);
    if (unitKey !== 'grupo' && unitKey !== 'pd' && unitKey !== 'pp') continue;
    let unitMap = byDate.get(snapDate);
    if (!unitMap) {
      unitMap = new Map();
      byDate.set(snapDate, unitMap);
    }
    const prev = unitMap.get(unitKey);
    if (!prev || compareBaseSnapshotRecency(r, prev) >= 0) {
      unitMap.set(unitKey, r);
    }
  }

  const descDates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));
  for (const snapDate of descDates) {
    const unitMap = byDate.get(snapDate)!;
    const gRow = unitMap.get('grupo');
    const pdRow = unitMap.get('pd');
    const ppRow = unitMap.get('pp');
    if (!gRow || !pdRow || !ppRow) continue;
    const total = Math.round(gRow.valor!);
    const pd = Math.round(pdRow.valor!);
    const pp = Math.round(ppRow.valor!);
    if (!Number.isFinite(total) || !Number.isFinite(pd) || !Number.isFinite(pp)) continue;
    if (pd + pp !== total) continue;
    const effCorte = isIso(gRow.corteFonte) ? gRow.corteFonte.slice(0, 10) : snapDate;
    return {
      total,
      pd,
      pp,
      corte: effCorte,
      fonte: gRow.fonte || 'DASH BASE DIÁRIA · estoque_adv_cards',
      status: gRow.status || '',
      note: gRow.observacoes || '',
      tipoRegistro: gRow.tipoRegistro || '',
    };
  }

  return null;
}

/**
 * Helper: returns single deduplicated ACUM_MES numeric value (preserving confirmed 0).
 */
export function getBaseAcumMesValue(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  competencia: string,
  indicador: string,
  unidade?: string,
  detalhe?: string,
  cutIso?: string | null
): number | null {
  const rows = getBaseAcumMesRows(baseDiariaByTipo, competencia, indicador, cutIso);
  const match = rows.find((r) => {
    if (unidade && normalizeHeader(r.unidade) !== normalizeHeader(unidade)) return false;
    if (detalhe && normalizeHeader(r.detalhe) !== normalizeHeader(detalhe)) return false;
    return true;
  });
  return okNum(match?.valor) ? match!.valor! : null;
}

/**
 * Helper: retrieves latest valid FOTOGRAFIA rows <= cutIso deduplicated by (indicador, unidade, detalhe, competencia).
 */
export function getBaseFotografiaRows(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  indicador?: string,
  competencia?: string,
  cutIso?: string | null
): BaseDiariaRow[] {
  const pool = baseDiariaByTipo['FOTOGRAFIA'] || [];
  const normInd = indicador ? normalizeHeader(indicador) : '';
  const cleanCut = cutIso ? cutIso.slice(0, 10) : '';
  const matching = pool.filter((r) => {
    if (normInd && normalizeHeader(r.indicador) !== normInd) return false;
    if (competencia && r.competencia !== competencia) return false;
    if (!isActiveBaseStatus(r.status)) return false;
    if (cleanCut && r.corteFonte && r.corteFonte.slice(0, 10) > cleanCut) return false;
    return true;
  });
  if (!matching.length) return [];

  const dedup = new Map<string, BaseDiariaRow>();
  for (const r of matching) {
    const key = `${normalizeHeader(r.indicador)}|${normalizeHeader(r.unidade)}|${normalizeHeader(r.detalhe)}|${r.competencia}`;
    const prev = dedup.get(key);
    if (!prev || compareBaseSnapshotRecency(r, prev) >= 0) {
      dedup.set(key, r);
    }
  }
  return Array.from(dedup.values());
}

export function getBaseFotografiaValue(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  indicador: string,
  competencia?: string,
  unidade?: string,
  cutIso?: string | null
): number | null {
  const rows = getBaseFotografiaRows(baseDiariaByTipo, indicador, competencia, cutIso);
  const match = rows.find((r) => {
    if (unidade && normalizeHeader(r.unidade) !== normalizeHeader(unidade)) return false;
    return true;
  });
  return okNum(match?.valor) ? match!.valor! : null;
}

/**
 * Helper: retrieves DIA_EVENTO rows filtered by effective event date (fimPeriodo || dataReferencia),
 * excluding DIA_ESTIMADO rows by default to prevent double counting.
 */
export function getBaseDiaEventoRows(
  baseDiariaByTipo: Record<string, BaseDiariaRow[]>,
  indicador: string,
  startIso?: string | null,
  endIso?: string | null,
  cutIso?: string | null
): BaseDiariaRow[] {
  const pool = baseDiariaByTipo['DIA_EVENTO'] || [];
  const normInd = normalizeHeader(indicador);
  const cleanCut = cutIso ? cutIso.slice(0, 10) : '';
  const matching = pool.filter((r) => {
    if (normalizeHeader(r.indicador) !== normInd) return false;
    if (!isActiveBaseStatus(r.status)) return false;
    const eventDate = (r.fimPeriodo || r.dataReferencia || '').slice(0, 10);
    if (!eventDate) return false;
    if (startIso && eventDate < startIso.slice(0, 10)) return false;
    if (endIso && eventDate > endIso.slice(0, 10)) return false;
    if (cleanCut && eventDate > cleanCut) return false;
    return true;
  });
  return matching;
}

/**
 * Helper: strictly filters PP ad rows for a single competence, Conta PP, Nível Anúncio,
 * and the latest Fim do relatório within that competence (never mixing months or superseded cutoffs).
 */
export function getMetaPpAdsForCompetence(
  rows: MetaPpRow[],
  competence: string
): MetaPpRow[] {
  const matching = rows.filter(
    (m) =>
      m.competencia === competence &&
      normalizeHeader(m.nivel) === 'anuncio' &&
      (!m.unidade || normalizeHeader(m.unidade) === 'pp')
  );
  if (!matching.length) return [];
  let maxFim = matching[0].fimRelatorio;
  for (const m of matching) {
    if (m.fimRelatorio > maxFim) maxFim = m.fimRelatorio;
  }
  return matching.filter((m) => m.fimRelatorio === maxFim);
}
