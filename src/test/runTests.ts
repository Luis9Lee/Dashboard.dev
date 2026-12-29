/**
 * Comprehensive Unit Tests for compute.ts and parse.ts
 *
 * Covers:
 * 1. Soma
 * 2. Média
 * 3. Último valor (com duas linhas na mesma data)
 * 4. soma(C × D) ÷ soma(C)
 * 5. Vazio ≠ zero
 * 6. Meta vigente herdada de mês anterior
 * 7. KPI "menor é melhor" (CAC)
 * 8. PD/PP lidos da aba certa (COMERCIAL vs RELACIONAMENTO)
 * 9. Parse de "24h" / "1h30" / "90min" / etc.
 * 10. Barra "Outros" (Card 5)
 * 11. Barra "Sem centro" (Card 14)
 */

import {
  parsePtBrNumber,
  parseDate,
  parseHours,
  normalizeHeader,
  isEmptyCell,
  getTodaySaoPaulo,
  formatDateToBr,
} from '../data/parse';
import {
  computeSingleCard,
  SheetRow,
  parseSheetData,
  computeDashboardMonth,
  computeDailySeries,
  computeMonthlyHistoricalSeries,
  getLastCompleteWeekRange,
  WEEKLY_INDICATOR_CARD_IDS,
  parseHistoricoKpi2026,
  parseHistoricoMonthCell,
} from '../data/compute';
import {
  KPI_CARDS,
  getGoalForMonth,
  DATE_COLUMN_CONFIG,
  SheetTabName,
} from '../kpiConfig';
import { formatDrawerValue, formatCompactYAxis } from '../components/CardDetailDrawer';
import {
  buildBlueScaleThresholds,
  getBlueTierIndex,
} from '../components/executivo/BrazilUfMap';
import { stripLargeTabsForStorage, RawValueRange } from '../data/sheets';
import {
  parseAllComplementaryTabs,
  getMetaPpAdsForCompetence,
  getBaseIntervalRows,
  getBaseIntervalValue,
  getBaseAcumMesRows,
  getBaseAcumMesValue,
  getLatestBaseAcumMesUltimoRow,
  stripArchivedObservationHistory,
  getBaseFotografiaValue,
  getBaseDiaEventoRows,
  getShareBrands,
  parseMetaCriativosGrid,
  parseCsvRowsWithNewlines,
  deduplicateMetaCriativos,
  getMetaCreativeSnapshotKey,
  listMetaCreativeSnapshots,
  selectLatestMetaCreativeSnapshots,
  normalizeIsoDateOnly,
  BaseDiariaRow,
  ParsedAllTabs,
} from '../data/dashTabs';
import {
  buildExecDataset,
  getExecSelectedMonths,
  getExecExpectedWeekRange,
  getExecReferenceWeek,
  getExecWeeksBelongingToMonth,
  getExecWeekLP,
  getExecLpTrafficInfo,
  getExecPpAds,
  getExecLpPeriodTotals,
  getExecOfficialInvestment,
  getExecLegalAcquisitionSummary,
  getExecAcquisitionRange,
  getExecShareOfSearchInfo,
  getExecShareBrandsForCompetence,
  getExecShareRedesData,
  getExecShareCadastroUfData,
  getExecShareExpansionData,
  getExecSqlPeriodSummary,
  extractExecRecruitmentData,
  getRecruitmentMonthlySeries,
  getRecruitmentWeeklySeries,
  getRecruitmentCampaignBreakdown,
  getRecruitmentPeriodSummary,
  getExecWeekMedia,
  getExecMonthStock,
  summarizeMetaCreatives,
  ExecDataset,
} from '../data/execEngine';
import {
  buildEffDataset,
  aggregateEffMonths,
  getEffMonthMetricsForUnit,
  resolveLastCompleteWeekInMonth,
} from '../data/effEngine';
import {
  buildGa4Overview,
  buildGa4RecruitmentData,
  buildUrlCatalog,
  getClinicalLpGa4Metrics,
} from '../data/ga4Engine';
import { parseDurationSecondsCell, fmtDurationMmSs, fmtHours } from '../data/dashUtils';
import {
  resolveCanonicalWeeklyPeriods,
  resolveLastCompleteWeek,
  resolveCurrentPartialWeek,
  resolveRolling4Weeks,
  doesWeekBelongToMonth,
} from '../data/periodResolution';
import {
  buildSelectableMonths,
  findLatestValidMonth,
  hasValidOperationalDataInMonth,
  loadPersistedPreferences,
  PREFS_STORAGE_KEY,
  resolveCompetenceAfterDataLoad,
  savePersistedPreferences,
} from '../data/competence';
import {
  computeAdaptiveStageMetrics,
  computeStageLayout,
  shouldUseScaledStage,
} from '../components/shared/ViewportStage';
import {
  isTmeEstimatedWeek,
  TME_ESTIMATED_NOTICE,
} from '../components/executivo/TmeEstimatedBadge';

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, testName: string, details?: any) {
  if (condition) {
    passCount++;
    console.log(`✅ PASS: ${testName}`);
  } else {
    failCount++;
    console.error(`❌ FAIL: ${testName}`, details !== undefined ? details : '');
  }
}

