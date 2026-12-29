import {
  KPICardConfig,
  KPIGoal,
  KPI_CARDS,
  getGoalForMonth,
  SheetTabName,
  CardFormat,
  CalculationGroup,
} from '../kpiConfig';
import {
  parseDate,
  parsePtBrNumber,
  parseHours,
  normalizeHeader,
  matchesHeader,
  isEmptyCell,
  DataQualityReport,
  IgnoredCellIssue,
  getTodaySaoPaulo,
  formatDateToBr,
} from './parse';
import {
  addDaysIso as centralizedAddDaysIso,
  resolveLastCompleteWeek,
} from './periodResolution';

export { getTodaySaoPaulo, formatDateToBr };

export interface SheetRow {
  tab: SheetTabName;
  rowIndex: number; // 1-based row index in sheet
  dateStr: string; // YYYY-MM-DD
  yearMonth: string; // YYYY-MM
  day: number;
  timestamp: number;
  rawCells: Record<string, any>; // normalized header -> raw value
}

export interface IgnoredRowInfo {
  rowIndex: number;
  dateStr: string;
  reason: string;
  rawValue: any;
}

export interface CardBarItem {
  id: string;
  label: string;
  value: number;
  percentage?: number;
  color: string;
  textColor?: string;
}

export interface SelectedRowDetail {
  rowIndex: number;
  dateStr: string;
  dateFormatted: string;
  isAnterior: boolean;
  parsedNumeric?: number | null;
}

export interface InvestmentRowItem {
  rowIndex: number;
  dateStr: string;
  day: number;
  pdValue: number | null;
  ppValue: number | null;
  pdComCapturaValue?: number | null;
  pdSemCapturaValue?: number | null;
  ppComCapturaValue?: number | null;
  ppSemCapturaValue?: number | null;
  grupoPdValue: number | null;
  totalValue: number | null;
}

export interface InvestmentCardData {
  orcamento: number;
  investimentoTotal: number | null;
  totalFormatted: string;
  totalPercentOfBudget: number | null;
  totalPercentFormatted: string;

  // Valor investido de CAC
  cacValue: number | null;
  cacFormatted: string;
  cacBarPercent: number; // (cacValue / investimentoTotal) * 100
  cacSharePercentFormatted: string; // "X% do total"

  // Ritmo (só no mês corrente)
  isCurrentMonth: boolean;
  ritmoMarkerPercent: number; // (dia de hoje ÷ dias do mês) * 100
  metaRitmo: number; // orcamento * (dia de hoje ÷ dias do mês)
  isWithinRitmo: boolean;
  ritmoText: string;

  // Linha do orçamento
  disponivel: number | null;
  isAboveBudget: boolean;
  aboveBudgetAmount: number;
  budgetLineText: string;

  // PD
  pdValue: number | null;
  pdFormatted: string;
  pdBarPercent: number;
  pdSharePercentFormatted: string;
  pdComCapturaValue: number | null;
  pdComCapturaFormatted: string;
  pdSemCapturaValue: number | null;
  pdSemCapturaFormatted: string;
  pdComCapturaPctOfPd: number;
  pdSemCapturaPctOfPd: number;
  hasPdData: boolean;

  // PP
  ppValue: number | null;
  ppFormatted: string;
  ppBarPercent: number;
  ppSharePercentFormatted: string;
  ppComCapturaValue: number | null;
  ppComCapturaFormatted: string;
  ppSemCapturaValue: number | null;
  ppSemCapturaFormatted: string;
  ppComCapturaPctOfPp: number;
  ppSemCapturaPctOfPp: number;
  hasPpData: boolean;

  // Grupo PD
  grupoPdValue: number | null;
  grupoPdFormatted: string;
  grupoPdBarPercent: number;
  hasGrupoPdData: boolean;

  // Lançamentos
  investmentRows: InvestmentRowItem[];
  grupoPdRows: InvestmentRowItem[];

  // Comparações com o mês anterior
  totalComparison?: string;
  cacComparison?: string;
  pdComparison?: string;
  ppComparison?: string;
  grupoPdComparison?: string;
}

export interface CardCalculationResult {
  cardId: number;
  config: KPICardConfig;
  yearMonth: string;
  group: CalculationGroup;
  groupLabel: string;
  selectedRowDetail?: SelectedRowDetail;
  selectedDateFormatted?: string;
  value: number | null; // null means "sem dados"
  formattedValue: string;
  meta: KPIGoal | null;
  formattedMeta?: string;
  status: 'green' | 'orange' | 'neutral';
  statusText: string;
  progressPercent: number | null;
  progressText?: string;
  ritmo?: {
    metaRitmo: number;
    positionPercent: number;
    isOnTrack: boolean;
    text: string;
  } | null;
  rateDiffText?: string;
  rateArrow?: '▲' | '▼' | '—';
  bars?: CardBarItem[];
  automationsData?: {
    createdCount: number | null;
    hoursSaved: number | null;
    hoursFormatted: string;
    createdInMonth?: number;
    hoursSavedInMonth?: number;
    createdComparison?: string;
    timeComparison?: string;
  };
  investmentData?: InvestmentCardData;
  weeklyIndicator?: WeeklyIndicatorData;
  comparisonVsPrevMonth?: string;
  missingColumnError?: string;
  rawRowsCount: number;
  rawRows: {
    dateStr: string;
    day: number;
    rowIndex: number;
    rawValues: Record<string, any>;
    parsedNumeric: number | null;
    isSelectedLastRow?: boolean;
  }[];
  ignoredRows: IgnoredRowInfo[];
  isAnteriorValue?: boolean;
  anteriorDateFormatted?: string;
}

export interface HistoricoVisitasMes {
  yearMonth: string;
  organicCount: number;
  organicPercent: number; // 0..100 preserved without normalization
  paidCount: number;
  paidPercent: number; // 0..100 preserved without normalization
}

export interface HistoricoKpi2026Data {
  automacoesCriadas: number | null; // B16
  horasEconomizadas: number | null; // B17
  visitasPorMes: Record<string, HistoricoVisitasMes>;
}

export interface WeeklyIndicatorData {
  value: number | null;
  formattedValue: string;
  hasData: boolean;
  weekStartStr: string;
  weekEndStr: string;
  periodLabel: string;
  isPositive: boolean;
  isNegative: boolean;
}

export const WEEKLY_INDICATOR_CARD_IDS = new Set<number>([1, 2, 4, 9, 13, 15]);

function addDaysIso(dateStr: string, deltaDays: number): string {
  return centralizedAddDaysIso(dateStr, deltaDays);
}

/**
 * Resolves the last complete Monday-to-Sunday week for the selected month in America/Sao_Paulo.
 * Delegates to centralized periodResolution.ts.
 */
export function getLastCompleteWeekRange(
  targetMonth: string,
  currentDate: Date = new Date()
): { weekStartStr: string; weekEndStr: string; periodLabel: string } | null {
  const resolved = resolveLastCompleteWeek(targetMonth, {
    currentDate,
    allowFallbackPreviousMonth: true,
  });
  if (!resolved) return null;
  return {
    weekStartStr: resolved.weekStartStr,
    weekEndStr: resolved.weekEndStr,
    periodLabel: resolved.periodLabel,
  };
}

export const MONTH_NAMES_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

export const MONTH_NAMES_FULL = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function formatMonthName(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return yearMonth;
  const mName = MONTH_NAMES_FULL[month - 1];
  const capitalized = mName.charAt(0).toUpperCase() + mName.slice(1);
  return `${capitalized} de ${year}`;
}

export function formatMonthLower(yearMonth: string): string {
  const [, month] = yearMonth.split('-').map(Number);
  if (!month || month < 1 || month > 12) return yearMonth;
  return MONTH_NAMES_FULL[month - 1];
}

export function formatMonthShort(yearMonth: string): string {
  const [, month] = yearMonth.split('-').map(Number);
  if (!month || month < 1 || month > 12) return yearMonth;
  return MONTH_NAMES_SHORT[month - 1];
}

