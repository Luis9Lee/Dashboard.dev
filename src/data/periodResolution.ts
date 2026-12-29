import { getTodaySaoPaulo, formatDateToBr } from './parse';

export interface CalendarWeekBounds {
  weekStartStr: string;
  weekEndStr: string;
  startMonth: string;
  closingMonth: string;
  periodLabel: string;
  isCrossMonth: boolean;
  isCrossYear: boolean;
}

export interface ResolvedWeekRange extends CalendarWeekBounds {
  isComplete: boolean;
  belongsToTargetMonth: boolean;
}

export interface CurrentPartialWeek extends CalendarWeekBounds {
  observedEndStr: string;
  isPartial: true;
}

export interface RollingWindowRange {
  startIso: string;
  endIso: string;
  periodLabel: string;
  days: number;
}

/**
 * Adds deltaDays to a YYYY-MM-DD date string using pure UTC calendar arithmetic.
 */
export function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Computes signed day difference (endIso - startIso) in calendar days.
 */
export function diffDaysIso(startIso: string, endIso: string): number {
  const [y1, m1, d1] = startIso.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = endIso.slice(0, 10).split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

/**
 * Returns day of week for YYYY-MM-DD (0 = Sunday, 1 = Monday, ..., 6 = Saturday).
 */
export function getUtcDayOfWeek(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return 0;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function getMonthStartIso(yearMonth: string): string {
  return `${yearMonth.slice(0, 7)}-01`;
}

export function getMonthEndIso(yearMonth: string): string {
  const [y, m] = yearMonth.slice(0, 7).split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return `${yearMonth.slice(0, 7)}-28`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${yearMonth.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;
}

/**
 * Returns Monday-to-Sunday calendar week bounds containing isoDate.
 */
export function getCalendarWeekBounds(isoDate: string): CalendarWeekBounds | null {
  const clean = (isoDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const dow = getUtcDayOfWeek(clean); // 0=Sun, 1=Mon..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const weekStartStr = addDaysIso(clean, offsetToMonday);
  const weekEndStr = addDaysIso(weekStartStr, 6);
  const startMonth = weekStartStr.slice(0, 7);
  const closingMonth = weekEndStr.slice(0, 7);
  return {
    weekStartStr,
    weekEndStr,
    startMonth,
    closingMonth,
    periodLabel: `${formatDateToBr(weekStartStr)} a ${formatDateToBr(weekEndStr)}`,
    isCrossMonth: startMonth !== closingMonth,
    isCrossYear: weekStartStr.slice(0, 4) !== weekEndStr.slice(0, 4),
  };
}

/**
 * Returns the closing month (YYYY-MM of Sunday) for a calendar week.
 */
export function getWeekClosingMonth(weekIso: string, isStart = true): string {
  const clean = (weekIso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
  const sunday = isStart ? addDaysIso(clean, 6) : clean;
  return sunday.slice(0, 7);
}

/**
 * True when a Mon-Sun week belongs to targetMonth by its closing Sunday.
 * Cross-month and cross-year weeks belong exclusively to the closing Sunday's month.
 */
export function doesWeekBelongToMonth(weekStartIso: string, targetMonth: string): boolean {
  if (!weekStartIso || !targetMonth) return false;
  return getWeekClosingMonth(weekStartIso, true) === targetMonth.slice(0, 7);
}

/**
 * True when any day of the Mon-Sun week intersects targetMonth.
 */
export function doesWeekOverlapMonth(weekStartIso: string, targetMonth: string): boolean {
  if (!weekStartIso || !targetMonth) return false;
  const cleanStart = weekStartIso.slice(0, 10);
  const weekEnd = addDaysIso(cleanStart, 6);
  const mStart = getMonthStartIso(targetMonth);
  const mEnd = getMonthEndIso(targetMonth);
  return cleanStart <= mEnd && weekEnd >= mStart;
}

export interface CanonicalWeeklyPeriods {
  todayStr: string;
  currentWeek: CalendarWeekBounds;
  lastClosedWeek: CalendarWeekBounds;
  previousComparisonWeek: CalendarWeekBounds;
}

/**
 * Returns the Monday-to-Sunday week immediately preceding weekStartIso.
 */
export function resolvePreviousComparisonWeek(weekStartIso: string): CalendarWeekBounds | null {
  const clean = (weekStartIso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  return getCalendarWeekBounds(addDaysIso(clean, -7));
}

/**
 * Single centralized source of truth for Monday-to-Sunday weekly periods in America/Sao_Paulo.
 * Never uses fixed dates and never applies an extra +7 day shift; advances automatically every Monday.
 * Example on 21/12/2026 (Mon):
 * - currentWeek: 21/12/2026 a 27/12/2026
 * - lastClosedWeek: 14/12/2026 a 20/12/2026
 * - previousComparisonWeek: 07/12/2026 a 13/12/2026
 */
export function resolveCanonicalWeeklyPeriods(
  currentDate: Date = new Date()
): CanonicalWeeklyPeriods {
  const todayStr = getTodaySaoPaulo(currentDate);
  const currentWeek = getCalendarWeekBounds(todayStr)!;
  const lastClosedWeek = getCalendarWeekBounds(addDaysIso(currentWeek.weekStartStr, -7))!;
  const previousComparisonWeek = getCalendarWeekBounds(addDaysIso(lastClosedWeek.weekStartStr, -7))!;
  return {
    todayStr,
    currentWeek,
    lastClosedWeek,
    previousComparisonWeek,
  };
}

/**
 * Returns the latest closed Sunday strictly before currentDate in America/Sao_Paulo,
 * also constrained by optional data cutoff cutIso (inclusive of Sunday when cutIso >= Sunday).
 */
export function getMaxClosedSunday(options?: {
  cutIso?: string | null;
  currentDate?: Date;
}): string {
  const maxByToday = resolveCanonicalWeeklyPeriods(options?.currentDate).lastClosedWeek.weekEndStr;

  const cleanCut = options?.cutIso ? options.cutIso.slice(0, 10) : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanCut)) {
    return maxByToday;
  }

  // If data cutoff is e.g. 2026-12-07 (Mon), Sunday 2026-12-06 is covered;
  // if cutoff is 2026-12-06 (Sun), Sunday 2026-12-06 is covered as of cutoff EOD
  // unless today itself is still 2026-12-06 (handled by min with maxByToday).
  const dowCut = getUtcDayOfWeek(cleanCut);
  const maxByCut = addDaysIso(cleanCut, -dowCut);

  return maxByCut < maxByToday ? maxByCut : maxByToday;
}

/**
 * Resolves the last complete Monday-to-Sunday calendar week for targetMonth.
 * - Cross-month & cross-year weeks belong to the month of their closing Sunday.
 * - Respects America/Sao_Paulo calendar day and optional data cutoff cutIso.
 * - Never treats an in-progress week as complete.
 */
export function resolveLastCompleteWeek(
  targetMonth: string,
  options?: {
    cutIso?: string | null;
    currentDate?: Date;
    allowFallbackPreviousMonth?: boolean;
  }
): ResolvedWeekRange | null {
  if (!/^\d{4}-\d{2}$/.test(targetMonth)) return null;

  const todayStr = getTodaySaoPaulo(options?.currentDate ?? new Date());
  const currentYearMonth = todayStr.slice(0, 7);
  if (targetMonth > currentYearMonth) {
    return null;
  }

  const maxClosedSunday = getMaxClosedSunday({
    cutIso: options?.cutIso,
    currentDate: options?.currentDate,
  });

  const monthEndStr = getMonthEndIso(targetMonth);
  const dowMonthEnd = getUtcDayOfWeek(monthEndStr);
  const lastSundayInMonth = addDaysIso(monthEndStr, -dowMonthEnd);

  const weekEndStr = lastSundayInMonth < maxClosedSunday ? lastSundayInMonth : maxClosedSunday;
  const closingMonth = weekEndStr.slice(0, 7);
  const belongsToTargetMonth = closingMonth === targetMonth;

  if (!belongsToTargetMonth && options?.allowFallbackPreviousMonth === false) {
    return null;
  }

  const weekStartStr = addDaysIso(weekEndStr, -6);
  const startMonth = weekStartStr.slice(0, 7);

  return {
    weekStartStr,
    weekEndStr,
    startMonth,
    closingMonth,
    periodLabel: `${formatDateToBr(weekStartStr)} a ${formatDateToBr(weekEndStr)}`,
    isCrossMonth: startMonth !== closingMonth,
    isCrossYear: weekStartStr.slice(0, 4) !== weekEndStr.slice(0, 4),
    isComplete: true,
    belongsToTargetMonth,
  };
}

/**
 * Resolves the current in-progress Monday-to-Sunday calendar week (never classified as complete).
 */
export function resolveCurrentPartialWeek(options?: {
  cutIso?: string | null;
  currentDate?: Date;
}): CurrentPartialWeek | null {
  const todayStr = getTodaySaoPaulo(options?.currentDate ?? new Date());
  const cleanCut = options?.cutIso ? options.cutIso.slice(0, 10) : '';
  const anchor =
    /^\d{4}-\d{2}-\d{2}$/.test(cleanCut) && cleanCut < todayStr ? cleanCut : todayStr;
  const bounds = getCalendarWeekBounds(anchor);
  if (!bounds) return null;
  return {
    ...bounds,
    observedEndStr: anchor,
    isPartial: true,
  };
}

/**
 * Resolves the rolling 4-complete-weeks window (28 days ending on anchorSundayIso).
 * E.g. for closing Sunday 2026-12-06 -> 2026-11-09 a 2026-12-06.
 */
export function resolveRolling4Weeks(anchorSundayIso: string): RollingWindowRange | null {
  const clean = (anchorSundayIso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const startIso = addDaysIso(clean, -27);
  return {
    startIso,
    endIso: clean,
    periodLabel: `${formatDateToBr(startIso)} a ${formatDateToBr(clean)}`,
    days: 28,
  };
}