export function runAllTests() {
  console.log('\n--- INICIANDO TESTES UNITÁRIOS DO DASHBOARD ---');

  // 1. Parse de horas
  assert(parseHours('24h') === 24, 'Parse "24h" -> 24');
  assert(parseHours('24 h') === 24, 'Parse "24 h" -> 24');
  assert(parseHours('24') === 24, 'Parse "24" -> 24');
  assert(parseHours('24,5h') === 24.5, 'Parse "24,5h" -> 24.5');
  assert(parseHours('1h30') === 1.5, 'Parse "1h30" -> 1.5');
  assert(parseHours('1h30min') === 1.5, 'Parse "1h30min" -> 1.5');
  assert(parseHours('90min') === 1.5, 'Parse "90min" -> 1.5');
  assert(parseHours('24:00:00') === 24, 'Parse "24:00:00" -> 24');
  assert(parseHours('01:30:00') === 1.5, 'Parse "01:30:00" -> 1.5');

  // 2. Parse pt-BR numbers & Vazio ≠ zero
  assert(parsePtBrNumber('1.553,86') === 1553.86, 'Parse "1.553,86"');
  assert(parsePtBrNumber('R$ 17.697,83') === 17697.83, 'Parse "R$ 17.697,83"');
  assert(parsePtBrNumber('79,03%', true) === 0.7903, 'Parse "79,03%" em percentual -> 0.7903');
  assert(parsePtBrNumber('3,31%', true) === 0.0331, 'Parse "3,31%" em percentual -> 0.0331');
  assert(parsePtBrNumber(0.7903, true) === 0.7903, 'Parse number 0.7903 -> 0.7903');
  assert(parsePtBrNumber('79,03', true) === 0.7903, 'Parse >1 in percent field -> 0.7903');
  assert(isEmptyCell(''), 'Empty string is empty');
  assert(isEmptyCell(null), 'Null is empty');
  assert(isEmptyCell(undefined), 'Undefined is empty');
  assert(isEmptyCell('—'), 'Em-dash is empty');
  assert(!isEmptyCell(0), '0 is NOT empty');
  assert(!isEmptyCell('0'), '"0" is NOT empty');
  assert(parsePtBrNumber('') === null, 'Empty string returns null (not zero)');

  // 3. Normalização de cabeçalhos
  assert(
    normalizeHeader('Porcetagem de visitas organicas') === 'porcetagem de visitas organicas',
    'Normalize Porcetagem de visitas organicas'
  );
  assert(
    normalizeHeader('  Porcentagem   de visitas orgânicas  ') ===
      'porcentagem de visitas organicas',
    'Normalize with accents and spaces'
  );
  assert(
    normalizeHeader('Conversões  de Acolhimento') === 'conversoes de acolhimento',
    'Normalize Conversões de Acolhimento'
  );

  // 4. Meta vigente herdada de mês anterior
  const goalJan = getGoalForMonth(1, '2026-01');
  const goalFeb = getGoalForMonth(1, '2026-02');
  const goalOct = getGoalForMonth(1, '2026-10');
  assert(goalJan?.value === 1000, 'Meta Jan 2026 = 1000');
  assert(goalFeb?.value === 1000, 'Meta Fev herdada = 1000');
  assert(goalOct?.value === 1000, 'Meta Out herdada = 1000');

  // 5. Soma: Card 1 (Seguidores ganhos)
  const card1Config = KPI_CARDS.find((c) => c.id === 1)!;
  const rowsBranding: SheetRow[] = [
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: { 'seguidores totais ganhos (instagram)': 260 },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 3,
      dateStr: '2026-01-15',
      yearMonth: '2026-01',
      day: 15,
      timestamp: 2,
      rawCells: { 'seguidores totais ganhos (instagram)': 280 },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 4,
      dateStr: '2026-01-22',
      yearMonth: '2026-01',
      day: 22,
      timestamp: 3,
      rawCells: { 'seguidores totais ganhos (instagram)': '' }, // empty cell!
    },
  ];
  const card1Res = computeSingleCard(
    card1Config,
    '2026-01',
    rowsBranding,
    ['seguidores totais ganhos (instagram)'],
    new Date('2026-01-31')
  );
  assert(card1Res.value === 540, 'Soma Card 1 ignora vazio e soma 260+280=540');
  assert(card1Res.status === 'orange', 'Card 1 (540 < 1000) status orange');
  assert(card1Res.statusText.includes('Falta 460'), 'Card 1 mostra "Falta 460"');

  // 6. Média: Card 3 (Taxa de engajamento)
  const card3Config = KPI_CARDS.find((c) => c.id === 3)!;
  const rowsEngaj: SheetRow[] = [
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: { 'taxa de engajamento (instagram)': 0.034 },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 3,
      dateStr: '2026-01-15',
      yearMonth: '2026-01',
      day: 15,
      timestamp: 2,
      rawCells: { 'taxa de engajamento (instagram)': 0.036 },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 4,
      dateStr: '2026-01-22',
      yearMonth: '2026-01',
      day: 22,
      timestamp: 3,
      rawCells: { 'taxa de engajamento (instagram)': '' }, // empty cell
    },
  ];
  const card3Res = computeSingleCard(
    card3Config,
    '2026-01',
    rowsEngaj,
    ['taxa de engajamento (instagram)'],
    new Date('2026-01-31')
  );
  // Correção 5 e 6: Card 3 deixa de ser média e passa a ser ÚLTIMO REGISTRO (0.036 na data 15/01/2026)
  assert(
    Math.abs((card3Res.value || 0) - 0.036) < 0.0001,
    'Último registro Card 3 = 0.036 (não média)'
  );
  assert(card3Res.status === 'green', 'Card 3 (3.6% >= 3%) status green');
  assert(card3Res.selectedDateFormatted === '15/01/2026', 'Card 3 data da linha usada = 15/01/2026');
  assert(card3Res.selectedRowDetail?.rowIndex === 3, 'Card 3 linha usada destacada = 3');

  // 7. Último valor com 2 linhas na mesma data (o que estiver mais abaixo na aba ganha)
  const card6Config = KPI_CARDS.find((c) => c.id === 6)!; // SEO
  const rowsSEO: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 10,
      dateStr: '2026-01-29',
      yearMonth: '2026-01',
      day: 29,
      timestamp: 100,
      rawCells: { seo: 14 },
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 11,
      dateStr: '2026-01-29',
      yearMonth: '2026-01',
      day: 29,
      timestamp: 100,
      rawCells: { seo: 16 }, // Lower in sheet
    },
  ];
  const card6Res = computeSingleCard(
    card6Config,
    '2026-01',
    rowsSEO,
    ['seo'],
    new Date('2026-01-31')
  );
  assert(
    card6Res.value === 16,
    'Último valor com 2 linhas na mesma data escolhe a linha de baixo (16)'
  );

  // 8. soma(C × D) e soma(C × D) ÷ soma(C) (Cards 9 e 10)
  const card9Config = KPI_CARDS.find((c) => c.id === 9)!;
  const card10Config = KPI_CARDS.find((c) => c.id === 10)!;
  const rowsLeads: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: {
        'quantidade de leads': 100,
        'leads qualificados': 0.7,
      }, // 70 qual
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 3,
      dateStr: '2026-01-15',
      yearMonth: '2026-01',
      day: 15,
      timestamp: 2,
      rawCells: {
        'quantidade de leads': 100,
        'leads qualificados': 0.8,
      }, // 80 qual
    },
  ];
  const card9Res = computeSingleCard(
    card9Config,
    '2026-01',
    rowsLeads,
    ['quantidade de leads', 'leads qualificados'],
    new Date('2026-01-31')
  );
  const card10Res = computeSingleCard(
    card10Config,
    '2026-01',
    rowsLeads,
    ['quantidade de leads', 'leads qualificados'],
    new Date('2026-01-31')
  );
  // Correção 4: Card 9 é a SOMA da coluna quantidade de leads (100 + 100 = 200)
  assert(card9Res.value === 200, 'Card 9 é SOMA da coluna quantidade de leads = 100 + 100 = 200');
  // Correção 5 e 6: Card 10 deixa de ser média e passa a ser ÚLTIMO REGISTRO de Leads qualificados (%) = 0.80
  assert(card10Res.value === 0.8, 'Card 10 é ÚLTIMO REGISTRO de Leads qualificados (%) = 0.80 (linha 3, 15/01/2026)');
  assert(card10Res.selectedRowDetail?.rowIndex === 3, 'Card 10 destaca linha usada = 3');
  assert(card10Res.selectedDateFormatted === '15/01/2026', 'Card 10 data formatada = 15/01/2026');

  // 9. KPI "menor é melhor" (CAC)
  const card12Config = KPI_CARDS.find((c) => c.id === 12)!; // CAC meta 1155.00
  const rowsCACGood: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: { cac: 1100.0 },
    },
  ];
  const card12Good = computeSingleCard(
    card12Config,
    '2026-01',
    rowsCACGood,
    ['cac'],
    new Date('2026-01-31')
  );
  assert(
    card12Good.status === 'green' && card12Good.statusText === 'Na meta',
    'CAC 1100 <= 1155 é verde (Na meta)'
  );

  const rowsCACBad: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: { cac: 1200.0 },
    },
  ];
  const card12Bad = computeSingleCard(
    card12Config,
    '2026-01',
    rowsCACBad,
    ['cac'],
    new Date('2026-01-31')
  );
  assert(
    card12Bad.status === 'orange' && card12Bad.statusText === 'Fora da meta',
    'CAC 1200 > 1155 é laranja (Fora da meta)'
  );
  assert(
    card12Bad.rateArrow === '▲',
    'CAC 1200 seta é ▲ (indicando que o número subiu, mas status continua laranja)'
  );

  // 10. PD e PP lidos da aba certa (COMERCIAL vs RELACIONAMENTO)
  const card14Config = KPI_CARDS.find((c) => c.id === 14)!; // Reuniões por centro (COMERCIAL)
  const card16Config = KPI_CARDS.find((c) => c.id === 16)!; // Cards por centro (RELACIONAMENTO)

  const rowsComercial: SheetRow[] = [
    {
      tab: 'COMERCIAL',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: { pd: 10, pp: 5, 'numero de reunioes': 20 },
    },
  ];
  const rowsRelacionamento: SheetRow[] = [
    {
      tab: 'RELACIONAMENTO',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: { pd: 3, pp: 2 },
    },
  ];

  const card14Res = computeSingleCard(
    card14Config,
    '2026-01',
    rowsComercial,
    ['pd', 'pp', 'numero de reunioes'],
    new Date('2026-01-31')
  );
  const card16Res = computeSingleCard(
    card16Config,
    '2026-01',
    rowsRelacionamento,
    ['pd', 'pp'],
    new Date('2026-01-31')
  );

  assert(
    card14Res.bars?.find((b) => b.id === 'pd')?.value === 10,
    'COMERCIAL PD = 10'
  );
  assert(
    card16Res.bars?.find((b) => b.id === 'pd')?.value === 3,
    'RELACIONAMENTO PD = 3'
  );

  // 11. Barra "Sem centro" (Card 14)
  // Total = 20, PD = 10, PP = 5 -> Sem centro = 5
  const semCentroItem = card14Res.bars?.find((b) => b.id === 'sem_centro');
  assert(semCentroItem?.value === 5, 'Card 14 cria barra "Sem centro" com 20 - 10 - 5 = 5');

  // 12. Barra "Outros" (Card 5)
  // Total visits = 1000. Organic % = 60%, Paid % = 30% -> Organic = 600, Paid = 300, Others = 100
  const card5Config = KPI_CARDS.find((c) => c.id === 5)!;
  const rowsVisits: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-01-08',
      yearMonth: '2026-01',
      day: 8,
      timestamp: 1,
      rawCells: {
        'porcetagem de visitas organicas': 0.6,
        'porcetagem de visitas pagas': 0.3,
        'acesso ao site': 1000,
      },
    },
  ];
  const card5Res = computeSingleCard(
    card5Config,
    '2026-01',
    rowsVisits,
    ['porcetagem de visitas organicas', 'porcetagem de visitas pagas', 'acesso ao site'],
    new Date('2026-01-31')
  );
  assert(
    card5Res.bars?.find((b) => b.id === 'organic')?.value === 700,
    'Card 5 Orgânico = 700 (recebe o resto de 1000 - 300)'
  );
  assert(
    card5Res.bars?.find((b) => b.id === 'paid')?.value === 300,
    'Card 5 Pago = 300'
  );
  assert(
    card5Res.bars?.find((b) => b.id === 'others') === undefined,
    'Card 5 Outros não existe'
  );

  // 13. Mês sem dados mostra "—" e "sem lançamento em..."
  const emptyRes = computeSingleCard(
    card1Config,
    '2025-01',
    [],
    ['seguidores totais ganhos (instagram)'],
    new Date('2026-01-31')
  );
  assert(emptyRes.value === null, 'Mês sem dados retorna null');
  assert(emptyRes.formattedValue === '—', 'Mês sem dados formata como "—"');
  assert(
    emptyRes.statusText === 'sem lançamento em janeiro' ||
      emptyRes.statusText === 'sem dados no mês',
    'Mês sem dados statusText correto'
  );

  // 14. Tolerant number parsing (Correção 3)
  assert(parsePtBrNumber('5,5 %', true) === 0.055, 'Tolerant parse "5,5 %" -> 0.055');
  assert(parsePtBrNumber('1.553') === 1553, 'Tolerant parse "1.553" com ponto de milhar -> 1553');
  assert(parsePtBrNumber('5.5%', true) === 0.055, 'Tolerant parse "5.5%" -> 0.055');
  assert(parsePtBrNumber(' 5,5 % ', true) === 0.055, 'Tolerant parse " 5,5 % " com espaços -> 0.055');
  assert(parsePtBrNumber('-1.553') === -1553, 'Tolerant parse "-1.553" -> -1553');
  assert(parsePtBrNumber('0.829') === 0.829, 'Tolerant parse "0.829" -> 0.829 decimal');

  // 15. Card 17: Investimento total do mês (PD + PP, Grupo PD independente fora do total, Orçamento R$ 100.000)
  const card17Config = KPI_CARDS.find((c) => c.id === 17)!;
  assert(card17Config.title === 'Investimento total do mês', 'Card 17 tem título "Investimento total do mês"');
  assert(card17Config.type === 'investment', 'Card 17 type é "investment"');
  assert(
    card17Config.tab === 'PERFORMANCE E INBOUND MARKETING',
    'Card 17 lê da aba PERFORMANCE E INBOUND MARKETING'
  );

  const goal17 = getGoalForMonth(17, '2026-01');
  assert(goal17?.value === 100000, 'Orçamento na configuração de metas é R$ 100.000,00 válido desde 2026-01');

  // Teste com cabeçalhos com espaços duplos
  const normHeadersInvest = [
    'data de registro (performance)',
    'valor investido no pd',
    'valor investido no pp',
    'valor investido no grupo pd',
  ];

  const rowsInvestimento: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-10-07',
      yearMonth: '2026-10',
      day: 7,
      timestamp: new Date('2026-10-07').getTime(),
      rawCells: {
        'valor investido no pd': 11919.78,
        'valor investido no pp': 0,
        'valor investido no grupo pd': 7505.83,
      },
    },
  ];

  const card17Res = computeSingleCard(
    card17Config,
    '2026-10',
    rowsInvestimento,
    normHeadersInvest,
    new Date('2026-10-07T12:00:00Z')
  );

  assert(card17Res.value === 11919.78, 'Investimento total = PD (11919.78) + PP (0) = 11919.78');
  assert(card17Res.formattedValue === 'R$ 11.919,78', 'Formatação pt-BR com 2 casas: R$ 11.919,78');
  assert(card17Res.investmentData !== undefined, 'investmentData está preenchido');
  assert(card17Res.investmentData?.pdValue === 11919.78, 'PD acumulado = 11919.78');
  assert(card17Res.investmentData?.ppValue === 0, 'PP acumulado = 0 (mostra R$ 0,00 quando lançado zero)');
  assert(card17Res.investmentData?.ppFormatted === 'R$ 0,00', 'PP formatado = R$ 0,00');
  assert(card17Res.investmentData?.grupoPdValue === 7505.83, 'Grupo PD = 7505.83');
  assert(card17Res.investmentData?.grupoPdFormatted === 'R$ 7.505,83', 'Grupo PD formatado = R$ 7.505,83');
  assert(
    card17Res.value !== 11919.78 + 7505.83,
    'Grupo PD NÃO entra no investimento total'
  );
  assert(card17Res.investmentData?.pdBarPercent === 100, 'PD representa 100% do investimento total');
  assert(card17Res.investmentData?.ppBarPercent === 0, 'PP representa 0% do investimento total');
  assert(card17Res.investmentData?.disponivel === 100000 - 11919.78, 'Disponível calculado corretamente');
  assert(card17Res.investmentData?.cacValue === 11919.78, 'CAC acumulado = 11919.78');
  assert(card17Res.investmentData?.cacFormatted === 'R$ 11.919,78', 'CAC formatado = R$ 11.919,78');

  // Teste de Card 17 com as novas colunas de sem captura
  const normHeadersInvestComNovas = [
    'data de registro (performance)',
    'valor investido no pd',
    'valor investido no pp',
    'valor investido de investimento geral sem captura - pd',
    'valor investido de investimento geral sem captura - pp',
    'valor investido no grupo pd',
  ];

  const rowsInvestComNovas: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-10-02',
      yearMonth: '2026-10',
      day: 2,
      timestamp: new Date('2026-10-02').getTime(),
      rawCells: {
        'valor investido no pd': 10000,
        'valor investido no pp': 5000,
        'valor investido de investimento geral sem captura - pd': 2000,
        'valor investido de investimento geral sem captura - pp': 3000,
        'valor investido no grupo pd': 4000,
      },
    },
  ];

  const card17NovasRes = computeSingleCard(
    card17Config,
    '2026-10',
    rowsInvestComNovas,
    normHeadersInvestComNovas,
    new Date('2026-10-07T12:00:00Z')
  );

  // Investimento total = 10000 + 5000 + 2000 + 3000 = 20000
  assert(card17NovasRes.value === 20000, 'Investimento total com sem captura = 20.000');
  assert(card17NovasRes.formattedValue === 'R$ 20.000,00', 'Total formatado = R$ 20.000,00');

  // Valor investido de CAC = 10000 + 5000 = 15000 (75% do total)
  assert(card17NovasRes.investmentData?.cacValue === 15000, 'CAC = 15.000');
  assert(card17NovasRes.investmentData?.cacBarPercent === 75, 'CAC bar percent = 75%');
  assert(card17NovasRes.investmentData?.cacSharePercentFormatted === '75,0% do total', 'CAC share percent = 75,0% do total');

  // PD = 10000 + 2000 = 12000 (60% do total)
  assert(card17NovasRes.investmentData?.pdValue === 12000, 'PD = 12.000 (10k com captura + 2k sem captura)');
  assert(card17NovasRes.investmentData?.pdBarPercent === 60, 'PD bar percent = 60%');
  assert(card17NovasRes.investmentData?.pdSharePercentFormatted === '60,0%', 'PD share percent = 60,0%');
  assert(card17NovasRes.investmentData?.pdComCapturaValue === 10000, 'PD com captura = 10.000');
  assert(card17NovasRes.investmentData?.pdSemCapturaValue === 2000, 'PD sem captura = 2.000');
  assert(Math.round(card17NovasRes.investmentData?.pdComCapturaPctOfPd ?? 0) === 83, 'PD trecho escuro ~83% da barra de PD');

  // PP = 5000 + 3000 = 8000 (40% do total)
  assert(card17NovasRes.investmentData?.ppValue === 8000, 'PP = 8.000 (5k com captura + 3k sem captura)');
  assert(card17NovasRes.investmentData?.ppBarPercent === 40, 'PP bar percent = 40%');
  assert(card17NovasRes.investmentData?.ppSharePercentFormatted === '40,0%', 'PP share percent = 40,0%');
  assert(card17NovasRes.investmentData?.ppComCapturaValue === 5000, 'PP com captura = 5.000');
  assert(card17NovasRes.investmentData?.ppSemCapturaValue === 3000, 'PP sem captura = 3.000');
  assert(card17NovasRes.investmentData?.ppComCapturaPctOfPp === 62.5, 'PP trecho escuro 62.5% da barra de PP');

  // PD + PP = 20000 = Investimento total (60% + 40% = 100%)
  assert(
    (card17NovasRes.investmentData?.pdBarPercent ?? 0) + (card17NovasRes.investmentData?.ppBarPercent ?? 0) === 100,
    'Percentuais de PD e PP somam 100%'
  );

  // Grupo PD continua fora do total
  assert(card17NovasRes.investmentData?.grupoPdValue === 4000, 'Grupo PD = 4.000');
  assert(card17NovasRes.value !== 20000 + 4000, 'Grupo PD continua fora do total');

  // Teste de mês sem nenhum lançamento
  const card17Vazio = computeSingleCard(
    card17Config,
    '2026-05',
    [],
    normHeadersInvest,
    new Date('2026-10-07')
  );
  assert(card17Vazio.value === null, 'Mês sem lançamentos retorna null');
  assert(card17Vazio.formattedValue === '—', 'Mês sem lançamentos formattedValue é "—"');
  assert(card17Vazio.investmentData?.pdFormatted === '—', 'Bloco PD sem lançamentos exibe "—"');
  assert(card17Vazio.investmentData?.ppFormatted === '—', 'Bloco PP sem lançamentos exibe "—"');
  assert(card17Vazio.investmentData?.grupoPdFormatted === '—', 'Bloco Grupo PD sem lançamentos exibe "—"');

  // 16. Correção 6 — Grupo A: Mês fechado e isolamento de meses futuros
  // Se mês fechado for janeiro/2026, uma linha de fevereiro/2026 NÃO pode vazar para janeiro
  const rowsIsolamento: SheetRow[] = [
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 2,
      dateStr: '2026-01-10',
      yearMonth: '2026-01',
      day: 10,
      timestamp: new Date('2026-01-10').getTime(),
      rawCells: { 'taxa de engajamento (instagram)': 0.032 },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 3,
      dateStr: '2026-02-05',
      yearMonth: '2026-02',
      day: 5,
      timestamp: new Date('2026-02-05').getTime(),
      rawCells: { 'taxa de engajamento (instagram)': 0.045 },
    },
  ];
  const card3Jan = computeSingleCard(
    card3Config,
    '2026-01',
    rowsIsolamento,
    ['taxa de engajamento (instagram)'],
    new Date('2026-03-01')
  );
  assert(card3Jan.value === 0.032, 'Mês fechado Jan/26 usa último registro de Jan (0.032) e não vaza Fev');
  assert(card3Jan.selectedDateFormatted === '10/01/2026', 'Data da linha usada em Jan é 10/01/2026');
  assert(card3Jan.selectedRowDetail?.rowIndex === 2, 'Linha destacada é #2');

  // Mês de Março/2026 (sem registros em março): deve herdar o último registro anterior (Fev = 0.045, linha 3)
  const card3Mar = computeSingleCard(
    card3Config,
    '2026-03',
    rowsIsolamento,
    ['taxa de engajamento (instagram)'],
    new Date('2026-03-31')
  );
  assert(card3Mar.value === 0.045, 'Mês sem registro Mar/26 herda último registro anterior de Fev (0.045)');
  assert(card3Mar.isAnteriorValue === true, 'isAnteriorValue é true');
  assert(card3Mar.selectedDateFormatted === '05/02/2026', 'Data do registro herdado é 05/02/2026');
  assert(card3Mar.selectedRowDetail?.rowIndex === 3, 'Linha anterior destacada é #3');

  // 17. Correção 7 — Tratamento de datas (sem new Date(texto), sem Date.parse, sem conversão de fuso)
  const pOct1 = parseDate('01/10/2026');
  assert(pOct1?.yearMonth === '2026-10', '01/10/2026 cai em outubro');
  assert(pOct1?.dateStr === '2026-10-01', '01/10/2026 dateStr === "2026-10-01"');
  assert(pOct1?.day === 1, '01/10/2026 day === 1');

  const pSep30 = parseDate('30/09/2026');
  assert(pSep30?.yearMonth === '2026-09', '30/09/2026 cai em setembro');
  assert(pSep30?.dateStr === '2026-09-30', '30/09/2026 dateStr === "2026-09-30"');
  assert(pSep30?.day === 30, '30/09/2026 day === 30');

  const pOct2 = parseDate('02/10/2026');
  assert(pOct2?.yearMonth === '2026-10', '02/10/2026 cai em outubro');
  assert(pOct2?.yearMonth !== '2026-02', '02/10/2026 nunca é lido como 10 de fevereiro');
  assert(pOct2?.day === 2, '02/10/2026 day === 2');

  const pJan10 = parseDate('10/01/2026');
  assert(pJan10?.yearMonth === '2026-01', '10/01/2026 é 10 de janeiro');
  assert(pJan10?.dateStr === '2026-01-10', '10/01/2026 dateStr === "2026-01-10"');
  assert(pJan10?.day === 10, '10/01/2026 day === 10');

  // "Hoje" no fuso America/Sao_Paulo e inclusão no mês corrente:
  const refNow = new Date('2026-10-05T09:55:11-07:00');
  const todaySP = getTodaySaoPaulo(refNow);
  assert(todaySP === '2026-10-05', 'Hoje em America/Sao_Paulo formatado como AAAA-MM-DD é 2026-10-05');

  // No mês corrente, uma linha com a data de hoje entra no mês corrente (inclusive hoje)
  const card1TodayConfig = KPI_CARDS.find((c) => c.id === 1)!;
  const rowsHoje: SheetRow[] = [
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 2,
      dateStr: '2026-10-01',
      yearMonth: '2026-10',
      day: 1,
      timestamp: 1,
      rawCells: { 'seguidores totais ganhos (instagram)': 60 },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 3,
      dateStr: '2026-10-05', // Data de hoje!
      yearMonth: '2026-10',
      day: 5,
      timestamp: 2,
      rawCells: { 'seguidores totais ganhos (instagram)': 83 },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 4,
      dateStr: '2026-10-06', // Data futura (amanhã)
      yearMonth: '2026-10',
      day: 6,
      timestamp: 3,
      rawCells: { 'seguidores totais ganhos (instagram)': 500 },
    },
  ];

  const card1Outubro = computeSingleCard(
    card1TodayConfig,
    '2026-10',
    rowsHoje,
    ['seguidores totais ganhos (instagram)'],
    refNow
  );
  // Deve somar 60 (dia 1) + 83 (hoje dia 5) = 143, ignorando o dia 6 futuro
  assert(card1Outubro.value === 143, 'Uma linha com a data de hoje entra no mês corrente (60 + 83 = 143)');
  assert(card1Outubro.rawRowsCount === 2, 'Apenas as 2 linhas até hoje entram (a linha futura de amanhã fica de fora)');

  // Formatação uniforme de data para padrão brasileiro
  assert(formatDateToBr('2026-10-01') === '01/10/2026', 'formatDateToBr 2026-10-01 -> 01/10/2026');
  assert(formatDateToBr('2026-09-30') === '30/09/2026', 'formatDateToBr 2026-09-30 -> 30/09/2026');

  // Testes Card 7 e 8: Acumulado Total (Automações criadas e Tempo economizado)
  const card7Config = KPI_CARDS.find((c) => c.id === 7)!;
  const card8Config = KPI_CARDS.find((c) => c.id === 8)!;

  const rowsAutomacoes: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-08-15',
      yearMonth: '2026-08',
      day: 15,
      timestamp: 1,
      rawCells: {
        'automcoes criadas': 3,
        'acumulo de tempo econimizado': '10h',
      },
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 3,
      dateStr: '2026-09-20',
      yearMonth: '2026-09',
      day: 20,
      timestamp: 2,
      rawCells: {
        'automcoes criadas': 5,
        'acumulo de tempo econimizado': '14h',
      },
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 4,
      dateStr: '2026-10-02',
      yearMonth: '2026-10',
      day: 2,
      timestamp: 3,
      rawCells: {
        'automcoes criadas': 2,
        'acumulo de tempo econimizado': '1h30',
      },
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 5,
      dateStr: '2026-11-01', // Mês posterior a outubro
      yearMonth: '2026-11',
      day: 1,
      timestamp: 4,
      rawCells: {
        'automcoes criadas': 10,
        'acumulo de tempo econimizado': '50h',
      },
    },
  ];

  // 1. Mês fechado (Setembro/2026): indicador global independente do mês (soma todas as linhas = 20 criadas, 75.5h)
  const setCard7 = computeSingleCard(
    card7Config,
    '2026-09',
    rowsAutomacoes,
    ['automcoes criadas', 'acumulo de tempo econimizado'],
    refNow
  );
  const setCard8 = computeSingleCard(
    card8Config,
    '2026-09',
    rowsAutomacoes,
    ['acumulo de tempo econimizado'],
    refNow
  );

  assert(setCard7.value === 20, 'Set/26 Card 7 Acumulado geral global = 3 + 5 + 2 + 10 = 20');
  assert(setCard7.formattedValue === '20', 'Set/26 Card 7 formattedValue = "20"');
  assert(setCard7.automationsData?.createdInMonth === undefined, 'Set/26 Card 7 sem variação mensal');
  assert(setCard7.group === 'acumulado_total', 'Set/26 Card 7 group === "acumulado_total"');
  assert(setCard7.groupLabel === 'Acumulado geral', 'Set/26 Card 7 groupLabel === "Acumulado geral"');

  assert(setCard8.value === 75.5, 'Set/26 Card 8 Acumulado geral global tempo = 10 + 14 + 1.5 + 50 = 75.5h');
  assert(setCard8.formattedValue === '75,5 h', 'Set/26 Card 8 formattedValue = "75,5 h"');
  assert(setCard8.automationsData?.hoursSavedInMonth === undefined, 'Set/26 Card 8 sem variação mensal');

  // 2. Mês corrente (Outubro/2026): mesmo acumulado geral global
  const outCard7 = computeSingleCard(
    card7Config,
    '2026-10',
    rowsAutomacoes,
    ['automcoes criadas', 'acumulo de tempo econimizado'],
    refNow
  );
  const outCard8 = computeSingleCard(
    card8Config,
    '2026-10',
    rowsAutomacoes,
    ['acumulo de tempo econimizado'],
    refNow
  );

  assert(outCard7.value === 20, 'Out/26 Card 7 mantém mesmo acumulado geral global = 20');
  assert(outCard8.value === 75.5, 'Out/26 Card 8 mantém mesmo acumulado geral global = 75.5h');

  // 3. Mês sem entradas próprias (Julho/2026): também exibe o acumulado geral global
  const julCard7 = computeSingleCard(
    card7Config,
    '2026-07',
    rowsAutomacoes,
    ['automcoes criadas', 'acumulo de tempo econimizado'],
    refNow
  );
  assert(julCard7.value === 20, 'Jul/26 Card 7 independente do mês exibe acumulado geral = 20');
  assert(julCard7.formattedValue === '20', 'Jul/26 Card 7 formattedValue === "20"');

  // 12. Testes de Gráficos de Detalhamento: computeDailySeries e computeMonthlyHistoricalSeries
  // A. Diário no mês corrente (Outubro/2026 com refNow = 2026-10-05): realizado termina no dia 5
  const dailyOut = computeDailySeries(outCard7, '2026-10', refNow);
  assert(dailyOut.length === 31, 'Outubro tem 31 dias');
  assert(dailyOut[0].day === 1 && dailyOut[0].realizado !== null, 'Dia 1 tem realizado');
  assert(dailyOut[4].day === 5 && dailyOut[4].realizado !== null, 'Dia 5 (hoje) tem realizado');
  assert(dailyOut[5].day === 6 && dailyOut[5].realizado === null, 'Dia 6 (futuro) realizado é null');
  assert(dailyOut[30].day === 31 && dailyOut[30].realizado === null, 'Dia 31 (futuro) realizado é null');

  // B. Diário em mês fechado (Setembro/2026): realizado vai até o último dia (30)
  const dailySet = computeDailySeries(setCard8, '2026-09', refNow);
  assert(dailySet.length === 30, 'Setembro tem 30 dias');
  assert(dailySet[29].day === 30 && dailySet[29].realizado !== null, 'Mês fechado: último dia tem realizado');

  // C. Histórico mensal: inversão automática se "De" > "Até"
  const historySeries = computeMonthlyHistoricalSeries(
    card1Config,
    '2026-10',
    '2026-08',
    { 'BRANDING E EVENTOS': rowsBranding } as any,
    { 'BRANDING E EVENTOS': ['seguidores totais ganhos (instagram)'] } as any,
    refNow
  );
  assert(historySeries.length === 3, 'Inversão automática gera 3 meses: 2026-08, 2026-09, 2026-10');
  assert(historySeries[0].month === '2026-08', 'Primeiro mês é 2026-08');
  assert(historySeries[2].month === '2026-10', 'Último mês é 2026-10');
  assert(historySeries[2].isCurrentMonth === true, 'Outubro é mês corrente');
  assert(historySeries[2].monthLabel.includes('(parcial)'), 'Outubro rotulado com (parcial)');
  assert(!historySeries[0].monthLabel.includes('(parcial)'), 'Agosto fechado não tem (parcial)');

  // 13. Testes de Formatação e Nomenclatura dos Detalhamentos
  assert(formatDrawerValue(56400, 'currency') === 'R$ 56.400', 'Drawer formata 56400 como R$ 56.400');
  assert(formatDrawerValue(100000, 'currency') === 'R$ 100.000', 'Drawer formata 100000 como R$ 100.000');
  assert(formatDrawerValue(1863, 'integer') === '1.863', 'Drawer formata 1863 como 1.863');
  assert(formatDrawerValue(1000, 'integer') === '1.000', 'Drawer formata 1000 como 1.000');
  assert(formatDrawerValue(0.119, 'percent') === '11,9%', 'Drawer formata 0.119 como 11,9%');

  // Teste de identificação de cards sem meta: 5, 7, 8, 14, 16
  const cardsSemMeta = [5, 7, 8, 14, 16];
  for (const cId of cardsSemMeta) {
    const cardCfg = KPI_CARDS.find((c) => c.id === cId);
    assert(cardCfg !== undefined, `Card ${cId} existe`);
  }

  // 14. Testes de Comparação do Card de Investimento (Card 17)
  const tabRowsInvestComp: SheetRow[] = [
    // Setembro 2026 (mês anterior)
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 1,
      dateStr: '2026-09-05',
      yearMonth: '2026-09',
      day: 5,
      timestamp: new Date('2026-09-05').getTime(),
      rawCells: {
        'valor investido no pd': 10000,
        'valor investido no pp': 5000,
        'valor investido no grupo pd': 7000,
      },
    },
    // Outubro 2026 (mês corrente)
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-10-05',
      yearMonth: '2026-10',
      day: 5,
      timestamp: new Date('2026-10-05').getTime(),
      rawCells: {
        'valor investido no pd': 11200,
        'valor investido no pp': 6000,
        'valor investido no grupo pd': 7700,
      },
    },
  ];

  const dashRes = computeDashboardMonth(
    '2026-10',
    {
      'BRANDING E EVENTOS': [],
      'PERFORMANCE E INBOUND MARKETING': tabRowsInvestComp,
      COMERCIAL: [],
      RELACIONAMENTO: [],
    },
    {
      'BRANDING E EVENTOS': [],
      'PERFORMANCE E INBOUND MARKETING': normHeadersInvest,
      COMERCIAL: [],
      RELACIONAMENTO: [],
    },
    new Date('2026-10-05T12:00:00Z')
  );

  const card17Dash = dashRes[17];
  assert(card17Dash !== undefined, 'Card 17 calculado no dashboard');
  assert(card17Dash.investmentData !== undefined, 'investmentData presente no Card 17');
  assert(card17Dash.investmentData?.totalComparison !== undefined, 'totalComparison preenchido');
  assert(card17Dash.investmentData?.pdComparison !== undefined, 'pdComparison preenchido');
  assert(card17Dash.investmentData?.ppComparison !== undefined, 'ppComparison preenchido');
  assert(card17Dash.investmentData?.grupoPdComparison !== undefined, 'grupoPdComparison preenchido');
  assert(card17Dash.investmentData?.totalComparison?.includes('vs 1–5 set') === true, 'totalComparison inclui período vs 1–5 set');
  assert(card17Dash.investmentData?.pdComparison?.includes('+12%') === true, 'pdComparison calcula +12% corretamente');
  assert(card17Dash.investmentData?.ppComparison?.includes('+20%') === true, 'ppComparison calcula +20% corretamente');
  assert(card17Dash.investmentData?.grupoPdComparison?.includes('+10%') === true, 'grupoPdComparison calcula +10% corretamente');

  // Testes de formatação compacta do Eixo Y (PARTE 1, Item 4)
  assert(formatCompactYAxis(100000, 'currency') === 'R$ 100 mil', '100.000 em moeda formata como R$ 100 mil');
  assert(formatCompactYAxis(50000, 'currency') === 'R$ 50 mil', '50.000 em moeda formata como R$ 50 mil');
  assert(formatCompactYAxis(1200, 'integer') === '1,2 mil', '1.200 em quantidade formata como 1,2 mil');
  assert(formatCompactYAxis(0, 'currency') === 'R$ 0', '0 em moeda formata como R$ 0');
  assert(formatCompactYAxis(0, 'integer') === '0', '0 em quantidade formata como 0');
  assert(formatCompactYAxis(0.5, 'percent') === '50%', '0.5 em percentual formata como 50%');

  // 15. Testes do indicador "Última semana" (apenas cards 1, 2, 4, 9, 13, 15)
  // 15a. Definição de semana completa (segunda a domingo) no fuso America/Sao_Paulo
  const monNov16 = new Date('2026-11-16T12:00:00-03:00');
  const sunNov15 = new Date('2026-11-15T18:00:00-03:00');
  const wedNov18 = new Date('2026-11-18T12:00:00-03:00');
  const monNov02 = new Date('2026-11-02T12:00:00-03:00');
  const tzEdgeStillSun = new Date('2026-11-16T02:30:00Z'); // 23:30 de 15/11 em São Paulo

  const wkMon16 = getLastCompleteWeekRange('2026-11', monNov16);
  assert(
    wkMon16?.weekStartStr === '2026-11-09' && wkMon16?.weekEndStr === '2026-11-15',
    'Segunda 16/11/2026 -> última semana fechada é 09/11 a 15/11'
  );

  const wkSun15 = getLastCompleteWeekRange('2026-11', sunNov15);
  assert(
    wkSun15?.weekStartStr === '2026-11-02' && wkSun15?.weekEndStr === '2026-11-08',
    'Domingo 15/11/2026 (semana em andamento) -> última semana fechada é 02/11 a 08/11'
  );

  const wkTzEdge = getLastCompleteWeekRange('2026-11', tzEdgeStillSun);
  assert(
    wkTzEdge?.weekStartStr === '2026-11-02' && wkTzEdge?.weekEndStr === '2026-11-08',
    'Fuso America/Sao_Paulo: 02:30 UTC de 16/11 ainda é domingo 15/11 em SP'
  );

  const wkWed18 = getLastCompleteWeekRange('2026-11', wedNov18);
  assert(
    wkWed18?.weekStartStr === '2026-11-09' && wkWed18?.weekEndStr === '2026-11-15',
    'Quarta 18/11/2026 -> última semana fechada continua 09/11 a 15/11'
  );

  const wkCrossMonth = getLastCompleteWeekRange('2026-11', monNov02);
  assert(
    wkCrossMonth?.weekStartStr === '2026-10-26' && wkCrossMonth?.weekEndStr === '2026-11-01',
    'Segunda 02/11/2026 -> semana cruzando meses 26/10 a 01/11'
  );

  const wkPastOct = getLastCompleteWeekRange('2026-10', monNov16);
  assert(
    wkPastOct?.weekStartStr === '2026-10-19' && wkPastOct?.weekEndStr === '2026-10-25',
    'Mês passado fechado (out/2026) -> última semana que termina dentro de out/26 é 19/10 a 25/10'
  );

  const wkFutureDec = getLastCompleteWeekRange('2026-12', monNov16);
  assert(wkFutureDec === null, 'Mês futuro (dez/2026) não possui semana fechada');

  // 15b. Cálculo semanal nos 6 cards habilitados + isolamento dos demais 12 cards
  const brandingWeeklyRows: SheetRow[] = [
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 2,
      dateStr: '2026-10-28',
      yearMonth: '2026-10',
      day: 28,
      timestamp: 1,
      rawCells: {
        'seguidores totais ganhos (instagram)': 100,
        'engajamento total (instagram)': 1000,
        'taxa de engajamento (instagram)': 0.04,
      },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 3,
      dateStr: '2026-11-01',
      yearMonth: '2026-11',
      day: 1,
      timestamp: 2,
      rawCells: {
        'seguidores totais ganhos (instagram)': 50,
        'engajamento total (instagram)': 500,
        'taxa de engajamento (instagram)': 0.042,
      },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 4,
      dateStr: '2026-11-09',
      yearMonth: '2026-11',
      day: 9,
      timestamp: 3,
      rawCells: {
        'seguidores totais ganhos (instagram)': 120,
        'engajamento total (instagram)': 2500,
        'taxa de engajamento (instagram)': 0.045,
      },
    },
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 5,
      dateStr: '2026-11-13',
      yearMonth: '2026-11',
      day: 13,
      timestamp: 4,
      rawCells: {
        'seguidores totais ganhos (instagram)': 80,
        'engajamento total (instagram)': 1500,
        'taxa de engajamento (instagram)': 0.048,
      },
    },
    // Semana em andamento (16/11): não pode entrar na última semana fechada!
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 6,
      dateStr: '2026-11-16',
      yearMonth: '2026-11',
      day: 16,
      timestamp: 5,
      rawCells: {
        'seguidores totais ganhos (instagram)': 999,
        'engajamento total (instagram)': 9999,
        'taxa de engajamento (instagram)': 0.05,
      },
    },
  ];

  const perfWeeklyRows: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-11-10',
      yearMonth: '2026-11',
      day: 10,
      timestamp: 1,
      rawCells: {
        'acesso ao site': 3000,
        'quantidade de leads': 15,
        'leads qualificados': 0.75,
        seo: 15,
        cac: 1100,
        'porcetagem de visitas organicas': 0.2,
        'porcetagem de visitas pagas': 0.8,
        'valor investido no pd': 5000,
        'valor investido no pp': 2000,
        'valor investido no grupo pd': 1000,
      },
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 3,
      dateStr: '2026-11-13',
      yearMonth: '2026-11',
      day: 13,
      timestamp: 2,
      rawCells: {
        'acesso ao site': 2200,
        'quantidade de leads': 20,
        'leads qualificados': 0.78,
        seo: 16,
        cac: 1050,
        'porcetagem de visitas organicas': 0.25,
        'porcetagem de visitas pagas': 0.75,
        'valor investido no pd': 4000,
        'valor investido no pp': 1000,
        'valor investido no grupo pd': 500,
      },
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 4,
      dateStr: '2026-11-16',
      yearMonth: '2026-11',
      day: 16,
      timestamp: 3,
      rawCells: {
        'acesso ao site': 7000,
        'quantidade de leads': 9,
      },
    },
  ];

  const comWeeklyRows: SheetRow[] = [
    {
      tab: 'COMERCIAL',
      rowIndex: 2,
      dateStr: '2026-11-11',
      yearMonth: '2026-11',
      day: 11,
      timestamp: 1,
      rawCells: { 'numero de reunioes': 4, 'leads extra digital': 2, pd: 2, pp: 2 },
    },
    {
      tab: 'COMERCIAL',
      rowIndex: 3,
      dateStr: '2026-11-13',
      yearMonth: '2026-11',
      day: 13,
      timestamp: 2,
      rawCells: { 'numero de reunioes': 5, 'leads extra digital': 1, pd: 3, pp: 2 },
    },
  ];

  const relWeeklyRows: SheetRow[] = [
    {
      tab: 'RELACIONAMENTO',
      rowIndex: 2,
      dateStr: '2026-11-11',
      yearMonth: '2026-11',
      day: 11,
      timestamp: 1,
      rawCells: { 'cards enviados': 3, pd: 1, pp: 2 },
    },
    {
      tab: 'RELACIONAMENTO',
      rowIndex: 3,
      dateStr: '2026-11-16',
      yearMonth: '2026-11',
      day: 16,
      timestamp: 2,
      rawCells: { 'cards enviados': 4, pd: 2, pp: 2 },
    },
  ];

  const weeklyDash = computeDashboardMonth(
    '2026-11',
    {
      'BRANDING E EVENTOS': brandingWeeklyRows,
      'PERFORMANCE E INBOUND MARKETING': perfWeeklyRows,
      COMERCIAL: comWeeklyRows,
      RELACIONAMENTO: relWeeklyRows,
    },
    {
      'BRANDING E EVENTOS': [
        'data de registro (branding)',
        'seguidores totais ganhos (instagram)',
        'engajamento total (instagram)',
        'taxa de engajamento (instagram)',
      ],
      'PERFORMANCE E INBOUND MARKETING': [
        'data de registro (performance)',
        'acesso ao site',
        'quantidade de leads',
        'leads qualificados',
        'seo',
        'cac',
        'porcetagem de visitas organicas',
        'porcetagem de visitas pagas',
        'valor investido no pd',
        'valor investido no pp',
        'valor investido no grupo pd',
      ],
      COMERCIAL: ['data de registro (comercial)', 'numero de reunioes', 'leads extra digital', 'pd', 'pp'],
      RELACIONAMENTO: ['data de registro (relacionamento)', 'cards enviados', 'pd', 'pp'],
    },
    monNov16
  );

  assert(weeklyDash[1].weeklyIndicator?.value === 200, 'Card 1 última semana = 120 + 80 = 200 (ignora semana em andamento 16/11)');
  assert(weeklyDash[1].weeklyIndicator?.formattedValue === '+200', 'Card 1 formata como +200');
  assert(weeklyDash[1].weeklyIndicator?.isPositive === true, 'Card 1 positivo verde');
  assert(weeklyDash[2].weeklyIndicator?.value === 4000, 'Card 2 última semana = 2500 + 1500 = 4000');
  assert(weeklyDash[2].weeklyIndicator?.formattedValue === '+4.000', 'Card 2 formata como +4.000');
  assert(weeklyDash[4].weeklyIndicator?.value === 5200, 'Card 4 última semana = 3000 + 2200 = 5200');
  assert(weeklyDash[4].weeklyIndicator?.formattedValue === '+5.200', 'Card 4 formata como +5.200');
  assert(weeklyDash[9].weeklyIndicator?.value === 35, 'Card 9 última semana = 15 + 20 = 35');
  assert(weeklyDash[13].weeklyIndicator?.value === 9, 'Card 13 última semana = 4 + 5 = 9');
  assert(weeklyDash[15].weeklyIndicator?.value === 3, 'Card 15 última semana = 3 (ignora dia 16/11)');

  // Apenas os 6 cards autorizados devem ter weeklyIndicator
  for (const cfg of KPI_CARDS) {
    if (WEEKLY_INDICATOR_CARD_IDS.has(cfg.id)) {
      assert(weeklyDash[cfg.id].weeklyIndicator !== undefined, `Card ${cfg.id} (${cfg.title}) possui weeklyIndicator`);
    } else {
      assert(weeklyDash[cfg.id].weeklyIndicator === undefined, `Card ${cfg.id} (${cfg.title}) NÃO possui weeklyIndicator`);
    }
  }

  // 15c. Semana cruzando meses (02/11/2026): usa linhas de outubro e novembro sem alterar total mensal de novembro
  const crossMonthCard1 = computeSingleCard(
    card1Config,
    '2026-11',
    brandingWeeklyRows,
    ['seguidores totais ganhos (instagram)'],
    monNov02
  );
  assert(crossMonthCard1.value === 50, 'Total mensal de novembro até 02/11 continua apenas 50 (não inclui outubro)');
  assert(
    crossMonthCard1.weeklyIndicator?.value === 150,
    'Semana cruzada 26/10–01/11 soma 100 (out) + 50 (nov) = 150'
  );

  // 15d. Valor semanal negativo (queda de seguidores) e "Sem dados"
  const negativeWeeklyRows: SheetRow[] = [
    {
      tab: 'BRANDING E EVENTOS',
      rowIndex: 2,
      dateStr: '2026-11-10',
      yearMonth: '2026-11',
      day: 10,
      timestamp: 1,
      rawCells: { 'seguidores totais ganhos (instagram)': -35 },
    },
  ];
  const negCard1 = computeSingleCard(
    card1Config,
    '2026-11',
    negativeWeeklyRows,
    ['seguidores totais ganhos (instagram)'],
    monNov16
  );
  assert(negCard1.weeklyIndicator?.value === -35, 'Valor semanal negativo calculado = -35');
  assert(negCard1.weeklyIndicator?.formattedValue === '-35', 'Valor semanal negativo formatado = -35');
  assert(negCard1.weeklyIndicator?.isNegative === true, 'Flag isNegative = true (vermelho)');

  const noDataCard15 = computeSingleCard(
    KPI_CARDS.find((c) => c.id === 15)!,
    '2026-10',
    relWeeklyRows,
    ['cards enviados'],
    monNov16
  );
  assert(noDataCard15.weeklyIndicator?.hasData === false, 'Sem registros na última semana -> hasData = false');
  assert(noDataCard15.weeklyIndicator?.formattedValue === 'Sem dados', 'Sem registros na última semana exibe "Sem dados"');

  // 16. Testes da aba HISTÓRICO KPIs 2026: Automações (B16, B17) e Visitas por origem (meses fechados I, J, K, L)
  assert(parseHistoricoMonthCell('Janeiro') === '2026-01', 'parseHistoricoMonthCell("Janeiro") -> 2026-01');
  assert(parseHistoricoMonthCell('março/2026') === '2026-03', 'parseHistoricoMonthCell("março/2026") -> 2026-03');
  assert(parseHistoricoMonthCell('01/10/2026') === '2026-10', 'parseHistoricoMonthCell("01/10/2026") -> 2026-10');
  assert(parseHistoricoMonthCell('out/26') === '2026-10', 'parseHistoricoMonthCell("out/26") -> 2026-10');

  const mockHistoricoGrid: any[][] = Array.from({ length: 18 }, () => []);
  mockHistoricoGrid[0] = ['Mês', 'KPI', '', '', '', '', '', '', 'Orgânico', '% Orgânico', 'Pago', '% Pago'];
  // Janeiro fechado: I=1650, J=26% (0.26), K=4650, L=73% (0.73) -> 26% + 73% = 99% (sem normalização!)
  mockHistoricoGrid[1] = ['Janeiro', '', '', '', '', '', '', '', 1650, 0.26, 4650, 0.73];
  // Outubro fechado: I=4299, J=11,4%, K=33415, L=88,6%
  mockHistoricoGrid[2] = ['Outubro', '', '', '', '', '', '', '', 4299, '11,4%', 33415, '88,6%'];
  // B16 e B17: Automações criadas (9) e Horas economizadas (24,5 h)
  mockHistoricoGrid[15] = ['Automações criadas', 9];
  mockHistoricoGrid[16] = ['Horas economizadas', '24,5 h'];

  const parsedHist = parseHistoricoKpi2026(mockHistoricoGrid, "'HISTÓRICO KPIs 2026'!A1:L18");
  assert(parsedHist.automacoesCriadas === 9, 'HISTÓRICO B16 = 9');
  assert(parsedHist.horasEconomizadas === 24.5, 'HISTÓRICO B17 = 24.5');
  assert(parsedHist.visitasPorMes['2026-01']?.organicCount === 1650, 'HISTÓRICO Jan Orgânico qtd = 1650');
  assert(parsedHist.visitasPorMes['2026-01']?.organicPercent === 26, 'HISTÓRICO Jan Orgânico % = 26 (sem normalização)');
  assert(parsedHist.visitasPorMes['2026-01']?.paidCount === 4650, 'HISTÓRICO Jan Pago qtd = 4650');
  assert(parsedHist.visitasPorMes['2026-01']?.paidPercent === 73, 'HISTÓRICO Jan Pago % = 73 (sem normalização)');

  const novRef = new Date('2026-11-26T12:00:00-03:00');
  // Automações em Janeiro e Novembro devem ambas exibir 9 e 24,5 h sem comparação mensal
  const dashJanHist = computeDashboardMonth(
    '2026-01',
    {
      'BRANDING E EVENTOS': [],
      'PERFORMANCE E INBOUND MARKETING': perfWeeklyRows,
      COMERCIAL: [],
      RELACIONAMENTO: [],
    },
    {
      'BRANDING E EVENTOS': [],
      'PERFORMANCE E INBOUND MARKETING': [
        'data de registro (performance)',
        'acesso ao site',
        'porcetagem de visitas organicas',
        'porcetagem de visitas pagas',
      ],
      COMERCIAL: [],
      RELACIONAMENTO: [],
    },
    novRef,
    undefined,
    parsedHist
  );

  assert(dashJanHist[7].value === 9, 'Jan/26 Card 7 exibe B16 global = 9');
  assert(dashJanHist[8].value === 24.5, 'Jan/26 Card 8 exibe B17 global = 24.5');
  assert(dashJanHist[8].formattedValue === '24,5 h', 'Jan/26 Card 8 formata 24,5 h');
  assert(dashJanHist[7].comparisonVsPrevMonth === undefined, 'Card 7 sem variação mensal');
  assert(dashJanHist[8].comparisonVsPrevMonth === undefined, 'Card 8 sem variação mensal');
  assert(dashJanHist[7].automationsData?.createdComparison === undefined, 'Card 7 createdComparison undefined');
  assert(dashJanHist[7].automationsData?.timeComparison === undefined, 'Card 7 timeComparison undefined');

  // Card 5 em mês fechado (Janeiro) usa Col I, J, K, L sem recalcular com Acesso ao site nem normalizar %
  const janOrgBar = dashJanHist[5].bars?.find((b) => b.id === 'organic');
  const janPaidBar = dashJanHist[5].bars?.find((b) => b.id === 'paid');
  assert(janOrgBar?.value === 1650, 'Card 5 mês fechado usa Col I (1650) sem recalcular');
  assert(janOrgBar?.percentage === 26, 'Card 5 mês fechado preserva Col J (26%) sem normalização');
  assert(janPaidBar?.value === 4650, 'Card 5 mês fechado usa Col K (4650) sem recalcular');
  assert(janPaidBar?.percentage === 73, 'Card 5 mês fechado preserva Col L (73%) sem normalização');

  // Card 5 no mês em andamento (Novembro) mantém atualização dinâmica atual (não usa HISTÓRICO)
  const mockHistComNov: any[][] = [...mockHistoricoGrid];
  mockHistComNov[3] = ['Novembro', '', '', '', '', '', '', '', 111, '10%', 222, '20%'];
  const parsedHistComNov = parseHistoricoKpi2026(mockHistComNov, "'HISTÓRICO KPIs 2026'!A1:L18");
  const card5NovDinamico = computeSingleCard(
    card5Config,
    '2026-11',
    perfWeeklyRows,
    ['acesso ao site', 'porcetagem de visitas organicas', 'porcetagem de visitas pagas'],
    novRef,
    undefined,
    parsedHistComNov
  );
  // perfWeeklyRows em nov/26: acesso ao site = 3000 + 2200 + 7000 = 12200; último pago = 0.75 -> 9150 pago, 3050 orgânico
  assert(card5NovDinamico.value === 12200, 'Card 5 no mês em andamento (nov/26) mantém soma dinâmica 12200');
  assert(card5NovDinamico.bars?.find((b) => b.id === 'paid')?.value === 9150, 'Card 5 nov/26 dinâmico calcula Pago = 9150');
  assert(card5NovDinamico.bars?.find((b) => b.id === 'organic')?.value === 3050, 'Card 5 nov/26 dinâmico calcula Orgânico = 3050');

  // 17. Testes dos novos módulos (Executivo + Eficiência Estratégica + DASH tabs + Cache strip)
  const rawSampleRanges: RawValueRange[] = [
    {
      range: "'DASH GESTÃO MENSAL'!A1:Z3",
      values: [
        [
          'Competência',
          'Corte dos MQLs/cards',
          'Status',
          'MQLs operacionais',
          'Cards enviados',
          'Cards PD',
          'Cards PP',
          'Captura operacional (R$)',
          'CAC calculado (R$)',
          'CAC registrado (R$)',
          'Conversão MQL → Card (razão)',
          'MQLs pagos CRM',
          'MQLs orgânicos CRM (regra)',
          'MQLs sem fonte incluídos no orgânico',
          'Total MQLs CRM (origem)',
          'Share of Search PD',
          'Horas economizadas',
          'Corte captura',
          'Corte CRM origem/tempo',
        ],
        [
          '2026-10',
          '31/10/2026',
          'Fechado',
          150,
          20,
          14,
          6,
          '22000,00',
          '1100,00',
          '1100,00',
          '0,1333',
          90,
          60,
          10,
          150,
          '8,5%',
          '', // vazio proposital: nunca herdar 24,5 h
          '31/10/2026',
          '31/10/2026',
        ],
        [
          '2026-11',
          '29/11/2026',
          'Parcial',
          120,
          15,
          10,
          5,
          '18000,00',
          '1200,00',
          '1200,00',
          '0,125',
          70,
          50,
          5,
          120,
          '9,1%',
          '12,5 h',
          '29/11/2026',
          '29/11/2026',
        ],
      ],
    },
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:Z3",
      values: [
        [
          'Competência',
          'Corte V6',
          'Status',
          'Leads RD Marketing',
          'MQL oficial V6',
          'Reuniões total V6',
          'Reuniões PD V6',
          'Reuniões PP V6',
          'Cards total V6',
          'Cards PD V6',
          'Cards PP V6',
          'Captura operacional V6 (R$)',
          'CAC registrado V6 (R$)',
          'Investimento KPI V6 (R$)',
          'Captura 4 semanas (R$)',
          'Cards 4 semanas',
          'CAC móvel 4 semanas (R$)',
          'Início janela CAC',
          'Fim janela CAC',
          'Fonte CAC móvel',
        ],
        [
          '2026-10',
          '31/10/2026',
          'Fechado',
          400,
          150,
          50,
          35,
          15,
          20,
          14,
          6,
          '22000',
          '1100',
          '48000',
          '22000',
          20,
          '1100',
          '04/10/2026',
          '31/10/2026',
          'KPI 4 semanas',
        ],
        [
          '2026-11',
          '29/11/2026',
          'Parcial',
          320,
          120,
          40,
          28,
          12,
          15,
          10,
          5,
          '18000',
          '1200',
          '36000',
          '18000',
          15,
          '1200',
          '02/11/2026',
          '29/11/2026',
          'KPI 4 semanas',
        ],
      ],
    },
    {
      range: "'DASH EXECUTIVO SEMANAL'!A1:M3",
      values: [
        [
          'Semana início',
          'Semana fim calendário',
          'Corte disponível',
          'Comercial completo',
          'Carga acumulada inicial',
          'MQL operacional',
          'Reuniões total',
          'Reuniões PD',
          'Reuniões PP',
          'Cards total',
          'Cards PD',
          'Cards PP',
          'Captura KPI (R$)',
        ],
        ['2026-11-16', '2026-11-22', '2026-11-22', 'Sim', 'Não', 32, 12, 8, 4, 5, 3, 2, '5500'],
        ['2026-11-23', '2026-11-29', '2026-11-29', 'Sim', 'Não', 38, 14, 10, 4, 6, 4, 2, '6600'],
      ],
    },
    {
      range: "'DASH EXECUTIVO LPS'!A1:H3",
      values: [
        ['Competência', 'Landing page', 'Unidade', 'Leads únicos', 'Leads com card', 'MQL', 'Visitas RD', 'Conversões RD'],
        ['2026-11', 'Paralisia Cerebral', 'PD', 110, 12, 85, 950, 95],
        ['2026-11', 'Próximos Passos', 'PP', 45, 5, 35, 420, 40],
      ],
    },
    {
      range: "'DASH TEMPOS COMERCIAIS'!A1:D7",
      values: [
        ['Competência fechamento SDR', 'Sequência no mês', 'Duração (dias)', 'Corte'],
        ['2026-10', 1, 2, '2026-10-31'],
        ['2026-10', 2, 4, '2026-10-31'],
        ['2026-10', 3, 10, '2026-10-31'],
        ['2026-11', 1, 6, '2026-11-29'],
        ['2026-11', 2, 8, '2026-11-29'],
        ['2026-11', 3, 20, '2026-11-29'],
      ],
    },
    {
      range: "'DASH META PP'!A1:J5",
      values: [
        ['Competência', 'Início do relatório', 'Fim do relatório', 'Nível', 'Unidade', 'Nome', 'Status', 'Investimento (R$)', 'Resultados', 'Tipo de resultado'],
        ['2026-11', '2026-11-01', '2026-11-22', 'Anúncio', 'PP', 'Ad Duplicado Antigo', 'ACTIVE', '100', '2', 'Lead'],
        ['2026-11', '2026-11-01', '2026-11-29', 'Anúncio', 'PP', 'Ad Atual A', 'ACTIVE', '250', '5', 'Lead'],
        ['2026-11', '2026-11-01', '2026-11-29', 'Campanha', 'PP', 'Campanha Atual PP', 'ACTIVE', '450', '9', 'Lead'],
      ],
    },
    {
      range: "'DASH FONTES E REGRAS'!A1:G3",
      values: [
        ['Categoria', 'Chave', 'Competência ou corte', 'Escopo', 'Valor numérico', 'Valor textual / unidade', 'Fonte'],
        ['Meta', 'budget', '2026', 'Grupo', 100000, '', 'Metas KPI'],
        ['Fonte', 'CRM RD', '2026-11-29', 'Comercial', '', 'https://crm.exemplo.com', 'RD CRM'],
      ],
    },
    {
      range: "'DASH AQUISIÇÃO CLÍNICA'!A1:G2",
      values: [
        ['Data início clínico PD', 'Competência', 'N vinculados ADV', 'Soma dias ADV → início', 'N vinculados documentação', 'Soma dias doc → início', 'Corte clínico'],
        ['2026-11-20', '2026-11', 4, 100, 3, 60, '2026-11-29'],
      ],
    },
    {
      range: "'DASH BASE DIÁRIA'!A1:J5",
      values: [
        ['Chave', 'Competência', 'Indicador', 'Unidade', 'Detalhe', 'Tipo de registro', 'Valor', 'Início do período', 'Fim do período', 'Fonte'],
        ['c1', '2026-11', 'investimento_campanha_plataforma', 'PD', 'Meta Ads / Campanha Liminar', 'ACUM_MES', '12500', '', '', 'Meta Ads'],
        ['c2', '2026-11', 'conversoes_campanha_plataforma', 'PD', 'Meta Ads / Campanha Liminar', 'ACUM_MES', '42', '', '', 'Meta Ads'],
        ['w1', '2026-11', 'captura_kpi', 'PD', '', 'DIF_INTERVALO', '4200', '2026-11-16', '2026-11-22', 'KPI'],
        ['w2', '2026-11', 'investimento_kpi', 'Grupo', '', 'DIF_INTERVALO', '8100', '2026-11-16', '2026-11-22', 'KPI'],
      ],
    },
  ];

  // 17a. stripLargeTabsForStorage remove DASH BASE DIÁRIA mantendo demais abas
  const strippedRanges = stripLargeTabsForStorage(rawSampleRanges);
  assert(
    strippedRanges.length === rawSampleRanges.length - 1 &&
      strippedRanges.every((r) => !normalizeHeader(r.range).includes('dash base diaria')),
    'stripLargeTabsForStorage remove apenas DASH BASE DIÁRIA antes de persistir no localStorage'
  );

  // 17b. parseAllComplementaryTabs lê abas por cabeçalho normalizado e deduplica DASH META PP
  const parsedTabs = parseAllComplementaryTabs(rawSampleRanges);
  assert(parsedTabs.hasComplementaryTabs === true, 'parseAllComplementaryTabs identifica abas complementares');
  assert(parsedTabs.hasBaseDiaria === true, 'parseAllComplementaryTabs identifica DASH BASE DIÁRIA');
  assert(parsedTabs.gestaoMensal.length === 2, 'DASH GESTÃO MENSAL parseada (2 meses)');
  assert(parsedTabs.execMensal.length === 2, 'DASH EXECUTIVO MENSAL parseada (2 meses)');
  assert(parsedTabs.execSemanal.length === 2, 'DASH EXECUTIVO SEMANAL parseada (2 semanas)');
  assert(parsedTabs.temposComerciais.length === 6, 'DASH TEMPOS COMERCIAIS parseada (6 amostras individuais)');
  assert(
    parsedTabs.metaPpLatest.anuncios.length === 1 &&
      parsedTabs.metaPpLatest.anuncios[0].nome === 'Ad Atual A',
    'DASH META PP deduplica por maior Fim do relatório (mantém apenas Ad Atual A de 29/11)'
  );
  assert(parsedTabs.metaPpLatest.campanhas.length === 1, 'DASH META PP separa nível Campanha');

  // 17c. buildExecDataset computa investOfficial, rolling4, lps, campaignsByMonth e seletores
  const perfRowsForNewDash: SheetRow[] = [
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 2,
      dateStr: '2026-11-10',
      yearMonth: '2026-11',
      day: 10,
      timestamp: 1,
      rawCells: {
        'valor investido no pd': 10000,
        'valor investido no pp': 4000,
        'valor investido de investimento geral sem captura - pd': 6000,
        'valor investido de investimento geral sem captura - pp': 2000,
        'valor investido no grupo pd': 1500,
      },
    },
    {
      tab: 'PERFORMANCE E INBOUND MARKETING',
      rowIndex: 3,
      dateStr: '2026-11-20',
      yearMonth: '2026-11',
      day: 20,
      timestamp: 2,
      rawCells: {
        'valor investido no pd': 8000,
        'valor investido no pp': 3000,
        'valor investido de investimento geral sem captura - pd': 2000,
        'valor investido de investimento geral sem captura - pp': 1000,
        'valor investido no grupo pd': 500,
      },
    },
  ];
  const perfHeadersForNewDash = [
    'data de registro (performance)',
    'valor investido no pd',
    'valor investido no pp',
    'valor investido de investimento geral sem captura - pd',
    'valor investido de investimento geral sem captura - pp',
    'valor investido no grupo pd',
  ];

  const execDs = buildExecDataset(
    parsedTabs,
    { 'PERFORMANCE E INBOUND MARKETING': perfRowsForNewDash },
    { 'PERFORMANCE E INBOUND MARKETING': perfHeadersForNewDash }
  );
  const execNov = execDs.months.find((m) => m.month === '2026-11')!;
  assert(execNov !== undefined && execNov.isPartial === true, 'buildExecDataset marca 2026-11 parcial corretamente');
  assert(execNov.investOfficial?.PD === 26000, 'buildExecDataset investOfficial PD = 10k+6k+8k+2k = 26.000');
  assert(execNov.investOfficial?.PP === 10000, 'buildExecDataset investOfficial PP = 4k+2k+3k+1k = 10.000');
  assert(execNov.investOfficial?.groupExcluded === 2000, 'buildExecDataset investOfficial groupExcluded = 2.000');
  assert(execNov.rolling4?.cac === 1200, 'buildExecDataset rolling4 CAC móvel = 1200');
  assert((execDs.campaignsByMonth['2026-11'] || []).length === 1, 'buildExecDataset extrai campaignsByMonth da BASE DIÁRIA');
  assert(execDs.lps.find((l) => l.name === 'Paralisia Cerebral')?.annual[0] === 110, 'buildExecDataset agrega LPs');
  const selExecMonths = getExecSelectedMonths(execDs, 'ytd', '2026-11', '2026-10', '2026-11');
  assert(selExecMonths.length === 2, 'getExecSelectedMonths YTD retorna 2 meses');
  const refWk = getExecReferenceWeek(execDs, 'month', '2026-11-23', [execNov]);
  assert(refWk?.week === '2026-11-23', 'getExecReferenceWeek seleciona última semana completa de nov');

  // 17d. buildEffDataset + aggregateEffMonths + resolveLastCompleteWeekInMonth
  const wkResolved = resolveLastCompleteWeekInMonth('2026-11', '2026-11-29', '2026-11-30');
  assert(
    wkResolved.start === '2026-11-23' && wkResolved.end === '2026-11-29',
    'resolveLastCompleteWeekInMonth retorna seg-dom 23/11 a 29/11'
  );

  const effDs = buildEffDataset(
    parsedTabs,
    { 'PERFORMANCE E INBOUND MARKETING': perfRowsForNewDash },
    { 'PERFORMANCE E INBOUND MARKETING': perfHeadersForNewDash }
  );
  const effOct = effDs.months.find((m) => m.month === '2026-10')!;
  const effNov = effDs.months.find((m) => m.month === '2026-11')!;
  assert(effOct.hours === null, 'Eficiência: mês sem coleta mensal (2026-10) mantém hours === null (nunca usa 24,5 h global)');
  assert(effNov.hours === 12.5, 'Eficiência: mês com coleta mensal confirmada (2026-11) lê 12,5 h');
  assert(effNov.dailyCurve.length === 30, 'Eficiência: dailyCurve gerada dinamicamente para os 30 dias de novembro');
  assert(
    effNov.dailyCurve[9].dailyGroupSpend === 22000 && effNov.dailyCurve[19].cumGroupSpend === 36000,
    'Eficiência: dailyCurve acumula corretamente dias 10 e 20 (22k -> 36k)'
  );

  // Mediana pooled entre Outubro [2, 4, 10] e Novembro [6, 8, 20] -> ordenado [2, 4, 6, 8, 10, 20] -> mediana = (6+8)/2 = 7
  const aggBoth = aggregateEffMonths([effOct, effNov]);
  assert(aggBoth.time.n === 6, 'aggregateEffMonths faz pooling de n = 6 durações individuais');
  assert(aggBoth.time.median === 7, 'aggregateEffMonths calcula mediana real pooled = 7 dias');
  assert(aggBoth.hours === null, 'aggregateEffMonths mantém hours === null se algum mês do intervalo não tem coleta confirmada');

  // 17e. Cabeçalhos reais da planilha ao vivo para DASH EXECUTIVO LPS (com SEM MÊS nulo) e DASH META PP (out vs nov)
  const liveHeaderRanges: RawValueRange[] = [
    ...rawSampleRanges.filter(
      (r) => !normalizeHeader(r.range).includes('dash executivo lps') && !normalizeHeader(r.range).includes('dash meta pp')
    ),
    {
      range: "'DASH EXECUTIVO LPS'!A1:L5",
      values: [
        [
          'Competência da conversão',
          'LP',
          'Unidade',
          'Leads únicos',
          'Com card CRM',
          'MQLs',
          'Lead → MQL (razão)',
          'Sessões GA4',
          'Visitas RD',
          'Eventos conversão RD',
          'Corte V6',
        ],
        ['2026-11', 'Paralisia Cerebral', 'PD', 120, 20, 14, '11,67%', 30000, 31000, 150, '2026-11-30'],
        ['2026-11', 'Próximos Passos', 'PP', 61, 14, 10, '16,39%', 17920, 17917, 68, '2026-11-30'],
        ['SEM MÊS', 'Paralisia Cerebral', 'PD', 4, 0, 0, '0%', '', '', '', '2026-11-30'],
      ],
    },
    {
      range: "'DASH META PP'!A1:L6",
      values: [
        [
          'Competência',
          'Início do relatório',
          'Fim do relatório',
          'Conta',
          'Nível',
          'Campanha ou anúncio',
          'Classificação',
          'Veiculação',
          'Valor gasto (R$)',
          'Resultados',
          'Indicador de resultados',
          'Alcance (não somar)',
        ],
        ['2026-10', '2026-10-01', '2026-10-31', 'PP', 'Anúncio', 'PP Out 1', 'Form', 'ACTIVE', '300', '4', 'Lead', '1200'],
        ['2026-11', '2026-11-01', '2026-11-27', 'PP', 'Anúncio', 'PP Nov Antigo', 'Form', 'ACTIVE', '150', '2', 'Lead', '800'],
        ['2026-11', '2026-11-01', '2026-11-30', 'PP', 'Anúncio', 'PP Nov 1', 'Form', 'ACTIVE', '500', '8', 'Lead', '2400'],
        ['2026-11', '2026-11-01', '2026-11-30', 'PP', 'Anúncio', 'PP Nov 2', 'Form', 'ACTIVE', '250', '3', 'Lead', '1100'],
        ['2026-11', '2026-11-01', '2026-11-30', 'PD', 'Anúncio', 'PD Ignorar', 'Form', 'ACTIVE', '100', '1', 'Lead', '400'],
      ],
    },
  ];
  const liveTabs = parseAllComplementaryTabs(liveHeaderRanges);
  const novLpRows = liveTabs.execLps.filter((r) => r.competencia === '2026-11');
  const semMesLpRow = liveTabs.execLps.find((r) => r.competencia === 'SEM MÊS');
  assert(
    novLpRows.reduce((a, r) => a + (r.leadsUnicos ?? 0), 0) === 181 &&
      novLpRows.reduce((a, r) => a + (r.leadsComCard ?? 0), 0) === 34 &&
      novLpRows.reduce((a, r) => a + (r.mql ?? 0), 0) === 24 &&
      novLpRows.reduce((a, r) => a + (r.visitasRd ?? 0), 0) === 48917 &&
      novLpRows.reduce((a, r) => a + (r.conversoesRd ?? 0), 0) === 218,
    'DASH EXECUTIVO LPS lê cabeçalhos reais da planilha ao vivo (181 leads, 34 CRM, 24 MQL, 48.917 visitas, 218 conv)'
  );
  assert(
    semMesLpRow !== undefined && semMesLpRow.visitasRd === null && semMesLpRow.conversoesRd === null,
    'DASH EXECUTIVO LPS preserva null em células vazias (SEM MÊS nunca vira 0)'
  );

  const metaNov = getMetaPpAdsForCompetence(liveTabs.metaPpLatest.anuncios, '2026-11');
  const metaOct = getMetaPpAdsForCompetence(liveTabs.metaPpLatest.anuncios, '2026-10');
  assert(
    metaNov.length === 2 && metaNov.every((a) => a.competencia === '2026-11' && a.unidade === 'PP' && a.fimRelatorio === '2026-11-30'),
    'getMetaPpAdsForCompetence mantém apenas Conta=PP, Nível=Anúncio, competência=2026-11 e maior Fim do relatório (2026-11-30)'
  );
  assert(metaOct.length === 1 && metaOct[0].nome === 'PP Out 1', 'getMetaPpAdsForCompetence isola outubro (1 registro) sem misturar com novembro');

  const execLiveDs = buildExecDataset(
    liveTabs,
    { 'PERFORMANCE E INBOUND MARKETING': perfRowsForNewDash },
    { 'PERFORMANCE E INBOUND MARKETING': perfHeadersForNewDash }
  );
  const execLiveNov = execLiveDs.months.find((m) => m.month === '2026-11')!;
  const execLiveLpTot = getExecLpPeriodTotals(execLiveDs, [execLiveNov], 'all', false);
  assert(
    execLiveLpTot[0] === 181 && execLiveLpTot[1] === 34 && execLiveLpTot[2] === 24,
    'buildExecDataset + getExecLpPeriodTotals computa 181 leads / 34 CRM / 24 MQL em nov/26'
  );
  assert(
    getExecPpAds(execLiveDs, '2026-11').length === 2 && getExecPpAds(execLiveDs, '2026-10').length === 1,
    'getExecPpAds retorna registros separados por mês sem misturar outubro e novembro'
  );

  // 18. DASH GA4 PÁGINAS, Catálogo de URLs, Regras de não aditividade, Recrutamento e Fallback
  assert(parseDurationSecondsCell('2m 15s') === 135, 'parseDurationSecondsCell "2m 15s" -> 135s');
  assert(parseDurationSecondsCell('01:05') === 65, 'parseDurationSecondsCell "01:05" -> 65s');
  assert(fmtDurationMmSs(135) === '2m 15s', 'fmtDurationMmSs(135) -> "2m 15s"');
  assert(fmtDurationMmSs(42) === '42s', 'fmtDurationMmSs(42) -> "42s"');

  const ga4SampleRanges: RawValueRange[] = [
    ...liveHeaderRanges,
    {
      range: "'DASH EXECUTIVO LPS'!A1:P4",
      values: [
        [
          'Competência da conversão',
          'LP',
          'Unidade',
          'Leads únicos',
          'Com card CRM',
          'MQLs',
          'Lead → MQL (razão)',
          'Sessões GA4',
          'Visitas RD',
          'Eventos conversão RD',
          'Corte V6',
          'Observações',
          'ID LP RD',
          'URL pública',
          'Status URL',
          'Chave página',
        ],
        [
          '2026-11',
          'Paralisia Cerebral',
          'PD',
          120,
          20,
          14,
          '11,67%',
          30000,
          31000,
          150,
          '2026-11-30',
          '',
          'rd-pc-01',
          'https://proximodegrau.com/paralisia-cerebral',
          'CONFIRMADO - página pública',
          '/paralisia-cerebral',
        ],
        [
          '2026-11',
          'Próximos Passos',
          'PP',
          61,
          14,
          10,
          '16,39%',
          17920,
          17917,
          68,
          '2026-11-30',
          '',
          'rd-pp-01',
          'https://proximodegrau.com/proximos-passos',
          'CONFIRMADO - publicada no RD',
          '/proximos-passos',
        ],
        [
          'SEM MÊS',
          'Paralisia Cerebral',
          'PD',
          4,
          0,
          0,
          '0%',
          '',
          '',
          '',
          '2026-11-30',
          'Sem atribuição mensal',
          'rd-pc-01',
          'https://proximodegrau.com/paralisia-cerebral',
          'CONFIRMADO - página pública',
          '/paralisia-cerebral',
        ],
      ],
    },
    {
      range: "'DASH GA4 PÁGINAS'!A1:W14",
      values: [
        [
          'Tipo registro',
          'Competência',
          'Chave página',
          'Caminho da página e classe da tela',
          'Título da página',
          'Categoria gerencial',
          'Unidade',
          'Exibir',
          'Status cobertura',
          'Visualizações',
          'Usuários ativos',
          'Visualizações por usuário ativo',
          'Tempo médio de engajamento por usuário ativo',
          'Contagem de eventos',
          'Eventos principais',
          'Taxa de eventos principais',
          'ID LP RD',
          'Nome LP RD',
          'Data alteração RD',
          'URL pública',
          'Status URL',
          'Destino alternativo',
          'Chave destino',
        ],
        [
          'COBERTURA',
          '2026-11',
          'cobertura_nov',
          '',
          'Cobertura Novembro GA4',
          'Cobertura',
          '',
          'NÃO',
          'COBERTURA A VALIDAR',
          30000,
          '',
          '',
          '',
          1200,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ],
        [
          'COBERTURA',
          '',
          'excluidas_gerencial',
          '',
          'Rotas técnicas excluídas',
          'Cobertura',
          '',
          'NÃO',
          'OK',
          1123,
          '',
          '',
          '',
          3,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ],
        [
          'PAGINA',
          '2026-10',
          '/paralisia-cerebral',
          '/paralisia-cerebral',
          'Tratamento Paralisia Cerebral',
          'LPs Clínicas PD',
          'PD',
          'SIM',
          'OK',
          200000,
          80000,
          2.5,
          120,
          500000,
          900,
          '1,12%',
          'rd-pc-01',
          'Paralisia Cerebral',
          '2026-10-01',
          'https://proximodegrau.com/paralisia-cerebral',
          'CONFIRMADO - página pública',
          '',
          '',
        ],
        [
          'PAGINA',
          '2026-11',
          '/paralisia-cerebral',
          '/paralisia-cerebral',
          'Tratamento Paralisia Cerebral',
          'LPs Clínicas PD',
          'PD',
          'SIM',
          'COBERTURA A VALIDAR',
          120000,
          60000,
          2.0,
          180,
          310000,
          600,
          '1,0%',
          'rd-pc-01',
          'Paralisia Cerebral',
          '2026-10-01',
          'https://proximodegrau.com/paralisia-cerebral',
          'CONFIRMADO - página pública',
          '',
          '',
        ],
        [
          'PAGINA',
          '2026-11',
          '/rota-interna',
          '/wp-login.php',
          'Login Admin',
          'Outros',
          '',
          'NÃO',
          'OK',
          1123,
          500,
          2.25,
          20,
          2000,
          0,
          '0%',
          '',
          '',
          '',
          '',
          'PENDENTE',
          '',
          '',
        ],
        // Recrutamento — 2 LPs ativas (/talentos + /carreira) + 2 caminhos comparativos históricos + imprensa separada
        [
          'PAGINA',
          '2026-10',
          '/talentos',
          '/talentos',
          'Banco de Talentos',
          'Recrutamento',
          'RH',
          'SIM',
          'OK',
          4000,
          1800,
          2.22,
          90,
          9000,
          180,
          '10%',
          'lp-tal-1',
          'LP Talentos Oficial',
          '2026-09-12',
          'https://proximodegrau.com/talentos',
          'CONFIRMADO - publicada no RD',
          '',
          '',
        ],
        [
          'PAGINA',
          '2026-11',
          '/talentos',
          '/talentos/',
          'Banco de Talentos',
          'Recrutamento',
          'RH',
          'SIM',
          'COBERTURA A VALIDAR',
          1200,
          550,
          2.18,
          110,
          2800,
          45,
          '8%',
          'lp-tal-1',
          'LP Talentos Oficial',
          '2026-09-12',
          'https://proximodegrau.com/talentos',
          'CONFIRMADO - publicada no RD',
          '',
          '',
        ],
        [
          'PAGINA',
          '2026-10',
          '/carreira',
          '/carreira',
          'Carreira no Grupo PD',
          'Recrutamento',
          'RH',
          'SIM',
          'OK',
          2800,
          1400,
          2.0,
          100,
          6200,
          95,
          '6,8%',
          'lp-car-1',
          'LP Carreira Oficial',
          '2026-10-03',
          'https://proximodegrau.com/carreira',
          'CONFIRMADO - publicada no RD',
          '',
          '',
        ],
        [
          'PAGINA',
          '2026-10',
          '/lp-recrutamento-v2',
          '/lp-recrutamento-v2',
          'LP Recrutamento V2',
          'Recrutamento',
          'RH',
          'SIM',
          'OK',
          2000,
          900,
          2.22,
          80,
          4100,
          60,
          '6,6%',
          '',
          '',
          '',
          'https://proximodegrau.com/lp-recrutamento-v2',
          'INFORMADO PELO USUÁRIO',
          '',
          '',
        ],
        [
          'PAGINA',
          '2026-10',
          '/trabalhe-conosco',
          '/trabalhe-conosco',
          'Trabalhe Conosco (legado)',
          'Recrutamento',
          'RH',
          'SIM',
          'OK',
          358,
          180,
          1.98,
          65,
          800,
          12,
          '6,6%',
          '',
          '',
          '',
          '',
          'DESTINO PROVISÓRIO',
          'https://proximodegrau.com/carreira',
          '/carreira',
        ],
        [
          'PAGINA',
          '2026-10',
          '/imprensa/vagas-abertas',
          '/imprensa/vagas-abertas',
          'Imprensa divulga novas vagas',
          'Imprensa - divulgação de vagas',
          'Branding',
          'SIM',
          'OK',
          219,
          190,
          1.15,
          45,
          500,
          5,
          '2,6%',
          '',
          '',
          '',
          'https://proximodegrau.com/imprensa/vagas-abertas',
          'CANDIDATO',
          '',
          '',
        ],
        [
          'LINK',
          '',
          'gupy-portal',
          '',
          'Portal oficial de vagas (Gupy)',
          'Recrutamento',
          'RH',
          'NÃO',
          'OK',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          'Portal oficial de vagas (Gupy)',
          '',
          'https://proximodegrau.gupy.io/',
          'CONFIRMADO - página pública',
          '',
          '',
        ],
      ],
    },
  ];

  const ga4Tabs = parseAllComplementaryTabs(ga4SampleRanges.filter((r) => !r.range.includes('A1:L5')));
  assert(ga4Tabs.hasGa4Pages === true && ga4Tabs.ga4Paginas.length === 12, 'parseAllComplementaryTabs lê DASH GA4 PÁGINAS com 12 registros');

  const urlCat = buildUrlCatalog(ga4Tabs.execLps, ga4Tabs.ga4Paginas, ga4Tabs.fontesERegras);
  assert(urlCat.resolve({ idLpRd: 'rd-pc-01' })?.statusKind === 'confirmed_public', 'Catálogo resolve URL CONFIRMADO - página pública por ID LP RD');
  assert(urlCat.resolve({ path: '/lp-recrutamento-v2' })?.statusKind === 'user_reported', 'Catálogo resolve INFORMADO PELO USUÁRIO');
  assert(urlCat.resolve({ path: '/imprensa/vagas-abertas' })?.statusKind === 'candidate', 'Catálogo resolve CANDIDATO');
  assert(urlCat.resolve({ path: '/trabalhe-conosco' })?.isProvisional === true && urlCat.resolve({ path: '/trabalhe-conosco' })?.url === 'https://proximodegrau.com/carreira', 'Catálogo resolve DESTINO PROVISÓRIO com destino alternativo');
  assert(urlCat.resolve({ path: '/wp-login.php' })?.isPending === true && urlCat.resolve({ path: '/wp-login.php' })?.isClickable === false, 'Catálogo marca URL PENDENTE como não clicável');

  // Visão geral GA4 (todos os meses): bruto = 331.700 vs gerencial = 330.577; activeUsers null em multi-mês; engajamento ponderado
  const ga4AllOverview = buildGa4Overview(ga4Tabs.ga4Paginas, urlCat);
  assert(ga4AllOverview.rawTotalViews === 331700, 'GA4 bruto soma todas as linhas PAGINA = 331.700');
  assert(ga4AllOverview.managerialTotalViews === 330577, 'GA4 gerencial soma apenas Exibir=SIM = 330.577');
  assert(ga4AllOverview.excludedViews === 1123, 'GA4 identifica 1.123 visualizações excluídas');
  assert(ga4AllOverview.pendingMonths.includes('2026-11') && !ga4AllOverview.pendingMonths.includes('2026-10'), 'GA4 sinaliza apenas nov/26 como COBERTURA A VALIDAR');
  const pcMultiRow = ga4AllOverview.pageRankings.find((p) => p.chavePagina === '/paralisia-cerebral')!;
  assert(pcMultiRow.activeUsersSingleMonth === null && pcMultiRow.viewsPerUserSingleMonth === null, 'GA4 nunca soma Usuários ativos entre múltiplos meses');
  // Engajamento ponderado por usuários ativos: (120*80000 + 180*60000) / 140000 = 145.714s
  assert(Math.abs((pcMultiRow.avgEngagementSec ?? 0) - 145.714) < 0.01, 'GA4 calcula tempo médio de engajamento ponderado entre meses');

  // Visão geral GA4 (mês único 2026-11): activeUsers é exato e preenchido
  const ga4NovOverview = buildGa4Overview(ga4Tabs.ga4Paginas, urlCat, { months: ['2026-11'] });
  const pcNovRow = ga4NovOverview.pageRankings.find((p) => p.chavePagina === '/paralisia-cerebral')!;
  assert(pcNovRow.activeUsersSingleMonth === 60000 && pcNovRow.viewsPerUserSingleMonth === 2.0, 'GA4 exibe Usuários ativos exatos em filtro de mês único');

  // Recrutamento e RH: estritamente 2 LPs ativas, 4 caminhos separados, Gupy link e Imprensa separada
  const ga4Rec = buildGa4RecruitmentData(ga4Tabs.ga4Paginas, urlCat);
  assert(ga4Rec.activeLps.length === 2, 'Recrutamento lista estritamente 2 LPs ativas publicadas no RD (/talentos e /carreira)');
  assert(ga4Rec.comparativePaths.length === 4, 'Recrutamento mantém os 4 caminhos históricos sem fundi-los');
  assert(
    ga4Rec.comparativePaths.find((p) => p.basePath === '/talentos')?.views === 5200 &&
      ga4Rec.comparativePaths.find((p) => p.basePath === '/talentos')?.rawPaths.includes('/talentos/') === true,
    'Recrutamento agrupa apenas trailing slash /talentos/ dentro de /talentos (5.200 views)'
  );
  assert(
    ga4Rec.comparativePaths.find((p) => p.basePath === '/trabalhe-conosco')?.isProvisional === true,
    'Recrutamento marca /trabalhe-conosco como destino provisório sem equivalência histórica'
  );
  assert(ga4Rec.gupyPortal?.url === 'https://proximodegrau.gupy.io/', 'Recrutamento resolve LINK do portal oficial Gupy');
  assert(ga4Rec.imprensaVagasViews === 219 && ga4Rec.totals.views === 10358, 'Recrutamento separa editorial Imprensa - divulgação de vagas (219) do total de RH (10.358)');

  // Join com LPs clínicas + fallback gracioso quando !hasGa4Pages
  const pcJoinNov = getClinicalLpGa4Metrics(
    ga4Tabs.ga4Paginas,
    { rdId: 'rd-pc-01', name: 'Paralisia Cerebral', chavePagina: '/paralisia-cerebral' },
    ['2026-11']
  );
  assert(pcJoinNov.views === 120000 && pcJoinNov.activeUsersSingleMonth === 60000, 'Join GA4 para LP clínica em mês único retorna 120.000 views e 60.000 usuários ativos');
  const emptyGa4Fallback = buildGa4Overview([], buildUrlCatalog([], [], []));
  assert(emptyGa4Fallback.hasData === false && emptyGa4Fallback.pageRankings.length === 0, 'Fallback gracioso quando DASH GA4 PÁGINAS não existe na planilha');

  // 18. Testes de Competência Automática, Fixar Mês ("isMonthPinned") e ViewportStage
  const compHeaders: Partial<Record<SheetTabName, string[]>> = {
    'BRANDING E EVENTOS': ['data de registro (branding)', 'seguidores totais ganhos (instagram)'],
    'PERFORMANCE E INBOUND MARKETING': ['data de registro (performance)', 'quantidade de leads'],
  };
  const compRows: Partial<Record<SheetTabName, SheetRow[]>> = {
    'BRANDING E EVENTOS': [
      {
        tab: 'BRANDING E EVENTOS',
        rowIndex: 2,
        dateStr: '2026-10-15',
        yearMonth: '2026-10',
        day: 15,
        timestamp: 1,
        rawCells: { 'seguidores totais ganhos (instagram)': 900 },
      },
      {
        tab: 'BRANDING E EVENTOS',
        rowIndex: 3,
        dateStr: '2026-11-15',
        yearMonth: '2026-11',
        day: 15,
        timestamp: 2,
        rawCells: { 'seguidores totais ganhos (instagram)': 1100 },
      },
      // Dezembro pré-preenchido apenas com data (células operacionais vazias)
      {
        tab: 'BRANDING E EVENTOS',
        rowIndex: 4,
        dateStr: '2026-12-01',
        yearMonth: '2026-12',
        day: 1,
        timestamp: 3,
        rawCells: { 'seguidores totais ganhos (instagram)': '' },
      },
    ],
    'PERFORMANCE E INBOUND MARKETING': [
      {
        tab: 'PERFORMANCE E INBOUND MARKETING',
        rowIndex: 4,
        dateStr: '2026-12-01',
        yearMonth: '2026-12',
        day: 1,
        timestamp: 3,
        rawCells: { 'quantidade de leads': '—' },
      },
    ],
  };

  assert(
    hasValidOperationalDataInMonth('2026-11', compRows, compHeaders, '2026-12-01') === true,
    'hasValidOperationalDataInMonth retorna true para nov/2026 com lançamentos numéricos'
  );
  assert(
    hasValidOperationalDataInMonth('2026-12', compRows, compHeaders, '2026-12-01') === false,
    'hasValidOperationalDataInMonth ignora dez/2026 com células vazias ou "—"'
  );
  const compRowsWithFutureTypo: Partial<Record<SheetTabName, SheetRow[]>> = {
    ...compRows,
    COMERCIAL: [
      {
        tab: 'COMERCIAL',
        rowIndex: 99,
        dateStr: '2026-12-30',
        yearMonth: '2026-12',
        day: 30,
        timestamp: 9,
        rawCells: { 'numero de reunioes': 5 },
      },
    ],
  };
  assert(
    findLatestValidMonth(
      compRowsWithFutureTypo,
      { ...compHeaders, COMERCIAL: ['data de registro (comercial)', 'numero de reunioes'] },
      ['2026-10', '2026-11', '2026-12'],
      [],
      '2026-11',
      '2026-12-01'
    ) === '2026-11',
    'findLatestValidMonth retorna 2026-11 mesmo quando 2026-12 possui linha vazia ou data futura (30/12/2026)'
  );

  const selectableList = buildSelectableMonths(
    ['2026-10', '2026-11'],
    ['2026-10'],
    ['2026-10', '2026-11'],
    '2026-12',
    '2026-12'
  );
  assert(
    selectableList.join(',') === '2026-10,2026-11,2026-12',
    'buildSelectableMonths une e ordena meses válidos + competência selecionada/atual'
  );

  // Regras de atualização de competência (fixado vs automático)
  assert(
    resolveCompetenceAfterDataLoad({
      currentSelectedMonth: '2026-10',
      isMonthPinned: true,
      latestValidMonth: '2026-12',
      previousLatestValidMonth: '2026-11',
      hasManualSelectionInSession: false,
    }) === '2026-10',
    'Mês fixado permanece em 2026-10 mesmo após chegada de novo mês válido (2026-12)'
  );
  assert(
    resolveCompetenceAfterDataLoad({
      currentSelectedMonth: '2026-11',
      isMonthPinned: false,
      latestValidMonth: '2026-12',
      previousLatestValidMonth: '2026-11',
      hasManualSelectionInSession: false,
    }) === '2026-12',
    'Modo automático avança para 2026-12 quando chegam dados reais de dezembro'
  );
  assert(
    resolveCompetenceAfterDataLoad({
      currentSelectedMonth: '2026-09',
      isMonthPinned: false,
      latestValidMonth: '2026-11',
      previousLatestValidMonth: '2026-11',
      hasManualSelectionInSession: true,
    }) === '2026-09',
    'Sem novo mês válido, inspeção manual na sessão não é sobrescrita no refresh'
  );

  // Persistência em localStorage mockado (Node/tsx)
  const memStore: Record<string, string> = {};
  const originalWindow = (globalThis as any).window;
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => (k in memStore ? memStore[k] : null),
      setItem: (k: string, v: string) => {
        memStore[k] = v;
      },
      removeItem: (k: string) => {
        delete memStore[k];
      },
    },
  };
  const savedOk = savePersistedPreferences({
    activeDashboard: 'executivo',
    isTvMode: true,
    selectedMonth: '2026-10',
    isMonthPinned: true,
  });
  const loadedPrefs = loadPersistedPreferences(false);
  assert(
    savedOk &&
      PREFS_STORAGE_KEY === 'pd_dashboard_prefs_v1' &&
      loadedPrefs.storageAvailable === true &&
      loadedPrefs.prefs.activeDashboard === 'executivo' &&
      loadedPrefs.prefs.isTvMode === true &&
      loadedPrefs.prefs.isMonthPinned === true &&
      loadedPrefs.prefs.selectedMonth === '2026-10',
    'Preferências (aba, Modo TV, mês fixado) persistem corretamente no localStorage'
  );
  if (originalWindow === undefined) {
    delete (globalThis as any).window;
  } else {
    (globalThis as any).window = originalWindow;
  }

  // Fallback quando localStorage está bloqueado
  const blockedPrefs = loadPersistedPreferences(true);
  assert(
    blockedPrefs.storageAvailable === false && blockedPrefs.prefs.isTvMode === true,
    'Fallback gracioso quando localStorage está indisponível respeitando URL /tv'
  );

  // Matemática do ViewportStage em resoluções de TV / Smart TV / iframe / 4K / Mobile
  assert(
    Math.abs(computeStageLayout(1920, 1080, 1920, 1080) - 1) < 0.001,
    'ViewportStage 1920x1080 escala 1.0'
  );
  assert(
    Math.abs(computeStageLayout(960, 540, 1920, 1080) - 0.5) < 0.001,
    'ViewportStage 960x540 (Smart TV) escala exatamente 0.5'
  );
  assert(
    Math.abs(computeStageLayout(3840, 2160, 1920, 1080) - 2.0) < 0.001,
    'ViewportStage 3840x2160 (4K) escala 2.0 mantendo proporção'
  );
  assert(
    shouldUseScaledStage({ availWidth: 960, availHeight: 540, isTvMode: true }) === true,
    'Smart TV 960x540 em Modo TV usa palco escalado e nunca colapsa para coluna mobile'
  );
  assert(
    shouldUseScaledStage({ availWidth: 1024, availHeight: 470, isTvMode: false }) === true,
    'Iframe curto 1024x470 em modo normal ativa palco escalado para evitar corte vertical'
  );
  assert(
    shouldUseScaledStage({ availWidth: 390, availHeight: 844, isTvMode: false }) === false,
    'Celular vertical 390x844 em modo normal mantém fluxo fluido vertical'
  );

  // Matemática adaptativa (Executivo / Gestão) — aproveitamento de largura e altura sem extrapolação
  const adaptiveSamples = [
    { name: 'TV HD 960x500', w: 960, h: 500, expectBoostGt1: false },
    { name: 'TV 1280x680', w: 1280, h: 680, expectBoostGt1: true },
    { name: 'Monitor 16:10 1440x860', w: 1440, h: 860, expectBoostGt1: true },
    { name: 'Full HD TV 1920x1040', w: 1920, h: 1040, expectBoostGt1: true },
    { name: 'Ultrawide 2560x1040', w: 2560, h: 1040, expectBoostGt1: true },
    { name: '4K TV 3840x2120', w: 3840, h: 2120, expectBoostGt1: true },
  ];
  for (const s of adaptiveSamples) {
    const m = computeAdaptiveStageMetrics({
      availWidth: s.w,
      availHeight: s.h,
      baseWidth: 1840,
      baseHeight: 960,
    });
    const renderedW = m.stageWidth * m.scale;
    const renderedH = m.stageHeight * m.scale;
    assert(
      renderedW <= s.w + 0.5 && renderedH <= s.h + 0.5,
      `AdaptiveStage ${s.name} nunca excede área disponível`,
      { renderedW, renderedH, s }
    );
    const fillRatioW = renderedW / s.w;
    const fillRatioH = renderedH / s.h;
    if (s.w !== 2560) {
      assert(
        fillRatioW >= 0.99 && fillRatioH >= 0.97,
        `AdaptiveStage ${s.name} preenche ~100% da área útil sem faixas sobrando`,
        { fillRatioW, fillRatioH, m }
      );
    } else {
      assert(
        fillRatioW >= 0.92 && fillRatioH >= 0.99,
        `AdaptiveStage ${s.name} expande largura respeitando limite e preenche altura`,
        { fillRatioW, fillRatioH, m }
      );
    }
    assert(
      s.expectBoostGt1 ? m.typoBoost > 1 : m.typoBoost >= 1,
      `AdaptiveStage ${s.name} aplica typoBoost adequado`,
      { typoBoost: m.typoBoost }
    );
  }

  // Investimento em Recrutamento (DASH BASE DIÁRIA · isolamento, deduplicação, cortes e filtros)
  const makeBaseRow = (overrides: Partial<BaseDiariaRow>): BaseDiariaRow => ({
    chave: overrides.chave || '',
    tipoRegistro: overrides.tipoRegistro || 'ACUM_MES',
    indicador: overrides.indicador || 'investimento_recrutamento_campanha',
    agregacao: overrides.agregacao || 'ULTIMO',
    competencia: overrides.competencia || '2026-11',
    dataReferencia: overrides.dataReferencia ?? '2026-11-30',
    semanaInicio: overrides.semanaInicio !== undefined ? overrides.semanaInicio : null,
    inicioPeriodo: overrides.inicioPeriodo !== undefined ? overrides.inicioPeriodo : '2026-11-01',
    fimPeriodo: overrides.fimPeriodo !== undefined ? overrides.fimPeriodo : '2026-11-30',
    unidade: overrides.unidade || 'PD',
    detalhe: overrides.detalhe || 'Meta Ads / Vagas - PD',
    valor: overrides.valor !== undefined ? overrides.valor : 0,
    unidadeMedida: overrides.unidadeMedida || 'BRL',
    fonte: overrides.fonte || 'Planilha',
    corteFonte: overrides.corteFonte || '2026-12-04',
    status: overrides.status || 'HISTORICO_REAL',
    numerador: overrides.numerador ?? null,
    denominador: overrides.denominador ?? null,
    observacoes: overrides.observacoes || '',
    atualizadoEm: overrides.atualizadoEm ?? '2026-12-04T09:00:00',
    rowIndex: overrides.rowIndex ?? 1,
  });

  const recBaseByTipo: Record<string, BaseDiariaRow[]> = {
    ACUM_MES: [
      // Jan-Set consolidado em Google e Meta + duplicata antiga que deve ser substituída por fimPeriodo/corte mais recente
      makeBaseRow({
        competencia: '2026-01',
        dataReferencia: '2026-01-15',
        inicioPeriodo: '2026-01-01',
        fimPeriodo: '2026-01-15',
        detalhe: 'Google Ads / Pesquisa - Vagas PD',
        valor: 500,
        corteFonte: '2026-01-15',
        rowIndex: 1,
      }),
      makeBaseRow({
        competencia: '2026-01',
        dataReferencia: '2026-01-31',
        inicioPeriodo: '2026-01-01',
        fimPeriodo: '2026-01-31',
        detalhe: 'Google Ads / Pesquisa - Vagas PD',
        valor: 6219.77,
        corteFonte: '2026-10-23',
        rowIndex: 2,
      }),
      // Registro inválido não deve entrar
      makeBaseRow({
        competencia: '2026-01',
        detalhe: 'Google Ads / Pesquisa - Vagas PD',
        valor: 99999,
        corteFonte: '2026-12-04',
        status: 'INVALIDO',
        rowIndex: 3,
      }),
      makeBaseRow({
        competencia: '2026-10',
        dataReferencia: '2026-10-31',
        inicioPeriodo: '2026-10-01',
        fimPeriodo: '2026-10-31',
        detalhe: 'Meta Ads / Vagas - PD - Out',
        valor: 5131.37,
        corteFonte: '2026-12-04',
        rowIndex: 4,
      }),
      // Novembro: Google Ads explicitamente zero (R$ 0,00 confirmado) e Meta Ads 563,58
      makeBaseRow({
        competencia: '2026-11',
        dataReferencia: '2026-11-30',
        inicioPeriodo: '2026-11-01',
        fimPeriodo: '2026-11-30',
        detalhe: 'Google Ads / Vagas Terapeutas PD',
        valor: 0,
        corteFonte: '2026-12-04',
        rowIndex: 5,
      }),
      makeBaseRow({
        competencia: '2026-11',
        dataReferencia: '2026-11-30',
        inicioPeriodo: '2026-11-01',
        fimPeriodo: '2026-11-30',
        detalhe: 'Meta Ads / [Vagas] - PD - Campanha A',
        valor: 400,
        corteFonte: '2026-12-04',
        rowIndex: 6,
      }),
      makeBaseRow({
        competencia: '2026-11',
        dataReferencia: '2026-11-30',
        inicioPeriodo: '2026-11-01',
        fimPeriodo: '2026-11-30',
        detalhe: 'Meta Ads / [Vagas] - PD - Campanha B',
        valor: 163.58,
        corteFonte: '2026-12-04',
        rowIndex: 7,
      }),
      // Dezembro corte 04/12: somente Meta Ads R$ 3,08 (Google Ads ausente -> null)
      makeBaseRow({
        competencia: '2026-12',
        dataReferencia: '2026-12-04',
        inicioPeriodo: '2026-12-01',
        fimPeriodo: '2026-12-04',
        detalhe: 'Meta Ads / [Vagas] - PD - Dez',
        valor: 3.08,
        corteFonte: '2026-12-04',
        status: 'PARCIAL_FONTE',
        rowIndex: 8,
      }),
      // Linha futura além do corte 2026-12-04 deve ser ignorada
      makeBaseRow({
        competencia: '2026-12',
        dataReferencia: '2026-12-10',
        inicioPeriodo: '2026-12-05',
        fimPeriodo: '2026-12-10',
        detalhe: 'Meta Ads / [Vagas] - Futuro',
        valor: 500,
        corteFonte: '2026-12-10',
        rowIndex: 9,
      }),
    ],
    DIF_INTERVALO: [
      // Semana cruzando set/out recortada por competência (sem dupla contagem)
      makeBaseRow({
        tipoRegistro: 'DIF_INTERVALO',
        indicador: 'investimento_recrutamento_plataforma',
        agregacao: 'SOMA',
        competencia: '2026-09',
        semanaInicio: '2026-09-28',
        inicioPeriodo: '2026-09-28',
        fimPeriodo: '2026-09-30',
        dataReferencia: '2026-09-30',
        detalhe: 'Meta Ads',
        valor: 210,
        rowIndex: 10,
      }),
      makeBaseRow({
        tipoRegistro: 'DIF_INTERVALO',
        indicador: 'investimento_recrutamento_plataforma',
        agregacao: 'SOMA',
        competencia: '2026-10',
        semanaInicio: '2026-10-01',
        inicioPeriodo: '2026-10-01',
        fimPeriodo: '2026-10-04',
        dataReferencia: '2026-10-04',
        detalhe: 'Meta Ads',
        valor: 340,
        rowIndex: 11,
      }),
      // Semana de 19/10: Google parcial até 23/10 (0) + Meta completo até 25/10 (802,56)
      // Inclui versão anterior de Meta que deve ser sobrescrita pela versão mais recente do mesmo intervalo
      makeBaseRow({
        tipoRegistro: 'DIF_INTERVALO',
        indicador: 'investimento_recrutamento_plataforma',
        agregacao: 'SOMA',
        competencia: '2026-10',
        semanaInicio: '2026-10-19',
        inicioPeriodo: '2026-10-19',
        fimPeriodo: '2026-10-23',
        dataReferencia: '2026-10-23',
        detalhe: 'Google Ads',
        valor: 0,
        corteFonte: '2026-10-23',
        status: 'PARCIAL_FONTE',
        rowIndex: 12,
      }),
      makeBaseRow({
        tipoRegistro: 'DIF_INTERVALO',
        indicador: 'investimento_recrutamento_plataforma',
        agregacao: 'SOMA',
        competencia: '2026-10',
        semanaInicio: '2026-10-19',
        inicioPeriodo: '2026-10-19',
        fimPeriodo: '2026-10-25',
        dataReferencia: '2026-10-25',
        detalhe: 'Meta Ads',
        valor: 700,
        corteFonte: '2026-10-25',
        rowIndex: 13,
      }),
      makeBaseRow({
        tipoRegistro: 'DIF_INTERVALO',
        indicador: 'investimento_recrutamento_plataforma',
        agregacao: 'SOMA',
        competencia: '2026-10',
        semanaInicio: '2026-10-19',
        inicioPeriodo: '2026-10-19',
        fimPeriodo: '2026-10-25',
        dataReferencia: '2026-10-25',
        detalhe: 'Meta Ads',
        valor: 802.56,
        corteFonte: '2026-12-04',
        rowIndex: 14,
      }),
      // Dezembro corte 04/12: Meta Ads 3,08
      makeBaseRow({
        tipoRegistro: 'DIF_INTERVALO',
        indicador: 'investimento_recrutamento_plataforma',
        agregacao: 'SOMA',
        competencia: '2026-12',
        semanaInicio: '2026-11-30',
        inicioPeriodo: '2026-12-01',
        fimPeriodo: '2026-12-04',
        dataReferencia: '2026-12-04',
        detalhe: 'Meta Ads',
        valor: 3.08,
        corteFonte: '2026-12-04',
        status: 'PARCIAL_FONTE',
        rowIndex: 15,
      }),
    ],
  };

  const recExtracted = extractExecRecruitmentData(recBaseByTipo, '2026-12-04');
  const mockExecDataset: ExecDataset = {
    cut: '2026-12-04',
    todaySaoPaulo: '2026-12-04',
    targets: { budget: 100000, mql: 60, meet: 25, card: 20, cac: 1155, qual: 0.75 },
    months: ['2026-01', '2026-09', '2026-10', '2026-11', '2026-12'].map((ym) => ({
      month: ym,
      corte: ym === '2026-12' ? '2026-12-04' : null,
      status: ym === '2026-12' ? 'Parcial' : 'Fechado',
      isPartial: ym === '2026-12',
      lead: null,
      crm: null,
      mql: null,
      sql: null,
      meetPD: null,
      meetPP: null,
      meet: null,
      consultPD: null,
      consultPP: null,
      consult: null,
      cardPD: null,
      cardPP: null,
      card: null,
      mqlOp: null,
      meetOp: null,
      cardOp: null,
      capture: 40000,
      cac: null,
      cacKpiAtual: null,
      investKpi: 50000,
      inPD: null,
      inPP: null,
      wonPD: null,
      wonPP: null,
      lostPD: null,
      lostPP: null,
      quitPD: null,
      quitPP: null,
      media: [25000, 15000, 5000, 5000],
      investPlataformas: null,
      newPD: null,
      returnPD: null,
      quitLiminar: null,
      stock: null,
      stockRebuilt: null,
      stockCrmSemStandby: null,
      stockCrmPD: null,
      stockCrmPP: null,
      share: null,
      soldPD: null,
      soldPP: null,
      sold: null,
      soldNote: '',
      creativePD: null,
      creativePP: null,
      creativeAuditNote: '',
      lpLeads: null,
      lpCards: null,
      lpMql: null,
      siteVisitsKpi: null,
      visitasLpRd: null,
      conversoesLpRd: null,
      sessoesLpGa4: null,
      gaLP: null,
      adNew: null,
      serviceN: null,
      tmeMonth: null,
      tmaMonth: null,
      service4: null,
      rolling4: null,
      acqSample: { advN: null, advMean: null, docN: null, docMean: null },
      mqlProjection: null,
      investOfficial: { PD: 40000, PP: 10000, capturePD: 35000, capturePP: 5000, nonCapturePD: 5000, nonCapturePP: 5000, groupExcluded: null },
      observacoes: '',
    })),
    weeks: [],
    lps: [],
    lpMonthly: {},
    brands: [],
    ppAds: [],
    ppAdsByMonth: {},
    campaignsByMonth: {},
    recruitment: recExtracted,
    sources: {},
    coverage: {
      gaCut: '2026-12-04',
      mediaCut: '2026-12-04',
      stockOpeningJan: 0,
      clinicalCut: '2026-12-04',
      lpMonthlyNote: '',
      ga4FiveLpsSessionTotal: null,
      ga4FiveLpsCutoff: null,
      conciliations: [],
    },
    acqDaily: [],
    hasBaseDiaria: true,
    urlCatalog: buildUrlCatalog([], []),
    ga4Paginas: [],
    hasGa4Pages: false,
    metaCriativos: [],
    hasMetaCriativos: false,
    baseDiariaByTipo: {},
    legalAcqCards: [],
  };

  // Oficial não sofre influência do investimento de recrutamento
  assert(
    getExecOfficialInvestment([mockExecDataset.months[3]], 'all') === 50000,
    'Investimento oficial permanece isolado (50.000) sem somar recrutamento'
  );

  // Deduplicação ULTIMO + Jan–Nov + Nov zero confirmado + Dec parcial sem Google
  const recMonthlyAll = getRecruitmentMonthlySeries(mockExecDataset, 'all', '2026-12');
  const recMonthlyUpToNov = getRecruitmentMonthlySeries(mockExecDataset, 'all', '2026-11');
  assert(
    recMonthlyUpToNov.some((p) => p.month === '2026-12') === false,
    'Histórico mensal respeita teto da competência selecionada (até Nov não mostra Dez)'
  );
  const novSummary = getRecruitmentPeriodSummary(
    mockExecDataset,
    'month',
    [mockExecDataset.months[3]], // 2026-11
    '',
    'all'
  );
  assert(
    Math.abs((novSummary.ytdGoogleAds ?? 0) - 6219.77) < 0.01 &&
      Math.abs((novSummary.ytdMetaAds ?? 0) - 5694.95) < 0.01 &&
      Math.abs((novSummary.ytdTotal ?? 0) - 11914.72) < 0.01,
    'Recrutamento Jan–Nov 2026 soma Google R$ 6.219,77 + Meta R$ 5.694,95 = R$ 11.914,72'
  );
  assert(
    novSummary.googleAds === 0 && novSummary.metaAds === 563.58 && novSummary.periodTotal === 563.58,
    'Novembro 2026 preserva Google Ads = 0 confirmado e Meta Ads = 563,58'
  );

  const decSummary = getRecruitmentPeriodSummary(
    mockExecDataset,
    'month',
    [mockExecDataset.months[4]], // 2026-12
    '',
    'all'
  );
  assert(
    decSummary.googleAds === null && decSummary.metaAds === 3.08 && decSummary.periodTotal === 3.08,
    'Dezembro 2026 (corte 04/12) mantém Google Ads null (—) e Meta Ads 3,08 ignorando futuro'
  );

  // Filtro PP exibe indisponível (null) e Grupo PD/PP sinaliza cobertura somente PD
  const ppSummary = getRecruitmentPeriodSummary(
    mockExecDataset,
    'month',
    [mockExecDataset.months[3]],
    '',
    'PP'
  );
  assert(
    ppSummary.periodTotal === null && ppSummary.ytdTotal === null && ppSummary.googleAds === null && ppSummary.metaAds === null,
    'Filtro PP sem cobertura retorna null (—) sem zerar artificialmente'
  );
  assert(
    novSummary.periodPartial === true && novSummary.periodCoverageNote.includes('Somente PD'),
    'Filtro Grupo PD/PP sinaliza explicitamente cobertura somente PD'
  );

  // Evolução semanal: corte por plataforma, semana 19/10 agrupada, recorte entre competências
  assert(
    recExtracted.platformCutoffByPlatform['Google Ads'] === '2026-10-23' &&
      recExtracted.platformCutoffByPlatform['Meta Ads'] === '2026-12-04',
    'Cortes semanais máximos apurados: Google Ads 23/10/2026 e Meta Ads 04/12/2026'
  );
  const octWeeks = getRecruitmentWeeklySeries(mockExecDataset, '2026-10', 'all');
  assert(
    octWeeks.length === 2 &&
      octWeeks[0].startIso === '2026-10-01' &&
      octWeeks[0].endIso === '2026-10-04' &&
      octWeeks[0].metaAds === 340,
    'Recorte mensal 01–04/10 separado de 28–30/09 sem dupla contagem'
  );
  assert(
    octWeeks[1].semanaInicio === '2026-10-19' &&
      octWeeks[1].googleAds === 0 &&
      octWeeks[1].metaAds === 802.56 &&
      octWeeks[1].totalAvailable === 802.56 &&
      octWeeks[1].coverageLabel.includes('Google até 23/10'),
    'Semana 19/10 agrega Google Ads (0 até 23/10) + Meta Ads atualizado (802,56 até 25/10)'
  );

  // Detalhamento por campanha dinâmico ordenado por maior investimento
  const novCampaigns = getRecruitmentCampaignBreakdown(mockExecDataset, ['2026-11'], 'PD');
  assert(
    novCampaigns.rows.length === 3 &&
      novCampaigns.rows[0].campaign === '[Vagas] - PD - Campanha A' &&
      novCampaigns.rows[0].invest === 400 &&
      novCampaigns.rows[2].invest === 0 &&
      Math.abs((novCampaigns.totalAvailable ?? 0) - 563.58) < 0.01,
    'Detalhamento por campanha dinâmico ordena por maior investimento e soma total disponível'
  );
  const recCutEarlier = extractExecRecruitmentData(recBaseByTipo, '2026-10-31');
  assert(
    recCutEarlier.monthlyCampaigns.every((r) => r.competencia <= '2026-10') &&
      recCutEarlier.weeklyPlatformRows.every((r) => r.competencia <= '2026-10'),
    'Corte temporal 2026-10-31 exclui registros de novembro e dezembro'
  );

  // =========================================================================
  // SUITE DEZEMBRO / SEMANA CRUZADA 30/11–06/12 + INTERVALO + CORTES AUTOMÁTICOS
  // =========================================================================
  console.log('\n--- TESTE DASHBOARD EXECUTIVO: SEMANA CRUZADA, INTERVALO E CORTES ---');

  const baseIntervalPool: Record<string, BaseDiariaRow[]> = {
    INTERVALO: [
      makeBaseRow({
        tipoRegistro: 'INTERVALO',
        indicador: 'lp_visitas_rd',
        unidade: 'Grupo',
        detalhe: 'PP',
        inicioPeriodo: '2026-11-30',
        fimPeriodo: '2026-12-06',
        valor: 6289,
        corteFonte: '2026-12-07',
        rowIndex: 1,
      }),
      makeBaseRow({
        tipoRegistro: 'INTERVALO',
        indicador: 'lp_conversoes_rd',
        unidade: 'Grupo',
        detalhe: 'Centro',
        inicioPeriodo: '2026-11-30',
        fimPeriodo: '2026-12-06',
        valor: 999,
        corteFonte: '2026-12-04',
        rowIndex: 2,
      }),
      makeBaseRow({
        tipoRegistro: 'INTERVALO',
        indicador: 'lp_conversoes_rd',
        unidade: 'Grupo',
        detalhe: 'Centro',
        inicioPeriodo: '2026-11-30',
        fimPeriodo: '2026-12-06',
        valor: 0,
        corteFonte: '2026-12-07',
        rowIndex: 3,
      }),
      makeBaseRow({
        tipoRegistro: 'INTERVALO',
        indicador: 'lp_conversoes_rd',
        unidade: 'Grupo',
        detalhe: 'Autismo',
        inicioPeriodo: '2026-11-30',
        fimPeriodo: '2026-12-06',
        valor: 5,
        status: 'INVALIDO',
        corteFonte: '2026-12-07',
        rowIndex: 4,
      }),
    ],
    DIF_INTERVALO: [
      makeBaseRow({
        tipoRegistro: 'DIF_INTERVALO',
        indicador: 'lp_conversoes_rd',
        unidade: 'Grupo',
        detalhe: 'PP',
        inicioPeriodo: '2026-11-30',
        fimPeriodo: '2026-12-06',
        valor: 49,
        corteFonte: '2026-12-07',
        rowIndex: 5,
      }),
    ],
  };

  const intervalRows = getBaseIntervalRows(baseIntervalPool, '2026-11-30', '2026-12-06', 'lp_conversoes_rd');
  assert(
    intervalRows.length === 2 &&
      getBaseIntervalValue(baseIntervalPool, '2026-11-30', '2026-12-06', 'lp_conversoes_rd', 'Grupo', 'Centro') === 0 &&
      getBaseIntervalValue(baseIntervalPool, '2026-11-30', '2026-12-06', 'lp_conversoes_rd', 'Grupo', 'PP') === 49 &&
      getBaseIntervalValue(baseIntervalPool, '2026-11-30', '2026-12-06', 'lp_conversoes_rd', 'Grupo', 'Autismo') === null,
    'getBaseIntervalRows combina INTERVALO + DIF_INTERVALO, deduplica por corteFonte mais recente, exclui INVALIDO e preserva zero confirmado (0 !== null)'
  );

  const emptyMonthTemplate = {
    corte: null,
    status: 'Fechado',
    leadsRdMarketing: null,
    negociacoesCrm: null,
    mqlOficial: null,
    sql: null,
    mqlOperacional: null,
    reunioesTotal: null,
    reunioesPd: null,
    reunioesPp: null,
    consultasPd: null,
    consultasPp: null,
    consultasTotal: null,
    cardsPd: null,
    cardsPp: null,
    cardsTotal: null,
    cardsOperacionais: null,
    reunioesOperacionais: null,
    capturaOperacional: null,
    cacRegistradoV6: null,
    investimentoKpi: null,
    metaAdsPd: null,
    googleAdsPd: null,
    metaAdsPp: null,
    googleAdsPp: null,
    investimentoPlataformas: null,
    entradasAdvPd: null,
    entradasAdvPp: null,
    ganhosAdvPd: null,
    ganhosAdvPp: null,
    perdasAdvPd: null,
    perdasAdvPp: null,
    desistenciasAdvPd: null,
    desistenciasAdvPp: null,
    novosClinicosPd: null,
    retornosClinicosPd: null,
    desistenciasLiminarPd: null,
    estoqueAdvHistorico: null,
    estoqueAdvReconstruido: null,
    estoqueFamiliasConciliado: null,
    estoqueCrmSemStandby: null,
    estoqueCrmPd: null,
    estoqueCrmPp: null,
    shareOfSearchPdPct: null,
    criativosPd: null,
    criativosPp: null,
    leadsLp: null,
    leadsLpComCard: null,
    mqlLp: null,
    visitasGeraisSiteKpi: null,
    sessoesLpGa4: null,
    visitasLpRd: null,
    conversoesLpRd: null,
    atendimentosMes: null,
    tmeMes: null,
    tmaMes: null,
    atendimentos4Semanas: null,
    tme4Semanas: null,
    tma4Semanas: null,
    inicio4SemAtend: null,
    fim4SemAtend: null,
    captura4Semanas: null,
    cards4Semanas: null,
    cacMovel4Semanas: null,
    inicioJanelaCac: null,
    fimJanelaCac: null,
    fonteCacMovel: '',
    amostraAdvClinica: null,
    mediaAdvClinicaDias: null,
    amostraDocClinica: null,
    mediaDocClinicaDias: null,
    mqlKpiAtual: null,
    reunioesKpiAtual: null,
    cardsKpiAtual: null,
    capturaKpiAtual: null,
    investimentoKpiAtual: null,
    cacKpiAtualRegistrado: null,
    corteKpiAtual: null,
    projecaoMql: null,
    observacoes: '',
    novosIdsAnunciosPdProxy: null,
    novosIdsAnunciosPpProxy: null,
    sessoesGa4Lp: null,
    capturaMovelBackup: null,
    cardsMoveisBackup: null,
  };

  const emptyWeekTemplate = {
    corteDisponivel: null,
    comercialCompleto: false,
    cargaAcumuladaInicial: false,
    mqlOperacional: null,
    reunioesTotal: null,
    reunioesPd: null,
    reunioesPp: null,
    cardsTotal: null,
    cardsPd: null,
    cardsPp: null,
    capturaKpi: null,
    capturaTagBackup: null,
    metaAdsPdBackup: null,
    googleAdsPdBackup: null,
    metaAdsPpBackup: null,
    googleAdsPpBackup: null,
    entradasAdvPd: null,
    entradasAdvPp: null,
    ganhosAdvPd: null,
    ganhosAdvPp: null,
    perdasAdvPd: null,
    perdasAdvPp: null,
    desistenciasPd: null,
    desistenciasPp: null,
    novosClinicosPd: null,
    retornosClinicosPd: null,
    desistenciasLiminarPd: null,
    atendimentos: null,
    tme: null,
    tma: null,
    criativosPdPrimeiraVeic: null,
    novosIdsAnunciosPdProxy: null,
    novosIdsAnunciosPpProxy: null,
    visitasSiteKpi: null,
    sessoesGa4Lp: null,
    capturaMovelBackup: null,
    cardsMoveisBackup: null,
    observacoes: '',
  };

  const decCrossMonthTabs: ParsedAllTabs = {
    historicoRows: [],
    gestaoMensal: [],
    execMensal: [
      { ...emptyMonthTemplate, competencia: '2026-11', status: 'Fechado', visitasGeraisSiteKpi: 82000, visitasLpRd: 45000, conversoesLpRd: 210, sessoesLpGa4: 50000 },
      { ...emptyMonthTemplate, competencia: '2026-12', corte: '2026-12-07', status: 'Parcial', visitasGeraisSiteKpi: 26397, visitasLpRd: 13872, conversoesLpRd: 43, sessoesLpGa4: 15146, mqlOperacional: 34, reunioesTotal: 11, reunioesPd: 9, reunioesPp: 2, cardsTotal: 3, cardsPd: 2, cardsPp: 1 },
    ],
    execSemanal: [
      {
        ...emptyWeekTemplate,
        semanaInicio: '2026-11-23',
        semanaFimCalendario: '2026-11-29',
        corteDisponivel: '2026-11-29',
        comercialCompleto: true,
        mqlOperacional: 71,
        reunioesTotal: 4,
        reunioesPd: 3,
        reunioesPp: 1,
        cardsTotal: 4,
        cardsPd: 3,
        cardsPp: 1,
        visitasSiteKpi: 22171,
        entradasAdvPd: 2,
        entradasAdvPp: 1,
      },
      {
        ...emptyWeekTemplate,
        semanaInicio: '2026-11-30',
        semanaFimCalendario: '2026-12-06',
        corteDisponivel: '2026-12-06',
        comercialCompleto: true,
        mqlOperacional: 30,
        reunioesTotal: 10,
        reunioesPd: 8,
        reunioesPp: 2,
        cardsTotal: 3,
        cardsPd: 2,
        cardsPp: 1,
        visitasSiteKpi: 23299,
        sessoesGa4Lp: [6879, 17, 42, 9669, 419],
        entradasAdvPd: 3,
        entradasAdvPp: 2,
      },
      {
        ...emptyWeekTemplate,
        semanaInicio: '2026-12-07',
        semanaFimCalendario: '2026-12-13',
        corteDisponivel: '2026-12-07',
        comercialCompleto: false,
        mqlOperacional: 4,
        reunioesTotal: 1,
        reunioesPd: 1,
        reunioesPp: 0,
        cardsTotal: 0,
        cardsPd: 0,
        cardsPp: 0,
        visitasSiteKpi: 3098,
      },
    ],
    execLps: [
      { competencia: '2026-12', landingPage: 'Próximos Passos', unidade: 'PP', leadsUnicos: 40, leadsComCard: 12, mql: 9, leadToMql: 0.225, sessoesGa4: 6000, visitasRd: 5600, conversoesRd: 39, corte: '2026-12-07', observacoes: '', idLpRd: '9351992', urlPublica: '', statusUrl: '', chavePagina: '' },
      { competencia: '2026-12', landingPage: 'Paralisia Cerebral', unidade: 'PD', leadsUnicos: 1, leadsComCard: 0, mql: 0, leadToMql: 0, sessoesGa4: 15, visitasRd: 15, conversoesRd: 0, corte: '2026-12-07', observacoes: '', idLpRd: '8984084', urlPublica: '', statusUrl: '', chavePagina: '' },
      { competencia: '2026-12', landingPage: 'Síndrome de Down', unidade: 'PD', leadsUnicos: 2, leadsComCard: 1, mql: 1, leadToMql: 0.5, sessoesGa4: 38, visitasRd: 40, conversoesRd: 0, corte: '2026-12-07', observacoes: '', idLpRd: '8984106', urlPublica: '', statusUrl: '', chavePagina: '' },
      { competencia: '2026-12', landingPage: 'Centro de Excelência', unidade: 'PD', leadsUnicos: 8, leadsComCard: 3, mql: 2, leadToMql: 0.25, sessoesGa4: 8700, visitasRd: 7817, conversoesRd: 0, corte: '2026-12-07', observacoes: '', idLpRd: '9012744', urlPublica: '', statusUrl: '', chavePagina: '' },
      { competencia: '2026-12', landingPage: 'Tratamento Autismo', unidade: 'PD', leadsUnicos: 4, leadsComCard: 2, mql: 1, leadToMql: 0.25, sessoesGa4: 393, visitasRd: 400, conversoesRd: 4, corte: '2026-12-07', observacoes: '', idLpRd: '8981321', urlPublica: '', statusUrl: '', chavePagina: '' },
    ],
    temposComerciais: [],
    aquisicaoClinica: [
      { dataInicioClinico: '2026-12-03', competencia: '2026-12', nAdv: 0, somaDiasAdv: 0, mediaDiasAdv: null, nDoc: 0, somaDiasDoc: 0, mediaDiasDoc: null, corteClinico: '2026-12-03', fonte: 'Base Clínica' },
    ],
    metaPpLatest: { campanhas: [], anuncios: [], all: [] },
    fontesERegras: [
      // Antigos estáticos de Cobertura devem ser superados pelos cortes mais novos dos dados
      { categoria: 'Cobertura', chave: 'gaCut', competenciaOuCorte: '2026-10-22', escopo: 'Grupo', valorNumerico: null, valorTexto: '2026-10-22', fonte: '', observacoes: '' },
      { categoria: 'Cobertura', chave: 'mediaCut', competenciaOuCorte: '2026-10-22', escopo: 'Grupo', valorNumerico: null, valorTexto: '2026-10-22', fonte: '', observacoes: '' },
      { categoria: 'Cobertura', chave: 'clinicalCut', competenciaOuCorte: '2026-11-23', escopo: 'Grupo', valorNumerico: null, valorTexto: '2026-11-23', fonte: '', observacoes: '' },
    ],
    baseDiaria: [
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_visitas_rd', detalhe: 'Próximos Passos (9351992)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 6289, corteFonte: '2026-12-07', rowIndex: 1 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_visitas_rd', detalhe: 'Paralisia Cerebral (8984084)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 16, corteFonte: '2026-12-07', rowIndex: 2 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_visitas_rd', detalhe: 'Síndrome de Down (8984106)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 43, corteFonte: '2026-12-07', rowIndex: 3 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_visitas_rd', detalhe: 'Centro de Excelência (9012744)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 8538, corteFonte: '2026-12-07', rowIndex: 4 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_visitas_rd', detalhe: 'Tratamento Autismo (8981321)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 431, corteFonte: '2026-12-07', rowIndex: 5 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_conversoes_rd', detalhe: 'Próximos Passos (9351992)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 49, corteFonte: '2026-12-07', rowIndex: 6 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_conversoes_rd', detalhe: 'Paralisia Cerebral (8984084)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-07', rowIndex: 7 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_conversoes_rd', detalhe: 'Síndrome de Down (8984106)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-07', rowIndex: 8 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_conversoes_rd', detalhe: 'Centro de Excelência (9012744)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-07', rowIndex: 9 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_conversoes_rd', detalhe: 'Tratamento Autismo (8981321)', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 5, corteFonte: '2026-12-07', rowIndex: 10 }),
      makeBaseRow({ tipoRegistro: 'DIF_INTERVALO', indicador: 'captura_kpi', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 12000, corteFonte: '2026-12-07', rowIndex: 11 }),
    ],
    baseDiariaByTipo: {},
    ga4Paginas: [],
    hasGa4Pages: false,
    hasComplementaryTabs: true,
    hasBaseDiaria: true,
  };
  decCrossMonthTabs.baseDiaria.forEach((r: BaseDiariaRow) => {
    if (!decCrossMonthTabs.baseDiariaByTipo[r.tipoRegistro]) decCrossMonthTabs.baseDiariaByTipo[r.tipoRegistro] = [];
    decCrossMonthTabs.baseDiariaByTipo[r.tipoRegistro].push(r);
  });

  const decExec = buildExecDataset(decCrossMonthTabs, {}, {});
  const novMonths = getExecSelectedMonths(decExec, 'month', '2026-11', '2026-11', '2026-11');
  const decMonths = getExecSelectedMonths(decExec, 'month', '2026-12', '2026-12', '2026-12');
  const refNov = getExecReferenceWeek(decExec, 'month', '', novMonths);
  const refDec = getExecReferenceWeek(decExec, 'month', '', decMonths);

  assert(
    refNov?.week === '2026-11-23' && refDec?.week === '2026-11-30',
    'Semana cruzada 30/11–06/12 pertence a dezembro pela data de encerramento (06/12), preservando 23/11 em novembro'
  );
  assert(
    getExecWeeksBelongingToMonth(decExec, '2026-11').every((x) => x.week !== '2026-11-30') &&
      getExecWeeksBelongingToMonth(decExec, '2026-12').some((x) => x.week === '2026-11-30'),
    'getExecWeeksBelongingToMonth atribui 30/11–06/12 exclusivamente a dezembro sem duplicar em novembro'
  );

  const decWeekLp = getExecWeekLP(refDec, 'all');
  const decPeriodLp = getExecLpTrafficInfo(decExec, decMonths, 'all');
  const decCrmLps = getExecLpPeriodTotals(decExec, decMonths, 'all', false);
  assert(
    refDec?.mql === 30 &&
      refDec?.meet === 10 &&
      refDec?.meetPD === 8 &&
      refDec?.meetPP === 2 &&
      refDec?.card === 3 &&
      refDec?.cardPD === 2 &&
      refDec?.cardPP === 1 &&
      refDec?.siteVisitsKpi === 23299 &&
      refDec?.inPD === 3 &&
      refDec?.inPP === 2 &&
      decWeekLp.gaSessions === 17026 &&
      decWeekLp.rdVisits === 15317 &&
      decWeekLp.conv === 54 &&
      decWeekLp.rows?.[1]?.[1] === 0 &&
      decWeekLp.rows?.[2]?.[1] === 0 &&
      decWeekLp.rows?.[3]?.[1] === 0,
    'Semana 30/11–06/12 valida: 30 MQLs, 10 reuniões (8/2), 3 cards (2/1), 23.299 acessos, 17.026 GA4 LPs, 15.317 visitas RD, 54 conv RD (0 preservado), 5 esteira (3/2)'
  );
  assert(
    decPeriodLp.gaSessions === 15146 &&
      decPeriodLp.traffic === 13872 &&
      decPeriodLp.conv === 43 &&
      decCrmLps[0] === 55,
    'Separação estrita entre sessões GA4 LPs (15.146), visitas RD (13.872), eventos conversão RD (43) e leads únicos CRM (55)'
  );
  assert(
    decExec.cut === '2026-12-07' &&
      decExec.coverage.gaCut === '2026-12-07' &&
      decExec.coverage.mediaCut === '2026-12-07' &&
      decExec.coverage.clinicalCut === '2026-12-03',
    'Datas de corte atualizam automaticamente pelas fontes mais recentes (cut/gaCut/mediaCut=07/12, clinicalCut=03/12)'
  );

  // =========================================================================
  // SUITE 27: Resolução Centralizada de Períodos, Deduplicação ACUM_MES/FOTOGRAFIA, Gestão e Aquisição Jurídica MQL->ADV
  // =========================================================================
  console.log('\n[Suite 27] Períodos Centralizados, Base Diária, Gestão & Aquisição Jurídica MQL->ADV...');

  const dec7RefDate = new Date('2026-12-07T12:00:00-03:00');
  const resDec7 = resolveLastCompleteWeek('2026-12', {
    cutIso: '2026-12-07',
    currentDate: dec7RefDate,
    allowFallbackPreviousMonth: false,
  });
  assert(
    resDec7?.weekStartStr === '2026-11-30' &&
      resDec7?.weekEndStr === '2026-12-06' &&
      resDec7?.periodLabel === '30/11/2026 a 06/12/2026' &&
      resDec7?.isCrossMonth === true,
    'resolveLastCompleteWeek com corte 07/12/2026 retorna semana cruzada 30/11/2026 a 06/12/2026'
  );

  const partialDec7 = resolveCurrentPartialWeek({
    cutIso: '2026-12-07',
    currentDate: dec7RefDate,
  });
  assert(
    partialDec7?.weekStartStr === '2026-12-07' &&
      partialDec7?.weekEndStr === '2026-12-13' &&
      partialDec7?.observedEndStr === '2026-12-07' &&
      partialDec7?.isPartial === true,
    'resolveCurrentPartialWeek separa semana em andamento 07/12 a 13/12/2026 (corte 07/12) sem tratá-la como fechada'
  );

  const roll4 = resolveRolling4Weeks('2026-12-06');
  assert(
    roll4?.startIso === '2026-11-09' &&
      roll4?.endIso === '2026-12-06' &&
      roll4?.days === 28,
    'resolveRolling4Weeks(06/12/2026) resolve janela móvel de 4 semanas 09/11/2026 a 06/12/2026'
  );

  assert(
    doesWeekBelongToMonth('2026-12-28', '2027-01') === true &&
      doesWeekBelongToMonth('2026-12-28', '2026-12') === false,
    'Semana cruzada de virada de ano 28/12/2026–03/01/2027 pertence exclusivamente a 2027-01'
  );

  const resBeforeFirstSunday = resolveLastCompleteWeek('2026-12', {
    cutIso: '2026-12-04',
    currentDate: new Date('2026-12-04T12:00:00-03:00'),
    allowFallbackPreviousMonth: false,
  });
  assert(
    resBeforeFirstSunday === null,
    'resolveLastCompleteWeek retorna null antes do primeiro domingo de dezembro quando fallback está desativado'
  );

  // Deduplicação ACUM_MES, FOTOGRAFIA e exclusão de DIA_ESTIMADO em DIA_EVENTO
  const snapPool: Record<string, BaseDiariaRow[]> = {
    ACUM_MES: [
      makeBaseRow({
        tipoRegistro: 'ACUM_MES',
        competencia: '2026-12',
        indicador: 'horas_economizadas',
        unidade: 'Grupo',
        inicioPeriodo: '2026-12-01',
        fimPeriodo: '2026-12-05',
        valor: 18.0,
        corteFonte: '2026-12-05',
        rowIndex: 1,
      }),
      makeBaseRow({
        tipoRegistro: 'ACUM_MES',
        competencia: '2026-12',
        indicador: 'horas_economizadas',
        unidade: 'Grupo',
        inicioPeriodo: '2026-12-01',
        fimPeriodo: '2026-12-07',
        valor: 30.15,
        corteFonte: '2026-12-07',
        rowIndex: 2,
      }),
    ],
    FOTOGRAFIA: [
      makeBaseRow({
        tipoRegistro: 'FOTOGRAFIA',
        indicador: 'horas_economizadas_pendentes_data',
        unidade: 'Grupo',
        valor: 22,
        corteFonte: '2026-12-07',
        rowIndex: 3,
      }),
    ],
    DIA_EVENTO: [
      makeBaseRow({
        tipoRegistro: 'DIA_EVENTO',
        dataReferencia: '2026-12-03',
        competencia: '2026-12',
        inicioPeriodo: null,
        fimPeriodo: null,
        indicador: 'aquisicao_mql_adv_card_dias',
        unidade: 'PD',
        detalhe: 'Card A',
        valor: 63.14,
        status: 'PROXY_CRIACAO_SDR',
        corteFonte: '2026-12-07',
        rowIndex: 4,
      }),
    ],
    DIA_ESTIMADO: [
      makeBaseRow({
        tipoRegistro: 'DIA_ESTIMADO',
        dataReferencia: '2026-12-04',
        competencia: '2026-12',
        inicioPeriodo: null,
        fimPeriodo: null,
        indicador: 'aquisicao_mql_adv_card_dias',
        unidade: 'PD',
        detalhe: 'Card Estimado',
        valor: 999,
        status: 'PROXY_CRIACAO_SDR',
        corteFonte: '2026-12-07',
        rowIndex: 5,
      }),
    ],
  };
  assert(
    getBaseAcumMesRows(snapPool, '2026-12', 'horas_economizadas', '2026-12-07').length === 1 &&
      getBaseAcumMesValue(snapPool, '2026-12', 'horas_economizadas', 'Grupo', undefined, '2026-12-07') === 30.15 &&
      getBaseFotografiaValue(snapPool, 'horas_economizadas_pendentes_data') === 22 &&
      getBaseDiaEventoRows(snapPool, 'aquisicao_mql_adv_card_dias', '2026-12-01', '2026-12-07', '2026-12-07').length === 1,
    'ACUM_MES deduplica snapshots sem somar (30,15), FOTOGRAFIA lê pendentes (22) e DIA_EVENTO exclui DIA_ESTIMADO'
  );

  // Adaptive fmtHours validation
  assert(
    fmtHours(41.15) === '41,15 h' &&
      fmtHours(30.15) === '30,15 h' &&
      fmtHours(24.5) === '24,5 h' &&
      fmtHours(11) === '11 h' &&
      fmtHours(0) === '0 h',
    'fmtHours preserva centésimos quando presentes (41,15 h / 30,15 h) e evita decimais desnecessários'
  );

  // Gestão cross-month Dec 2026 + fallback tempo_comercial + horas economizadas + pendências
  const gestaoDecTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    gestaoMensal: [
      {
        competencia: '2026-11',
        corteMqlsCards: '2026-11-30',
        status: 'Fechado',
        mqlsOperacionais: 210,
        cardsEnviados: 16,
        cardsPd: 10,
        cardsPp: 6,
        capturaOperacional: 72000,
        cacCalculado: 4500,
        cacRegistrado: 4500,
        conversaoMqlCardRatio: 16 / 210,
        mqlsPagosCrm: 180,
        mqlsOrganicosCrm: 30,
        mqlsSemFonteNoOrganico: 2,
        totalMqlsCrmOrigem: 210,
        pctMqlsPagos: 85.7,
        pctMqlsOrganicos: 14.3,
        diferencaCrmKpi: 0,
        amostraTempoComercial: 16,
        tempoMedioDias: 6.2,
        medianaTempoDias: 5.1,
        p75TempoDias: 8.4,
        maxTempoDias: 18.0,
        shareOfSearchPdPct: 8.9,
        horasEconomizadas: 11,
        registrosProdutividade: 2,
        corteCaptura: '2026-11-30',
        corteCrmOrigemTempo: '2026-11-30',
        observacoes: '',
        capturaPlataformas: null,
        cacPlataformas: null,
        cortePlataformas: null,
        diferencaCapturaVsKpi: null,
        statusConciliacaoMidia: '',
      },
      {
        competencia: '2026-12',
        corteMqlsCards: '2026-12-07',
        status: 'Parcial',
        mqlsOperacionais: 34,
        cardsEnviados: 3,
        cardsPd: 2,
        cardsPp: 1,
        capturaOperacional: 18500,
        cacCalculado: 6166.67,
        cacRegistrado: 6166.67,
        conversaoMqlCardRatio: 3 / 34,
        mqlsPagosCrm: 26,
        mqlsOrganicosCrm: 5,
        mqlsSemFonteNoOrganico: 1,
        totalMqlsCrmOrigem: 31,
        pctMqlsPagos: 83.87,
        pctMqlsOrganicos: 16.13,
        diferencaCrmKpi: -3,
        amostraTempoComercial: 7,
        tempoMedioDias: 4.9438,
        medianaTempoDias: 5.8808,
        p75TempoDias: 6.5,
        maxTempoDias: 10.2,
        shareOfSearchPdPct: 9.5,
        horasEconomizadas: 30.15,
        registrosProdutividade: 3,
        corteCaptura: '2026-12-07',
        corteCrmOrigemTempo: '2026-12-07',
        observacoes: '',
        capturaPlataformas: null,
        cacPlataformas: null,
        cortePlataformas: null,
        diferencaCapturaVsKpi: null,
        statusConciliacaoMidia: '',
      },
    ],
    baseDiaria: [
      ...decCrossMonthTabs.baseDiaria,
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'mql_kpi', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 30, corteFonte: '2026-12-07', rowIndex: 20 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'cards_kpi', unidade: 'Grupo', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 3, corteFonte: '2026-12-07', rowIndex: 21 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'cards_kpi', unidade: 'PD', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 2, corteFonte: '2026-12-07', rowIndex: 22 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'cards_kpi', unidade: 'PP', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 1, corteFonte: '2026-12-07', rowIndex: 23 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'investimento_kpi', unidade: 'Grupo', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 31957.62, corteFonte: '2026-12-07', rowIndex: 24 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'captura_kpi', unidade: 'Grupo', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 16497.2, corteFonte: '2026-12-07', rowIndex: 25 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'mql_crm_criacao', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 28, corteFonte: '2026-12-07', rowIndex: 26 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'mql_crm_pago', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 24, corteFonte: '2026-12-07', rowIndex: 27 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'mql_crm_organico', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 4, corteFonte: '2026-12-07', rowIndex: 28 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'mql_crm_sem_fonte', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 1, corteFonte: '2026-12-07', rowIndex: 29 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'tempo_comercial_amostra', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 7, corteFonte: '2026-12-07', rowIndex: 30 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'tempo_comercial_media', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 4.9438, corteFonte: '2026-12-07', rowIndex: 31 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'tempo_comercial_mediana', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 5.8808, corteFonte: '2026-12-07', rowIndex: 32 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'horas_economizadas', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 41.15, corteFonte: '2026-12-07', rowIndex: 33 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'registros_produtividade', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 4, corteFonte: '2026-12-07', rowIndex: 34 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', indicador: 'horas_economizadas_pendentes_data', unidade: 'Grupo', valor: 22, corteFonte: '2026-12-07', rowIndex: 35 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', indicador: 'registros_produtividade_pendentes_data', unidade: 'Grupo', valor: 1, corteFonte: '2026-12-07', rowIndex: 36 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', indicador: 'registros_produtividade_sem_frequencia', unidade: 'Grupo', valor: 1, corteFonte: '2026-12-07', rowIndex: 37 }),
    ],
  };
  gestaoDecTabs.baseDiariaByTipo = {};
  gestaoDecTabs.baseDiaria.forEach((r: BaseDiariaRow) => {
    if (!gestaoDecTabs.baseDiariaByTipo[r.tipoRegistro]) gestaoDecTabs.baseDiariaByTipo[r.tipoRegistro] = [];
    gestaoDecTabs.baseDiariaByTipo[r.tipoRegistro].push(r);
  });

  const effDataset = buildEffDataset(gestaoDecTabs, {}, {});
  const effDec = effDataset.months.find((m) => m.month === '2026-12')!;
  const effDecWk = effDec.lastCompleteWeek;
  const effSingleAgg = aggregateEffMonths([effDec]);
  assert(
    effDecWk.start === '2026-11-30' &&
      effDecWk.end === '2026-12-06' &&
      effDecWk.isPartialWeek === false &&
      Math.abs((effDecWk.invest ?? 0) - 31957.62) < 0.01 &&
      Math.abs((effDecWk.capture ?? 0) - 16497.2) < 0.01 &&
      Math.abs((effDecWk.cac ?? 0) - 16497.2 / 3) < 0.01 &&
      effDecWk.mql === 30 &&
      effDecWk.card === 3 &&
      effDecWk.pd === 2 &&
      effDecWk.pp === 1 &&
      effDecWk.originTotal === 28 &&
      effDecWk.paid === 24 &&
      effDecWk.organic === 4 &&
      effDecWk.unknown === 1 &&
      effDecWk.time.n === 7 &&
      Math.abs((effDecWk.time.mean ?? 0) - 4.9438) < 0.001 &&
      Math.abs((effDecWk.time.median ?? 0) - 5.8808) < 0.001 &&
      effDecWk.hours === 41.15 &&
      effDecWk.registrosProdutividade === 4 &&
      effDec.hours === 30.15 &&
      effSingleAgg.hours === 30.15 &&
      effSingleAgg.share === 9.5 &&
      effDataset.hoursPending.pendingHours === 22 &&
      effDataset.hoursPending.pendingCount === 1 &&
      effDataset.hoursPending.noFreqCount === 1,
    'Gestão Dec/2026 resolve semana 30/11–06/12, KPIs semanais, fallback tempo comercial SDR (4,94d/5,88d/n=7), horas (30,15h mês / 41,15h sem.) e pendências (22h/1)'
  );

  // Executivo Card 15: Tempo de aquisição jurídica (MQL -> ADV) oficial vs estimativa SDR vs histórico clínico preservado
  const legalAcqTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    execMensal: [
      { ...emptyMonthTemplate, competencia: '2026-11', status: 'Fechado', amostraAdvClinica: 3, mediaAdvClinicaDias: 254.6, corte: '2026-11-30' },
      { ...emptyMonthTemplate, competencia: '2026-12', status: 'Parcial', amostraAdvClinica: 1, mediaAdvClinicaDias: 195.0, corte: '2026-12-07' },
    ],
    aquisicaoClinica: [
      { dataInicioClinico: '2026-11-18', competencia: '2026-11', nAdv: 3, somaDiasAdv: 763.8, mediaDiasAdv: 254.6, nDoc: 3, somaDiasDoc: 600, mediaDiasDoc: 200, corteClinico: '2026-11-30', fonte: 'Base Clínica' },
      { dataInicioClinico: '2026-12-03', competencia: '2026-12', nAdv: 1, somaDiasAdv: 195.0, mediaDiasAdv: 195.0, nDoc: 1, somaDiasDoc: 150, mediaDiasDoc: 150, corteClinico: '2026-12-03', fonte: 'Base Clínica' },
    ],
    baseDiaria: [
      ...decCrossMonthTabs.baseDiaria,
      // Mês 2026-12 (ACUM_MES)
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_entradas', unidade: 'Grupo', detalhe: '', valor: 4, corteFonte: '2026-12-07', rowIndex: 100 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'Grupo', detalhe: '', valor: 0, corteFonte: '2026-12-07', rowIndex: 101 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_media_dias', unidade: 'Grupo', detalhe: '', valor: null, status: 'SEM_DATA_QUALIFICACAO', corteFonte: '2026-12-07', rowIndex: 102 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_proxy', unidade: 'Grupo', detalhe: '', valor: 2, corteFonte: '2026-12-07', rowIndex: 103 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_proxy_media_dias', unidade: 'Grupo', detalhe: '', valor: 55.77, numerador: 111.54, status: 'PROXY_CRIACAO_SDR', corteFonte: '2026-12-07', rowIndex: 104 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_entradas', unidade: 'PD', detalhe: '', valor: 3, corteFonte: '2026-12-07', rowIndex: 105 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'PD', detalhe: '', valor: 0, corteFonte: '2026-12-07', rowIndex: 106 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_proxy', unidade: 'PD', detalhe: '', valor: 1, corteFonte: '2026-12-07', rowIndex: 107 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_proxy_media_dias', unidade: 'PD', detalhe: '', valor: 63.14, numerador: 63.14, status: 'PROXY_CRIACAO_SDR', corteFonte: '2026-12-07', rowIndex: 108 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_entradas', unidade: 'PP', detalhe: '', valor: 1, corteFonte: '2026-12-07', rowIndex: 109 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'PP', detalhe: '', valor: 0, corteFonte: '2026-12-07', rowIndex: 110 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_proxy', unidade: 'PP', detalhe: '', valor: 1, corteFonte: '2026-12-07', rowIndex: 111 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_proxy_media_dias', unidade: 'PP', detalhe: '', valor: 48.4, numerador: 48.4, status: 'PROXY_CRIACAO_SDR', corteFonte: '2026-12-07', rowIndex: 112 }),
      // Semana 30/11–06/12 (INTERVALO)
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_entradas', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 5, corteFonte: '2026-12-07', rowIndex: 120 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-07', rowIndex: 121 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_media_dias', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: null, status: 'SEM_DATA_QUALIFICACAO', corteFonte: '2026-12-07', rowIndex: 122 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_amostra_proxy', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 1, corteFonte: '2026-12-07', rowIndex: 123 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_proxy_media_dias', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 63.14, numerador: 63.14, status: 'PROXY_CRIACAO_SDR', corteFonte: '2026-12-07', rowIndex: 124 }),
      // Janela 4 semanas 09/11–06/12 (INTERVALO)
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_entradas', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: 11, corteFonte: '2026-12-07', rowIndex: 130 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-07', rowIndex: 131 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_media_dias', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: null, status: 'SEM_DATA_QUALIFICACAO', corteFonte: '2026-12-07', rowIndex: 132 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_amostra_proxy', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: 6, corteFonte: '2026-12-07', rowIndex: 133 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_proxy_media_dias', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: 100.19, numerador: 601.14, status: 'PROXY_CRIACAO_SDR', corteFonte: '2026-12-07', rowIndex: 134 }),
      // Cards individuais (DIA_EVENTO) — incluindo PROXY_VINCULO_AMBIGUO que deve manter listagem sem entrar em proxyN
      makeBaseRow({ tipoRegistro: 'DIA_EVENTO', dataReferencia: '2026-12-02', competencia: '2026-12', inicioPeriodo: '2026-09-30', fimPeriodo: '2026-12-02', indicador: 'aquisicao_mql_adv_proxy_card_dias', unidade: 'PD', detalhe: 'Card 01', valor: 63.14, status: 'PROXY_CRIACAO_SDR', corteFonte: '2026-12-07', rowIndex: 140 }),
      makeBaseRow({ tipoRegistro: 'DIA_EVENTO', dataReferencia: '2026-12-04', competencia: '2026-12', inicioPeriodo: '2026-10-17', fimPeriodo: '2026-12-04', indicador: 'aquisicao_mql_adv_proxy_card_dias', unidade: 'PP', detalhe: 'Card 02', valor: 48.4, status: 'PROXY_CRIACAO_SDR', corteFonte: '2026-12-07', rowIndex: 141 }),
      makeBaseRow({ tipoRegistro: 'DIA_EVENTO', dataReferencia: '2026-12-05', competencia: '2026-12', inicioPeriodo: null, fimPeriodo: '2026-12-05', indicador: 'aquisicao_mql_adv_proxy_card_dias', unidade: 'PD', detalhe: 'Card Ambíguo', valor: null, status: 'PROXY_VINCULO_AMBIGUO', corteFonte: '2026-12-07', rowIndex: 142 }),
    ],
  };
  legalAcqTabs.baseDiariaByTipo = {};
  legalAcqTabs.baseDiaria.forEach((r: BaseDiariaRow) => {
    if (!legalAcqTabs.baseDiariaByTipo[r.tipoRegistro]) legalAcqTabs.baseDiariaByTipo[r.tipoRegistro] = [];
    legalAcqTabs.baseDiariaByTipo[r.tipoRegistro].push(r);
  });

  const legalExec = buildExecDataset(legalAcqTabs, {}, {});
  const legalDecMonths = getExecSelectedMonths(legalExec, 'month', '2026-12', '2026-12', '2026-12');
  const legalRefWeek = getExecReferenceWeek(legalExec, 'month', '', legalDecMonths);
  const legalSummary = getExecLegalAcquisitionSummary(legalExec, 'month', legalDecMonths, legalRefWeek, 'all');
  const clinicalRange = getExecAcquisitionRange(legalExec, '2026-12-01', '2026-12-07');

  assert(
    legalSummary.hasExactPeriod === false &&
      legalSummary.hasExactWeek === false &&
      legalSummary.hasExactRolling4 === false &&
      legalSummary.period.exactMean === null &&
      legalSummary.period.exactN === 0 &&
      legalSummary.period.exactStatus === 'SEM_DATA_QUALIFICACAO' &&
      Math.abs((legalSummary.period.proxyMean ?? 0) - 55.77) < 0.01 &&
      legalSummary.period.proxyN === 2 &&
      Math.abs((legalSummary.week.proxyMean ?? 0) - 63.14) < 0.01 &&
      legalSummary.week.proxyN === 1 &&
      Math.abs((legalSummary.rolling4.proxyMean ?? 0) - 100.19) < 0.01 &&
      legalSummary.rolling4.proxyN === 6 &&
      legalSummary.rolling4Range?.startIso === '2026-11-09' &&
      legalSummary.rolling4Range?.endIso === '2026-12-06' &&
      legalSummary.byUnit.find((u) => u.unit === 'PD')?.period.proxyN === 1 &&
      legalSummary.byUnit.find((u) => u.unit === 'PP')?.period.proxyN === 1 &&
      legalSummary.allCards.length === 3 &&
      Math.abs((clinicalRange.adv ?? 0) - 195.0) < 0.01 &&
      clinicalRange.n === 1,
    'Card 15 MQL->ADV preserva oficial sem data validada (null/SEM_DATA_QUALIFICACAO), separa estimativa SDR (55,8d mês / 63,1d sem / 100,2d 4s) com cards individuais e preserva histórico clínico (195d)'
  );

  // Cenário atualizado: MQL -> ADV oficial exato populado em Grupo, PD e PP (mês, semana, 4 semanas)
  const exactLegalAcqTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    baseDiaria: [
      ...decCrossMonthTabs.baseDiaria,
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_entradas', unidade: 'Grupo', detalhe: '', valor: 6, corteFonte: '2026-12-07', rowIndex: 200 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'Grupo', detalhe: '', valor: 5, corteFonte: '2026-12-07', rowIndex: 201 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_media_dias', unidade: 'Grupo', detalhe: '', valor: 18.4, numerador: 92.0, corteFonte: '2026-12-07', rowIndex: 202 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_entradas', unidade: 'PP', detalhe: '', valor: 2, corteFonte: '2026-12-07', rowIndex: 203 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'PP', detalhe: '', valor: 2, corteFonte: '2026-12-07', rowIndex: 204 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-07', indicador: 'aquisicao_mql_adv_media_dias', unidade: 'PP', detalhe: '', valor: 12.5, numerador: 25.0, corteFonte: '2026-12-07', rowIndex: 205 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_entradas', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 4, corteFonte: '2026-12-07', rowIndex: 206 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 3, corteFonte: '2026-12-07', rowIndex: 207 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_media_dias', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 14.2, corteFonte: '2026-12-07', rowIndex: 208 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_entradas', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: 14, corteFonte: '2026-12-07', rowIndex: 209 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_amostra_exata', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: 11, corteFonte: '2026-12-07', rowIndex: 210 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'aquisicao_mql_adv_media_dias', unidade: 'Grupo', detalhe: '', inicioPeriodo: '2026-11-09', fimPeriodo: '2026-12-06', valor: 21.8, corteFonte: '2026-12-07', rowIndex: 211 }),
    ],
  };
  exactLegalAcqTabs.baseDiariaByTipo = {};
  exactLegalAcqTabs.baseDiaria.forEach((r: BaseDiariaRow) => {
    if (!exactLegalAcqTabs.baseDiariaByTipo[r.tipoRegistro]) exactLegalAcqTabs.baseDiariaByTipo[r.tipoRegistro] = [];
    exactLegalAcqTabs.baseDiariaByTipo[r.tipoRegistro].push(r);
  });
  const exactExec = buildExecDataset(exactLegalAcqTabs, {}, {});
  const exactMonths = getExecSelectedMonths(exactExec, 'month', '2026-12', '2026-12', '2026-12');
  const exactWeek = getExecReferenceWeek(exactExec, 'month', '', exactMonths);
  const exactGrupo = getExecLegalAcquisitionSummary(exactExec, 'month', exactMonths, exactWeek, 'all');
  const exactPp = getExecLegalAcquisitionSummary(exactExec, 'month', exactMonths, exactWeek, 'PP');

  assert(
    exactGrupo.hasExactPeriod === true &&
      exactGrupo.hasExactWeek === true &&
      exactGrupo.hasExactRolling4 === true &&
      Math.abs((exactGrupo.period.exactMean ?? 0) - 18.4) < 0.01 &&
      exactGrupo.period.exactN === 5 &&
      exactGrupo.period.entries === 6 &&
      Math.abs((exactGrupo.week.exactMean ?? 0) - 14.2) < 0.01 &&
      exactGrupo.week.exactN === 3 &&
      Math.abs((exactGrupo.rolling4.exactMean ?? 0) - 21.8) < 0.01 &&
      exactGrupo.rolling4.exactN === 11 &&
      exactPp.hasExactPeriod === true &&
      Math.abs((exactPp.period.exactMean ?? 0) - 12.5) < 0.01 &&
      exactPp.period.exactN === 2,
    'Card 15 lê aquisicao_mql_adv_media_dias, aquisicao_mql_adv_amostra_exata e aquisicao_mql_adv_entradas no mês, semana, 4 semanas e PP'
  );

  // TME RD Conversas: sinalização exclusiva da semana 30/11/2026 a 06/12/2026
  assert(
    isTmeEstimatedWeek('2026-11-30', 24) === true &&
      isTmeEstimatedWeek('2026-11-30', 23.8) === true &&
      isTmeEstimatedWeek('2026-11-30', null) === false &&
      isTmeEstimatedWeek('2026-11-23', 24) === false &&
      isTmeEstimatedWeek('2026-12-07', 24) === false &&
      TME_ESTIMATED_NOTICE.includes('RD Conversas'),
    'Sinalização "Valor estimado" do TME aplica-se exclusivamente à semana 30/11/2026 a 06/12/2026 sem fixar o valor de 24 h'
  );

  // =========================================================================
  // SUITE 28: Funil Semanal das 5 LPs, Share of Search (5 marcas + competência) e leitura dinâmica >16.400 linhas
  // =========================================================================
  console.log('\n[Suite 28] Funil semanal das LPs, Share of Search & leitura dinâmica de linhas...');

  // 1. Leitura dinâmica de DASH BASE DIÁRIA acima de 16.400 linhas (zero truncamento)
  const bigBaseHeader = [
    'Chave', 'Tipo de registro', 'Indicador', 'Agregação', 'Competência', 'Data de referência',
    'Semana início', 'Início do período', 'Fim do período', 'Unidade', 'Detalhe', 'Valor',
    'Unidade de medida', 'Fonte', 'Corte da fonte', 'Status', 'Numerador', 'Denominador', 'Observações', 'Atualizado em',
  ];
  const fillerRows: any[][] = [];
  for (let idx = 0; idx < 16405; idx++) {
    fillerRows.push([
      `k-${idx}`, 'DIA_EVENTO', 'indicador_dummy', 'SOMA', '2026-11', '2026-11-15',
      '2026-11-09', '2026-11-15', '2026-11-15', 'PD', 'dummy', 1, 'qtd', 'Planilha', '2026-12-10', 'OK', '', '', '', '',
    ]);
  }
  const lpTailRows: any[][] = [
    ['k-lp-1', 'INTERVALO', 'lp_leads_unicos', 'SOMA', '2026-12', '2026-12-06', '2026-11-30', '2026-11-30', '2026-12-06', 'PP', '9351992 - Próximos Passos', 48, 'leads', 'RD', '2026-12-10', 'AUDITADO_SEMANA_FECHADA', '', '', '', '2026-12-10T10:00:00'],
    ['k-lp-2', 'INTERVALO', 'lp_leads_unicos', 'SOMA', '2026-12', '2026-12-06', '2026-11-30', '2026-11-30', '2026-12-06', 'PD', '8984084 - Paralisia Cerebral', 0, 'leads', 'RD', '2026-12-10', 'AUDITADO_SEMANA_FECHADA', '', '', '', '2026-12-10T10:00:00'],
    ['k-lp-3', 'INTERVALO', 'lp_leads_unicos', 'SOMA', '2026-12', '2026-12-06', '2026-11-30', '2026-11-30', '2026-12-06', 'PD', '8984106 - Síndrome de Down', 0, 'leads', 'RD', '2026-12-10', 'AUDITADO_SEMANA_FECHADA', '', '', '', '2026-12-10T10:00:00'],
    ['k-lp-4', 'INTERVALO', 'lp_leads_unicos', 'SOMA', '2026-12', '2026-12-06', '2026-11-30', '2026-11-30', '2026-12-06', 'PD', '9012744 - Centro de Excelência', 0, 'leads', 'RD', '2026-12-10', 'AUDITADO_SEMANA_FECHADA', '', '', '', '2026-12-10T10:00:00'],
    ['k-lp-5', 'INTERVALO', 'lp_leads_unicos', 'SOMA', '2026-12', '2026-12-06', '2026-11-30', '2026-11-30', '2026-12-06', 'PD', '8981321 - Tratamento Autismo', 5, 'leads', 'RD', '2026-12-10', 'AUDITADO_SEMANA_FECHADA', '', '', '', '2026-12-10T10:00:00'],
  ];
  const parsedLargeTabs = parseAllComplementaryTabs([
    { range: "'DASH BASE DIÁRIA'!A1:T16420", values: [bigBaseHeader, ...fillerRows, ...lpTailRows] },
  ]);
  assert(
    parsedLargeTabs.baseDiaria.length === 16410 &&
      getBaseIntervalValue(parsedLargeTabs.baseDiariaByTipo, '2026-11-30', '2026-12-06', 'lp_leads_unicos', 'PP', '9351992 - Próximos Passos') === 48,
    'parseAllComplementaryTabs lê dinamicamente >16.400 linhas de DASH BASE DIÁRIA sem truncamento'
  );

  // 2. Funil semanal das 5 LPs (sem somar DIA_EVENTO ou ACUM_MES, filtros PD/PP/Grupo e ausência ≠ zero)
  const lpFunnelTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    execMensal: [
      { ...emptyMonthTemplate, competencia: '2026-01', status: 'Fechado', shareOfSearchPdPct: 5.5, corte: '2026-01-31' },
      { ...emptyMonthTemplate, competencia: '2026-11', status: 'Fechado', shareOfSearchPdPct: 8.65, corte: '2026-11-30' },
      { ...emptyMonthTemplate, competencia: '2026-12', status: 'Parcial', shareOfSearchPdPct: 8.65, corte: '2026-12-10' },
    ],
    execSemanal: [
      {
        ...decCrossMonthTabs.execSemanal[0], // 2026-11-23 (sem registros INTERVALO de funil LP)
        semanaInicio: '2026-11-23',
        corteDisponivel: '2026-11-29',
      },
      {
        ...decCrossMonthTabs.execSemanal[1], // 2026-11-30 (semana cruzada nov/dez)
        semanaInicio: '2026-11-30',
        corteDisponivel: '2026-12-06',
      },
    ],
    execLps: [
      { landingPage: 'Próximos Passos', competencia: '2026-12', idLpRd: '9351992', unidade: 'PP', leadsUnicos: 80, leadsComCard: 12, mql: 9, leadToMql: 9 / 80, corte: '2026-12-10', visitasRd: 12000, conversoesRd: 45, sessoesGa4: 13500, observacoes: '', urlPublica: '', statusUrl: '', chavePagina: '' },
      { landingPage: 'Paralisia Cerebral', competencia: '2026-12', idLpRd: '8984084', unidade: 'PD', leadsUnicos: 1, leadsComCard: 0, mql: 0, leadToMql: 0, corte: '2026-12-10', visitasRd: 900, conversoesRd: 2, sessoesGa4: 1100, observacoes: '', urlPublica: '', statusUrl: '', chavePagina: '' },
      { landingPage: 'Síndrome de Down', competencia: '2026-12', idLpRd: '8984106', unidade: 'PD', leadsUnicos: 0, leadsComCard: 0, mql: 0, leadToMql: null, corte: '2026-12-10', visitasRd: 400, conversoesRd: 1, sessoesGa4: 500, observacoes: '', urlPublica: '', statusUrl: '', chavePagina: '' },
      { landingPage: 'Centro de Excelência', competencia: '2026-12', idLpRd: '9012744', unidade: 'PD', leadsUnicos: 1, leadsComCard: 1, mql: 0, leadToMql: 0, corte: '2026-12-10', visitasRd: 700, conversoesRd: 1, sessoesGa4: 900, observacoes: '', urlPublica: '', statusUrl: '', chavePagina: '' },
      { landingPage: 'Tratamento Autismo', competencia: '2026-12', idLpRd: '8981321', unidade: 'PD', leadsUnicos: 6, leadsComCard: 1, mql: 1, leadToMql: 1 / 6, corte: '2026-12-10', visitasRd: 1317, conversoesRd: 5, sessoesGa4: 1026, observacoes: '', urlPublica: '', statusUrl: '', chavePagina: '' },
    ],
    fontesERegras: [
      { categoria: 'Share of Search', chave: 'Proximo Degrau', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 480, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Marca B', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 480, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Marca C', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 390, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Marca D', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 1300, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Marca E', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 2900, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      // Linha de auditoria que antes fazia o rodapé mostrar "6 marcas"
      { categoria: 'Share of Search', chave: 'Consulta atual e revisão histórica novembro', competenciaOuCorte: '2026-12-10', escopo: 'PD', valorNumerico: 0.089552, valorTexto: '480/5360; referência 8,65% mantida', fonte: 'Semrush', observacoes: '' },
    ],
    baseDiaria: [
      ...decCrossMonthTabs.baseDiaria,
      // INTERVALO semanal (30/11 a 06/12) para as 5 LPs
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_leads_unicos', unidade: 'PP', detalhe: '9351992', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 48, corteFonte: '2026-12-10', rowIndex: 300 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_leads_unicos', unidade: 'PD', detalhe: '8984084', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 301 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_leads_unicos', unidade: 'PD', detalhe: '8984106', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 302 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_leads_unicos', unidade: 'PD', detalhe: '9012744', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 303 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_leads_unicos', unidade: 'PD', detalhe: '8981321', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 5, corteFonte: '2026-12-10', rowIndex: 304 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_com_card_crm', unidade: 'PP', detalhe: '9351992', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 6, corteFonte: '2026-12-10', rowIndex: 305 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_com_card_crm', unidade: 'PD', detalhe: '8984084', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 306 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_com_card_crm', unidade: 'PD', detalhe: '8984106', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 307 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_com_card_crm', unidade: 'PD', detalhe: '9012744', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 308 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_com_card_crm', unidade: 'PD', detalhe: '8981321', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 309 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_mql', unidade: 'PP', detalhe: '9351992', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 5, corteFonte: '2026-12-10', rowIndex: 310 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_mql', unidade: 'PD', detalhe: '8984084', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 311 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_mql', unidade: 'PD', detalhe: '8984106', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 312 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_mql', unidade: 'PD', detalhe: '9012744', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 313 }),
      makeBaseRow({ tipoRegistro: 'INTERVALO', indicador: 'lp_mql', unidade: 'PD', detalhe: '8981321', inicioPeriodo: '2026-11-30', fimPeriodo: '2026-12-06', valor: 0, corteFonte: '2026-12-10', rowIndex: 314 }),
      // Registros DIA_EVENTO e ACUM_MES que NÃO devem ser somados na leitura semanal
      makeBaseRow({ tipoRegistro: 'DIA_EVENTO', dataReferencia: '2026-12-02', inicioPeriodo: '2026-12-02', fimPeriodo: '2026-12-02', indicador: 'lp_leads_unicos', unidade: 'PP', detalhe: '9351992', valor: 99, corteFonte: '2026-12-10', rowIndex: 315 }),
      makeBaseRow({ tipoRegistro: 'ACUM_MES', competencia: '2026-12', inicioPeriodo: '2026-12-01', fimPeriodo: '2026-12-10', indicador: 'lp_leads_unicos', unidade: 'PP', detalhe: '9351992', valor: 80, corteFonte: '2026-12-10', rowIndex: 316 }),
      // FOTOGRAFIA referenciando novembro para Share of Search de dezembro
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_referencia_mensal', unidade: 'PD', detalhe: '2026-11', valor: 0.0865, corteFonte: '2026-12-10', rowIndex: 317 }),
    ],
  };
  lpFunnelTabs.baseDiariaByTipo = {};
  lpFunnelTabs.baseDiaria.forEach((r: BaseDiariaRow) => {
    if (!lpFunnelTabs.baseDiariaByTipo[r.tipoRegistro]) lpFunnelTabs.baseDiariaByTipo[r.tipoRegistro] = [];
    lpFunnelTabs.baseDiariaByTipo[r.tipoRegistro].push(r);
  });

  const lpFunnelExec = buildExecDataset(lpFunnelTabs, {}, {});
  const lpDecMonths = getExecSelectedMonths(lpFunnelExec, 'month', '2026-12', '2026-12', '2026-12');
  const lpNovMonths = getExecSelectedMonths(lpFunnelExec, 'month', '2026-11', '2026-11', '2026-11');
  const lpDecWeek = getExecReferenceWeek(lpFunnelExec, 'month', '', lpDecMonths);
  const lpNovWeek = lpFunnelExec.weeks.find((w) => w.week === '2026-11-23') || null;

  const monthlyAll = getExecLpPeriodTotals(lpFunnelExec, lpDecMonths, 'all', false);
  const weeklyAll = getExecWeekLP(lpDecWeek, 'all');
  const weeklyPD = getExecWeekLP(lpDecWeek, 'PD');
  const weeklyPP = getExecWeekLP(lpDecWeek, 'PP');
  const weeklyMissing = getExecWeekLP(lpNovWeek, 'all');

  assert(
    lpDecWeek?.week === '2026-11-30' &&
      monthlyAll[0] === 88 &&
      monthlyAll[1] === 14 &&
      monthlyAll[2] === 10 &&
      Math.abs((monthlyAll[2]! / monthlyAll[0]!) * 100 - 11.3636) < 0.01 &&
      weeklyAll.leads === 53 &&
      weeklyAll.cards === 6 &&
      weeklyAll.mql === 5 &&
      Math.abs((weeklyAll.leadToMql ?? 0) * 100 - 9.4339) < 0.01 &&
      weeklyPD.leads === 5 &&
      weeklyPD.cards === 0 &&
      weeklyPD.mql === 0 &&
      weeklyPP.leads === 48 &&
      weeklyPP.cards === 6 &&
      weeklyPP.mql === 5 &&
      weeklyMissing.leads === null &&
      weeklyMissing.cards === null &&
      weeklyMissing.mql === null &&
      weeklyMissing.leadToMql === null,
    'Funil semanal LP lê exclusivamente INTERVALO (53 leads / 6 cards / 5 MQLs / 9,43%; PD=5/0/0; PP=48/6/5), nunca soma DIA_EVENTO/ACUM_MES e preserva null vs 0'
  );

  // 3. Share of Search: 5 marcas e referência mensal validada (novembro 8,65% mantido em dezembro até atualização)
  const sosBrands = getShareBrands(lpFunnelTabs.fontesERegras);
  const sosDec = getExecShareOfSearchInfo(lpFunnelExec, lpDecMonths);
  const sosNov = getExecShareOfSearchInfo(lpFunnelExec, lpNovMonths);
  assert(
    sosBrands.length === 5 &&
      lpFunnelExec.brands.length === 5 &&
      sosDec.value === 8.65 &&
      sosDec.competence === '2026-11' &&
      sosDec.isCarriedForward === true &&
      sosNov.value === 8.65 &&
      sosNov.competence === '2026-11' &&
      sosNov.isCarriedForward === false,
    'Share of Search filtra exatamente 5 marcas monitoradas e mantém 8,65% com competência de novembro (2026-11) quando dezembro ainda referencia novembro'
  );

  // Quando uma nova competência de dezembro for publicada/validada (sem referencia_mensal de novembro ou com share_of_search_pd mais recente)
  const sosUpdatedExec: ExecDataset = {
    ...lpFunnelExec,
    months: lpFunnelExec.months.map((mx) =>
      mx.month === '2026-12' ? { ...mx, share: 9.2 } : mx
    ),
    baseDiariaByTipo: {
      ...lpFunnelExec.baseDiariaByTipo,
      FOTOGRAFIA: [
        ...lpFunnelExec.baseDiariaByTipo.FOTOGRAFIA,
        makeBaseRow({
          tipoRegistro: 'FOTOGRAFIA',
          competencia: '2026-12',
          indicador: 'share_of_search_pd',
          unidade: 'PD',
          valor: 0.092,
          corteFonte: '2026-12-31',
          rowIndex: 399,
        }),
      ],
    },
    cut: '2026-12-31',
  };
  const sosDecUpdated = getExecShareOfSearchInfo(
    sosUpdatedExec,
    getExecSelectedMonths(sosUpdatedExec, 'month', '2026-12', '2026-12', '2026-12')
  );
  assert(
    sosDecUpdated.value === 9.2 &&
      sosDecUpdated.competence === '2026-12' &&
      sosDecUpdated.isCarriedForward === false,
    'Share of Search atualiza automaticamente para dezembro (2026-12) assim que uma nova medição validada é publicada'
  );

  // =========================================================================
  // SUITE 29: Indicador SQL (DASH EXECUTIVO MENSAL + fallback ACUM_MES sql_relatorio + Acumulado)
  // =========================================================================
  console.log('\n[Suite 29] Indicador SQL no Dashboard Executivo...');

  const sqlMensalFixtures = [
    { comp: '2026-01', sql: null, corte: '2026-01-31', status: 'Fechado' },
    { comp: '2026-02', sql: null, corte: '2026-02-28', status: 'Fechado' },
    { comp: '2026-03', sql: null, corte: '2026-03-31', status: 'Fechado' },
    { comp: '2026-04', sql: null, corte: '2026-04-30', status: 'Fechado' },
    { comp: '2026-05', sql: 123, corte: '2026-05-31', status: 'Fechado' },
    { comp: '2026-06', sql: 133, corte: '2026-06-30', status: 'Fechado' },
    { comp: '2026-07', sql: 110, corte: '2026-07-31', status: 'Fechado' },
    { comp: '2026-08', sql: 104, corte: '2026-08-31', status: 'Fechado' },
    { comp: '2026-09', sql: 139, corte: '2026-09-30', status: 'Fechado' },
    { comp: '2026-10', sql: 109, corte: '2026-10-31', status: 'Fechado' },
    { comp: '2026-11', sql: 154, corte: '2026-11-30', status: 'Fechado' },
    // Dezembro com em.sql = null para validar fallback ACUM_MES sql_relatorio deduplicado (sem somar snapshots)
    { comp: '2026-12', sql: null, corte: '2026-12-14', status: 'Parcial' },
  ];

  const sqlTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    execMensal: sqlMensalFixtures.map((f) => ({
      ...emptyMonthTemplate,
      competencia: f.comp,
      sql: f.sql,
      mqlOficial: 100,
      reunioesTotal: 30,
      cardsTotal: 15,
      corte: f.corte,
      status: f.status,
    })),
    baseDiaria: [
      makeBaseRow({
        tipoRegistro: 'ACUM_MES',
        competencia: '2026-11',
        inicioPeriodo: '2026-11-01',
        fimPeriodo: '2026-11-27',
        indicador: 'sql_relatorio',
        unidade: 'Grupo',
        detalhe: 'total',
        valor: 154,
        corteFonte: '2026-11-27',
        rowIndex: 500,
      }),
      makeBaseRow({
        tipoRegistro: 'ACUM_MES',
        competencia: '2026-11',
        inicioPeriodo: '2026-11-01',
        fimPeriodo: '2026-11-30',
        indicador: 'sql_relatorio',
        unidade: 'Grupo',
        detalhe: 'total',
        valor: 154,
        corteFonte: '2026-12-14',
        rowIndex: 501,
      }),
      makeBaseRow({
        tipoRegistro: 'ACUM_MES',
        competencia: '2026-12',
        inicioPeriodo: '2026-12-01',
        fimPeriodo: '2026-12-10',
        indicador: 'sql_relatorio',
        unidade: 'Grupo',
        detalhe: 'total',
        valor: 31,
        corteFonte: '2026-12-10',
        rowIndex: 502,
      }),
      makeBaseRow({
        tipoRegistro: 'ACUM_MES',
        competencia: '2026-12',
        inicioPeriodo: '2026-12-01',
        fimPeriodo: '2026-12-14',
        indicador: 'sql_relatorio',
        unidade: 'Grupo',
        detalhe: 'total',
        valor: 44,
        corteFonte: '2026-12-14',
        rowIndex: 503,
      }),
    ],
    baseDiariaByTipo: {},
  };
  sqlTabs.baseDiaria.forEach((r: BaseDiariaRow) => {
    if (!sqlTabs.baseDiariaByTipo[r.tipoRegistro]) sqlTabs.baseDiariaByTipo[r.tipoRegistro] = [];
    sqlTabs.baseDiariaByTipo[r.tipoRegistro].push(r);
  });

  const sqlExec = buildExecDataset(sqlTabs, {}, {});
  const sqlJan = getExecSqlPeriodSummary(getExecSelectedMonths(sqlExec, 'month', '2026-01', '2026-01', '2026-01'));
  const sqlNov = getExecSqlPeriodSummary(getExecSelectedMonths(sqlExec, 'month', '2026-11', '2026-11', '2026-11'));
  const sqlDec = getExecSqlPeriodSummary(getExecSelectedMonths(sqlExec, 'month', '2026-12', '2026-12', '2026-12'));
  const sqlYtd = getExecSqlPeriodSummary(getExecSelectedMonths(sqlExec, 'ytd', '2026-12', '2026-01', '2026-12'));
  const sqlJanApr = getExecSqlPeriodSummary(getExecSelectedMonths(sqlExec, 'range', '2026-12', '2026-01', '2026-04'));
  const sqlMayDec = getExecSqlPeriodSummary(getExecSelectedMonths(sqlExec, 'range', '2026-12', '2026-05', '2026-12'));

  assert(
    sqlJan.total === null &&
      sqlJan.coveredCount === 0 &&
      sqlNov.total === 154 &&
      sqlDec.total === 44 &&
      sqlJanApr.total === null &&
      sqlYtd.total === 916 &&
      sqlYtd.coveredCount === 8 &&
      sqlYtd.hasMissingMonths === true &&
      sqlYtd.firstCoveredMonth === '2026-05' &&
      sqlYtd.lastCoveredMonth === '2026-12' &&
      sqlMayDec.total === 916 &&
      sqlMayDec.hasMissingMonths === false,
    'SQL lê histórico oficial sem jan–abr, usa fallback ACUM_MES deduplicado sem somar snapshots (44 em dez) e acumula Mai–Dez = 916'
  );

  // =========================================================================
  // SUITE 30: Share of Search (Histórico 5 marcas dez/26 + Redes Estratégicas + Concorrentes por UF)
  // =========================================================================
  console.log('\n[Suite 30] Share of Search expandido (5 marcas dez, REDES_EMAIL_V1 e Concorrentes por UF)...');

  const sosExpandedTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    execMensal: [
      { ...emptyMonthTemplate, competencia: '2026-01', status: 'Fechado', shareOfSearchPdPct: 4.83, corte: '2026-01-31' },
      { ...emptyMonthTemplate, competencia: '2026-11', status: 'Fechado', shareOfSearchPdPct: 8.65, corte: '2026-11-30' },
      { ...emptyMonthTemplate, competencia: '2026-12', status: 'Parcial', shareOfSearchPdPct: 8.955223880597014, corte: '2026-12-14' },
    ],
    fontesERegras: [
      { categoria: 'Share of Search', chave: 'Próximo Degrau', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 480, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Bloomy', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 480, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Clínica Formare', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 390, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Genial Care', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 1300, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Instituto Singular', competenciaOuCorte: '2026-11', escopo: 'Brasil', valorNumerico: 2900, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Próximo Degrau', competenciaOuCorte: '2026-12', escopo: 'Brasil', valorNumerico: 480, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Bloomy', competenciaOuCorte: '2026-12', escopo: 'Brasil', valorNumerico: 590, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Clínica Formare', competenciaOuCorte: '2026-12', escopo: 'Brasil', valorNumerico: 390, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Genial Care', competenciaOuCorte: '2026-12', escopo: 'Brasil', valorNumerico: 1000, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Instituto Singular', competenciaOuCorte: '2026-12', escopo: 'Brasil', valorNumerico: 2900, valorTexto: 'Volume estimado', fonte: 'Semrush', observacoes: '' },
      // Linhas de resumo adicionadas na planilha que NÃO podem entrar na tabela de 5 marcas
      { categoria: 'Share of Search', chave: 'PD / cinco marcas', competenciaOuCorte: '2026-12', escopo: 'Brasil', valorNumerico: 0.08955223880597014, valorTexto: '480 / 5.360', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Redes estratégicas — cesta REDES_EMAIL_V1', competenciaOuCorte: '2026-12-14', escopo: 'Brasil', valorNumerico: 0.1825, valorTexto: '7 marcas', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Cadastro concorrentes e cobertura estadual', competenciaOuCorte: '2026-12-14', escopo: 'Brasil', valorNumerico: 46, valorTexto: '46 linhas', fonte: 'Semrush', observacoes: '' },
      { categoria: 'Share of Search', chave: 'Volume termos sugeridos por UF (consulta Brasil)', competenciaOuCorte: '2026-12-14', escopo: 'Brasil', valorNumerico: 22, valorTexto: '29 termos', fonte: 'Semrush', observacoes: '' },
    ],
    baseDiaria: [
      // Referência antiga de nov/26 + nova referência de dez/26 (mais recente)
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_referencia_mensal', unidade: 'PD', detalhe: '2026-11', valor: 0.0865, corteFonte: '2026-12-07', rowIndex: 600 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_referencia_mensal', unidade: 'PD', detalhe: '2026-12', valor: 0.08955223880597014, numerador: 480, denominador: 5360, corteFonte: '2026-12-14', status: 'COMPETENCIA_2026_12', rowIndex: 601 }),

      // REDES_EMAIL_V1 (Jan e Dez)
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-01', indicador: 'share_of_search_redes_total', unidade: 'Brasil', detalhe: 'REDES_EMAIL_V1', valor: 3640, corteFonte: '2026-12-14', rowIndex: 610 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_redes_total', unidade: 'Brasil', detalhe: 'REDES_EMAIL_V1', valor: 2630, corteFonte: '2026-12-14', rowIndex: 611 }),
      ...[
        { marca: 'Genial Care', jan: 1900, dec: 1000, unid: 7 },
        { marca: 'Próximo Degrau', jan: 320, dec: 480, unid: null },
        { marca: 'Grupo Matheus Alvares', jan: 590, dec: 480, unid: 18 },
        { marca: 'Grupo Conduzir', jan: 480, dec: 480, unid: null },
        { marca: 'Instituto do Autismo', jan: 260, dec: 140, unid: 11 },
        { marca: 'Espaço Terapêutico Cinthia França', jan: 70, dec: 30, unid: 7 },
        { marca: 'Rede Araujo Junqueira', jan: 20, dec: 20, unid: null },
      ].flatMap((b, i) => [
        makeBaseRow({
          tipoRegistro: 'FOTOGRAFIA',
          competencia: '2026-01',
          indicador: 'share_of_search_redes_volume',
          unidade: 'Brasil',
          detalhe: b.marca,
          valor: b.jan,
          corteFonte: '2026-12-14',
          observacoes: JSON.stringify({ marca: b.marca, termo: b.marca.toLowerCase(), cesta: 'REDES_EMAIL_V1', site: 'https://exemplo.br', unidades_email: b.unid, presenca_email: 'BR', ressalva: 'Teste', metodo: 'Cesta fixa 7 redes' }),
          rowIndex: 620 + i * 4,
        }),
        makeBaseRow({
          tipoRegistro: 'FOTOGRAFIA',
          competencia: '2026-01',
          indicador: 'share_of_search_redes_participacao',
          unidade: 'Brasil',
          detalhe: b.marca,
          valor: b.jan / 3640,
          numerador: b.jan,
          denominador: 3640,
          corteFonte: '2026-12-14',
          observacoes: JSON.stringify({ marca: b.marca, termo: b.marca.toLowerCase(), cesta: 'REDES_EMAIL_V1', site: 'https://exemplo.br', unidades_email: b.unid, presenca_email: 'BR', ressalva: 'Teste', metodo: 'Cesta fixa 7 redes' }),
          rowIndex: 621 + i * 4,
        }),
        makeBaseRow({
          tipoRegistro: 'FOTOGRAFIA',
          competencia: '2026-12',
          indicador: 'share_of_search_redes_volume',
          unidade: 'Brasil',
          detalhe: b.marca,
          valor: b.dec,
          corteFonte: '2026-12-14',
          observacoes: JSON.stringify({ marca: b.marca, termo: b.marca.toLowerCase(), cesta: 'REDES_EMAIL_V1', site: 'https://exemplo.br', unidades_email: b.unid, presenca_email: 'BR', ressalva: 'Teste', metodo: 'Cesta fixa 7 redes' }),
          rowIndex: 622 + i * 4,
        }),
        makeBaseRow({
          tipoRegistro: 'FOTOGRAFIA',
          competencia: '2026-12',
          indicador: 'share_of_search_redes_participacao',
          unidade: 'Brasil',
          detalhe: b.marca,
          valor: b.dec / 2630,
          numerador: b.dec,
          denominador: 2630,
          corteFonte: '2026-12-14',
          observacoes: JSON.stringify({ marca: b.marca, termo: b.marca.toLowerCase(), cesta: 'REDES_EMAIL_V1', site: 'https://exemplo.br', unidades_email: b.unid, presenca_email: 'BR', ressalva: 'Teste', metodo: 'Cesta fixa 7 redes' }),
          rowIndex: 623 + i * 4,
        }),
      ]),

      // Cobertura UF + Cadastro UF + Volumes + Variantes
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cobertura_uf', unidade: 'SP', detalhe: 'mapeamento', valor: 13, corteFonte: '2026-12-14', observacoes: JSON.stringify({ UF: 'SP', Região: 'Sudeste', 'Linhas mapeadas': 13, Status: 'Coberto', 'Próximo passo': 'Consolidar' }), rowIndex: 700 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cobertura_uf', unidade: 'MG', detalhe: 'mapeamento', valor: 5, corteFonte: '2026-12-14', observacoes: JSON.stringify({ UF: 'MG', Região: 'Sudeste', 'Linhas mapeadas': 5, Status: 'Parcial', 'Próximo passo': 'Mapear' }), rowIndex: 701 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cobertura_uf', unidade: 'CE', detalhe: 'mapeamento', valor: 4, corteFonte: '2026-12-14', observacoes: JSON.stringify({ UF: 'CE', Região: 'Nordeste', 'Linhas mapeadas': 4, Status: 'Parcial', 'Próximo passo': 'Mapear' }), rowIndex: 702 }),

      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'SP', detalhe: 'Grupo Matheus Alvares', valor: 1, corteFonte: '2026-12-14', status: 'CADASTRO_FONTE', observacoes: JSON.stringify({ UF: 'SP', Concorrente: 'Grupo Matheus Alvares', 'Prioridade p/ SoS': 'Alta', 'Termo de busca sugerido': 'matheus alvares autismo', 'Presença no estado': 'Interior SP', Tipo: 'Rede privada', 'Ambiguidade do termo': 'Baixa', 'Confiança da evidência': 'Alta', Observação: 'Proxy testada', Fonte: 'Site', 'URL da fonte': 'https://matheusalvares.com.br/', 'Site da clínica': 'https://matheusalvares.com.br/', divergencia: 'E-mail 18; planilha ~20 unidades.', email: { marca: 'Grupo Matheus Alvares', unidades: 18 }, incluir_na_cesta_ampliada: true }), rowIndex: 710 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'SP', detalhe: 'Rede Araujo Junqueira', valor: 1, corteFonte: '2026-12-14', status: 'COMPLEMENTO_EMAIL', observacoes: JSON.stringify({ UF: 'SP', Concorrente: 'Rede Araujo Junqueira', 'Prioridade p/ SoS': 'Alta (proposta; indicado no e-mail)', 'Termo de busca sugerido': 'clinica araujo junqueira', 'Presença no estado': 'SP', Tipo: 'Rede (e-mail)', 'Ambiguidade do termo': 'Validar', 'Confiança da evidência': 'Informado no e-mail', Observação: 'Multi-UF', Fonte: 'E-mail', 'URL da fonte': '', 'Site da clínica': 'https://redearaujojunqueira.com.br/', incluir_na_cesta_ampliada: true }), rowIndex: 711 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'MG', detalhe: 'Rede Araujo Junqueira', valor: 1, corteFonte: '2026-12-14', status: 'COMPLEMENTO_EMAIL', observacoes: JSON.stringify({ UF: 'MG', Concorrente: 'Rede Araujo Junqueira', 'Prioridade p/ SoS': 'Alta (proposta; indicado no e-mail)', 'Termo de busca sugerido': 'clinica araujo junqueira', 'Presença no estado': 'MG', Tipo: 'Rede (e-mail)', 'Ambiguidade do termo': 'Validar', 'Confiança da evidência': 'Informado no e-mail', Observação: 'Multi-UF', Fonte: 'E-mail', 'URL da fonte': '', 'Site da clínica': 'https://redearaujojunqueira.com.br/', incluir_na_cesta_ampliada: true }), rowIndex: 712 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'MG', detalhe: 'Santa Casa BH – Centro de Autismo', valor: 1, corteFonte: '2026-12-14', status: 'EXCLUIR_DO_DENOMINADOR', observacoes: JSON.stringify({ UF: 'MG', Concorrente: 'Santa Casa BH – Centro de Autismo', 'Prioridade p/ SoS': 'Excluir', 'Termo de busca sugerido': '—', 'Presença no estado': 'BH', Tipo: 'SUS', 'Ambiguidade do termo': '—', 'Confiança da evidência': 'Alta', Observação: 'Hospitalar/SUS', Fonte: 'Portal', incluir_na_cesta_ampliada: false }), rowIndex: 713 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'CE', detalhe: 'Semear Instituto', valor: 1, corteFonte: '2026-12-14', status: 'CADASTRO_FONTE', observacoes: JSON.stringify({ UF: 'CE', Concorrente: 'Semear Instituto', 'Prioridade p/ SoS': 'Média', 'Termo de busca sugerido': 'semear autismo', 'Presença no estado': 'Fortaleza', Tipo: 'Clínica privada', 'Ambiguidade do termo': 'Média', 'Confiança da evidência': 'Alta', Observação: 'Zero confirmado', Fonte: 'Site', incluir_na_cesta_ampliada: true }), rowIndex: 714 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'SP', detalhe: 'Próximo Degrau (baseline)', valor: 1, corteFonte: '2026-12-14', status: 'BASELINE', observacoes: JSON.stringify({ UF: 'SP', Concorrente: 'Próximo Degrau (baseline)', 'Prioridade p/ SoS': 'Alta', 'Termo de busca sugerido': 'próximo degrau autismo', 'Presença no estado': 'Barueri/Alphaville', Tipo: 'Rede privada', 'Ambiguidade do termo': 'Média', 'Confiança da evidência': 'Alta', Observação: 'Termo qualificado sem retorno', Fonte: 'Site', incluir_na_cesta_ampliada: true }), rowIndex: 715 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'CE', detalhe: 'Clínica Ambígua Sem Validação', valor: 1, corteFonte: '2026-12-14', status: 'CADASTRO_FONTE', observacoes: JSON.stringify({ UF: 'CE', Concorrente: 'Clínica Ambígua Sem Validação', 'Prioridade p/ SoS': 'Baixa', 'Termo de busca sugerido': 'clinica ambigua tea', 'Presença no estado': 'Fortaleza', Tipo: 'Clínica privada', 'Ambiguidade do termo': 'Alta', 'Confiança da evidência': 'Baixa', Observação: 'Nome genérico', Fonte: 'Site', incluir_na_cesta_ampliada: true }), rowIndex: 716 }),

      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_volume', unidade: 'Brasil', detalhe: 'matheus alvares autismo', valor: 0, corteFonte: '2026-12-14', status: 'ZERO_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Grupo Matheus Alvares', uf: ['SP'], termo: 'matheus alvares autismo', variante: 'matheus alvares' }), rowIndex: 720 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_volume', unidade: 'Brasil', detalhe: 'rede araujo junqueira', valor: null, corteFonte: '2026-12-14', status: 'SEM_RETORNO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Rede Araujo Junqueira', uf: ['SP', 'MG'], termo: 'rede araujo junqueira', variante: 'clinica araujo junqueira' }), rowIndex: 721 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_volume', unidade: 'Brasil', detalhe: 'semear autismo', valor: 0, corteFonte: '2026-12-14', status: 'ZERO_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Semear Instituto', uf: ['CE'], termo: 'semear autismo', variante: null }), rowIndex: 722 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_volume', unidade: 'Brasil', detalhe: 'próximo degrau autismo', valor: null, corteFonte: '2026-12-14', status: 'SEM_RETORNO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Próximo Degrau (baseline)', uf: ['SP'], termo: 'próximo degrau autismo', variante: 'proximo degrau' }), rowIndex: 723 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_volume', unidade: 'Brasil', detalhe: 'clinica ambigua tea', valor: null, corteFonte: '2026-12-14', status: 'SEM_RETORNO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Clínica Ambígua Sem Validação', uf: ['CE'], termo: 'clinica ambigua tea', variante: null }), rowIndex: 724 }),

      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_variante', unidade: 'Brasil', detalhe: 'matheus alvares autismo / matheus alvares', valor: 480, corteFonte: '2026-12-14', status: 'PROXY_ALTERNATIVA_NAO_ADITIVA', observacoes: JSON.stringify({ marca: 'Grupo Matheus Alvares', uf: ['SP'], termo_original: 'matheus alvares autismo', termo_alternativo: 'matheus alvares' }), rowIndex: 730 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_variante', unidade: 'Brasil', detalhe: 'rede araujo junqueira / clinica araujo junqueira', valor: 20, corteFonte: '2026-12-14', status: 'PROXY_ALTERNATIVA_NAO_ADITIVA', observacoes: JSON.stringify({ marca: 'Rede Araujo Junqueira', uf: ['SP', 'MG'], termo_original: 'rede araujo junqueira', termo_alternativo: 'clinica araujo junqueira' }), rowIndex: 731 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_mapeado_variante', unidade: 'Brasil', detalhe: 'próximo degrau autismo / proximo degrau', valor: 480, corteFonte: '2026-12-14', status: 'PROXY_ALTERNATIVA_NAO_ADITIVA', observacoes: JSON.stringify({ marca: 'Próximo Degrau (baseline)', uf: ['SP'], termo_original: 'próximo degrau autismo', termo_alternativo: 'proximo degrau' }), rowIndex: 732 }),

      // Garantir que Nacional / Brasil não entra como 28ª UF em cobertura_uf, mas continua acessível nos concorrentes
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cobertura_uf', unidade: 'Nacional', detalhe: 'mapeamento', valor: 3, corteFonte: '2026-12-14', observacoes: JSON.stringify({ UF: 'Nacional', Região: 'Nacional', 'Linhas mapeadas': 3, Status: 'Coberto' }), rowIndex: 735 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_cadastro_uf', unidade: 'Nacional', detalhe: 'Hapvida (baseline)', valor: 1, corteFonte: '2026-12-14', status: 'BASELINE', observacoes: JSON.stringify({ UF: 'Nacional', Concorrente: 'Hapvida (baseline)', 'Prioridade p/ SoS': 'Média', 'Termo de busca sugerido': 'hapvida tea', 'Presença no estado': 'Nacional', Tipo: 'Operadora', 'Confiança da evidência': 'Alta', 'Site da clínica': 'https://www.hapvida.com.br/site/', incluir_na_cesta_ampliada: true }), rowIndex: 736 }),

      // Termos expandidos com acento vs sem acento (Semrush diferencia ambos!)
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_termo_expandido', unidade: 'Brasil', detalhe: 'próximo degrau autismo', valor: 30, corteFonte: '2026-12-14', status: 'VOLUME_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Próximo Degrau', ufs: ['SP'], termo_original: 'proximo degrau', termo: 'próximo degrau autismo', classe: 'TERMO_SUGERIDO', trend: [0.2, 0.4, 0.8], cpc_usd: 1.45, concorrencia_ads: 0.32, dificuldade_seo: 24 }), rowIndex: 740 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_termo_expandido', unidade: 'Brasil', detalhe: 'proximo degrau autismo', valor: 10, corteFonte: '2026-12-14', status: 'VOLUME_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Próximo Degrau', ufs: ['SP'], termo_original: 'proximo degrau', termo: 'proximo degrau autismo', classe: 'VARIANTE_NAO_ADITIVA', trend: [0.1, 0.2, 0.5], cpc_usd: 1.1, concorrencia_ads: 0.2, dificuldade_seo: 18 }), rowIndex: 741 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_termo_expandido', unidade: 'Brasil', detalhe: 'matheus alvares', valor: 480, corteFonte: '2026-12-14', status: 'VOLUME_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Grupo Matheus Alvares', ufs: ['SP'], termo_original: 'matheus alvares autismo', termo: 'matheus alvares', classe: 'VARIANTE_NAO_ADITIVA', trend: [0.5, 0.7, 1.0], cpc_usd: 0.65, concorrencia_ads: 0.15, dificuldade_seo: 21 }), rowIndex: 742 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_termo_expandido', unidade: 'Brasil', detalhe: 'clinica ambigua generica', valor: 990, corteFonte: '2026-12-14', status: 'VOLUME_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Clínica Ambígua Sem Validação', ufs: ['CE'], termo_original: 'clinica ambigua tea', termo: 'clinica ambigua generica', classe: 'VARIANTE_NAO_ADITIVA', trend: [0.4, 0.5, 0.6], cpc_usd: 0.5, concorrencia_ads: 0.1, dificuldade_seo: 15 }), rowIndex: 743 }),

      // Histórico trimestral de termos (sem interpolação dos meses ausentes)
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-01', indicador: 'share_of_search_mapeado_historico', unidade: 'Brasil', detalhe: 'matheus alvares autismo', valor: 20, corteFonte: '2026-12-14', status: 'HISTORICO_ESTIMADO', observacoes: JSON.stringify({ marca: 'Grupo Matheus Alvares', ufs: ['SP'], termo: 'matheus alvares autismo' }), rowIndex: 750 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-10', indicador: 'share_of_search_mapeado_historico', unidade: 'Brasil', detalhe: 'matheus alvares autismo', valor: 0, corteFonte: '2026-12-14', status: 'ZERO_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ marca: 'Grupo Matheus Alvares', ufs: ['SP'], termo: 'matheus alvares autismo' }), rowIndex: 751 }),

      // SEO atual e histórico por domínio (separando domínio próprio vs subpasta de operadora e sem domínio confirmado)
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_seo_dominio_atual', unidade: 'Brasil', detalhe: 'matheusalvares.com.br', valor: 1520, corteFonte: '2026-12-14', status: 'CONSULTA_ATUAL_ESTIMADA', observacoes: JSON.stringify({ marca: 'Grupo Matheus Alvares', dominio: 'matheusalvares.com.br', escopo: 'Domínio próprio', rank: 894120, organic_keywords: 245, top3: 18, top4to10: 29, top10: 47, organic_traffic: 1520 }), rowIndex: 760 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_seo_dominio_atual', unidade: 'Brasil', detalhe: 'hapvida.com.br/site', valor: 84200, corteFonte: '2026-12-14', status: 'CONSULTA_ATUAL_ESTIMADA', observacoes: JSON.stringify({ marca: 'Hapvida (baseline)', dominio: 'hapvida.com.br/site', escopo: 'Subpasta de operadora', rank: 14200, organic_keywords: 4320, top3: 410, top4to10: 620, top10: 1030, organic_traffic: 84200 }), rowIndex: 761 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-12', indicador: 'share_of_search_seo_dominio_atual', unidade: 'Brasil', detalhe: 'Mindplace', valor: null, corteFonte: '2026-12-14', status: 'SEM_DOMINIO_PROPRIO_CONFIRMADO', observacoes: JSON.stringify({ marca: 'Mindplace', dominio: '', escopo: 'Sem domínio próprio confirmado', nota: 'Apenas Instagram' }), rowIndex: 762 }),
      makeBaseRow({ tipoRegistro: 'FOTOGRAFIA', competencia: '2026-11', indicador: 'share_of_search_seo_dominio', unidade: 'Brasil', detalhe: 'matheusalvares.com.br', valor: 1410, corteFonte: '2026-12-14', status: 'HISTORICO_ESTIMADO_SEMRUSH', observacoes: JSON.stringify({ competencia: '2026-11', marca: 'Grupo Matheus Alvares', dominio: 'matheusalvares.com.br', escopo: 'Domínio próprio', organic_keywords: 220, top3: 15, top4to10: 25, top10: 40, organic_traffic: 1410 }), rowIndex: 763 }),
    ],
    baseDiariaByTipo: {},
  };
  sosExpandedTabs.baseDiaria.forEach((r: BaseDiariaRow) => {
    if (!sosExpandedTabs.baseDiariaByTipo[r.tipoRegistro]) sosExpandedTabs.baseDiariaByTipo[r.tipoRegistro] = [];
    sosExpandedTabs.baseDiariaByTipo[r.tipoRegistro].push(r);
  });

  const sosExpExec = buildExecDataset(sosExpandedTabs, {}, {});
  const sosExpDecMonths = getExecSelectedMonths(sosExpExec, 'month', '2026-12', '2026-12', '2026-12');
  const sosExpDecInfo = getExecShareOfSearchInfo(sosExpExec, sosExpDecMonths);
  const sosBrandsDec = getExecShareBrandsForCompetence(sosExpExec, '2026-12');
  const sosBrandsNov = getExecShareBrandsForCompetence(sosExpExec, '2026-11');

  assert(
    sosExpExec.brands.length === 5 &&
      sosBrandsDec.length === 5 &&
      sosBrandsDec.reduce((a, b) => a + b.volume, 0) === 5360 &&
      sosBrandsNov.reduce((a, b) => a + b.volume, 0) === 5550 &&
      Math.abs((sosExpDecInfo.value ?? 0) - 8.9552) < 0.01 &&
      sosExpDecInfo.competence === '2026-12' &&
      sosExpDecInfo.isCarriedForward === false,
    'Histórico original prioriza referência mais recente de dez/2026 (8,96% = 480/5.360) e filtra estritamente as 5 marcas sem linhas-resumo'
  );

  const redesRes = getExecShareRedesData(sosExpExec, '2026-12');
  const decStandings = redesRes.standingsByMonth['2026-12'] || [];
  const pdDecStand = decStandings.find((s) => s.meta.isPd);
  const matheusStand = decStandings.find((s) => s.meta.brand === 'Grupo Matheus Alvares');

  assert(
    redesRes.hasData &&
      redesRes.brands.length === 7 &&
      redesRes.months.length === 2 &&
      pdDecStand?.rank === 2 &&
      pdDecStand?.isTie === true &&
      Math.abs((pdDecStand?.sharePct ?? 0) - 18.2509) < 0.01 &&
      Math.abs((pdDecStand?.deltaJanPp ?? 0) - (480 / 2630 - 320 / 3640) * 100) < 0.05 &&
      matheusStand?.meta.unitDivergence === 'E-mail 18; planilha ~20 unidades.',
    'Redes estratégicas (REDES_EMAIL_V1) calcula ranking com empate (2º), 18,25% do PD, variação em p.p. e preserva divergência de unidades'
  );

  const ufRes = getExecShareCadastroUfData(sosExpExec);
  const redeAraujoRows = ufRes.competitors.filter((c) => c.concorrente === 'Rede Araujo Junqueira');
  const matheusUfRow = ufRes.competitors.find((c) => c.concorrente === 'Grupo Matheus Alvares');
  const pdUfRow = ufRes.competitors.find((c) => c.concorrente.includes('Próximo Degrau'));
  const ambiguaUfRow = ufRes.competitors.find((c) => c.concorrente.includes('Clínica Ambígua'));
  const excludedRow = ufRes.competitors.find((c) => c.concorrente.includes('Santa Casa BH'));
  const nationalRow = ufRes.competitors.find((c) => c.concorrente.includes('Hapvida'));
  const spCov = ufRes.coverageRows.find((c) => c.uf === 'SP');

  assert(
    ufRes.coverageRows.length === 3 &&
      !ufRes.coverageRows.some((c) => c.uf === 'Nacional' || c.uf === 'Brasil') &&
      !ufRes.filterOptions.ufs.includes('Nacional') &&
      ufRes.filterOptions.regions.includes('Nacional') &&
      ufRes.competitors.length === 8 &&
      ufRes.distinctBrandCount === 7 &&
      ufRes.distinctEligibleBrandCount === 6 &&
      ufRes.excludedRowCount === 1 &&
      ufRes.multiUfBrandCount === 1 &&
      redeAraujoRows.length === 2 &&
      redeAraujoRows[0].isMultiUf === true &&
      redeAraujoRows[0].volume === null &&
      redeAraujoRows[0].volumeAvailability === 'no_semrush_return' &&
      redeAraujoRows[0].variantProxy?.volume === 20 &&
      redeAraujoRows[0].displayIsAlternative === true &&
      redeAraujoRows[0].displayVolume === 20 &&
      redeAraujoRows[0].displayTerm === 'clinica araujo junqueira' &&
      pdUfRow?.volume === null &&
      pdUfRow?.displayIsAlternative === true &&
      pdUfRow?.displayVolume === 480 &&
      pdUfRow?.displayTerm === 'proximo degrau' &&
      pdUfRow?.displayPrimaryNoDataReason === 'próximo degrau autismo' &&
      matheusUfRow?.volume === 0 &&
      matheusUfRow?.volumeAvailability === 'zero_estimated' &&
      matheusUfRow?.displayIsAlternative === false &&
      matheusUfRow?.displayVolume === 0 &&
      matheusUfRow?.variantProxy?.termoAlternativo === 'matheus alvares' &&
      matheusUfRow?.variantProxy?.volume === 480 &&
      ambiguaUfRow?.volume === null &&
      ambiguaUfRow?.displayIsAlternative === false &&
      ambiguaUfRow?.displayVolume === null &&
      matheusUfRow?.seoCurrent?.organicTraffic === 1520 &&
      matheusUfRow?.seoHistory.length === 1 &&
      matheusUfRow?.termHistory.length === 2 &&
      matheusUfRow?.expandedTerms.length === 1 &&
      nationalRow?.isNationalScope === true &&
      nationalRow?.seoCurrent?.isOwnDomainScope === false &&
      spCov?.competitorCount === 3 &&
      spCov?.seoWithTrafficCount === 1 &&
      excludedRow?.isExcludedFromDenominator === true &&
      excludedRow?.volumeAvailability === 'excluded_or_unmapped',
    'Concorrentes por UF promove termo alternativo validado quando principal não tem dados (PD=480, Araujo=20), preserva zero confirmado (Matheus=0) e bloqueia termo ambíguo sem validação'
  );

  const expRes = getExecShareExpansionData(sosExpExec);
  const hapvidaSeo = expRes.seoCurrentRows.find((s) => s.marca.includes('Hapvida'));
  const matheusSeo = expRes.seoCurrentRows.find((s) => s.marca === 'Grupo Matheus Alvares');
  const mindplaceSeo = expRes.seoCurrentRows.find((s) => s.marca === 'Mindplace');

  assert(
    expRes.hasData &&
      expRes.expandedTerms.length === 4 &&
      expRes.expandedSummary.positiveCount === 4 &&
      expRes.termHistoryCompetences.length === 2 &&
      expRes.termHistoryCompetences[0] === '2026-01' &&
      expRes.termHistoryCompetences[1] === '2026-10' &&
      expRes.seoSummary.queriedDomainsCount === 2 &&
      expRes.seoSummary.noOwnDomainCount === 1 &&
      expRes.seoSummary.ownDomainCount === 1 &&
      matheusSeo?.isOwnDomainScope === true &&
      matheusSeo?.top10 === 47 &&
      hapvidaSeo?.isOwnDomainScope === false &&
      mindplaceSeo?.availability === 'no_own_domain' &&
      expRes.seoHistoryRows.length === 1,
    'Expansão SEO & Palavras-chave preserva termos acentuados vs sem acento, mantém histórico sem interpolar meses e separa escopo de domínio próprio vs operadora'
  );

  const blueTh = buildBlueScaleThresholds(13);
  assert(
    getBlueTierIndex(0, blueTh) === 0 &&
      getBlueTierIndex(1, blueTh) === 1 &&
      getBlueTierIndex(3, blueTh) === 2 &&
      getBlueTierIndex(5, blueTh) === 3 &&
      getBlueTierIndex(13, blueTh) === 4 &&
      getBlueTierIndex(0, buildBlueScaleThresholds(0)) === 0,
    'Mapa por UF escalona intensidade azul proporcionalmente de 0 (sem mapeados) até o máximo estadual'
  );

  // =========================================================================
  // SUITE 31: Sincronização Canônica de Períodos Semanais (21/12/2026, America/Sao_Paulo)
  // =========================================================================
  console.log('\n[Suite 31] Sincronização canônica semanal (seg-dom, America/Sao_Paulo)...');

  const monDec21 = new Date('2026-12-21T10:30:00-03:00');
  const sunDec20LateUtc = new Date('2026-12-21T02:30:00Z'); // Domingo 20/12 às 23:30 em SP
  const monDec28 = new Date('2026-12-28T09:00:00-03:00');

  const canonDec21 = resolveCanonicalWeeklyPeriods(monDec21);
  assert(
    canonDec21.todayStr === '2026-12-21' &&
      canonDec21.currentWeek.weekStartStr === '2026-12-21' &&
      canonDec21.currentWeek.weekEndStr === '2026-12-27' &&
      canonDec21.lastClosedWeek.weekStartStr === '2026-12-14' &&
      canonDec21.lastClosedWeek.weekEndStr === '2026-12-20' &&
      canonDec21.previousComparisonWeek.weekStartStr === '2026-12-07' &&
      canonDec21.previousComparisonWeek.weekEndStr === '2026-12-13',
    '21/12/2026 (seg): atual 21–27/12, última encerrada 14–20/12, anterior 07–13/12'
  );

  const canonSunEdge = resolveCanonicalWeeklyPeriods(sunDec20LateUtc);
  assert(
    canonSunEdge.todayStr === '2026-12-20' &&
      canonSunEdge.currentWeek.weekStartStr === '2026-12-14' &&
      canonSunEdge.lastClosedWeek.weekStartStr === '2026-12-07' &&
      canonSunEdge.previousComparisonWeek.weekStartStr === '2026-11-30',
    'Fuso America/Sao_Paulo: 02:30 UTC de 21/12 ainda é domingo 20/12 em SP'
  );

  const canonDec28 = resolveCanonicalWeeklyPeriods(monDec28);
  assert(
    canonDec28.currentWeek.weekStartStr === '2026-12-28' &&
      canonDec28.currentWeek.weekEndStr === '2027-01-03' &&
      canonDec28.lastClosedWeek.weekStartStr === '2026-12-21' &&
      canonDec28.lastClosedWeek.weekEndStr === '2026-12-27' &&
      canonDec28.previousComparisonWeek.weekStartStr === '2026-12-14' &&
      canonDec28.previousComparisonWeek.weekEndStr === '2026-12-20',
    'Virada automática na segunda 28/12/2026: atual 28/12–03/01, encerrada 21–27/12, anterior 14–20/12'
  );

  // Executivo NÃO pode recuar silenciosamente de 14–20/12 (comercialCompleto=false) para 07–13/12
  const dec21PartialWeekTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    execMensal: [
      {
        ...emptyMonthTemplate,
        competencia: '2026-12',
        corte: '2026-12-21',
        status: 'Parcial',
        mqlOficial: 83,
        reunioesTotal: 18,
        cardsTotal: 6,
      },
    ],
    execSemanal: [
      {
        ...decCrossMonthTabs.execSemanal[0],
        semanaInicio: '2026-12-07',
        semanaFimCalendario: '2026-12-13',
        corteDisponivel: '2026-12-13',
        comercialCompleto: true,
        cargaAcumuladaInicial: false,
        mqlOperacional: 39,
        reunioesTotal: 10,
        cardsTotal: 3,
      },
      {
        ...decCrossMonthTabs.execSemanal[0],
        semanaInicio: '2026-12-14',
        semanaFimCalendario: '2026-12-20',
        corteDisponivel: '2026-12-17',
        comercialCompleto: false,
        cargaAcumuladaInicial: false,
        mqlOperacional: 24,
        reunioesTotal: 2,
        cardsTotal: 1,
      },
    ],
    baseDiaria: [],
    baseDiariaByTipo: {},
  };
  const execDec21Ds = buildExecDataset(dec21PartialWeekTabs, {}, {});
  const execDec21Months = getExecSelectedMonths(execDec21Ds, 'month', '2026-12', '2026-12', '2026-12');
  const execDec21Ref = getExecReferenceWeek(execDec21Ds, 'month', '', execDec21Months, monDec21);
  const execDec21Expected = getExecExpectedWeekRange(execDec21Ds, 'month', '', execDec21Months, monDec21);

  assert(
    execDec21Ref?.week === '2026-12-14' &&
      execDec21Ref.completeCommercial === false &&
      execDec21Expected?.shortLabel === '14/12 a 20/12' &&
      execDec21Expected.previousWeekShortLabel === '07/12 a 13/12' &&
      execDec21Expected.isAvailableInDataset === true &&
      execDec21Expected.isPartialInDataset === true,
    'Executivo seleciona exatamente 14/12 a 20/12 mesmo com corte parcial em 17/12 sem recuar para 07–13/12'
  );

  // Executivo sinaliza indisponibilidade (null) quando a semana encerrada não existe no dataset
  const execDec28Tabs: ParsedAllTabs = {
    ...dec21PartialWeekTabs,
    execMensal: [
      {
        ...dec21PartialWeekTabs.execMensal[0],
        corte: '2026-12-28',
      },
    ],
  };
  const execDec28Ds = buildExecDataset(execDec28Tabs, {}, {});
  const execDec28Months = getExecSelectedMonths(execDec28Ds, 'month', '2026-12', '2026-12', '2026-12');
  const execDec28Ref = getExecReferenceWeek(execDec28Ds, 'month', '', execDec28Months, monDec28);
  const execDec28Expected = getExecExpectedWeekRange(execDec28Ds, 'month', '', execDec28Months, monDec28);
  const execDec28BehindExpected = getExecExpectedWeekRange(execDec21Ds, 'month', '', execDec21Months, monDec28);
  assert(
    execDec28Ref === null &&
      execDec28Expected?.shortLabel === '21/12 a 27/12' &&
      execDec28Expected.isAvailableInDataset === false &&
      execDec28BehindExpected?.isBehindCalendar === true &&
      execDec28BehindExpected.calendarLastClosedShortLabel === '21/12 a 27/12',
    'Executivo retorna null e sinaliza 21/12 a 27/12 indisponível sem substituir silenciosamente por semana antiga'
  );

  // Card 15 (Cards enviados) no Dashboard de KPIs soma estritamente 14/12 a 20/12 pela data de registro
  const card15Cfg = KPI_CARDS.find((c) => c.id === 15)!;
  const relRowsDec21: SheetRow[] = [
    { tab: 'RELACIONAMENTO', rowIndex: 1, dateStr: '2026-12-11', yearMonth: '2026-12', day: 11, timestamp: 1, rawCells: { 'cards enviados': 2 } },
    { tab: 'RELACIONAMENTO', rowIndex: 2, dateStr: '2026-12-14', yearMonth: '2026-12', day: 14, timestamp: 2, rawCells: { 'cards enviados': 1 } },
    { tab: 'RELACIONAMENTO', rowIndex: 3, dateStr: '2026-12-17', yearMonth: '2026-12', day: 17, timestamp: 3, rawCells: { 'cards enviados': 1 } },
    { tab: 'RELACIONAMENTO', rowIndex: 4, dateStr: '2026-12-21', yearMonth: '2026-12', day: 21, timestamp: 4, rawCells: { 'cards enviados': 3 } },
  ];
  const card15Res = computeSingleCard(card15Cfg, '2026-12', relRowsDec21, ['cards enviados'], monDec21);
  assert(
    card15Res.weeklyIndicator?.weekStartStr === '2026-12-14' &&
      card15Res.weeklyIndicator?.weekEndStr === '2026-12-20' &&
      card15Res.weeklyIndicator?.value === 2 &&
      card15Res.weeklyIndicator?.formattedValue === '+2',
    'Card 15 (Cards enviados) considera 14/12 a 20/12 (1 + 1 = +2), excluindo semana anterior (11/12) e atual (21/12)'
  );

  // =========================================================================
  // SUITE 32: Reconciliação semanal operacional, vendidos e auditoria Meta
  // =========================================================================
  console.log('\n[Suite 32] Reconciliação semanal operacional, vendidos e auditoria de criativos...');

  const perfHeadersS32 = [
    normalizeHeader('Valor investido no PD'),
    normalizeHeader('Valor investido no PP'),
    normalizeHeader('Valor investido de investimento geral sem captura - PD'),
    normalizeHeader('Valor investido de investimento geral sem captura - PP'),
  ];
  const makePerfRow = (dateStr: string, pd: number, pp: number, pdSem: number, ppSem: number): SheetRow => ({
    tab: 'PERFORMANCE E INBOUND MARKETING',
    rowIndex: 1,
    dateStr,
    yearMonth: dateStr.slice(0, 7),
    day: Number(dateStr.slice(8, 10)),
    timestamp: Date.parse(dateStr),
    rawCells: {
      [perfHeadersS32[0]]: pd,
      [perfHeadersS32[1]]: pp,
      [perfHeadersS32[2]]: pdSem,
      [perfHeadersS32[3]]: ppSem,
    },
  });

  // Semana 14–20/12: regra segunda-feira deslocada [15/12..21/12] bate com capturaKpi = 1000.00 (800 PD + 200 PP)
  // Semana 07–13/12: possui INTERVALO oficial (não pode ser sobrescrita por PERFORMANCE)
  // Semana 30/11–06/12: capturaKpi = 9999.00 diverge de PERFORMANCE -> não pode disparar fallback
  const perfRowsS32: SheetRow[] = [
    makePerfRow('2026-12-08', 100, 50, 10, 5),
    makePerfRow('2026-12-14', 400, 100, 50, 20), // pertence à janela anterior no shift (+1..+7)
    makePerfRow('2026-12-15', 500, 120, 300, 80),
    makePerfRow('2026-12-21', 300, 80, 100, 20), // segunda com fim de semana (shift +7) -> soma cap = 1000, nonCap = 500, total = 1500
    makePerfRow('2026-12-01', 100, 20, 10, 5),
  ];

  const makeBdRow = (overrides: Partial<BaseDiariaRow>): BaseDiariaRow => ({
    chave: overrides.indicador || 'test',
    dataReferencia: '2026-12-21',
    competencia: '2026-12',
    semanaInicio: null,
    indicador: '',
    unidade: 'Grupo',
    detalhe: 'total',
    tipoRegistro: 'ACUM_MES',
    valor: null,
    unidadeMedida: '',
    agregacao: '',
    inicioPeriodo: '2026-12-01',
    fimPeriodo: '2026-12-21',
    fonte: 'Base Relatório',
    corteFonte: '2026-12-21',
    status: 'Oficial',
    numerador: null,
    denominador: null,
    observacoes: '',
    ...overrides,
  });

  const bdS32: BaseDiariaRow[] = [
    // Semana 07–13/12 tem INTERVALO oficial (deve prevalecer sobre perfRowsS32)
    makeBdRow({
      tipoRegistro: 'INTERVALO',
      inicioPeriodo: '2026-12-07',
      fimPeriodo: '2026-12-13',
      unidade: 'Grupo',
      indicador: 'investimento_kpi',
      valor: 7777,
    }),
    makeBdRow({
      tipoRegistro: 'INTERVALO',
      inicioPeriodo: '2026-12-07',
      fimPeriodo: '2026-12-13',
      unidade: 'PD',
      indicador: 'captura_kpi',
      valor: 3000,
    }),
    makeBdRow({
      tipoRegistro: 'INTERVALO',
      inicioPeriodo: '2026-12-07',
      fimPeriodo: '2026-12-13',
      unidade: 'PP',
      indicador: 'captura_kpi',
      valor: 1000,
    }),
    makeBdRow({
      tipoRegistro: 'INTERVALO',
      inicioPeriodo: '2026-12-07',
      fimPeriodo: '2026-12-13',
      unidade: 'PD',
      indicador: 'sem_captura_kpi',
      valor: 2500,
    }),
    makeBdRow({
      tipoRegistro: 'INTERVALO',
      inicioPeriodo: '2026-12-07',
      fimPeriodo: '2026-12-13',
      unidade: 'PP',
      indicador: 'sem_captura_kpi',
      valor: 1277,
    }),
    // leads_vendidos ACUM_MES
    makeBdRow({
      indicador: 'leads_vendidos',
      unidade: 'Grupo',
      valor: 7,
      observacoes: 'Base Relatório RESUMO 2 (corte 18/12)',
    }),
    makeBdRow({ indicador: 'leads_vendidos', unidade: 'PD', valor: 6 }),
    makeBdRow({ indicador: 'leads_vendidos', unidade: 'PP', valor: 1 }),
    // criativos_novos_pd audit note
    makeBdRow({
      indicador: 'criativos_novos_pd',
      unidade: 'PD',
      valor: 11,
      observacoes: '12 IDs brutos; 1 criativo demonstrativo excluído',
    }),
  ];
  const bdByTipoS32: Record<string, BaseDiariaRow[]> = {
    INTERVALO: bdS32.filter((r) => r.tipoRegistro === 'INTERVALO'),
    ACUM_MES: bdS32.filter((r) => r.tipoRegistro === 'ACUM_MES'),
  };

  const gestaoBaseS32: ParsedAllTabs['gestaoMensal'][number] = {
    competencia: '2026-12',
    corteMqlsCards: '2026-12-21',
    corteCaptura: '2026-12-21',
    corteCrmOrigemTempo: '2026-12-21',
    status: 'Parcial',
    mqlsOperacionais: 100,
    cardsEnviados: 10,
    cardsPd: 8,
    cardsPp: 2,
    capturaOperacional: 2500,
    mqlsPagosCrm: null,
    mqlsOrganicosCrm: null,
    mqlsSemFonteNoOrganico: null,
    totalMqlsCrmOrigem: null,
    shareOfSearchPdPct: null,
    cacRegistrado: 250,
    horasEconomizadas: 30.15,
    registrosProdutividade: 6,
    amostraTempoComercial: null,
    tempoMedioDias: null,
    medianaTempoDias: null,
    p75TempoDias: null,
    maxTempoDias: null,
  } as ParsedAllTabs['gestaoMensal'][number];

  const tabsS32: ParsedAllTabs = {
    ...decCrossMonthTabs,
    gestaoMensal: [gestaoBaseS32],
    execMensal: [
      {
        ...emptyMonthTemplate,
        competencia: '2026-12',
        corte: '2026-12-21',
        status: 'Parcial',
        mqlOficial: 100,
        reunioesTotal: 18,
        reunioesPd: 14,
        reunioesPp: 4,
        cardsTotal: 10,
        cardsPd: 8,
        cardsPp: 2,
        criativosPd: 11,
      },
    ],
    execSemanal: [
      {
        ...decCrossMonthTabs.execSemanal[0],
        semanaInicio: '2026-11-30',
        semanaFimCalendario: '2026-12-06',
        corteDisponivel: '2026-12-06',
        comercialCompleto: true,
        cargaAcumuladaInicial: false,
        capturaKpi: 9999,
      },
      {
        ...decCrossMonthTabs.execSemanal[0],
        semanaInicio: '2026-12-07',
        semanaFimCalendario: '2026-12-13',
        corteDisponivel: '2026-12-13',
        comercialCompleto: true,
        cargaAcumuladaInicial: false,
        capturaKpi: 4000,
      },
      {
        ...decCrossMonthTabs.execSemanal[0],
        semanaInicio: '2026-12-14',
        semanaFimCalendario: '2026-12-20',
        corteDisponivel: '2026-12-20',
        comercialCompleto: true,
        cargaAcumuladaInicial: false,
        capturaKpi: 1000.02, // dentro de ±0.05 da soma shifted (800+200=1000)
      },
    ],
    baseDiaria: bdS32,
    baseDiariaByTipo: bdByTipoS32,
  };

  const parsedRowsS32 = { 'PERFORMANCE E INBOUND MARKETING': perfRowsS32 };
  const headersMapS32 = { 'PERFORMANCE E INBOUND MARKETING': perfHeadersS32 };

  const execS32 = buildExecDataset(tabsS32, parsedRowsS32, headersMapS32);
  const w14Exec = execS32.weeks.find((w) => w.week === '2026-12-14')!;
  const w07Exec = execS32.weeks.find((w) => w.week === '2026-12-07')!;
  const w30Exec = execS32.weeks.find((w) => w.week === '2026-11-30')!;
  const w14Media = getExecWeekMedia(w14Exec, 'all');
  const w07Media = getExecWeekMedia(w07Exec, 'all');
  const w30Media = getExecWeekMedia(w30Exec, 'all');

  assert(
    w14Exec.officialWeeklyMedia !== null &&
      w14Exec.officialWeeklyMedia[0] === 800 &&
      w14Exec.officialWeeklyMedia[1] === 200 &&
      w14Exec.officialWeeklyMedia[2] === 400 &&
      w14Exec.officialWeeklyMedia[3] === 100 &&
      w14Media.total === 1500 &&
      w14Media.source === 'KPI · registros da semana' &&
      w14Exec.officialWeeklyMediaSource.includes('conciliado pela captura semanal'),
    'Executivo concilia semana 14–20/12 pela regra de segunda (+1..+7) quando capturaKpi bate dentro de ±R$ 0,05'
  );

  assert(
    w07Media.total === 7777 && !w07Exec.officialWeeklyMediaSource.includes('conciliado'),
    'Executivo preserva INTERVALO oficial da semana 07–13/12 sem sobrescrever com fallback operacional'
  );

  assert(
    w30Exec.officialWeeklyMedia === null && w30Media.total === null,
    'Executivo rejeita fallback operacional quando capturaKpi diverge de PERFORMANCE (30/11–06/12)'
  );

  const mDecS32 = execS32.months.find((m) => m.month === '2026-12')!;
  assert(
    mDecS32.sold === 7 &&
      mDecS32.soldPD === 6 &&
      mDecS32.soldPP === 1 &&
      mDecS32.soldNote === 'Base Relatório RESUMO 2 (corte 18/12)' &&
      mDecS32.creativeAuditNote === '12 IDs brutos; 1 criativo demonstrativo excluído',
    'Executivo extrai leads_vendidos (7 = 6 PD / 1 PP + nota) e creativeAuditNote dinamicamente da DASH BASE DIÁRIA'
  );

  const makeEffTabsForCut = (cutDate: string): ParsedAllTabs => ({
    ...tabsS32,
    gestaoMensal: [
      {
        ...gestaoBaseS32,
        corteMqlsCards: cutDate,
        corteCaptura: cutDate,
        corteCrmOrigemTempo: cutDate,
      },
    ],
    execMensal: [{ ...tabsS32.execMensal[0], corte: cutDate }],
    baseDiaria: bdS32.map((r) => ({ ...r, corteFonte: cutDate })),
    baseDiariaByTipo: {
      INTERVALO: bdByTipoS32.INTERVALO.map((r) => ({ ...r, corteFonte: cutDate })),
      ACUM_MES: bdByTipoS32.ACUM_MES.map((r) => ({ ...r, corteFonte: cutDate })),
    },
  });
  const effS32W14 = buildEffDataset(makeEffTabsForCut('2026-12-21'), parsedRowsS32, headersMapS32).months[0].lastCompleteWeek;
  const effS32W07 = buildEffDataset(makeEffTabsForCut('2026-12-14'), parsedRowsS32, headersMapS32).months[0].lastCompleteWeek;
  const effS32W30 = buildEffDataset(makeEffTabsForCut('2026-12-07'), parsedRowsS32, headersMapS32).months[0].lastCompleteWeek;
  assert(
    effS32W14?.start === '2026-12-14' &&
      effS32W14.invest === 1500 &&
      effS32W14.hasPpSpendCoverage === true &&
      effS32W14.spendNote === 'Registros operacionais (regra seg.)' &&
      effS32W07?.start === '2026-12-07' &&
      effS32W07.invest === 7777 &&
      effS32W07.spendNote === 'Registros operacionais' &&
      effS32W30?.start === '2026-11-30' &&
      effS32W30.invest === null &&
      effS32W30.spendNote === 'Sem cobertura semanal PP',
    'Gestão concilia semana 14–20/12 (regra seg.), preserva INTERVALO oficial em 07–13/12 e rejeita divergência em 30/11–06/12'
  );

  // =========================================================================
  // SUITE 33: Estoque no corte (recontagem oficial DASH FONTES E REGRAS)
  // =========================================================================
  console.log('\n[Suite 33] Estoque no corte (Esteira | Cards em andamento)...');

  const stockRecountTabs: ParsedAllTabs = {
    ...decCrossMonthTabs,
    execMensal: [
      {
        ...emptyMonthTemplate,
        competencia: '2026-12',
        corte: '2026-12-21',
        status: 'Parcial',
        entradasAdvPd: 5,
        entradasAdvPp: 4,
        estoqueCrmSemStandby: 236,
        estoqueCrmPd: 200,
        estoqueCrmPp: 36,
      },
    ],
    fontesERegras: [
      {
        categoria: 'Esteira',
        chave: 'Cards em andamento',
        competenciaOuCorte: '2026-12-21',
        escopo: 'Grupo',
        valorNumerico: 227,
        valorTexto: '191 PD e 36 PP; status ongoing; sem Stand By.',
        fonte: 'RD CRM direto — ADV PD + PP',
        observacoes: 'Recontagem do corte 21/12: 191 cards PD + 36 PP = 227.',
      },
    ],
    baseDiaria: [],
    baseDiariaByTipo: {},
  };
  const stockDs = buildExecDataset(stockRecountTabs, {}, {});
  const stockM = stockDs.months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(stockM, 'all') === 227 &&
      getExecMonthStock(stockM, 'PD') === 191 &&
      getExecMonthStock(stockM, 'PP') === 36 &&
      stockM.stockCrmCorte === '2026-12-21' &&
      stockM.stockCrmSource === 'RD CRM direto — ADV PD + PP',
    'Recontagem oficial (227 = 191 PD + 36 PP) substitui 236 antigo de DASH EXECUTIVO MENSAL'
  );

  // Não pode sobrescrever quando corte da recontagem for anterior a em.corte ou PD+PP != total
  const stockRejectTabs: ParsedAllTabs = {
    ...stockRecountTabs,
    fontesERegras: [
      {
        categoria: 'Esteira',
        chave: 'Cards em andamento',
        competenciaOuCorte: '2026-12-17', // anterior a 2026-12-21
        escopo: 'Grupo',
        valorNumerico: 210,
        valorTexto: '180 PD e 30 PP',
        fonte: 'RD CRM',
        observacoes: '',
      },
      {
        categoria: 'Esteira',
        chave: 'Cards em andamento',
        competenciaOuCorte: '2026-12-21',
        escopo: 'Grupo',
        valorNumerico: 227,
        valorTexto: '190 PD e 36 PP', // soma 226 != 227
        fonte: 'RD CRM',
        observacoes: '',
      },
    ],
  };
  const stockRejectM = buildExecDataset(stockRejectTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(stockRejectM, 'all') === 236 &&
      getExecMonthStock(stockRejectM, 'PD') === 200 &&
      getExecMonthStock(stockRejectM, 'PP') === 36,
    'Recontagem antiga ou com soma PD+PP divergente é ignorada com segurança'
  );

  // =========================================================================
  // SUITE 34: Diretrizes consolidadas DASH EXECUTIVO MENSAL (21/12/2026)
  // =========================================================================
  console.log('\n[Suite 34] Diretrizes consolidadas (estoque 190/37, idades PD, agendadas, cortes)...');

  const consolidatedTabs: ParsedAllTabs = {
    ...stockRecountTabs,
    execMensal: [
      {
        ...emptyMonthTemplate,
        competencia: '2026-12',
        corte: '2026-12-21',
        status: 'Parcial · KPI de performance até 20/12, relacionamento até 21/12',
        mqlOficial: 100,
        sql: 81,
        reunioesTotal: 18,
        reunioesPd: 14,
        reunioesPp: 4,
        consultasTotal: 23,
        consultasPd: 13,
        consultasPp: 10,
        cardsTotal: 10,
        cardsPd: 8,
        cardsPp: 2,
        estoqueCrmSemStandby: 236,
        estoqueCrmPd: 199,
        estoqueCrmPp: 37,
        observacoes:
          'Para o headline do app usar 190 PD + 37 PP = 227. PD: 165 Kids (1–11), 20 Teens (12–21), 1 acima de 21 e 4 sem idade preenchida. Consultas agendadas: 7; consultas realizadas: 23, indicador separado. Plataforma até 21/12: R$66.736,98; KPI até 20/12: R$66.631,94, diferença de R$105,04. Base Relatório com referência em 18/12. CRM e Conversas consultados em 21/12.',
      },
    ],
  };
  const consM = buildExecDataset(consolidatedTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(consM, 'all') === 227 &&
      getExecMonthStock(consM, 'PD') === 190 &&
      getExecMonthStock(consM, 'PP') === 37 &&
      consM.pdAgeBreakdown?.kids === 165 &&
      consM.pdAgeBreakdown?.teens === 20 &&
      consM.pdAgeBreakdown?.above21 === 1 &&
      consM.pdAgeBreakdown?.unknown === 4 &&
      consM.consultScheduled === 7 &&
      consM.consult === 23 &&
      consM.sourceCutoffs?.kpiPerformance === '2026-12-20' &&
      consM.sourceCutoffs?.relacionamento === '2026-12-21' &&
      consM.sourceCutoffs?.baseRelatorio === '2026-12-18' &&
      consM.sourceCutoffs?.crm === '2026-12-21' &&
      consM.sourceCutoffs?.plataformas === '2026-12-21',
    'Diretriz consolidada sobrescreve 191/36 e 236/199/37 por 190 PD + 37 PP = 227, extrai idades PD, consultas agendadas (7 != 23) e cortes por fonte'
  );

  // Rejeita somas inconsistentes (PD+PP != total e idades PD != PD)
  const consolidatedMismatchTabs: ParsedAllTabs = {
    ...consolidatedTabs,
    execMensal: [
      {
        ...consolidatedTabs.execMensal[0],
        observacoes:
          'Para o headline do app usar 190 PD + 36 PP = 227. PD: 160 Kids (1–11), 20 Teens (12–21), 1 acima de 21 e 4 sem idade preenchida.',
      },
    ],
  };
  const consMisM = buildExecDataset(consolidatedMismatchTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(consMisM, 'PD') === 191 &&
      getExecMonthStock(consMisM, 'PP') === 36 &&
      consMisM.pdAgeBreakdown == null,
    'Diretriz com soma PD+PP divergente cai com segurança para a recontagem válida; idades divergentes são descartadas'
  );

  const consolidatedAgeMismatchTabs: ParsedAllTabs = {
    ...consolidatedTabs,
    execMensal: [
      {
        ...consolidatedTabs.execMensal[0],
        observacoes:
          'Para o headline do app usar 190 PD + 37 PP = 227. PD: 160 Kids (1–11), 20 Teens (12–21), 1 acima de 21 e 4 sem idade preenchida.',
      },
    ],
  };
  const consAgeMisM = buildExecDataset(consolidatedAgeMismatchTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(consAgeMisM, 'all') === 227 &&
      getExecMonthStock(consAgeMisM, 'PD') === 190 &&
      getExecMonthStock(consAgeMisM, 'PP') === 37 &&
      consAgeMisM.pdAgeBreakdown == null,
    'Diretriz com PD+PP válido (190+37=227) mas soma de idades divergente (185!=190) mantém estoque e descarta idades'
  );

  // =========================================================================
  // SUITE 35: Coluna CD (Consultas agendadas) + Estoque atual 227 (190/37) vs diagnóstico API 236 (199/37)
  // =========================================================================
  console.log('\n[Suite 35] Coluna CD (HUB AGENDA DIÁRIA) e estoque 227 (190/37) vs diagnóstico API 236...');

  const liveShapeTabs = parseAllComplementaryTabs([
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:CD2",
      values: [
        [
          'Competência',
          'Corte V6',
          'Status',
          'Consultas PD',
          'Consultas PP',
          'Consultas total',
          'Estoque famílias conciliado',
          'Estoque CRM sem standby',
          'Estoque CRM PD',
          'Estoque CRM PP',
          'Observações',
          'Consultas agendadas (HUB AGENDA DIÁRIA)',
        ],
        [
          '2026-12',
          '2026-12-22',
          'Parcial',
          13,
          10,
          23,
          227,
          236,
          199,
          37,
          'Stock visual app: 227 (190 PD+37 PP) validado 21/12; API atual 199+37=236 e fica no diagnóstico, sem substituir o número visual.',
          7,
        ],
      ],
    },
  ]);
  const liveShapeM = buildExecDataset(liveShapeTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    Boolean(
      liveShapeM.consultScheduled === 7 &&
        liveShapeM.consultScheduledSource?.includes('col. CD') &&
        liveShapeM.consult === 23 &&
        liveShapeM.consultPD === 13 &&
        liveShapeM.consultPP === 10
    ),
    'Coluna CD (Consultas agendadas HUB AGENDA DIÁRIA) retorna 7 em dez/2026 mantendo realizadas separadas (23 = 13 PD + 10 PP)'
  );
  assert(
    getExecMonthStock(liveShapeM, 'all') === 227 &&
      getExecMonthStock(liveShapeM, 'PD') === 190 &&
      getExecMonthStock(liveShapeM, 'PP') === 37 &&
      liveShapeM.apiDiagnosticStock?.total === 236 &&
      liveShapeM.apiDiagnosticStock?.pd === 199 &&
      liveShapeM.apiDiagnosticStock?.pp === 37,
    'Estoque principal exibe 227 (190 PD + 37 PP) e preserva diagnóstico API 236 (199 PD + 37 PP) separado'
  );

  // DASH BASE DIÁRIA estoque_familias_nominal fallback (sem directive em Observações)
  const bdOnlyStockTabs = parseAllComplementaryTabs([
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:CD2",
      values: [
        [
          'Competência',
          'Corte V6',
          'Status',
          'Estoque famílias conciliado',
          'Estoque CRM sem standby',
          'Estoque CRM PD',
          'Estoque CRM PP',
          'Observações',
          'Consultas agendadas (HUB AGENDA DIÁRIA)',
        ],
        ['2026-12', '2026-12-22', 'Parcial', 227, 236, 199, 37, '', 7],
      ],
    },
    {
      range: "'DASH BASE DIÁRIA'!A1:T2",
      values: [
        [
          'Chave',
          'Data de referência',
          'Competência',
          'Semana início',
          'Indicador',
          'Unidade',
          'Detalhe',
          'Tipo de registro',
          'Valor',
          'Unidade de medida',
          'Agregação',
          'Início do período',
          'Fim do período',
          'Fonte',
          'Corte da fonte',
          'Status',
          'Numerador',
          'Denominador',
          'Observações',
          'Atualizado em',
        ],
        [
          '2026-12-21|estoque_familias_nominal|Grupo|total|ACUM_MES',
          '2026-12-21',
          '2026-12',
          '2026-12-14',
          'estoque_familias_nominal',
          'Grupo',
          'total',
          'ACUM_MES',
          227,
          'familias',
          'ULTIMO',
          '2026-12-01',
          '2026-12-21',
          'Validação visual 21/12',
          '2026-12-22',
          'RECONCILIADO_22_12',
          '',
          '',
          'Estoque conciliado corrigido para 227: 190 PD + 37 PP. API bruta 236 (199 PD + 37 PP) fica separada como diagnóstico.',
          '2026-12-22',
        ],
      ],
    },
  ]);
  const bdOnlyStockM = buildExecDataset(bdOnlyStockTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(bdOnlyStockM, 'all') === 227 &&
      getExecMonthStock(bdOnlyStockM, 'PD') === 190 &&
      getExecMonthStock(bdOnlyStockM, 'PP') === 37 &&
      bdOnlyStockM.apiDiagnosticStock?.total === 236 &&
      bdOnlyStockM.apiDiagnosticStock?.pd === 199,
    'DASH BASE DIÁRIA estoque_familias_nominal extrai 227 (190 PD + 37 PP) sem confundir com API bruta 236 (199 PD + 37 PP)'
  );

  // DASH FUNIL COMERCIAL ("Estoque atual para o app") tem prioridade máxima mantendo "ADV bruto via API" como diagnóstico
  const fcStockTabs = parseAllComplementaryTabs([
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:CD2",
      values: [
        [
          'Competência',
          'Corte V6',
          'Status',
          'Estoque CRM sem standby',
          'Estoque CRM PD',
          'Estoque CRM PP',
          'Consultas agendadas (HUB AGENDA DIÁRIA)',
        ],
        ['2026-12', '2026-12-22', 'Parcial', 236, 199, 37, 7],
      ],
    },
    {
      range: "'DASH FUNIL COMERCIAL'!A1:F3",
      values: [
        ['Indicador', 'Total', 'PD', 'PP', 'Corte', 'Observações'],
        ['Estoque atual para o app', 227, 190, 37, '2026-12-21', 'Total validado em andamento'],
        ['ADV bruto via API', 236, 199, 37, '2026-12-21', 'Diagnóstico API'],
      ],
    },
  ]);
  const fcStockM = buildExecDataset(fcStockTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    Boolean(
      getExecMonthStock(fcStockM, 'all') === 227 &&
        getExecMonthStock(fcStockM, 'PD') === 190 &&
        getExecMonthStock(fcStockM, 'PP') === 37 &&
        fcStockM.stockCrmSource?.includes('DASH FUNIL COMERCIAL') &&
        fcStockM.apiDiagnosticStock?.total === 236 &&
        fcStockM.apiDiagnosticStock?.pd === 199 &&
        fcStockM.apiDiagnosticStock?.pp === 37
    ),
    'DASH FUNIL COMERCIAL "Estoque atual para o app" define 227 (190 PD + 37 PP) e preserva "ADV bruto via API" 236 como diagnóstico'
  );

  // =========================================================================
  // SUITE 36: HUB META CRIATIVOS (12 PD + 9 PP, IDs separados, demo c/ evidência, deduplicação)
  // =========================================================================
  console.log('\n[Suite 36] HUB META CRIATIVOS (detalhamento individual, PP repetidos, demo evidência)...');

  const hmcHeader = [
    'marca',
    'conta',
    'id_anuncio',
    'id_criativo',
    'nome_anuncio',
    'nome_criativo',
    'tipo_criativo',
    'status',
    'campanha',
    'conjunto_anuncios',
    'texto_principal',
    'investimento',
    'impressoes',
    'alcance',
    'cliques',
    'ctr',
    'leads',
    'resultados',
    'indicador_resultados',
    'custo_por_resultado',
    'inicio_periodo',
    'fim_periodo',
    'fonte',
    'data_extracao',
    'registro_origem',
    'observacoes',
  ];

  const makePdRow = (idx: number, extraObs = '', extract = '2026-12-22', start = '2026-12-01', end = '2026-12-22') => [
    'PD',
    'Próximo Degrau',
    `12025210000${idx}`,
    `998877000${idx}`,
    `Anúncio PD ${idx}`,
    `Criativo PD ${idx}`,
    'VIDEO',
    'ACTIVE',
    '[PD] Captura',
    'Conjunto A',
    `Linha 1 do anúncio ${idx}\nLinha 2 preservada`,
    100 + idx,
    1000 * idx,
    800 * idx,
    50 + idx,
    2.5,
    5,
    5,
    'actions:lead',
    20,
    start,
    end,
    'Meta Ads API',
    extract,
    `pd_row_${idx}`,
    extraObs,
  ];

  const ppRepeatedRows = [
    ['PP', 'Próximos Passos', '', '', 'Luppa', '', '', '', '[PP] Captura - Site', 'PP', '', 95.15, 2186, 1303, '', '', '', 1, 'actions:lead', 95.15, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#1', ''],
    ['PP', 'Próximos Passos', '', '', 'Luppa', '', '', '', '[PP] Captura - Formulário', 'PP', '', 0.69, 31, 26, '', '', '', '', '', '', '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#2', ''],
    ['PP', 'Próximos Passos', '', '', 'Luppa corte 1', '', '', '', '[PP] Captura - Formulário', 'PP', '', 446.68, 13548, 9216, '', '', '', 66, 'actions:leadgen.other', 6.77, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#3', ''],
    ['PP', 'Próximos Passos', '', '', 'Luppa corte 1', '', '', '', '[PP] Captura - Site', 'PP', '', 17.21, 525, 419, '', '', '', 5, 'actions:lead', 3.44, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#4', ''],
    ['PP', 'Próximos Passos', '', '', 'Anúncio PP 5', '', '', '', '[PP] Alcance', 'Alcance', '', 100, 10000, 8000, '', '', '', 5000, 'estimated_ad_recallers', 0.02, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#5', ''],
    ['PP', 'Próximos Passos', '', '', 'Anúncio PP 6', '', '', '', '[PP] Alcance', 'Alcance', '', 120, 12000, 9000, '', '', '', 6000, 'estimated_ad_recallers', 0.02, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#6', ''],
    ['PP', 'Próximos Passos', '', '', 'Anúncio PP 7', '', '', '', '[PP] Captura - Site', 'PP', '', 200, 5000, 3000, '', '', '', 10, 'actions:lead', 20, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#7', ''],
    ['PP', 'Próximos Passos', '', '', 'Anúncio PP 8', '', '', '', '[PP] Captura - Formulário', 'PP', '', 150, 4000, 2500, '', '', '', 30, 'actions:leadgen.other', 5, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#8', ''],
    ['PP', 'Próximos Passos', '', '', 'Anúncio PP 9', '', '', '', '[PP] Alcance', 'Alcance', '', 80, 9000, 7000, '', '', '', 4000, 'estimated_ad_recallers', 0.02, '2026-12-01', '2026-12-22', 'CSV manual PP', '2026-12-22', 'pp_csv#9', ''],
  ];

  const hmcTabsNoDemoEvidence = parseAllComplementaryTabs([
    {
      range: "'HUB META CRIATIVOS'!A1:Z22",
      values: [
        hmcHeader,
        ...Array.from({ length: 12 }, (_, i) => makePdRow(i + 1)),
        ...ppRepeatedRows,
      ],
    },
  ]);

  assert(
    Boolean(
      hmcTabsNoDemoEvidence.hasMetaCriativos &&
        hmcTabsNoDemoEvidence.metaCriativos?.length === 21 &&
        hmcTabsNoDemoEvidence.metaCriativos.filter((r) => r.marca === 'PD').length === 12 &&
        hmcTabsNoDemoEvidence.metaCriativos.filter((r) => r.marca === 'PP').length === 9 &&
        hmcTabsNoDemoEvidence.metaCriativos.filter((r) => r.nomeAnuncio === 'Luppa').length === 2 &&
        hmcTabsNoDemoEvidence.metaCriativos.filter((r) => r.nomeAnuncio === 'Luppa corte 1').length === 2 &&
        hmcTabsNoDemoEvidence.metaCriativos[0].textoPrincipal.includes('\nLinha 2 preservada')
    ),
    'HUB META CRIATIVOS preserva 12 PD + 9 PP, nomes repetidos (Luppa e Luppa corte 1) e quebras de linha no texto principal'
  );

  // Sem evidência explícita de demonstrativo: mantém 12 e marca pending_reconciliation (não validado)
  const sumNoEv = summarizeMetaCreatives(hmcTabsNoDemoEvidence.metaCriativos || [], 11);
  assert(
    sumNoEv.pdRawRows === 12 &&
      sumNoEv.pdDistinctAdIds === 12 &&
      sumNoEv.pdDistinctCreativeIds === 12 &&
      sumNoEv.pdEffectiveCount === 12 &&
      sumNoEv.validationStatus === 'pending_reconciliation' &&
      sumNoEv.ppRows === 9,
    'Sem evidência explícita do demonstrativo, mantém contagem PD = 12 e sinaliza pendência de conciliação'
  );

  // Indicadores de resultados nunca são somados juntos
  const indLead = sumNoEv.resultsByIndicator.find((b) => b.indicador === 'actions:lead');
  const indLeadgen = sumNoEv.resultsByIndicator.find((b) => b.indicador === 'actions:leadgen.other');
  const indRecall = sumNoEv.resultsByIndicator.find((b) => b.indicador === 'estimated_ad_recallers');
  assert(
    indLead?.totalResultados === 12 * 5 + 1 + 5 + 10 &&
      indLeadgen?.totalResultados === 66 + 30 &&
      indRecall?.totalResultados === 5000 + 6000 + 4000,
    'Resultados são agrupados estritamente por indicador_resultados sem misturar indicadores diferentes'
  );

  // Com evidência explícita em 1 linha PD: exclui somente ela (11) e valida
  const hmcWithDemo = parseMetaCriativosGrid([
    hmcHeader,
    ...Array.from({ length: 11 }, (_, i) => makePdRow(i + 1)),
    makePdRow(12, 'Este registro é demonstrativo, excluído do KPI.'),
  ]);
  const sumWithEv = summarizeMetaCreatives(hmcWithDemo, 11);
  assert(
    sumWithEv.pdDemoExcludedRows.length === 1 &&
      sumWithEv.pdEffectiveCount === 11 &&
      sumWithEv.validationStatus === 'validated',
    'Com evidência explícita do demonstrativo na própria linha, exclui somente esse registro (11) e valida'
  );

  // Deduplicação em atualização futura: PD atualiza mesmo período, mantém períodos distintos; PP mantém registro_origem
  const deduped = deduplicateMetaCriativos(
    parseMetaCriativosGrid([
      hmcHeader,
      makePdRow(1, 'antigo', '2026-12-20', '2026-12-01', '2026-12-20'),
      makePdRow(1, 'atualizado', '2026-12-22', '2026-12-01', '2026-12-20'),
      makePdRow(1, 'outro periodo', '2026-12-22', '2026-11-01', '2026-11-30'),
      ...ppRepeatedRows,
      ...ppRepeatedRows, // reimportação com mesmas chaves registro_origem
    ])
  );
  assert(
    deduped.filter((r) => r.marca === 'PD').length === 2 &&
      deduped.find((r) => r.marca === 'PD' && r.inicioPeriodo === '2026-12-01')?.observacoes === 'atualizado' &&
      deduped.filter((r) => r.marca === 'PP').length === 9,
    'Deduplicação futura evita duplicatas em PD (conta + ID anúncio + período), preserva períodos distintos e preserva 9 PP por registro_origem'
  );

  // CSV parser preserva quebras de linha dentro de aspas
  const csvSample = 'nome_anuncio,texto_principal\n"Anúncio A","Linha 1\nLinha 2\nLinha 3"';
  const csvGrid = parseCsvRowsWithNewlines(csvSample);
  assert(
    csvGrid.length === 2 && csvGrid[1][1] === 'Linha 1\nLinha 2\nLinha 3',
    'parseCsvRowsWithNewlines preserva quebras de linha dentro de campos entre aspas'
  );

  // Mapeamento PP CSV independente da ordem das colunas (caso real linha 1: Alcance conjunto vs métrica)
  const ppShuffledCsv = [
    'Início dos relatórios,Fim dos relatórios,Alcance,Impressões,Valor gasto (BRL),Indicador de resultados,Resultados,Última edição significativa,Nome do conjunto de anúncios,Veiculação de anúncio,Nome do anúncio',
    '2026-12-01,2026-12-22,441764,1165748,2286.98,estimated_ad_recallers,36600,2026-10-27T15:29:07-0300,Alcance,active,Novo anúncio de Reconhecimento',
  ].join('\n');
  const ppShuffledParsed = parseMetaCriativosGrid(parseCsvRowsWithNewlines(ppShuffledCsv), {
    defaultSource: 'Manual (CSV) · PP.csv',
    forceManual: true,
  });
  const ppFirst = ppShuffledParsed[0];
  assert(
    ppShuffledParsed.length === 1 &&
      ppFirst.nomeAnuncio === 'Novo anúncio de Reconhecimento' &&
      ppFirst.status === 'active' &&
      ppFirst.conjuntoAnuncios === 'Alcance' &&
      ppFirst.ultimaEdicao === '2026-10-27T15:29:07-0300' &&
      ppFirst.resultados === 36600 &&
      ppFirst.indicadorResultados === 'estimated_ad_recallers' &&
      ppFirst.investimento === 2286.98 &&
      ppFirst.impressoes === 1165748 &&
      ppFirst.alcance === 441764 &&
      ppFirst.dataCriacao === '' &&
      ppFirst.tipoCriativo === '' &&
      ppFirst.idAnuncio === '' &&
      ppFirst.idCriativo === '' &&
      ppFirst.campanha === '' &&
      ppFirst.cliques === null,
    'PP CSV mapeia por cabeçalho independente da ordem: separa conjunto "Alcance" da métrica alcance (441764), preserva ISO e não inventa data de criação/tipo'
  );

  // Aba não exportada pelo Apps Script não exibe "sem registros de PD" e propaga erro real de carregamento
  const sumNotExported = summarizeMetaCreatives(ppShuffledParsed, 11, { tabNotExported: true });
  const sumWithErr = summarizeMetaCreatives(ppShuffledParsed, 11, {
    tabNotExported: true,
    loadError: 'HTTP 502',
  });
  assert(
    sumNotExported.validationStatus === 'tab_not_exported' &&
      sumNotExported.reconciliationMessage.includes('view=all') &&
      sumWithErr.validationStatus === 'tab_not_exported' &&
      sumWithErr.reconciliationMessage.includes('HTTP 502'),
    'Ausência de HUB META CRIATIVOS em view=all usa status tab_not_exported e propaga erro real quando houver'
  );

  // =========================================================================
  // SUITE 37: Estoque atual da esteira 28/12 (estoque_adv_cards ULTIMO, histórico preservado)
  // =========================================================================
  console.log('\n[Suite 37] Estoque atual da esteira (estoque_adv_cards ULTIMO, corte 28/12)...');

  const stock28Tabs = parseAllComplementaryTabs([
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:CD2",
      values: [
        [
          'Competência',
          'Corte V6',
          'Status',
          'Estoque famílias conciliado',
          'Estoque CRM sem standby',
          'Estoque CRM PD',
          'Estoque CRM PP',
          'Observações',
        ],
        [
          '2026-12',
          '2026-12-28',
          'Parcial em 28/12: Esteira atualizada por prints de 28/12.',
          223,
          223,
          186,
          37,
          'Atualização 28/12: Estoque atual em 28/12: 223 cartões (186 PD + 37 PP), conforme prints do usuário; divisão por idade e conciliação nominal não informadas. Histórico do corte anterior: PD: 165 Kids (1–11), 20 Teens (12–21), 1 acima de 21 e 4 sem idade preenchida. Stock visual app: 227 (190 PD+37 PP) validado 21/12; API atual 199+37=236.',
        ],
      ],
    },
    {
      range: "'DASH BASE DIÁRIA'!A1:T10",
      values: [
        ['Chave', 'Data de referência', 'Competência', 'Semana início', 'Indicador', 'Unidade', 'Detalhe', 'Tipo de registro', 'Valor', 'Unidade de medida', 'Agregação', 'Início do período', 'Fim do período', 'Fonte', 'Corte da fonte', 'Status', 'Numerador', 'Denominador', 'Observações', 'Atualizado em'],
        ['2026-12-17|estoque_adv_cards|Grupo|total|FOTOGRAFIA', '2026-12-17', '2026-12', '2026-12-14', 'estoque_adv_cards', 'Grupo', 'total', 'FOTOGRAFIA', 236, 'contagem', 'ULTIMO', '2026-12-17', '2026-12-17', 'RD CRM ADV', '2026-12-17', 'PARCIAL_17_12', '', '', 'Corte anterior 17/12', '2026-12-17'],
        ['2026-12-17|estoque_adv_cards|PD|total|FOTOGRAFIA', '2026-12-17', '2026-12', '2026-12-14', 'estoque_adv_cards', 'PD', 'total', 'FOTOGRAFIA', 200, 'contagem', 'ULTIMO', '2026-12-17', '2026-12-17', 'RD CRM ADV', '2026-12-17', 'PARCIAL_17_12', '', '', 'Corte anterior 17/12', '2026-12-17'],
        ['2026-12-17|estoque_adv_cards|PP|total|FOTOGRAFIA', '2026-12-17', '2026-12', '2026-12-14', 'estoque_adv_cards', 'PP', 'total', 'FOTOGRAFIA', 36, 'contagem', 'ULTIMO', '2026-12-17', '2026-12-17', 'RD CRM ADV', '2026-12-17', 'PARCIAL_17_12', '', '', 'Corte anterior 17/12', '2026-12-17'],
        ['2026-12-21|estoque_familias_nominal|Grupo|total|ACUM_MES', '2026-12-21', '2026-12', '2026-12-14', 'estoque_familias_nominal', 'Grupo', 'total', 'ACUM_MES', 227, 'familias', 'ULTIMO', '2026-12-01', '2026-12-21', 'Painel conciliado 21/12', '2026-12-22', 'RECONCILIADO_22_12', '', '', 'Estoque conciliado corrigido para 227: 190 PD + 37 PP.', '2026-12-22'],
        ['2026-12-28|estoque_adv_cards|Grupo|total|ACUM_MES', '2026-12-28', '2026-12', '2026-12-28', 'estoque_adv_cards', 'Grupo', 'total', 'ACUM_MES', 223, 'cards', 'ULTIMO', '2026-12-01', '2026-12-28', 'Print fornecido pelo usuário — FUNIL ADV PD/PP, filtro Em andamento', '2026-12-28', 'INFORMADO_PELO_USUARIO', '', '', '186 PD + 37 PP, contagens visíveis nos prints.', '2026-12-28'],
        ['2026-12-28|estoque_adv_cards|PD|total|ACUM_MES', '2026-12-28', '2026-12', '2026-12-28', 'estoque_adv_cards', 'PD', 'total', 'ACUM_MES', 186, 'cards', 'ULTIMO', '2026-12-01', '2026-12-28', 'Print fornecido pelo usuário — FUNIL ADV PD/PP, filtro Em andamento', '2026-12-28', 'INFORMADO_PELO_USUARIO', '', '', 'Funil ADV PD.', '2026-12-28'],
        ['2026-12-28|estoque_adv_cards|PP|total|ACUM_MES', '2026-12-28', '2026-12', '2026-12-28', 'estoque_adv_cards', 'PP', 'total', 'ACUM_MES', 37, 'cards', 'ULTIMO', '2026-12-01', '2026-12-28', 'Print fornecido pelo usuário — FUNIL ADV PD/PP, filtro Em andamento', '2026-12-28', 'INFORMADO_PELO_USUARIO', '', '', 'Funil ADV PP.', '2026-12-28'],
      ],
    },
  ]);
  const m28 = buildExecDataset(stock28Tabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(m28, 'all') === 223 &&
      getExecMonthStock(m28, 'PD') === 186 &&
      getExecMonthStock(m28, 'PP') === 37 &&
      m28.stockCrmCorte === '2026-12-28' &&
      m28.pdAgeBreakdown == null &&
      m28.apiDiagnosticStock == null &&
      (m28.stockCrmSource || '').includes('estoque_adv_cards'),
    'estoque_adv_cards (ULTIMO 28/12) retorna 223 (186 PD + 37 PP), descarta histórico 227/idades antigas e não soma fotografias'
  );

  // Cache frio (sem DASH BASE DIÁRIA): ainda usa colunas estruturadas 223/186/37 sem cair para 227 histórico
  const coldCacheTabs = { ...stock28Tabs, baseDiaria: [], baseDiariaByTipo: {} };
  const mCold = buildExecDataset(coldCacheTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(mCold, 'all') === 223 &&
      getExecMonthStock(mCold, 'PD') === 186 &&
      getExecMonthStock(mCold, 'PP') === 37 &&
      mCold.pdAgeBreakdown == null,
    'Sem DASH BASE DIÁRIA (cache frio), colunas estruturadas de DASH EXECUTIVO MENSAL retornam 223/186/37 sem regressão para 227'
  );

  // Mudança futura na planilha altera o card automaticamente sem editar o código
  const futureTabs = parseAllComplementaryTabs([
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:CD2",
      values: [
        ['Competência', 'Corte V6', 'Status', 'Estoque famílias conciliado', 'Estoque CRM sem standby', 'Estoque CRM PD', 'Estoque CRM PP', 'Observações'],
        ['2026-12', '2026-12-28', 'Parcial', 223, 223, 186, 37, ''],
      ],
    },
    {
      range: "'DASH BASE DIÁRIA'!A1:T7",
      values: [
        ['Chave', 'Data de referência', 'Competência', 'Semana início', 'Indicador', 'Unidade', 'Detalhe', 'Tipo de registro', 'Valor', 'Unidade de medida', 'Agregação', 'Início do período', 'Fim do período', 'Fonte', 'Corte da fonte', 'Status', 'Numerador', 'Denominador', 'Observações', 'Atualizado em'],
        ['old-g', '2026-12-28', '2026-12', '2026-12-28', 'estoque_adv_cards', 'Grupo', 'total', 'ACUM_MES', 223, 'cards', 'ULTIMO', '2026-12-01', '2026-12-28', 'Print 28/12', '2026-12-28', 'INFORMADO_PELO_USUARIO', '', '', '', '2026-12-28'],
        ['old-pd', '2026-12-28', '2026-12', '2026-12-28', 'estoque_adv_cards', 'PD', 'total', 'ACUM_MES', 186, 'cards', 'ULTIMO', '2026-12-01', '2026-12-28', 'Print 28/12', '2026-12-28', 'INFORMADO_PELO_USUARIO', '', '', '', '2026-12-28'],
        ['old-pp', '2026-12-28', '2026-12', '2026-12-28', 'estoque_adv_cards', 'PP', 'total', 'ACUM_MES', 37, 'cards', 'ULTIMO', '2026-12-01', '2026-12-28', 'Print 28/12', '2026-12-28', 'INFORMADO_PELO_USUARIO', '', '', '', '2026-12-28'],
        ['new-g', '2026-12-30', '2026-12', '2026-12-28', 'estoque_adv_cards', 'Grupo', 'total', 'ACUM_MES', 215, 'cards', 'ULTIMO', '2026-12-01', '2026-12-30', 'Atualização 30/12', '2026-12-30', 'CONFIRMADO', '', '', '', '2026-12-30'],
        ['new-pd', '2026-12-30', '2026-12', '2026-12-28', 'estoque_adv_cards', 'PD', 'total', 'ACUM_MES', 178, 'cards', 'ULTIMO', '2026-12-01', '2026-12-30', 'Atualização 30/12', '2026-12-30', 'CONFIRMADO', '', '', '', '2026-12-30'],
        ['new-pp', '2026-12-30', '2026-12', '2026-12-28', 'estoque_adv_cards', 'PP', 'total', 'ACUM_MES', 37, 'cards', 'ULTIMO', '2026-12-01', '2026-12-30', 'Atualização 30/12', '2026-12-30', 'CONFIRMADO', '', '', '', '2026-12-30'],
      ],
    },
  ]);
  const mFuture = buildExecDataset(futureTabs, {}, {}).months.find((m) => m.month === '2026-12')!;
  assert(
    getExecMonthStock(mFuture, 'all') === 215 &&
      getExecMonthStock(mFuture, 'PD') === 178 &&
      getExecMonthStock(mFuture, 'PP') === 37 &&
      mFuture.stockCrmCorte === '2026-12-30',
    'Nova fotografia futura (30/12: 215 = 178 PD + 37 PP) substitui automaticamente 28/12 sem alteração de código'
  );

  // =========================================================================
  // Suite 38: Meta Criativos snapshots 29/12, negação demonstrativo, CTR e cortes reais
  // =========================================================================
  console.log('\n--- Suite 38: HUB META CRIATIVOS (29/12), CTR, negação demonstrativo e cortes reais ---');

  const hmcHeader29 = [
    'registro_origem',
    'periodo_inicio',
    'periodo_fim',
    'marca',
    'conta_ads',
    'id_anuncio',
    'id_criativo',
    'nome_anuncio',
    'nome_criativo',
    'data_criacao_anuncio',
    'campanha',
    'nome_conjunto_anuncios',
    'status_anuncio',
    'tipo_objeto_criativo',
    'titulo_criativo',
    'investimento_brl',
    'impressoes',
    'alcance',
    'cliques',
    'ctr',
    'resultados',
    'indicador_resultados',
    'custo_por_resultado_brl',
    'config_atribuicao',
    'fonte',
    'data_extracao',
    'observacao',
  ];

  const makePpSnapRow = (ext: string, lineNo: number, nome: string, conj = 'Alcance', invest = 100, imp = 10000) => [
    `PP_CSV_${ext}_LINHA_${lineNo}`,
    ext === '2026-12-22' ? '2026-12-01 00:00:00' : '2026-12-01',
    ext === '2026-12-22' ? '2026-12-22 00:00:00' : ext,
    'PP',
    'Próximos Passos',
    '',
    '',
    nome,
    '',
    '',
    '[PP] Reconhecimento',
    conj,
    'active',
    '',
    '',
    invest,
    imp,
    5000,
    '',
    '',
    200,
    'estimated_ad_recallers',
    0.5,
    'Clique de 7 dias ou visualização de 1 dia',
    `Manual CSV | Próximos-Passos-${ext}.csv`,
    ext === '2026-12-22' ? '2026-12-22 00:00:00' : ext,
    `CSV manual ${ext}; nomes repetidos preservados`,
  ];

  const pp9Names = [
    'Novo anúncio de Reconhecimento',
    'Baixa complexidade não significa menos cuidado',
    'Guia para famílias_Baixa_Complexidade',
    'Criança no centro',
    'Luppa',
    'Luppa',
    'Luppa corte 1',
    'Luppa corte 1',
    'Luppa corte2',
  ];
  const pp10NewNames = [
    '5A',
    '5B',
    'Carrossel A',
    'Carrossel B',
    'A',
    'B',
    'ChecklistA',
    'ChecklistB',
    'Kit Viagem - Campo',
    'Kit Viagem - Aeroporto',
  ];

  const pd12Rows = Array.from({ length: 12 }, (_, idx) => [
    `PD_META_AD_100${idx + 1}`,
    '2026-12-01',
    '2026-12-29',
    'PD',
    'Próximo Degrau',
    `100${idx + 1}`,
    `200${idx + 1}`,
    `Anúncio PD ${idx + 1}`,
    `Criativo PD ${idx + 1}`,
    '2026-12-21T10:39:07-0300',
    '[PD] [CAPTURA]',
    '00 - Interesse Pais',
    'ACTIVE',
    'VIDEO',
    'Fale com o Grupo PD',
    idx === 0 ? 23 : 100,
    idx === 0 ? 402 : 1000,
    idx === 0 ? 310 : 800,
    idx === 0 ? 5 : 15,
    idx === 0 ? 0.0124 : 0.015,
    '',
    'actions:leadgen.other',
    '',
    'Clique de 7 dias',
    'Meta Ads API | conta 401076401408320 | PD',
    '2026-12-29',
    'Dados até 29/12 parciais. Criativo demonstrativo não identificado; contagem de 11 ainda não reconciliada.',
  ]);

  const snapGrid = [
    hmcHeader29,
    ...pd12Rows,
    ...pp9Names.map((n, i) => makePpSnapRow('2026-12-23', i + 2, n, 'Alcance', 50, 1000)),
    ...pp9Names.map((n, i) => makePpSnapRow('2026-12-28', i + 2, n, 'Alcance', 80, 2000)),
    ...[...pp9Names, ...pp10NewNames].map((n, i) => makePpSnapRow('2026-12-29', i + 2, n, 'Alcance', 100, 3000)),
    // Outra competência (2026-11) para validar filtro de período
    [
      'PD_META_AD_NOV1',
      '2026-11-01',
      '2026-11-30',
      'PD',
      'Próximo Degrau',
      '9001',
      '9501',
      'Anúncio Nov',
      'Criativo Nov',
      '2026-11-10T09:00:00-0300',
      '[PD] Novembro',
      'Conjunto Nov',
      'PAUSED',
      'IMAGE',
      'Título Nov',
      200,
      5000,
      4000,
      50,
      '1,00%',
      10,
      'actions:leadgen.other',
      20,
      'Clique de 7 dias',
      'Meta Ads API',
      '2026-11-30',
      'Mês fechado.',
    ],
  ];

  const parsedSnap = deduplicateMetaCriativos(parseMetaCriativosGrid(snapGrid));
  assert(
    parsedSnap.length === 12 + 9 + 9 + 19 + 1,
    'Histórico preserva todos os snapshots (12 PD + 9 PP 23/12 + 9 PP 28/12 + 19 PP 29/12 + 1 PD Nov = 50)'
  );

  // Seleção padrão para dezembro de 2026: apenas última fotografia por marca (12 PD + 19 PP = 31)
  const decLatest = selectLatestMetaCreativeSnapshots(parsedSnap, new Set(['2026-12']));
  const decLatestPd = decLatest.filter((r) => r.marca === 'PD');
  const decLatestPp = decLatest.filter((r) => r.marca === 'PP');
  assert(
    decLatest.length === 31 && decLatestPd.length === 12 && decLatestPp.length === 19,
    `Última fotografia de dez/2026 exibe exatamente 31 registros (12 PD + 19 PP), sem misturar 23/12 e 28/12 (obtido ${decLatest.length})`
  );
  assert(
    decLatestPp[0]?.nomeAnuncio === 'Novo anúncio de Reconhecimento' &&
      decLatestPp[0]?.status === 'active' &&
      decLatestPp[0]?.conjuntoAnuncios === 'Alcance' &&
      decLatestPp.filter((r) => r.nomeAnuncio === 'Luppa').length === 2 &&
      decLatestPp.filter((r) => r.nomeAnuncio === 'Luppa corte 1').length === 2,
    'PP 29/12 mantém primeiro anúncio correto, status active, conjunto Alcance e 2x Luppa / 2x Luppa corte 1'
  );

  const sumDecLatest = summarizeMetaCreatives(decLatest, 11);
  const ppRecallBucket = sumDecLatest.resultsByIndicator.find((b) => b.indicador === 'estimated_ad_recallers');
  assert(
    ppRecallBucket !== undefined &&
      ppRecallBucket.totalResultados === 19 * 200 &&
      ppRecallBucket.totalInvestimento === 19 * 100,
    'Subtotal de resultados/investimento PP soma apenas o snapshot 29/12 (19 linhas), sem somar snapshots antigos'
  );

  // Negação "demonstrativo não identificado" marca 0 PD
  assert(
    decLatestPd.every((r) => !r.isDemonstrativo) &&
      sumDecLatest.pdDemoExcludedRows.length === 0 &&
      sumDecLatest.pdDistinctCreativeIds === 12 &&
      sumDecLatest.pdEffectiveCount === 12 &&
      sumDecLatest.validationStatus === 'pending_reconciliation',
    'Observação "Criativo demonstrativo não identificado" não exclui nenhuma linha PD (0 demo, 12 IDs, pending_reconciliation vs 11)'
  );

  // Período, configuração de atribuição, data_extracao, observação e CTR
  const pd0 = decLatestPd[0];
  const nov0 = parsedSnap.find((r) => r.idAnuncio === '9001')!;
  assert(
    pd0.inicioPeriodo === '2026-12-01' &&
      pd0.fimPeriodo === '2026-12-29' &&
      pd0.periodo === '2026-12-01 a 2026-12-29' &&
      pd0.configuracaoAtribuicao === 'Clique de 7 dias' &&
      pd0.dataExtracao === '2026-12-29' &&
      pd0.observacoes.includes('Criativo demonstrativo não identificado') &&
      decLatestPp[0].configuracaoAtribuicao === 'Clique de 7 dias ou visualização de 1 dia',
    'Cabeçalhos periodo_inicio, periodo_fim, config_atribuicao, data_extracao e observacao são mapeados corretamente'
  );
  assert(
    pd0.ctr !== null &&
      Math.abs(pd0.ctr - 1.24) < 0.001 &&
      nov0.ctr !== null &&
      Math.abs(nov0.ctr - 1.0) < 0.001,
    `CTR em fração (0.0124 para 5/402) é convertido para 1,24% e valor com "%" ("1,00%") permanece 1,00% (obtido pd=${pd0.ctr}, nov=${nov0.ctr})`
  );

  // Histórico permanece selecionável individualmente
  const snapsList = listMetaCreativeSnapshots(parsedSnap);
  const pp28Snap = snapsList.find((s) => s.marca === 'PP' && s.dataExtracao === '2026-12-28');
  const pp28Rows = parsedSnap.filter((r) => pp28Snap && getMetaCreativeSnapshotKey(r) === pp28Snap.key);
  assert(
    Boolean(pp28Snap) && pp28Rows.length === 9 && !pp28Snap!.isLatestForBrand &&
      normalizeIsoDateOnly('2026-12-01 00:00:00') === '2026-12-01',
    'Snapshot histórico PP 28/12 (9 linhas) permanece disponível separadamente sem ser marcado como atual'
  );

  // Linha com evidência afirmativa explícita É excluída (somente ela)
  const gridWithAffirmativeDemo = [
    hmcHeader29,
    ...pd12Rows.slice(0, 11),
    [
      'PD_META_AD_DEMO1',
      '2026-12-01',
      '2026-12-29',
      'PD',
      'Próximo Degrau',
      '1099',
      '2099',
      'Anúncio PD Demo',
      'Criativo Demo',
      '2026-12-21T10:39:07-0300',
      '[PD] [CAPTURA]',
      '00 - Interesse Pais',
      'ACTIVE',
      'VIDEO',
      'Demo',
      0,
      0,
      0,
      0,
      '',
      '',
      'actions:leadgen.other',
      '',
      '',
      'Meta Ads API',
      '2026-12-29',
      'Este registro é demonstrativo confirmado.',
    ],
  ];
  const parsedAff = parseMetaCriativosGrid(gridWithAffirmativeDemo);
  const sumAff = summarizeMetaCreatives(parsedAff, 11);
  assert(
    sumAff.pdDemoExcludedRows.length === 1 &&
      sumAff.pdDemoExcludedRows[0].idAnuncio === '1099' &&
      sumAff.pdEffectiveCount === 11 &&
      sumAff.validationStatus === 'validated',
    'Linha com evidência afirmativa explícita de demonstrativo é excluída isoladamente (11 efetivos, validated)'
  );

  // Cortes reais por indicador no Executivo (ignora "Histórico anterior: ... KPI até 28/12")
  const cut29Tabs = parseAllComplementaryTabs([
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:CD2",
      values: [
        ['Competência', 'Corte V6', 'Status', 'Corte KPI atual', 'Estoque famílias conciliado', 'Estoque CRM sem standby', 'Estoque CRM PD', 'Estoque CRM PP', 'Observações'],
        [
          '2026-12',
          '2026-12-29',
          'Parcial em 29/12: mídia, Analytics, Search Console, palavras-chave e lançamentos KPI; RD Marketing via export. Base Relatório com lançamentos de leads até 28/12; reuniões até 28/12; cards até 21/12; esteira por prints de 28/12.',
          '2026-12-29',
          223,
          223,
          186,
          37,
          'Atualização 29/12: dia parcial. Base Relatório consultada em 29/12, com última linha de leads em 28/12. Último lançamento de cards 21/12: 10 (8 PD/2 PP). Plataformas: R$85.477,86. Histórico anterior: Atualização 28/12: KPI até 28/12.',
        ],
      ],
    },
  ]);
  const makeRowDate = (dateStr: string): any => ({
    dateStr,
    yearMonth: dateStr.slice(0, 7),
    day: Number(dateStr.slice(8, 10)),
    timestamp: Date.parse(dateStr),
    values: [],
    rawCells: [],
  });
  const dsCut29 = buildExecDataset(
    cut29Tabs,
    {
      'PERFORMANCE E INBOUND MARKETING': [makeRowDate('2026-12-28'), makeRowDate('2026-12-29')],
      COMERCIAL: [makeRowDate('2026-12-22'), makeRowDate('2026-12-23')],
      RELACIONAMENTO: [makeRowDate('2026-12-17'), makeRowDate('2026-12-21')],
    },
    {}
  );
  const mCut29 = dsCut29.months.find((m) => m.month === '2026-12')!;
  assert(
    mCut29.sourceCutoffs?.kpiPerformance === '2026-12-29' &&
      mCut29.sourceCutoffs?.plataformas === '2026-12-29' &&
      mCut29.sourceCutoffs?.baseRelatorio === '2026-12-28' &&
      mCut29.sourceCutoffs?.cards === '2026-12-21' &&
      mCut29.sourceCutoffs?.relacionamento === '2026-12-21' &&
      mCut29.sourceCutoffs?.comercial === '2026-12-23' &&
      mCut29.sourceCutoffs?.crm === '2026-12-28',
    `Cortes reais por fonte: KPI=29/12, Plat=29/12, BaseRel=28/12, Cards/Rel=21/12, Com=23/12, Esteira=28/12 (obtido ${JSON.stringify(mCut29.sourceCutoffs)})`
  );

  // =========================================================================
  // Suite 39: Auditoria Meta sem exclusão comprovada, Projeção MQL não verificada e RD 5 LPs (22/12)
  // =========================================================================
  console.log('\n--- Suite 39: Auditoria Meta (11 hist. vs 12 HUB), Projeção MQL e RD 5 LPs (22/12) ---');
  const s39Tabs = parseAllComplementaryTabs([
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:CD2",
      values: [
        [
          'Competência',
          'Corte V6',
          'Status',
          'MQL oficial V6',
          'Projeção MQL V6',
          'Criativos PD',
          'Visitas LP RD',
          'Conversões LP RD',
          'Observações',
        ],
        [
          '2026-12',
          '2026-12-29',
          'Parcial em 29/12',
          139,
          153,
          11,
          45624,
          342,
          'Atualização 29/12: PD mantém contagem anterior de 11 no card: demonstrativo ainda não identificado.',
        ],
      ],
    },
    {
      range: "'DASH BASE DIÁRIA'!A1:T3",
      values: [
        [
          'Chave',
          'Data de referência',
          'Competência',
          'Semana início',
          'Indicador',
          'Unidade',
          'Detalhe',
          'Tipo de registro',
          'Valor',
          'Unidade de medida',
          'Agregação',
          'Início do período',
          'Fim do período',
          'Fonte',
          'Corte da fonte',
          'Status',
          'Numerador',
          'Denominador',
          'Observações',
          'Atualizado em',
        ],
        [
          'c-pd-22',
          '2026-12-22',
          '2026-12',
          '2026-12-21',
          'criativos_novos_pd',
          'PD',
          'total',
          'ACUM_MES',
          11,
          'criativos',
          'ULTIMO',
          '2026-12-01',
          '2026-12-22',
          'Meta Ads API',
          '2026-12-22',
          'PARCIAL_22_12',
          '',
          '',
          '12 IDs novos com entrega; 1 anúncio demonstrativo excluído da contagem KPI conforme orientação.',
          '2026-12-22',
        ],
        [
          'proj-17',
          '2026-12-17',
          '2026-12',
          '2026-12-14',
          'projecao_mql',
          'Grupo',
          'total',
          'ACUM_MES',
          159,
          'mql',
          'ULTIMO',
          '2026-12-01',
          '2026-12-17',
          'Metas de KPIs',
          '2026-12-17',
          'PARCIAL_17_12',
          '',
          '',
          '83 em 12 lançamentos, projeção para 23 dias de segunda a sexta.',
          '2026-12-17',
        ],
      ],
    },
    {
      range: "'DASH EXECUTIVO LPS'!A1:L2",
      values: [
        [
          'Competência da conversão',
          'LP',
          'Unidade',
          'Leads únicos',
          'Com card CRM',
          'MQLs',
          'Lead → MQL (razão)',
          'Sessões GA4',
          'Visitas RD',
          'Eventos conversão RD',
          'Corte V6',
          'Observações',
        ],
        [
          '2026-12',
          'Próximos Passos',
          'PP',
          234,
          51,
          28,
          0.12,
          24333,
          17119,
          292,
          '2026-12-22',
          'RD e CRM: auditoria até 22/12.',
        ],
      ],
    },
    {
      range: "'HUB META CRIATIVOS'!A1:AA32",
      values: [
        hmcHeader29,
        ...pd12Rows,
        ...[...pp9Names, ...pp10NewNames].map((n, i) => makePpSnapRow('2026-12-29', i + 2, n)),
      ],
    },
  ]);

  const ds39 = buildExecDataset(s39Tabs, {}, {});
  const m39 = ds39.months.find((m) => m.month === '2026-12')!;
  assert(
    m39.creativePD === 11 &&
      m39.creativePdRawCount === 12 &&
      m39.creativePpSnapshotCount === 19 &&
      m39.creativeAuditStatus === 'pending_reconciliation' &&
      !m39.creativeAuditNote.toLowerCase().includes('demonstrativo excluído') &&
      m39.creativeAuditNote.includes('12 IDs') &&
      m39.creativeAuditNote.includes('11'),
    `Auditoria Meta remove afirmação de exclusão comprovada, preserva KPI histórico 11 e informa 12 IDs brutos / 19 PP (nota: ${m39.creativeAuditNote})`
  );
  assert(
    m39.mqlProjection === 153 &&
      m39.mqlProjectionUnverified === true &&
      m39.mqlProjectionCorte === '2026-12-17' &&
      Boolean(m39.mqlProjectionNote && m39.mqlProjectionNote.includes('17/12')),
    'Projeção MQL 153 é sinalizada como não verificada (sem recalcular) com referência ao último registro de 17/12'
  );
  const lpInfo39 = getExecLpTrafficInfo(ds39, [m39], 'all');
  assert(
    m39.lpRdCorte === '2026-12-22' &&
      lpInfo39.detail.includes('22/12') &&
      !lpInfo39.detail.includes('29/12'),
    `RD das 5 LPs mantém corte explícito de 22/12 em vez de 29/12 (detail: ${lpInfo39.detail})`
  );

  // Suite 40: Gestão "Investimento e orçamento" — structured latest ULTIMO snapshot priority,
  // stale HISTÓRICO KPIs 2026 & archived Observações rejection, simulated future snapshot,
  // historical month, unit unavailability, independent CRM cutoffs, and Exec/Gestão parity.
  console.log('\n--- Suite 40: Gestão Investimento Estruturado, Snapshots e Paridade ---');
  assert(
    stripArchivedObservationHistory(
      'Atualização CRM de 29/12: 166 qualificados. Histórico anterior: R$ 70.000,00. Histórico do corte anterior: KPI operacional lançado R$69.788,04.'
    ) === 'Atualização CRM de 29/12: 166 qualificados.',
    'stripArchivedObservationHistory remove seções após Histórico anterior / Histórico do corte anterior'
  );

  const bdHeader40 = [
    'Chave',
    'Data de referência',
    'Competência',
    'Semana início',
    'Indicador',
    'Unidade',
    'Detalhe',
    'Tipo de registro',
    'Valor',
    'Unidade de medida',
    'Agregação',
    'Início do período',
    'Fim do período',
    'Fonte',
    'Corte da fonte',
    'Status',
    'Numerador',
    'Denominador',
    'Observações',
    'Atualizado em',
  ];
  const makeBd40 = (
    date: string,
    comp: string,
    ind: string,
    unit: string,
    det: string,
    val: number,
    status = 'PARCIAL'
  ) => [
    `${date}|${ind}|${unit}|${det}|ACUM_MES`,
    date,
    comp,
    date,
    ind,
    unit,
    det,
    'ACUM_MES',
    val,
    'BRL',
    'ULTIMO',
    `${comp}-01`,
    date,
    `Metas de KPIs | lançamentos até ${date}`,
    date,
    status,
    '',
    '',
    '',
    date,
  ];

  const baseRanges40: RawValueRange[] = [
    {
      range: "'HISTÓRICO KPIs 2026'!A1:AG3",
      values: [
        [
          'Mês',
          'Status',
          'Seguidores ganhos',
          'Engajamento',
          'Taxa de engajamento',
          'Visitas no site (KPI)',
          'Top 3 SEO',
          'Base total (origem)',
          'Orgânico / não pago',
          '% Orgânico',
          'Pago',
          '% Pago',
          'Diferença base - canais',
          'Leads qualificados (KPI)',
          'Taxa de qualificação',
          'Leads extra digital',
          'Reuniões',
          'Reuniões PD',
          'Reuniões PP',
          'Cards enviados',
          'Cards PD',
          'Cards PP',
          'Investimento total (R$)',
          'Investimento captura (R$)',
          'Investimento sem captura (R$)',
          'CAC registrado (R$)',
          'Investimento PD (R$)',
          'Investimento PP (R$)',
          'Captura PD (R$)',
          'Captura PP (R$)',
          'Sem captura PD (R$)',
          'Sem captura PP (R$)',
          'Observações / qualidade',
        ],
        [
          'Nov/26',
          'Fechado em 30/11/2026',
          '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
          21, 15, 6,
          102942.99, 59002.83, 43940.16, 2809.66,
          77723.03, 25219.96, 52675.43, 6327.4, 25047.6, 18892.56,
          'Fechado novembro.',
        ],
        [
          'Dez/26',
          'Parcial em 22/12/2026',
          '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
          10, 8, 2,
          69788.04, 32532.51, 37255.53, 3253.25,
          49341.11, 20446.93, 27246.68, 5285.83, 22094.43, 15161.1,
          'Corte antigo 22/12.',
        ],
      ],
    },
    {
      range: "'DASH GESTÃO MENSAL'!A1:AJ4",
      values: [
        [
          'Competência',
          'Corte dos MQLs/cards',
          'Status',
          'MQLs operacionais',
          'Cards enviados',
          'Cards PD',
          'Cards PP',
          'Captura operacional (R$)',
          'CAC calculado (R$)',
          'CAC registrado (R$)',
          'Conversão MQL → Card (razão)',
          'MQLs pagos CRM',
          'MQLs orgânicos CRM (regra)',
          'MQLs sem fonte incluídos no orgânico',
          'Total MQLs CRM (origem)',
          '% MQLs pagos',
          '% MQLs orgânicos',
          'Diferença CRM - KPI',
          'Amostra tempo comercial (n)',
          'Tempo médio (dias)',
          'Mediana tempo (dias)',
          'P75 tempo (dias)',
          'Máximo tempo (dias)',
          'Share of Search PD',
          'Horas economizadas',
          'Registros produtividade',
          'Corte captura',
          'Corte CRM origem/tempo',
          'Observações',
          'Captura plataformas (R$)',
          'CAC plataformas (R$)',
          'Corte plataformas',
          'Diferença captura vs KPI (R$)',
          'Status conciliação de mídia',
          'Corte CRM origem',
          'Corte CRM tempo',
        ],
        [
          '2026-10', '2026-10-31', 'Fechado', 110, 24, 18, 6, 62875.91, 2619.83, 2619.83, 0.218,
          57, 57, 31, 114, 0.5, 0.5, 4, 10, 12, 8, 15, 30, 0.085, '', '', '2026-10-31', '2026-10-31',
          'Outubro fechado sem desagregação PD/PP.', '', '', '', '', '', '2026-10-31', '2026-10-31',
        ],
        [
          '2026-11', '2026-11-30', 'Fechado', 176, 21, 15, 6, 59002.83, 2809.66, 2809.66, 0.119,
          129, 47, 21, 176, 0.733, 0.267, 0, 18, 14, 6, 20, 45, 0.089, 200, 10, '2026-11-30', '2026-11-30',
          'Novembro fechado.', 59596.99, 2837.95, '2026-11-30', 594.16, 'Fechado', '2026-11-30', '2026-11-30',
        ],
        [
          '2026-12', '2026-12-29', 'Parcial em 29/12', 139, 10, 8, 2, 37712.72, 3771.272, 3771.27, 0.0719,
          136, 30, 10, 166, 0.819, 0.181, 27, 22, 22.83, 5.48, 33.61, 95.2, 0.0895522, 434.95, 19, '2026-12-29', '2026-12-22',
          'Atualização CRM de 29/12: 166 qualificados. Histórico do corte anterior: KPI operacional lançado R$69.788,04 e captura R$32.532,51.',
          37734.8, 3773.48, '2026-12-29', 22.08, 'Parcial 29/12', '2026-12-29', '2026-12-22',
        ],
      ],
    },
    {
      range: "'DASH EXECUTIVO MENSAL'!A1:F4",
      values: [
        [
          'Competência',
          'Corte V6',
          'Status',
          'Investimento KPI V6 (R$)',
          'Investimento KPI atual (R$)',
          'Captura KPI atual (R$)',
        ],
        ['2026-10', '2026-10-31', 'Fechado', 87404.42, 87404.42, 62875.91],
        ['2026-11', '2026-11-30', 'Fechado', 102942.99, 102942.99, 59002.83],
        ['2026-12', '2026-12-29', 'Parcial', 85301.03, 85301.03, 37712.72],
      ],
    },
    {
      range: "'DASH BASE DIÁRIA'!A1:T19",
      values: [
        bdHeader40,
        // Nov closed snapshot
        makeBd40('2026-11-30', '2026-11', 'investimento_kpi', 'Grupo', 'total', 102942.99, 'FECHADO'),
        makeBd40('2026-11-30', '2026-11', 'captura_kpi', 'PD', 'captura', 52675.43, 'FECHADO'),
        makeBd40('2026-11-30', '2026-11', 'captura_kpi', 'PP', 'captura', 6327.4, 'FECHADO'),
        makeBd40('2026-11-30', '2026-11', 'sem_captura_kpi', 'PD', 'sem_captura', 25047.6, 'FECHADO'),
        makeBd40('2026-11-30', '2026-11', 'sem_captura_kpi', 'PP', 'sem_captura', 18892.56, 'FECHADO'),
        // Dec 28 older snapshot (must NOT be summed with Dec 29!)
        makeBd40('2026-12-28', '2026-12', 'investimento_kpi', 'Grupo', 'total', 83121.2, 'PARCIAL_28_12'),
        makeBd40('2026-12-28', '2026-12', 'investimento_kpi', 'PD', 'total', 57086.39, 'PARCIAL_28_12'),
        makeBd40('2026-12-28', '2026-12', 'investimento_kpi', 'PP', 'total', 26034.81, 'PARCIAL_28_12'),
        // Dec 29 latest snapshot
        makeBd40('2026-12-29', '2026-12', 'investimento_kpi', 'Grupo', 'total', 85301.03, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'investimento_kpi', 'PD', 'total', 58389.49, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'investimento_kpi', 'PP', 'total', 26911.54, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'captura_kpi', 'Grupo', 'captura', 37712.72, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'captura_kpi', 'PD', 'captura', 30661.86, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'captura_kpi', 'PP', 'captura', 7050.86, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'sem_captura_kpi', 'Grupo', 'sem_captura', 47588.31, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'sem_captura_kpi', 'PD', 'sem_captura', 27727.63, 'PARCIAL_29_12'),
        makeBd40('2026-12-29', '2026-12', 'sem_captura_kpi', 'PP', 'sem_captura', 19860.68, 'PARCIAL_29_12'),
      ],
    },
  ];

  const tabs40 = parseAllComplementaryTabs(baseRanges40);
  const eff40 = buildEffDataset(tabs40, {}, {});
  const exec40 = buildExecDataset(tabs40, {}, {});
  const decEff40 = eff40.months.find((m) => m.month === '2026-12')!;
  const decExec40 = exec40.months.find((m) => m.month === '2026-12')!;
  const decAgg40 = aggregateEffMonths([decEff40]);
  const octEff40 = eff40.months.find((m) => m.month === '2026-10')!;
  const novEff40 = eff40.months.find((m) => m.month === '2026-11')!;

  assert(
    decEff40.invest === 85301.03 &&
      Math.abs((decAgg40.budgetUse ?? 0) - 85.30103) < 0.001 &&
      Math.abs(decAgg40.budget - decAgg40.invest - 14698.97) < 0.01 &&
      decEff40.capture === 37712.72 &&
      decEff40.noncapture === 47588.31 &&
      Math.abs((decEff40.cac ?? 0) - 3771.272) < 0.01 &&
      !decEff40.observacoes.includes('69.788,04'),
    `Gestão Dez/26 usa investimento estruturado 85.301,03 (consumo 85,30%, saldo 14.698,97, captura 37.712,72, sem captura 47.588,31) e ignora HISTÓRICO 22/12 e texto arquivado 69.788,04`
  );
  assert(
    decEff40.investByUnit.PD === 58389.49 &&
      decEff40.investByUnit.PP === 26911.54 &&
      decEff40.investSplit?.capturePD === 30661.86 &&
      decEff40.investSplit?.capturePP === 7050.86 &&
      decEff40.investSplit?.nonCapturePD === 27727.63 &&
      decEff40.investSplit?.nonCapturePP === 19860.68 &&
      decEff40.corteCrmOrigem === '2026-12-29' &&
      decEff40.corteCrmTempo === '2026-12-22',
    'Gestão Dez/26 resolve splits PD/PP (58.389,49 / 26.911,54) de DASH BASE DIÁRIA ULTIMO e preserva cortes independentes de CRM (origem 29/12 vs tempo 22/12)'
  );
  assert(
    decEff40.invest === decExec40.investKpi &&
      decEff40.investByUnit.PD === decExec40.investOfficial?.PD &&
      decEff40.investByUnit.PP === decExec40.investOfficial?.PP &&
      decEff40.capture === decExec40.capture,
    'Paridade exata entre Executivo e Gestão para Dez/26 (invest 85.301,03, PD 58.389,49, PP 26.911,54, captura 37.712,72)'
  );
  assert(
    novEff40.invest === 102942.99 &&
      novEff40.investByUnit.PD === 77723.03 &&
      novEff40.investByUnit.PP === 25219.96 &&
      octEff40.invest === 87404.42 &&
      getEffMonthMetricsForUnit(octEff40, 'PD').available === false &&
      getEffMonthMetricsForUnit(octEff40, 'PD').invest === null &&
      getEffMonthMetricsForUnit(octEff40, 'PP').available === false &&
      getEffMonthMetricsForUnit(octEff40, 'PP').invest === null &&
      getEffMonthMetricsForUnit(decEff40, 'PD').budget === null,
    'Meses históricos (Out/Nov) e filtro por unidade PD/PP indisponível nunca substituem por total Grupo'
  );

  // Simulated future snapshot (30/12) replaces 29/12 automatically without summing!
  const futureRanges40: RawValueRange[] = baseRanges40.map((vr) =>
    vr.range.includes('DASH BASE DIÁRIA')
      ? {
          ...vr,
          values: [
            ...(vr.values || []),
            makeBd40('2026-12-30', '2026-12', 'investimento_kpi', 'Grupo', 'total', 91234.56, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'investimento_kpi', 'PD', 'total', 62000.0, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'investimento_kpi', 'PP', 'total', 29234.56, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'captura_kpi', 'Grupo', 'captura', 40000.0, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'captura_kpi', 'PD', 'captura', 32000.0, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'captura_kpi', 'PP', 'captura', 8000.0, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'sem_captura_kpi', 'Grupo', 'sem_captura', 51234.56, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'sem_captura_kpi', 'PD', 'sem_captura', 30000.0, 'PARCIAL_30_12'),
            makeBd40('2026-12-30', '2026-12', 'sem_captura_kpi', 'PP', 'sem_captura', 21234.56, 'PARCIAL_30_12'),
          ],
        }
      : vr
  );
  const tabs40F = parseAllComplementaryTabs(futureRanges40);
  const eff40F = buildEffDataset(tabs40F, {}, {});
  const exec40F = buildExecDataset(tabs40F, {}, {});
  const decEff40F = eff40F.months.find((m) => m.month === '2026-12')!;
  const decExec40F = exec40F.months.find((m) => m.month === '2026-12')!;
  const decAgg40F = aggregateEffMonths([decEff40F]);
  const latestBd40F = getLatestBaseAcumMesUltimoRow(
    tabs40F.baseDiaria,
    '2026-12',
    'investimento_kpi',
    'Grupo',
    'total'
  );
  assert(
    latestBd40F?.valor === 91234.56 &&
      decEff40F.invest === 91234.56 &&
      decEff40F.investByUnit.PD === 62000 &&
      decEff40F.investByUnit.PP === 29234.56 &&
      decEff40F.capture === 40000 &&
      decEff40F.noncapture === 51234.56 &&
      decEff40F.corteInvest === '2026-12-30' &&
      Math.abs((decAgg40F.budgetUse ?? 0) - 91.23456) < 0.001 &&
      Math.abs(decAgg40F.budget - decAgg40F.invest - 8765.44) < 0.01 &&
      decExec40F.investKpi === 91234.56 &&
      decExec40F.investOfficial?.PD === 62000 &&
      decExec40F.investOfficial?.PP === 29234.56,
    'Snapshot futuro simulado (30/12) substitui automaticamente 29/12 sem somar fotografias em Gestão e Executivo'
  );

  console.log(`\n================================`);
  console.log(`TOTAL DE TESTES: ${passCount + failCount}`);
  console.log(`SUCESSO: ${passCount}`);
  console.log(`FALHAS: ${failCount}`);
  console.log(`================================\n`);

  if (failCount > 0) {
    throw new Error(`${failCount} testes falharam.`);
  }
}

// Run immediately if executed via node/tsx
runAllTests();