export function formatMeta(val: number | null, format: CardFormat): string {
  if (val === null || val === undefined) return '';

  if (format === 'percent') {
    const p = val * 100;
    const isWhole = Number.isInteger(Math.round(p * 100) / 100);
    return isWhole
      ? `${Math.round(p)}%`
      : `${p.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
  }

  if (format === 'currency') {
    const isWhole = Number.isInteger(val);
    if (isWhole) {
      return `R$ ${Math.round(val).toLocaleString('pt-BR')}`;
    }
    return val
      .toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      .replace(/\u00A0/g, ' ');
  }

  if (format === 'hours') {
    const isWhole = Number.isInteger(val);
    return isWhole ? `${Math.round(val)} h` : `${val.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
  }

  return Math.round(val).toLocaleString('pt-BR');
}

export function formatPtBr(val: number | null, format: string): string {
  if (val === null || val === undefined) return '—';

  if (format === 'percent') {
    const p = val * 100;
    return `${p.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}%`;
  }

  if (format === 'currency') {
    return val
      .toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      .replace(/\u00A0/g, ' ');
  }

  if (format === 'hours') {
    const formatted = val.toLocaleString('pt-BR', {
      minimumFractionDigits: Number.isInteger(val) ? 0 : 1,
      maximumFractionDigits: 1,
    });
    return `${formatted} h`;
  }

  return Math.round(val).toLocaleString('pt-BR');
}

export function findColumnIndex(
  normalizedHeaders: string[],
  targetHeader: string,
  aliases: string[] = []
): number {
  const normTarget = normalizeHeader(targetHeader);
  const normAliases = aliases.map(normalizeHeader);

  for (let i = 0; i < normalizedHeaders.length; i++) {
    const h = normalizedHeaders[i];
    if (h === normTarget || normAliases.includes(h)) {
      return i;
    }
  }
  return -1;
}

export function parseSheetData(
  tabName: SheetTabName,
  rawGrid: any[][],
  dateHeaderConfig: { header: string; aliases: string[] },
  qualityReport?: DataQualityReport
): { rows: SheetRow[]; headers: string[]; normalizedHeaders: string[]; invalidDateRowsList: { rowIndex: number; rawValue: any }[] } {
  const invalidDateRowsList: { rowIndex: number; rawValue: any }[] = [];

  if (!rawGrid || rawGrid.length < 2) {
    if (qualityReport) {
      qualityReport.processedRowCount[tabName] = 0;
    }
    return { rows: [], headers: [], normalizedHeaders: [], invalidDateRowsList: [] };
  }

  const headerRow = rawGrid[0].map((c) => String(c ?? ''));
  const normalizedHeaders = headerRow.map(normalizeHeader);

  let dateColIdx = findColumnIndex(
    normalizedHeaders,
    dateHeaderConfig.header,
    dateHeaderConfig.aliases
  );

  if (dateColIdx === -1) {
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (normalizedHeaders[i].startsWith('data de registro')) {
        dateColIdx = i;
        break;
      }
    }
  }

  if (dateColIdx === -1) {
    if (qualityReport) {
      qualityReport.missingColumns.push({
        tab: tabName,
        column: dateHeaderConfig.header,
        cardTitle: 'Coluna de Data',
      });
      qualityReport.issues.push({
        type: 'missing_column',
        tab: tabName,
        column: dateHeaderConfig.header,
        message: `Coluna de data não encontrada na aba ${tabName}`,
      });
    }
    return { rows: [], headers: headerRow, normalizedHeaders, invalidDateRowsList: [] };
  }

  const rows: SheetRow[] = [];

  for (let r = 1; r < rawGrid.length; r++) {
    const row = rawGrid[r];
    if (!row || row.length === 0) continue;

    const rawDateVal = row[dateColIdx];
    const parsedDate = parseDate(rawDateVal);

    if (!parsedDate) {
      const hasAnyData = row.some((c: any, idx: number) => idx !== dateColIdx && !isEmptyCell(c));
      if (hasAnyData) {
        invalidDateRowsList.push({ rowIndex: r + 1, rawValue: rawDateVal });
        if (qualityReport) {
          qualityReport.invalidDateRows.push({
            tab: tabName,
            rowIndex: r + 1,
            rawValue: rawDateVal,
          });
          qualityReport.ignoredCells.push({
            tab: tabName,
            rowIndex: r + 1,
            column: dateHeaderConfig.header,
            rawValue: rawDateVal,
            reason: 'sem data válida',
          });
        }
      }
      continue;
    }

    const rawCells: Record<string, any> = {};
    for (let c = 0; c < normalizedHeaders.length; c++) {
      const h = normalizedHeaders[c];
      if (h) {
        rawCells[h] = row[c];
      }
    }

    rows.push({
      tab: tabName,
      rowIndex: r + 1,
      dateStr: parsedDate.dateStr,
      yearMonth: parsedDate.yearMonth,
      day: parsedDate.day,
      timestamp: parsedDate.timestamp,
      rawCells,
    });
  }

  if (qualityReport) {
    qualityReport.processedRowCount[tabName] = rows.length;

    // Scan all metric columns configured for this tab to identify any ignored non-numeric cells
    const tabCards = KPI_CARDS.filter((c) => c.tab === tabName);
    const auditedCells = new Set<string>();

    for (const card of tabCards) {
      for (const col of card.columns) {
        const cIdx = findColumnIndex(normalizedHeaders, col.header, col.aliases);
        if (cIdx === -1) continue;

        for (const row of rows) {
          const rawCell = row.rawCells[normalizedHeaders[cIdx]];
          if (isEmptyCell(rawCell)) continue;

          let isNumeric = false;
          if (card.id === 8) {
            isNumeric = parseHours(rawCell) !== null;
          } else {
            isNumeric = parsePtBrNumber(rawCell, card.format === 'percent') !== null;
          }

          if (!isNumeric) {
            const key = `${tabName}:${row.rowIndex}:${col.header}`;
            if (!auditedCells.has(key)) {
              auditedCells.add(key);
              qualityReport.ignoredCells.push({
                tab: tabName,
                rowIndex: row.rowIndex,
                column: col.header,
                rawValue: rawCell,
                reason: 'não numérico',
              });
            }
          }
        }
      }
    }
  }

  return { rows, headers: headerRow, normalizedHeaders, invalidDateRowsList };
}

const MONTH_NAME_TO_NUM: Record<string, string> = {
  janeiro: '01',
  jan: '01',
  fevereiro: '02',
  fev: '02',
  marco: '03',
  mar: '03',
  abril: '04',
  abr: '04',
  maio: '05',
  mai: '05',
  junho: '06',
  jun: '06',
  julho: '07',
  jul: '07',
  agosto: '08',
  ago: '08',
  setembro: '09',
  set: '09',
  outubro: '10',
  out: '10',
  novembro: '11',
  nov: '11',
  dezembro: '12',
  dez: '12',
};

export function parseHistoricoMonthCell(val: any, defaultYear: string = '2026'): string | null {
  if (isEmptyCell(val)) return null;

  const parsed = parseDate(val);
  if (parsed) return parsed.yearMonth;

  const rawStr = String(val).replace(/[\u00A0\u202F]/g, ' ').trim();

  // YYYY-MM or YYYY/MM
  const ymMatch = rawStr.match(/^(\d{4})[-/](\d{1,2})$/);
  if (ymMatch) {
    const m = parseInt(ymMatch[2], 10);
    if (m >= 1 && m <= 12) return `${ymMatch[1]}-${String(m).padStart(2, '0')}`;
  }

  // MM/YYYY or MM-YYYY
  const myMatch = rawStr.match(/^(\d{1,2})[-/](\d{4})$/);
  if (myMatch) {
    const m = parseInt(myMatch[1], 10);
    if (m >= 1 && m <= 12) return `${myMatch[2]}-${String(m).padStart(2, '0')}`;
  }

  const norm = normalizeHeader(rawStr);
  const year4Match = norm.match(/\b(20\d{2})\b/);
  const year2Match = !year4Match ? norm.match(/(?:\/|-|\s)(\d{2})\b/) : null;
  const year = year4Match
    ? year4Match[1]
    : year2Match
    ? `20${year2Match[1]}`
    : defaultYear;

  const tokens = norm.split(/[\s/\-_.,]+/).filter(Boolean);
  for (const tok of tokens) {
    if (MONTH_NAME_TO_NUM[tok]) {
      return `${year}-${MONTH_NAME_TO_NUM[tok]}`;
    }
  }

  return null;
}

