import { KPI_CARDS, SheetTabName, SHEET_TABS } from '../kpiConfig';
import { SheetRow, findColumnIndex } from './compute';
import { getTodaySaoPaulo, parseHours, parsePtBrNumber } from './parse';
import { ActiveDashboard } from '../components/shared/DashboardSwitcher';

export const PREFS_STORAGE_KEY = 'pd_dashboard_prefs_v1';

export interface PersistedDashboardPrefs {
  activeDashboard: ActiveDashboard;
  isTvMode: boolean;
  selectedMonth: string | null;
  isMonthPinned: boolean;
}

export interface MinimalMonthlyStatus {
  month: string;
  hasData?: boolean;
}

const YEAR_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidYearMonth(val: unknown): val is string {
  return typeof val === 'string' && YEAR_MONTH_RE.test(val);
}

export function isValidActiveDashboard(val: unknown): val is ActiveDashboard {
  return val === 'kpis' || val === 'executivo' || val === 'eficiencia';
}

export function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probeKey = '__pd_storage_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function loadPersistedPreferences(
  urlIsTvMode: boolean = false
): { prefs: PersistedDashboardPrefs; storageAvailable: boolean } {
  const storageAvailable = isLocalStorageAvailable();
  const fallback: PersistedDashboardPrefs = {
    activeDashboard: 'kpis',
    isTvMode: urlIsTvMode,
    selectedMonth: null,
    isMonthPinned: false,
  };

  if (!storageAvailable) {
    return { prefs: fallback, storageAvailable: false };
  }

  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { prefs: fallback, storageAvailable: true };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { prefs: fallback, storageAvailable: true };
    }

    const activeDashboard = isValidActiveDashboard(parsed.activeDashboard)
      ? parsed.activeDashboard
      : 'kpis';
    const isMonthPinned = Boolean(parsed.isMonthPinned);
    const selectedMonth = isValidYearMonth(parsed.selectedMonth) ? parsed.selectedMonth : null;
    const isTvMode = urlIsTvMode ? true : Boolean(parsed.isTvMode);

    return {
      prefs: {
        activeDashboard,
        isTvMode,
        selectedMonth,
        isMonthPinned,
      },
      storageAvailable: true,
    };
  } catch {
    return { prefs: fallback, storageAvailable: true };
  }
}

export function savePersistedPreferences(prefs: PersistedDashboardPrefs): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks whether a YYYY-MM month has at least one real numeric operational KPI value
 * up to today (America/Sao_Paulo), ignoring empty calendar rows and future-dated typos.
 */
export function hasValidOperationalDataInMonth(
  yearMonth: string,
  parsedRows: Partial<Record<SheetTabName, SheetRow[]>>,
  tabNormalizedHeaders: Partial<Record<SheetTabName, string[]>>,
  todayStr: string = getTodaySaoPaulo()
): boolean {
  if (!isValidYearMonth(yearMonth)) return false;
  const currentMonth = todayStr.slice(0, 7);
  if (yearMonth > currentMonth) return false;

  for (const tab of SHEET_TABS) {
    const rows = (parsedRows[tab] || []).filter(
      (r) => r.yearMonth === yearMonth && (!r.dateStr || r.dateStr <= todayStr)
    );
    if (rows.length === 0) continue;

    const headers = tabNormalizedHeaders[tab] || [];
    const tabCards = KPI_CARDS.filter((c) => c.tab === tab);

    for (const card of tabCards) {
      for (const col of card.columns) {
        const idx = findColumnIndex(headers, col.header, col.aliases);
        if (idx === -1) continue;
        const normHeader = headers[idx];
        for (const r of rows) {
          const cell = r.rawCells[normHeader];
          if (card.id === 8) {
            if (parseHours(cell) !== null) return true;
          } else {
            if (parsePtBrNumber(cell, card.format === 'percent') !== null) return true;
          }
        }
      }
    }
  }

  return false;
}

/**
 * Finds the most recent YYYY-MM month with valid operational data up to today.
 * Never advances into a future/new calendar month just because empty or future-dated rows exist.
 */
export function findLatestValidMonth(
  parsedRows: Partial<Record<SheetTabName, SheetRow[]>>,
  tabNormalizedHeaders: Partial<Record<SheetTabName, string[]>>,
  availableMonths: string[],
  complementaryValidMonths: string[] = [],
  fallbackMonth: string = '2026-11',
  todayStr: string = getTodaySaoPaulo()
): string {
  const currentMonth = todayStr.slice(0, 7);
  const candidates = Array.from(
    new Set(
      [...(availableMonths || []), ...(complementaryValidMonths || [])]
        .filter(isValidYearMonth)
        .filter((ym) => ym <= currentMonth)
    )
  ).sort((a, b) => b.localeCompare(a)); // descending: newest first

  for (const ym of candidates) {
    if (hasValidOperationalDataInMonth(ym, parsedRows, tabNormalizedHeaders, todayStr)) {
      return ym;
    }
  }

  // Fallback to latest complementary valid month if operational tabs were empty (e.g. partial tests)
  const validCompSorted = complementaryValidMonths
    .filter(isValidYearMonth)
    .filter((ym) => ym <= currentMonth)
    .sort((a, b) => b.localeCompare(a));
  if (validCompSorted.length > 0) return validCompSorted[0];

  if (candidates.length > 0) return candidates[0];
  return isValidYearMonth(fallbackMonth) ? fallbackMonth : '2026-11';
}

/**
 * Builds the sorted list of selectable months across all tabs plus current calendar month
 * and currently pinned/selected month so manual selection works even before a month has records.
 */
export function buildSelectableMonths(
  availableMonths: string[],
  execMonths: string[],
  effMonths: string[],
  selectedMonth: string | null | undefined,
  currentCalendarMonth: string
): string[] {
  const set = new Set<string>();
  for (const list of [availableMonths, execMonths, effMonths]) {
    for (const m of list || []) {
      if (isValidYearMonth(m)) set.add(m);
    }
  }
  if (isValidYearMonth(currentCalendarMonth)) {
    set.add(currentCalendarMonth);
  }
  if (isValidYearMonth(selectedMonth)) {
    set.add(selectedMonth);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export interface CompetenceRefreshInput {
  currentSelectedMonth: string;
  isMonthPinned: boolean;
  latestValidMonth: string;
  previousLatestValidMonth: string | null;
  hasManualSelectionInSession: boolean;
}

/**
 * Pure transition rule executed when live data loads or refreshes (every 10m or manually):
 * - When pinned: NEVER alters currentSelectedMonth.
 * - When unpinned: tracks latestValidMonth on initial load/auto-follow, and automatically
 *   advances if a brand new valid month arrives during refresh. If the user manually inspected
 *   another month during this session without pinning and latestValidMonth did not change,
 *   keeps their viewed month until unpin/reload or new data arrives.
 */
export function resolveCompetenceAfterDataLoad(input: CompetenceRefreshInput): string {
  const {
    currentSelectedMonth,
    isMonthPinned,
    latestValidMonth,
    previousLatestValidMonth,
    hasManualSelectionInSession,
  } = input;

  if (isMonthPinned && isValidYearMonth(currentSelectedMonth)) {
    return currentSelectedMonth;
  }

  if (!hasManualSelectionInSession) {
    return latestValidMonth;
  }

  if (
    previousLatestValidMonth &&
    isValidYearMonth(latestValidMonth) &&
    latestValidMonth > previousLatestValidMonth
  ) {
    return latestValidMonth;
  }

  return isValidYearMonth(currentSelectedMonth) ? currentSelectedMonth : latestValidMonth;
}