export function parseHistoricoKpi2026(
  rawGrid: any[][],
  rangeStr: string = ''
): HistoricoKpi2026Data {
  let startRow = 1;
  const rowMatch = rangeStr.match(/![A-Z]+(\d+)/i);
  if (rowMatch) {
    const parsedStart = parseInt(rowMatch[1], 10);
    if (parsedStart >= 1) startRow = parsedStart;
  }

  const row16Idx = 16 - startRow;
  const row17Idx = 17 - startRow;

  const b16Cell = row16Idx >= 0 && row16Idx < rawGrid.length ? rawGrid[row16Idx]?.[1] : undefined;
  const b17Cell = row17Idx >= 0 && row17Idx < rawGrid.length ? rawGrid[row17Idx]?.[1] : undefined;

  const automacoesCriadas = parsePtBrNumber(b16Cell);
  const horasEconomizadas = parseHours(b17Cell);

  const visitasPorMes: Record<string, HistoricoVisitasMes> = {};

  for (let i = 0; i < rawGrid.length; i++) {
    const row = rawGrid[i];
    if (!row || row.length < 12) continue;

    const yearMonth = parseHistoricoMonthCell(row[0], '2026');
    if (!yearMonth) continue;

    const organicCount = parsePtBrNumber(row[8]); // Coluna I
    const organicFrac = parsePtBrNumber(row[9], true); // Coluna J
    const paidCount = parsePtBrNumber(row[10]); // Coluna K
    const paidFrac = parsePtBrNumber(row[11], true); // Coluna L

    if (
      organicCount !== null &&
      paidCount !== null &&
      organicFrac !== null &&
      paidFrac !== null
    ) {
      visitasPorMes[yearMonth] = {
        yearMonth,
        organicCount,
        organicPercent: organicFrac * 100,
        paidCount,
        paidPercent: paidFrac * 100,
      };
    }
  }

  return {
    automacoesCriadas,
    horasEconomizadas,
    visitasPorMes,
  };
}

export function computeDashboardMonth(
  targetMonth: string,
  tabRows: Record<SheetTabName, SheetRow[]>,
  tabNormalizedHeaders: Record<SheetTabName, string[]>,
  currentDate: Date = new Date(),
  qualityReport?: DataQualityReport,
  historicoData?: HistoricoKpi2026Data
): Record<number, CardCalculationResult> {
  const results: Record<number, CardCalculationResult> = {};

  const [tYear, tMonth] = targetMonth.split('-').map(Number);
  const prevDate = new Date(tYear, tMonth - 2, 1);
  const prevMonthStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  const prevName = MONTH_NAMES_SHORT[prevDate.getMonth()];

  const todayStr = getTodaySaoPaulo(currentDate);
  const currentYearMonth = todayStr.slice(0, 7);
  const isCurrentMonth = targetMonth === currentYearMonth;
  const currentDay = Number(todayStr.slice(8, 10));

  for (const cardConfig of KPI_CARDS) {
    const cardRes = computeSingleCard(
      cardConfig,
      targetMonth,
      tabRows[cardConfig.tab] || [],
      tabNormalizedHeaders[cardConfig.tab] || [],
      currentDate,
      qualityReport,
      historicoData
    );

    if (cardConfig.id === 7 || cardConfig.id === 8) {
      cardRes.comparisonVsPrevMonth = undefined;
      results[cardConfig.id] = cardRes;
      continue;
    }

    const prevTabRows = isCurrentMonth
      ? (tabRows[cardConfig.tab] || []).filter((r) => r.day <= currentDay)
      : tabRows[cardConfig.tab] || [];

    const prevRes = computeSingleCard(
      cardConfig,
      prevMonthStr,
      prevTabRows,
      tabNormalizedHeaders[cardConfig.tab] || [],
      currentDate,
      undefined,
      historicoData
    );

    const compPeriodLabel = isCurrentMonth
      ? currentDay === 1
        ? `1 ${prevName}`
        : `1–${currentDay} ${prevName}`
      : prevName;

    if (cardRes.value !== null && prevRes.value !== null) {
      if (cardConfig.format === 'percent') {
        const diffPP = (cardRes.value - prevRes.value) * 100;
        const sign = diffPP > 0 ? '+' : diffPP < 0 ? '−' : '';
        const absDiff = Math.abs(diffPP);
        cardRes.comparisonVsPrevMonth = `${sign}${absDiff.toLocaleString('pt-BR', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })} p.p. vs ${compPeriodLabel}`;
      } else {
        if (prevRes.value !== 0) {
          const diffPct = ((cardRes.value - prevRes.value) / Math.abs(prevRes.value)) * 100;
          const sign = diffPct > 0 ? '+' : diffPct < 0 ? '−' : '';
          const absPct = Math.abs(Math.round(diffPct));
          cardRes.comparisonVsPrevMonth = `${sign}${absPct}% vs ${compPeriodLabel}`;
        } else {
          const diff = cardRes.value - prevRes.value;
          const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
          cardRes.comparisonVsPrevMonth = `${sign}${Math.abs(diff).toLocaleString('pt-BR')} vs ${compPeriodLabel}`;
        }
      }
    } else {
      cardRes.comparisonVsPrevMonth = undefined;
    }

    if (cardConfig.id === 17 && cardRes.investmentData && prevRes.investmentData) {
      const formatComp = (cVal: number | null, pVal: number | null): string | undefined => {
        if (cVal === null || pVal === null) return undefined;
        if (pVal !== 0) {
          const diffPct = ((cVal - pVal) / Math.abs(pVal)) * 100;
          const sign = diffPct > 0 ? '+' : diffPct < 0 ? '−' : '';
          const absPct = Math.abs(Math.round(diffPct));
          return `${sign}${absPct}% vs ${compPeriodLabel}`;
        } else {
          const diff = cVal - pVal;
          const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
          return `${sign}${formatPtBr(Math.abs(diff), 'currency')} vs ${compPeriodLabel}`;
        }
      };

      const prevInv = prevRes.investmentData;
      cardRes.investmentData.totalComparison = cardRes.comparisonVsPrevMonth;
      cardRes.investmentData.cacComparison = formatComp(
        cardRes.investmentData.cacValue,
        prevInv.cacValue
      );
      cardRes.investmentData.pdComparison = formatComp(
        cardRes.investmentData.pdValue,
        prevInv.pdValue
      );
      cardRes.investmentData.ppComparison = formatComp(
        cardRes.investmentData.ppValue,
        prevInv.ppValue
      );
      cardRes.investmentData.grupoPdComparison = formatComp(
        cardRes.investmentData.grupoPdValue,
        prevInv.grupoPdValue
      );
    }

    results[cardConfig.id] = cardRes;
  }

  if (results[7] && results[8]) {
    const card7 = results[7];
    if (card7.automationsData) {
      card7.automationsData.createdComparison = undefined;
      card7.automationsData.timeComparison = undefined;
    }
  }

  return results;
}

export function computeSingleCard(
  config: KPICardConfig,
  yearMonth: string,
  tabRows: SheetRow[],
  normalizedHeaders: string[],
  currentDate: Date = new Date(),
  qualityReport?: DataQualityReport,
  historicoData?: HistoricoKpi2026Data
): CardCalculationResult {
  const group: CalculationGroup =
    config.group ||
    ([3, 6, 10, 12].includes(config.id)
      ? 'ultima_linha'
      : [7, 8].includes(config.id)
      ? 'acumulado_total'
      : 'acumulado_do_mes');
  const groupLabel =
    [7, 8].includes(config.id)
      ? 'Acumulado geral'
      : group === 'ultima_linha'
      ? 'Última linha'
      : group === 'acumulado_total'
      ? 'Acumulado total'
      : 'Acumulado do mês';

  const meta = getGoalForMonth(config.id, yearMonth);
  const formattedMeta = meta ? formatMeta(meta.value, config.format) : undefined;
  const rowsInMonth = tabRows.filter((r) => r.yearMonth === yearMonth);
  const ignoredRows: IgnoredRowInfo[] = [];

  const todayStr = getTodaySaoPaulo(currentDate);
  const currentYearMonth = todayStr.slice(0, 7);
  const isCurrentMonth = yearMonth === currentYearMonth;
  const isClosedMonth = yearMonth < currentYearMonth;

  const hasHistoricoOverride =
    (config.id === 7 &&
      historicoData?.automacoesCriadas !== null &&
      historicoData?.automacoesCriadas !== undefined) ||
    (config.id === 8 &&
      historicoData?.horasEconomizadas !== null &&
      historicoData?.horasEconomizadas !== undefined) ||
    (config.id === 5 && isClosedMonth && Boolean(historicoData?.visitasPorMes[yearMonth]));

  if (!hasHistoricoOverride) {
    for (const col of config.columns) {
      if (col.optional) continue;
      const colIdx = findColumnIndex(normalizedHeaders, col.header, col.aliases);
      if (colIdx === -1 && normalizedHeaders.length > 0) {
        const errorMsg = `coluna não encontrada: ${config.tab} / ${col.header}`;
        if (qualityReport) {
          qualityReport.missingColumns.push({
            tab: config.tab,
            column: col.header,
            cardTitle: config.title,
          });
        }
        return {
          cardId: config.id,
          config,
          yearMonth,
          group,
          groupLabel,
          value: null,
          formattedValue: '—',
          meta,
          formattedMeta,
          status: 'orange',
          statusText: errorMsg,
          progressPercent: null,
          missingColumnError: errorMsg,
          rawRowsCount: 0,
          rawRows: [],
          ignoredRows: [],
        };
      }
    }
  }

  // Candidatos do mês:
  // Se mês corrente: do dia 1 até hoje, incluindo hoje (comparando datas como texto AAAA-MM-DD: r.dateStr <= todayStr).
  // Se mês fechado: todas as linhas do mês selecionado.
  const candidateRowsInMonth = rowsInMonth.filter((r) =>
    isCurrentMonth ? r.dateStr <= todayStr : true
  );

  const sortedRows = [...candidateRowsInMonth].sort((a, b) => {
    if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
    return a.rowIndex - b.rowIndex;
  });

  let computedValue: number | null = null;
  let isAnteriorValue = false;
  let anteriorDateFormatted: string | undefined;
  let selectedDateFormatted: string | undefined;
  let selectedRowDetail: SelectedRowDetail | undefined;

  const rawRows: CardCalculationResult['rawRows'] = [];
  let bars: CardBarItem[] | undefined;
  let automationsData: CardCalculationResult['automationsData'];
  let investmentData: InvestmentCardData | undefined;

  const getCell = (row: SheetRow, header: string, aliases?: string[]) => {
    const norm = normalizeHeader(header);
    if (row.rawCells[norm] !== undefined) return row.rawCells[norm];
    if (aliases) {
      for (const a of aliases) {
        const normA = normalizeHeader(a);
        if (row.rawCells[normA] !== undefined) return row.rawCells[normA];
      }
    }
    return undefined;
  };

  switch (config.id) {
    case 1: // Seguidores ganhos (sum)
    case 2: // Engajamento (sum)
    case 4: // Visitas no site (sum)
    case 11: // Leads extra digital (sum)
    case 13: // Reuniões (sum)
    case 15: // Cards enviados (sum)
    case 9: {
      // CORREÇÃO 4: Card 9 Leads qualificados passa a ser a SOMA de "quantidade de leads"
      const col = config.columns[0];
      let sum = 0;
      let count = 0;

      for (const r of sortedRows) {
        const cell = getCell(r, col.header, col.aliases);
        const num = parsePtBrNumber(cell);
        if (num !== null) {
          sum += num;
          count++;
          rawRows.push({
            dateStr: r.dateStr,
            day: r.day,
            rowIndex: r.rowIndex,
            rawValues: { [col.header]: cell },
            parsedNumeric: num,
          });
        } else {
          const reason = isEmptyCell(cell) ? 'célula vazia' : 'não numérico';
          ignoredRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            reason,
            rawValue: cell,
          });
          if (qualityReport && !isEmptyCell(cell)) {
            qualityReport.ignoredCells.push({
              tab: config.tab,
              rowIndex: r.rowIndex,
              column: col.header,
              rawValue: cell,
              reason: 'não numérico',
            });
          }
        }
      }
      computedValue = count > 0 ? sum : null;
      break;
    }

    case 3: // Taxa de engajamento (Grupo A — Última linha)
    case 6: // Top 3 Ranking SEO (Grupo A — Última linha)
    case 10: // Taxa de qualificados (Grupo A — Última linha)
    case 12: {
      // CAC (Grupo A — Última linha)
      // GRUPO A — ÚLTIMA LINHA (cards 3, 6, 10, 12)
      // 1. O valor do card é a última linha com data dentro do mês selecionado. Se houver duas linhas na mesma data, vale a mais abaixo na aba. Nunca soma, nunca média.
      // 2. Mês fechado: a última linha com data entre o dia 1 e o último dia do mês é o fechamento. Ele não muda quando entram registros dos meses seguintes. Nunca use uma linha de um mês posterior para mostrar um mês anterior.
      // 3. Mês corrente: a última linha registrada até hoje.
      // 4. Mês sem nenhuma linha: use o último registro anterior (com data até o fim do mês selecionado).
      // 5. Rodapé: mostrar sempre a data da linha usada, "registro de dd/mm/aaaa".
      const col = config.columns[0];
      const isPercent = config.format === 'percent';
      let lastValInMonth: number | null = null;
      let lastRowInMonth: SheetRow | null = null;

      for (const r of sortedRows) {
        const cell = getCell(r, col.header, col.aliases);
        const num = parsePtBrNumber(cell, isPercent);
        if (num !== null) {
          lastValInMonth = num;
          lastRowInMonth = r;
          rawRows.push({
            dateStr: r.dateStr,
            day: r.day,
            rowIndex: r.rowIndex,
            rawValues: { [col.header]: cell },
            parsedNumeric: num,
          });
        } else {
          const reason = isEmptyCell(cell) ? 'célula vazia' : 'não numérico';
          ignoredRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            reason,
            rawValue: cell,
          });
          if (qualityReport && !isEmptyCell(cell)) {
            qualityReport.ignoredCells.push({
              tab: config.tab,
              rowIndex: r.rowIndex,
              column: col.header,
              rawValue: cell,
              reason: 'não numérico',
            });
          }
        }
      }

      if (lastValInMonth !== null && lastRowInMonth !== null) {
        computedValue = lastValInMonth;
        isAnteriorValue = false;
        selectedDateFormatted = formatDateToBr(lastRowInMonth.dateStr);
        selectedRowDetail = {
          rowIndex: lastRowInMonth.rowIndex,
          dateStr: lastRowInMonth.dateStr,
          dateFormatted: selectedDateFormatted,
          isAnterior: false,
          parsedNumeric: lastValInMonth,
        };
        const matchingRaw = rawRows.find((rw) => rw.rowIndex === lastRowInMonth!.rowIndex);
        if (matchingRaw) {
          matchingRaw.isSelectedLastRow = true;
        }
      } else {
        // Regra 4: Mês sem nenhuma linha: use o último registro anterior (com data até o fim do mês selecionado)
        const anteriorRows = tabRows.filter((r) => {
          if (r.yearMonth > yearMonth) return false;
          if (r.yearMonth === yearMonth) return false;
          return true;
        });
        const sortedAnterior = [...anteriorRows].sort((a, b) => {
          if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
          return a.rowIndex - b.rowIndex;
        });

        let foundAnteriorVal: number | null = null;
        let foundAnteriorRow: SheetRow | null = null;

        for (const ar of sortedAnterior) {
          const cell = getCell(ar, col.header, col.aliases);
          const num = parsePtBrNumber(cell, isPercent);
          if (num !== null) {
            foundAnteriorVal = num;
            foundAnteriorRow = ar;
          }
        }

        if (foundAnteriorVal !== null && foundAnteriorRow !== null) {
          computedValue = foundAnteriorVal;
          isAnteriorValue = true;
          anteriorDateFormatted = formatDateToBr(foundAnteriorRow.dateStr);
          selectedDateFormatted = anteriorDateFormatted;
          selectedRowDetail = {
            rowIndex: foundAnteriorRow.rowIndex,
            dateStr: foundAnteriorRow.dateStr,
            dateFormatted: anteriorDateFormatted,
            isAnterior: true,
            parsedNumeric: foundAnteriorVal,
          };
        } else {
          computedValue = null;
          isAnteriorValue = false;
        }
      }
      break;
    }

    case 5: {
      // Visitas por origem
      // Para meses fechados, consulta HISTÓRICO KPIs 2026 (Col A mês, I qtd org, J % org, K qtd paga, L % paga)
      // sem recalcular quantidades nem normalizar percentuais.
      const histVisitas = isClosedMonth ? historicoData?.visitasPorMes[yearMonth] : undefined;

      const orgCol = config.columns[0];
      const paidCol = config.columns[1];
      const visitsCol = config.columns[2];

      let totalVisits = 0;
      let hasVisitsData = false;

      let lastOrganicPct: number | null = null;
      let lastPaidPct: number | null = null;

      for (const r of sortedRows) {
        const orgCell = getCell(r, orgCol.header, orgCol.aliases);
        const paidCell = getCell(r, paidCol.header, paidCol.aliases);
        const visCell = getCell(r, visitsCol.header, visitsCol.aliases);

        const orgNum = parsePtBrNumber(orgCell, true);
        const paidNum = parsePtBrNumber(paidCell, true);
        const visNum = parsePtBrNumber(visCell);

        if (visNum !== null) {
          totalVisits += visNum;
          hasVisitsData = true;
        }
        if (orgNum !== null) lastOrganicPct = orgNum;
        if (paidNum !== null) lastPaidPct = paidNum;

        if (visNum !== null || orgNum !== null || paidNum !== null) {
          rawRows.push({
            dateStr: r.dateStr,
            day: r.day,
            rowIndex: r.rowIndex,
            rawValues: {
              'Orgânico %': orgCell,
              'Pago %': paidCell,
              'Acesso ao site': visCell,
            },
            parsedNumeric: visNum,
          });
        } else {
          ignoredRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            reason: 'Linha sem visitas ou % de origem válidos',
            rawValue: { orgCell, paidCell, visCell },
          });
        }
      }

      if (histVisitas) {
        bars = [
          {
            id: 'organic',
            label: 'Orgânico',
            value: histVisitas.organicCount,
            percentage: histVisitas.organicPercent,
            color: '#4B3FB8',
            textColor: '#FFFFFF',
          },
          {
            id: 'paid',
            label: 'Pago',
            value: histVisitas.paidCount,
            percentage: histVisitas.paidPercent,
            color: '#A49CE8',
            textColor: '#1E1B4B',
          },
        ];
        computedValue = histVisitas.organicCount + histVisitas.paidCount;
      } else if (hasVisitsData && (lastOrganicPct !== null || lastPaidPct !== null)) {
        const paidPct = lastPaidPct ?? 0;
        const paidCount = Math.round(paidPct * totalVisits);
        // Não existe "Outros": quando houver esse resto, ele vai para o Orgânico.
        // O total de visitas é a soma exata de Orgânico + Pago.
        const organicCount = Math.max(0, totalVisits - paidCount);

        const organicPercentage = totalVisits > 0 ? (organicCount / totalVisits) * 100 : 0;
        const paidPercentage = totalVisits > 0 ? (paidCount / totalVisits) * 100 : 0;

        const items: CardBarItem[] = [
          {
            id: 'organic',
            label: 'Orgânico',
            value: organicCount,
            percentage: organicPercentage,
            color: '#4B3FB8',
            textColor: '#FFFFFF',
          },
          {
            id: 'paid',
            label: 'Pago',
            value: paidCount,
            percentage: paidPercentage,
            color: '#A49CE8',
            textColor: '#1E1B4B',
          },
        ];

        bars = items;
        computedValue = totalVisits;
      } else {
        computedValue = null;
      }
      break;
    }

    case 7: // Automações criadas (Acumulado geral, global e independente do mês)
    case 8: {
      // Tempo economizado (Acumulado geral, global e independente do mês)
      const allSortedRows = [...tabRows]
        .filter((r) => Boolean(r.dateStr))
        .sort((a, b) => {
          if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
          return a.rowIndex - b.rowIndex;
        });

      let createdSumTotal = 0;
      let hasCreatedRecord = false;

      let timeHoursSumTotal = 0;
      let hasTimeRecord = false;

      for (const r of allSortedRows) {
        const cCell = getCell(r, 'Automções criadas', ['Automações criadas', 'Automacoes criadas']);
        const tCell = getCell(r, 'acumulo de tempo econimizado', [
          'Acúmulo de tempo economizado',
          'acumulo de tempo economizado',
        ]);

        const cNum = parsePtBrNumber(cCell);
        const tHours = parseHours(tCell);

        if (cNum !== null) {
          createdSumTotal += cNum;
          hasCreatedRecord = true;
        }

        if (tHours !== null) {
          timeHoursSumTotal += tHours;
          hasTimeRecord = true;
        }

        if (cNum !== null || tHours !== null) {
          rawRows.push({
            dateStr: r.dateStr,
            day: r.day,
            rowIndex: r.rowIndex,
            rawValues: {
              'Automações criadas': cCell,
              'Tempo economizado': tCell,
            },
            parsedNumeric: config.id === 7 ? cNum : tHours,
          });
        } else {
          ignoredRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            reason: 'Linha sem automações criadas ou tempo economizado válidos',
            rawValue: { cCell, tCell },
          });
        }
      }

      const histCreated = historicoData?.automacoesCriadas;
      const histHours = historicoData?.horasEconomizadas;

      const finalCreated =
        histCreated !== null && histCreated !== undefined
          ? histCreated
          : hasCreatedRecord
          ? createdSumTotal
          : null;
      const finalHours =
        histHours !== null && histHours !== undefined
          ? histHours
          : hasTimeRecord
          ? timeHoursSumTotal
          : null;

      automationsData = {
        createdCount: finalCreated,
        hoursSaved: finalHours,
        hoursFormatted: finalHours !== null ? formatPtBr(finalHours, 'hours') : '—',
      };

      if (config.id === 7) {
        computedValue = finalCreated;
      } else {
        computedValue = finalHours;
      }
      break;
    }

    case 14: {
      // Reuniões por centro (Rule 14)
      const pdCol = config.columns[0];
      const ppCol = config.columns[1];
      const totalCol = config.columns[2];

      let sumPD = 0;
      let sumPP = 0;
      let totalMeetings = 0;
      let hasData = false;

      for (const r of sortedRows) {
        const pdCell = getCell(r, pdCol.header, pdCol.aliases);
        const ppCell = getCell(r, ppCol.header, ppCol.aliases);
        const totCell = getCell(r, totalCol.header, totalCol.aliases);

        const pdNum = parsePtBrNumber(pdCell);
        const ppNum = parsePtBrNumber(ppCell);
        const totNum = parsePtBrNumber(totCell);

        if (pdNum !== null || ppNum !== null || totNum !== null) {
          if (pdNum !== null) sumPD += pdNum;
          if (ppNum !== null) sumPP += ppNum;
          if (totNum !== null) totalMeetings += totNum;
          hasData = true;

          rawRows.push({
            dateStr: r.dateStr,
            day: r.day,
            rowIndex: r.rowIndex,
            rawValues: {
              PD: pdCell,
              PP: ppCell,
              'Número de reuniões': totCell,
            },
            parsedNumeric: totNum,
          });
        } else {
          ignoredRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            reason: 'Linha sem reuniões, PD ou PP registrados',
            rawValue: { pdCell, ppCell, totCell },
          });
        }
      }

      if (hasData) {
        const semCentro = Math.max(0, totalMeetings - sumPD - sumPP);
        const totalCalculated = sumPD + sumPP + semCentro;

        const items: CardBarItem[] = [
          {
            id: 'pd',
            label: 'PD',
            value: sumPD,
            percentage: totalCalculated > 0 ? (sumPD / totalCalculated) * 100 : 0,
            color: '#5EC0DB',
            textColor: '#0F172A',
          },
          {
            id: 'pp',
            label: 'PP',
            value: sumPP,
            percentage: totalCalculated > 0 ? (sumPP / totalCalculated) * 100 : 0,
            color: '#0E3F8F',
            textColor: '#FFFFFF',
          },
        ];

        if (semCentro > 0) {
          items.push({
            id: 'sem_centro',
            label: 'Sem centro',
            value: semCentro,
            percentage: totalCalculated > 0 ? (semCentro / totalCalculated) * 100 : 0,
            color: '#C9CED8',
            textColor: '#1F2937',
          });
        }

        bars = items;
        computedValue = totalMeetings;
      } else {
        computedValue = null;
      }
      break;
    }

    case 16: {
      // Cards por centro
      const pdCol = config.columns[0];
      const ppCol = config.columns[1];

      let sumPD = 0;
      let sumPP = 0;
      let hasData = false;

      for (const r of sortedRows) {
        const pdCell = getCell(r, pdCol.header, pdCol.aliases);
        const ppCell = getCell(r, ppCol.header, ppCol.aliases);

        const pdNum = parsePtBrNumber(pdCell);
        const ppNum = parsePtBrNumber(ppCell);

        if (pdNum !== null || ppNum !== null) {
          if (pdNum !== null) sumPD += pdNum;
          if (ppNum !== null) sumPP += ppNum;
          hasData = true;

          rawRows.push({
            dateStr: r.dateStr,
            day: r.day,
            rowIndex: r.rowIndex,
            rawValues: {
              'PD (Relacionamento)': pdCell,
              'PP (Relacionamento)': ppCell,
            },
            parsedNumeric: (pdNum || 0) + (ppNum || 0),
          });
        } else {
          ignoredRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            reason: 'Linha sem PD ou PP registrados na aba Relacionamento',
            rawValue: { pdCell, ppCell },
          });
        }
      }

      if (hasData) {
        const totalCards = sumPD + sumPP;
        bars = [
          {
            id: 'pd',
            label: 'PD',
            value: sumPD,
            percentage: totalCards > 0 ? (sumPD / totalCards) * 100 : 0,
            color: '#5EC0DB',
            textColor: '#0F172A',
          },
          {
            id: 'pp',
            label: 'PP',
            value: sumPP,
            percentage: totalCards > 0 ? (sumPP / totalCards) * 100 : 0,
            color: '#0E3F8F',
            textColor: '#FFFFFF',
          },
        ];
        computedValue = totalCards;
      } else {
        computedValue = null;
      }
      break;
    }

    case 17: {
      // Investimento total do mês (Performance coluna 5, grid-row: span 2)
      // Fonte: aba PERFORMANCE E INBOUND MARKETING
      // Colunas:
      //  - "Valor investido no PD" (com captura, entra no CAC)
      //  - "Valor investido no PP" (com captura, entra no CAC)
      //  - "Valor investido de investimento geral sem captura - PD"
      //  - "Valor investido de investimento geral sem captura - PP"
      //  - "Valor investido no Grupo PD" (independente, continua fora de todas as somas)
      // Regra: ACUMULADO DO MÊS (Grupo B): soma das linhas com data no mês (no mês corrente até hoje)
      // Investimento total = PD com captura + PP com captura + PD sem captura + PP sem captura
      // Valor investido de CAC = PD com captura + PP com captura
      // PD = PD com captura + PD sem captura
      // PP = PP com captura + PP sem captura
      // PD + PP = Investimento total do mês
      const pdCol = config.columns.find((c) => c.role === 'pd') || config.columns[0];
      const ppCol = config.columns.find((c) => c.role === 'pp') || config.columns[1];
      const pdSemCapCol =
        config.columns.find((c) => c.role === 'pd_sem_captura') || config.columns[2];
      const ppSemCapCol =
        config.columns.find((c) => c.role === 'pp_sem_captura') || config.columns[3];
      const grupoCol =
        config.columns.find((c) => c.role === 'grupo_pd') || config.columns[4];

      let sumPdComCap = 0;
      let countPdComCap = 0;
      let sumPpComCap = 0;
      let countPpComCap = 0;
      let sumPdSemCap = 0;
      let countPdSemCap = 0;
      let sumPpSemCap = 0;
      let countPpSemCap = 0;
      let sumGrupoPD = 0;
      let countGrupoPD = 0;

      const investmentRows: InvestmentRowItem[] = [];
      const grupoPdRows: InvestmentRowItem[] = [];

      for (const r of sortedRows) {
        const pdCell = pdCol ? getCell(r, pdCol.header, pdCol.aliases) : null;
        const ppCell = ppCol ? getCell(r, ppCol.header, ppCol.aliases) : null;
        const pdSemCapCell = pdSemCapCol ? getCell(r, pdSemCapCol.header, pdSemCapCol.aliases) : null;
        const ppSemCapCell = ppSemCapCol ? getCell(r, ppSemCapCol.header, ppSemCapCol.aliases) : null;
        const grupoCell = grupoCol ? getCell(r, grupoCol.header, grupoCol.aliases) : null;

        const pdNum = parsePtBrNumber(pdCell);
        const ppNum = parsePtBrNumber(ppCell);
        const pdSemCapNum = parsePtBrNumber(pdSemCapCell);
        const ppSemCapNum = parsePtBrNumber(ppSemCapCell);
        const grupoNum = parsePtBrNumber(grupoCell);

        const hasPd = pdNum !== null;
        const hasPp = ppNum !== null;
        const hasPdSemCap = pdSemCapNum !== null;
        const hasPpSemCap = ppSemCapNum !== null;
        const hasGrupo = grupoNum !== null;

        if (hasPd) {
          sumPdComCap += pdNum;
          countPdComCap++;
        }
        if (hasPp) {
          sumPpComCap += ppNum;
          countPpComCap++;
        }
        if (hasPdSemCap) {
          sumPdSemCap += pdSemCapNum;
          countPdSemCap++;
        }
        if (hasPpSemCap) {
          sumPpSemCap += ppSemCapNum;
          countPpSemCap++;
        }
        if (hasGrupo) {
          sumGrupoPD += grupoNum;
          countGrupoPD++;
        }

        const hasAnyInvestment = hasPd || hasPp || hasPdSemCap || hasPpSemCap;

        if (hasAnyInvestment) {
          const rowPdTotal = (hasPd ? pdNum : 0) + (hasPdSemCap ? pdSemCapNum : 0);
          const rowPpTotal = (hasPp ? ppNum : 0) + (hasPpSemCap ? ppSemCapNum : 0);
          const rowTotal = rowPdTotal + rowPpTotal;

          investmentRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            day: r.day,
            pdValue: rowPdTotal,
            ppValue: rowPpTotal,
            pdComCapturaValue: pdNum,
            pdSemCapturaValue: pdSemCapNum,
            ppComCapturaValue: ppNum,
            ppSemCapturaValue: ppSemCapNum,
            grupoPdValue: grupoNum,
            totalValue: rowTotal,
          });
          rawRows.push({
            dateStr: r.dateStr,
            day: r.day,
            rowIndex: r.rowIndex,
            rawValues: {
              'Valor investido no PD': pdCell,
              'Valor investido no PP': ppCell,
              'Valor investido de investimento geral sem captura - PD': pdSemCapCell,
              'Valor investido de investimento geral sem captura - PP': ppSemCapCell,
            },
            parsedNumeric: rowTotal,
          });
        }

        if (hasGrupo) {
          const rowPdTotal = (hasPd ? pdNum : 0) + (hasPdSemCap ? pdSemCapNum : 0);
          const rowPpTotal = (hasPp ? ppNum : 0) + (hasPpSemCap ? ppSemCapNum : 0);
          grupoPdRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            day: r.day,
            pdValue: rowPdTotal,
            ppValue: rowPpTotal,
            pdComCapturaValue: pdNum,
            pdSemCapturaValue: pdSemCapNum,
            ppComCapturaValue: ppNum,
            ppSemCapturaValue: ppSemCapNum,
            grupoPdValue: grupoNum,
            totalValue: grupoNum,
          });
        }

        if (!hasAnyInvestment && !hasGrupo) {
          ignoredRows.push({
            rowIndex: r.rowIndex,
            dateStr: r.dateStr,
            reason: 'Linha sem lançamentos de investimento',
            rawValue: { pdCell, ppCell, pdSemCapCell, ppSemCapCell, grupoCell },
          });
        }
      }

      const countPD = countPdComCap + countPdSemCap;
      const countPP = countPpComCap + countPpSemCap;
      const hasAnyTotalData = countPD > 0 || countPP > 0;

      const sumPD = sumPdComCap + sumPdSemCap;
      const sumPP = sumPpComCap + sumPpSemCap;
      const sumCac = sumPdComCap + sumPpComCap;

      const totalInvestimento = hasAnyTotalData ? sumPD + sumPP : null;
      computedValue = totalInvestimento;

      const orcamento = meta?.value ?? 100000;
      const [year, month] = yearMonth.split('-').map(Number);
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const [curY, curM, curD] = todayStr.split('-').map(Number);
      const curDaysInMonth = new Date(Date.UTC(curY, curM, 0)).getUTCDate();
      const currentDay = isCurrentMonth
        ? Math.min(curD, curDaysInMonth)
        : daysInMonth;

      const ritmoMarkerPercent = (currentDay / daysInMonth) * 100;
      const metaRitmo = orcamento * (currentDay / daysInMonth);
      const isWithinRitmo = (totalInvestimento ?? 0) <= metaRitmo;
      const ritmoText = isWithinRitmo ? 'dentro do ritmo' : 'acima do ritmo';

      const disponivel = totalInvestimento !== null ? orcamento - totalInvestimento : orcamento;
      const isAboveBudget = totalInvestimento !== null && totalInvestimento > orcamento;
      const aboveBudgetAmount = isAboveBudget ? totalInvestimento - orcamento : 0;

      const budgetLineText = isAboveBudget
        ? `Acima do orçamento em ${formatPtBr(aboveBudgetAmount, 'currency')}`
        : `Orçamento R$ 100.000 · disponível ${formatPtBr(disponivel, 'currency')}`;

      const totalPercentOfBudget =
        totalInvestimento !== null ? (totalInvestimento / orcamento) * 100 : null;

      // CAC
      const cacValue = hasAnyTotalData ? sumCac : null;
      const cacBarPercent =
        totalInvestimento && totalInvestimento > 0
          ? Math.min(100, Math.max(0, (sumCac / totalInvestimento) * 100))
          : 0;
      const cacPercentOfTotal =
        totalInvestimento && totalInvestimento > 0
          ? (sumCac / totalInvestimento) * 100
          : null;
      const cacSharePercentFormatted =
        cacPercentOfTotal !== null
          ? `${cacPercentOfTotal.toLocaleString('pt-BR', {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}% do total`
          : '—';

      // PD
      const pdBarPercent =
        countPD > 0 && totalInvestimento && totalInvestimento > 0
          ? Math.min(100, Math.max(0, (sumPD / totalInvestimento) * 100))
          : 0;
      const pdComCapturaPctOfPd =
        sumPD > 0 ? (sumPdComCap / sumPD) * 100 : 0;
      const pdSemCapturaPctOfPd =
        sumPD > 0 ? (sumPdSemCap / sumPD) * 100 : 0;

      // PP
      const ppBarPercent =
        countPP > 0 && totalInvestimento && totalInvestimento > 0
          ? Math.min(100, Math.max(0, (sumPP / totalInvestimento) * 100))
          : 0;
      const ppComCapturaPctOfPp =
        sumPP > 0 ? (sumPpComCap / sumPP) * 100 : 0;
      const ppSemCapturaPctOfPp =
        sumPP > 0 ? (sumPpSemCap / sumPP) * 100 : 0;

      const grupoPdBarPercent =
        countGrupoPD > 0 && totalInvestimento && totalInvestimento > 0
          ? Math.min(100, Math.max(0, (sumGrupoPD / totalInvestimento) * 100))
          : 0;

      investmentData = {
        orcamento,
        investimentoTotal: totalInvestimento,
        totalFormatted: totalInvestimento !== null ? formatPtBr(totalInvestimento, 'currency') : '—',
        totalPercentOfBudget,
        totalPercentFormatted:
          totalPercentOfBudget !== null
            ? `${totalPercentOfBudget.toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}% do orçamento`
            : '—',

        // CAC
        cacValue,
        cacFormatted: cacValue !== null ? formatPtBr(cacValue, 'currency') : (hasAnyTotalData ? 'R$ 0,00' : '—'),
        cacBarPercent,
        cacSharePercentFormatted,

        isCurrentMonth,
        ritmoMarkerPercent,
        metaRitmo,
        isWithinRitmo,
        ritmoText,

        disponivel,
        isAboveBudget,
        aboveBudgetAmount,
        budgetLineText,

        pdValue: countPD > 0 ? sumPD : null,
        pdFormatted: countPD > 0 ? formatPtBr(sumPD, 'currency') : (hasAnyTotalData ? 'R$ 0,00' : '—'),
        pdBarPercent,
        pdSharePercentFormatted:
          countPD > 0 && totalInvestimento && totalInvestimento > 0
            ? `${((sumPD / totalInvestimento) * 100).toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}%`
            : countPD > 0
            ? '0,0%'
            : '—',
        pdComCapturaValue: countPdComCap > 0 ? sumPdComCap : (hasAnyTotalData ? 0 : null),
        pdComCapturaFormatted: formatPtBr(sumPdComCap, 'currency'),
        pdSemCapturaValue: countPdSemCap > 0 ? sumPdSemCap : (hasAnyTotalData ? 0 : null),
        pdSemCapturaFormatted: formatPtBr(sumPdSemCap, 'currency'),
        pdComCapturaPctOfPd,
        pdSemCapturaPctOfPd,
        hasPdData: countPD > 0,

        ppValue: countPP > 0 ? sumPP : null,
        ppFormatted: countPP > 0 ? formatPtBr(sumPP, 'currency') : (hasAnyTotalData ? 'R$ 0,00' : '—'),
        ppBarPercent,
        ppSharePercentFormatted:
          countPP > 0 && totalInvestimento && totalInvestimento > 0
            ? `${((sumPP / totalInvestimento) * 100).toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}%`
            : countPP > 0
            ? '0,0%'
            : '—',
        ppComCapturaValue: countPpComCap > 0 ? sumPpComCap : (hasAnyTotalData ? 0 : null),
        ppComCapturaFormatted: formatPtBr(sumPpComCap, 'currency'),
        ppSemCapturaValue: countPpSemCap > 0 ? sumPpSemCap : (hasAnyTotalData ? 0 : null),
        ppSemCapturaFormatted: formatPtBr(sumPpSemCap, 'currency'),
        ppComCapturaPctOfPp,
        ppSemCapturaPctOfPp,
        hasPpData: countPP > 0,

        grupoPdValue: countGrupoPD > 0 ? sumGrupoPD : null,
        grupoPdFormatted: countGrupoPD > 0 ? formatPtBr(sumGrupoPD, 'currency') : '—',
        grupoPdBarPercent,
        hasGrupoPdData: countGrupoPD > 0,

        investmentRows,
        grupoPdRows,
      };

      break;
    }
  }

  const formattedValue = formatPtBr(computedValue, config.format);

  let status: 'green' | 'orange' | 'neutral' = 'neutral';
  const monthNameLower = formatMonthLower(yearMonth);
  let statusText = `sem lançamento em ${monthNameLower}`;
  let progressPercent: number | null = null;
  let progressText: string | undefined;
  let ritmo: CardCalculationResult['ritmo'] = null;
  let rateDiffText: string | undefined;
  let rateArrow: '▲' | '▼' | '—' | undefined;

  if (computedValue === null) {
    status = 'neutral';
    statusText = [3, 6, 10, 12, 17].includes(config.id) ? '—' : `sem lançamento em ${monthNameLower}`;
  } else if (!meta) {
    status = 'neutral';
    statusText = '';
  } else if (config.type === 'progress') {
    const prog = (computedValue / meta.value) * 100;
    progressPercent = prog;
    progressText = `${prog.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}% da meta`;

    if (computedValue < meta.value) {
      const faltaVal = meta.value - computedValue;
      const faltaPct = (faltaVal / meta.value) * 100;
      status = 'orange';
      statusText = `Falta ${formatPtBr(faltaVal, config.format)} (${faltaPct.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%)`;
    } else {
      const extraVal = computedValue - meta.value;
      const extraPct = (extraVal / meta.value) * 100;
      status = 'green';
      statusText = `Extra ${formatPtBr(extraVal, config.format)} (+${extraPct.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%)`;
    }

    if (yearMonth === currentYearMonth) {
      const [curY, curM, curD] = todayStr.split('-').map(Number);
      const daysInMonth = new Date(Date.UTC(curY, curM, 0)).getUTCDate();
      const metaRitmo = meta.value * (curD / daysInMonth);
      const positionPercent = Math.min(100, Math.max(0, (curD / daysInMonth) * 100));
      const isOnTrack = computedValue >= metaRitmo;
      ritmo = {
        metaRitmo,
        positionPercent,
        isOnTrack,
        text: isOnTrack ? 'no ritmo' : 'abaixo do ritmo',
      };
    }
  } else if (config.type === 'investment') {
    if (computedValue !== null && meta) {
      const orcamento = meta.value;
      const [curY, curM, curD] = todayStr.split('-').map(Number);
      const daysInMonth = new Date(Date.UTC(curY, curM, 0)).getUTCDate();
      const metaRitmo = orcamento * (curD / daysInMonth);
      const isCurMonth = yearMonth === currentYearMonth;
      const isWithin = isCurMonth ? computedValue <= metaRitmo : computedValue <= orcamento;
      status = isWithin ? 'green' : 'orange';
      statusText = isCurMonth
        ? isWithin
          ? 'dentro do ritmo'
          : 'acima do ritmo'
        : isWithin
        ? 'dentro do orçamento'
        : 'acima do orçamento';
      const prog = (computedValue / orcamento) * 100;
      progressPercent = Math.min(100, Math.max(0, prog));
      progressText = `${prog.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}% do orçamento`;
      if (isCurMonth) {
        ritmo = {
          metaRitmo,
          positionPercent: Math.min(100, Math.max(0, (curD / daysInMonth) * 100)),
          isOnTrack: isWithin,
          text: isWithin ? 'dentro do ritmo' : 'acima do ritmo',
        };
      }
    }
  } else if (config.type === 'rate') {
    const isHigherBetter = config.bestDirection === 'higher';
    const isOnTarget = isHigherBetter
      ? computedValue >= meta.value
      : computedValue <= meta.value;

    status = isOnTarget ? 'green' : 'orange';
    statusText = isOnTarget ? 'Na meta' : 'Fora da meta';

    if (computedValue > meta.value) {
      rateArrow = '▲';
    } else if (computedValue < meta.value) {
      rateArrow = '▼';
    } else {
      rateArrow = '—';
    }

    const arrowSymbol = rateArrow;
    const cleanMetaStr = formattedMeta || formatMeta(meta.value, config.format);

    if (config.format === 'percent') {
      const diffPP = Math.abs((computedValue - meta.value) * 100);
      rateDiffText = `${arrowSymbol} ${diffPP.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })} p.p. vs meta ${cleanMetaStr}`;
    } else {
      const diff = Math.abs(computedValue - meta.value);
      rateDiffText = `${arrowSymbol} ${formatPtBr(diff, config.format)} vs meta ${cleanMetaStr}`;
    }
  }

  let weeklyIndicator: WeeklyIndicatorData | undefined;
  if (WEEKLY_INDICATOR_CARD_IDS.has(config.id)) {
    const weekRange = getLastCompleteWeekRange(yearMonth, currentDate);
    if (!weekRange) {
      weeklyIndicator = {
        value: null,
        formattedValue: 'Sem dados',
        hasData: false,
        weekStartStr: '',
        weekEndStr: '',
        periodLabel: '',
        isPositive: false,
        isNegative: false,
      };
    } else {
      const col = config.columns[0];
      const { weekStartStr, weekEndStr, periodLabel } = weekRange;

      let weekSum = 0;
      let weekNumericCount = 0;

      for (const r of tabRows) {
        if (!r.dateStr) continue;
        if (r.dateStr > todayStr) continue;
        if (r.dateStr < weekStartStr || r.dateStr > weekEndStr) continue;

        const cell = getCell(r, col.header, col.aliases);
        const num = parsePtBrNumber(cell);
        if (num !== null) {
          weekSum += num;
          weekNumericCount++;
        }
      }

      if (weekNumericCount === 0) {
        weeklyIndicator = {
          value: null,
          formattedValue: 'Sem dados',
          hasData: false,
          weekStartStr,
          weekEndStr,
          periodLabel,
          isPositive: false,
          isNegative: false,
        };
      } else {
        const rounded = Math.round(weekSum);
        const isPositive = rounded > 0;
        const isNegative = rounded < 0;
        const formattedWeekly = isPositive
          ? `+${rounded.toLocaleString('pt-BR')}`
          : isNegative
          ? `-${Math.abs(rounded).toLocaleString('pt-BR')}`
          : '0';

        weeklyIndicator = {
          value: rounded,
          formattedValue: formattedWeekly,
          hasData: true,
          weekStartStr,
          weekEndStr,
          periodLabel,
          isPositive,
          isNegative,
        };
      }
    }
  }

  return {
    cardId: config.id,
    config,
    yearMonth,
    group,
    groupLabel,
    selectedRowDetail,
    selectedDateFormatted,
    value: computedValue,
    formattedValue,
    meta: computedValue !== null ? meta : null,
    formattedMeta,
    status,
    statusText,
    progressPercent,
    progressText,
    ritmo,
    rateDiffText,
    rateArrow,
    bars,
    automationsData,
    investmentData,
    weeklyIndicator,
    rawRowsCount: rawRows.length,
    rawRows,
    ignoredRows,
    isAnteriorValue,
    anteriorDateFormatted,
  };
}

export function computeMonthlyHistoricalSeries(
  cardConfig: KPICardConfig,
  fromMonth: string,
  toMonth: string,
  tabRows: Record<SheetTabName, SheetRow[]>,
  tabNormalizedHeaders: Record<SheetTabName, string[]>,
  currentDate: Date = new Date(),
  historicoData?: HistoricoKpi2026Data
): {
  month: string;
  monthLabel: string;
  isCurrentMonth: boolean;
  value: number | null;
  meta: number | null;
  status: 'green' | 'orange' | 'neutral';
}[] {
  // Se "De" ficar depois de "Até", inverta os dois automaticamente.
  const effectiveFrom = fromMonth <= toMonth ? fromMonth : toMonth;
  const effectiveTo = fromMonth <= toMonth ? toMonth : fromMonth;

  const [fromY, fromM] = effectiveFrom.split('-').map(Number);
  const [toY, toM] = effectiveTo.split('-').map(Number);

  const months: string[] = [];
  let curY = fromY;
  let curM = fromM;

  while (curY < toY || (curY === toY && curM <= toM)) {
    months.push(`${curY}-${String(curM).padStart(2, '0')}`);
    curM++;
    if (curM > 12) {
      curM = 1;
      curY++;
    }
  }

  const todayStr = getTodaySaoPaulo(currentDate);
  const currentYearMonth = todayStr.slice(0, 7);

  return months.map((mStr) => {
    const [y, m] = mStr.split('-').map(Number);
    const isCurrentMonth = mStr === currentYearMonth;
    const baseLabel = `${MONTH_NAMES_SHORT[m - 1]}/${String(y).slice(-2)}`;
    // No mês corrente, o rótulo do eixo fica "out/26 (parcial)"
    const monthLabel = isCurrentMonth ? `${baseLabel} (parcial)` : baseLabel;

    const cardRes = computeSingleCard(
      cardConfig,
      mStr,
      tabRows[cardConfig.tab] || [],
      tabNormalizedHeaders[cardConfig.tab] || [],
      currentDate,
      undefined,
      historicoData
    );

    return {
      month: mStr,
      monthLabel,
      isCurrentMonth,
      value: cardRes.value,
      meta: cardRes.meta?.value ?? null,
      status: cardRes.status,
    };
  });
}

export function computeHistoricalSeries(
  cardConfig: KPICardConfig,
  currentYearMonth: string,
  tabRows: Record<SheetTabName, SheetRow[]>,
  tabNormalizedHeaders: Record<SheetTabName, string[]>
): {
  month: string;
  monthLabel: string;
  value: number | null;
  meta: number | null;
  status: 'green' | 'orange' | 'neutral';
}[] {
  const [tYear, tMonth] = currentYearMonth.split('-').map(Number);
  const startD = new Date(tYear, tMonth - 1 - 5, 1);
  const startMonthStr = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}`;

  const fullSeries = computeMonthlyHistoricalSeries(
    cardConfig,
    startMonthStr,
    currentYearMonth,
    tabRows,
    tabNormalizedHeaders
  );

  return fullSeries.map((s) => ({
    month: s.month,
    monthLabel: s.monthLabel,
    value: s.value,
    meta: s.meta,
    status: s.status,
  }));
}

export function computeDailySeries(
  cardRes: CardCalculationResult,
  yearMonth: string,
  currentDate: Date = new Date()
): {
  day: number;
  dayLabel: string;
  realizado: number | null;
  metaProRata?: number;
  metaConstant?: number;
  value: number | null;
  cumulativeValue?: number;
}[] {
  const [year, month] = yearMonth.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const metaVal = cardRes.meta?.value ?? null;

  const todayStr = getTodaySaoPaulo(currentDate);
  const currentYearMonth = todayStr.slice(0, 7);
  const isCurrentMonth = yearMonth === currentYearMonth;
  const todayDay = isCurrentMonth ? parseInt(todayStr.slice(8, 10), 10) : daysInMonth;

  const dayValueMap: Record<number, number[]> = {};
  for (const r of cardRes.rawRows) {
    if (cardRes.group === 'acumulado_total' && r.dateStr && !r.dateStr.startsWith(yearMonth)) {
      continue;
    }
    if (r.parsedNumeric !== null) {
      if (!dayValueMap[r.day]) dayValueMap[r.day] = [];
      dayValueMap[r.day].push(r.parsedNumeric);
    }
  }

  const series: {
    day: number;
    dayLabel: string;
    realizado: number | null;
    metaProRata?: number;
    metaConstant?: number;
    value: number | null;
    cumulativeValue?: number;
  }[] = [];

  let runningSum = 0;
  let lastKnownRate: number | null = null;
  if (cardRes.config.type === 'rate' && cardRes.isAnteriorValue && cardRes.value !== null) {
    lastKnownRate = cardRes.value;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const vals = dayValueMap[d];
    let dayVal: number | null = null;
    let dayCumul: number | undefined = undefined;
    let dayRealizado: number | null = null;

    if (vals && vals.length > 0) {
      if (cardRes.config.type === 'progress' || cardRes.config.type === 'investment') {
        dayVal = vals.reduce((a, b) => a + b, 0);
        runningSum += dayVal;
      } else {
        dayVal = vals[vals.length - 1];
        lastKnownRate = dayVal;
      }
    }

    // No mês corrente, termina no dia de hoje (fuso America/Sao_Paulo).
    // Não desenhe pontos nem linha nos dias que ainda não chegaram. Em meses fechados, vai até o último dia.
    if (!isCurrentMonth || d <= todayDay) {
      if (cardRes.config.type === 'progress' || cardRes.config.type === 'investment') {
        dayCumul = runningSum;
        dayRealizado = runningSum;
      } else if (cardRes.config.type === 'rate') {
        dayRealizado = lastKnownRate;
      } else {
        runningSum += dayVal ?? 0;
        dayCumul = runningSum;
        dayRealizado = runningSum;
      }
    } else {
      // Dias futuros no mês corrente: sem valor para não desenhar pontos ou linha
      dayRealizado = null;
      dayCumul = undefined;
    }

    const proRata = metaVal !== null ? (metaVal * d) / daysInMonth : undefined;
    const metaConstant = metaVal !== null ? metaVal : undefined;

    series.push({
      day: d,
      dayLabel: String(d),
      realizado: dayRealizado,
      metaProRata: cardRes.config.type === 'progress' || cardRes.config.type === 'investment' ? proRata : undefined,
      metaConstant: cardRes.config.type === 'rate' ? metaConstant : undefined,
      value: dayVal,
      cumulativeValue: dayCumul,
    });
  }

  return series;
}

export function formatCurrency(val: number | null | undefined): string {
  if (val === null || val === undefined) return '—';
  return val
    .toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    .replace(/\u00A0/g, ' ');
}

