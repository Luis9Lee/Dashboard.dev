import { normalizeHeader, parseDate, parsePtBrNumber, isEmptyCell } from './parse';
import {
  addDaysIso as prAddDaysIso,
  getMonthEndIso,
} from './periodResolution';

export const STATUS_LABELS = {
  noSample: 'Sem amostra',
  monthlyOnly: 'Mensal',
  noData: 'Sem dados',
  partial: 'Parcial',
  noValidatedDate: 'Sem data validada',
} as const;

export const MNAME_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const okNum = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

export const sumStrict = (arr: (number | null | undefined)[]): number | null => {
  if (!arr.length) return null;
  const nums: number[] = [];
  for (const v of arr) {
    if (!okNum(v)) return null;
    nums.push(v);
  }
  return nums.reduce((a, b) => a + b, 0);
};

export const sumPartial = (arr: (number | null | undefined)[]): number | null => {
  const nums = arr.filter(okNum);
  return nums.length ? nums.reduce((a, b) => a + b, 0) : null;
};

export const divStrict = (a: number | null | undefined, b: number | null | undefined): number | null =>
  okNum(a) && okNum(b) && b > 0 ? a / b : null;

export const fmtNum = (v: number | null | undefined, d = 0): string =>
  okNum(v)
    ? v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
    : '—';

export const fmtMoney = (v: number | null | undefined): string =>
  okNum(v)
    ? v
        .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        .replace(/\u00A0/g, ' ')
    : '—';

export const fmtPctFrac = (v: number | null | undefined, d = 1): string =>
  okNum(v) ? `${fmtNum(v * 100, d)}%` : '—';

export const fmtPct100 = (v: number | null | undefined, d = 1): string =>
  okNum(v) ? `${fmtNum(v, d)}%` : '—';

export const fmtDaysShort = (v: number | null | undefined): string =>
  okNum(v) ? `${fmtNum(v, 1)} d` : '—';

export const fmtDaysLong = (v: number | null | undefined): string =>
  okNum(v) ? `${fmtNum(v, 2)} dias` : '—';

export const fmtHours = (v: number | null | undefined, d?: number): string => {
  if (!okNum(v)) return '—';
  if (typeof d === 'number') return `${fmtNum(v, d)} h`;
  const roundedCents = Math.round(v * 100);
  const dec = roundedCents % 10 !== 0 ? 2 : roundedCents % 100 !== 0 ? 1 : 0;
  return `${fmtNum(v, dec)} h`;
};

export const fmtMonthFull = (ym: string): string => {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${MNAME_FULL[m - 1] || ym} de ${y}`;
};

export const fmtMonthShort = (ym: string): string => {
  const [, m] = ym.split('-').map(Number);
  if (!m) return ym;
  return (MNAME_FULL[m - 1] || ym).slice(0, 3);
};

export const fmtMonthOnlyName = (ym: string): string => {
  const [, m] = ym.split('-').map(Number);
  if (!m) return ym;
  return MNAME_FULL[m - 1] || ym;
};

export const fmtDateDdMm = (iso: string): string => {
  if (!iso || iso.length < 10) return iso || '—';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
};

export const fmtDateDdMmYyyy = (iso: string): string => {
  if (!iso || iso.length < 10) return iso || '—';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
};

export const addDaysIso = (iso: string, delta: number): string =>
  prAddDaysIso(iso, delta);

export const monthLastCalendarDay = (ym: string): string =>
  getMonthEndIso(ym);

/**
 * Normalizes any cell to ISO 'YYYY-MM-DD' if valid, otherwise null.
 */
export function parseIsoDateCell(val: any): string | null {
  if (isEmptyCell(val)) return null;
  const parsed = parseDate(val);
  return parsed ? parsed.dateStr : null;
}

/**
 * Normalizes competence strings like '2026-11', 'Nov/26', '2026-11-01' -> 'YYYY-MM'.
 */
export function parseCompetenceCell(val: any): string | null {
  if (isEmptyCell(val)) return null;
  const str = String(val).trim();
  const ymMatch = str.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) return `${ymMatch[1]}-${ymMatch[2]}`;

  const parsed = parseDate(val);
  if (parsed) return parsed.yearMonth;

  // Format like "Jan/26", "Fev/26", "Nov/26"
  const ptShort = normalizeHeader(str).match(
    /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s*\/?\s*(\d{2,4})$/
  );
  if (ptShort) {
    const idxMap: Record<string, string> = {
      jan: '01',
      fev: '02',
      mar: '03',
      abr: '04',
      mai: '05',
      jun: '06',
      jul: '07',
      ago: '08',
      set: '09',
      out: '10',
      nov: '11',
      dez: '12',
    };
    const yr = ptShort[2].length === 2 ? `20${ptShort[2]}` : ptShort[2];
    return `${yr}-${idxMap[ptShort[1]]}`;
  }

  return null;
}

export function parseBoolCell(val: any): boolean {
  if (typeof val === 'boolean') return val;
  if (isEmptyCell(val)) return false;
  const norm = normalizeHeader(String(val));
  return norm === 'true' || norm === 'sim' || norm === '1' || norm === 'verdadeiro';
}

export function parseNumCell(val: any): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  return parsePtBrNumber(val, false);
}

/**
 * Normalizes share percentages where values <= 1 are stored as fraction (0.0865 -> 8.65).
 */
export function parsePercent100Cell(val: any): number | null {
  if (isEmptyCell(val)) return null;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return null;
    return Math.abs(val) <= 1 ? val * 100 : val;
  }
  const str = String(val).trim();
  const hasPct = str.includes('%');
  const num = parsePtBrNumber(str, false);
  if (num === null) return null;
  if (!hasPct && Math.abs(num) <= 1) return num * 100;
  return num;
}

export function parseDurationSecondsCell(val: any): number | null {
  if (isEmptyCell(val)) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const str = String(val).trim();
  const hms = str.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (hms) {
    if (hms[3] !== undefined) {
      return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
    }
    return Number(hms[1]) * 60 + Number(hms[2]);
  }
  const mSec = str.match(/^(\d+)\s*m(?:in)?\s*(\d+)\s*s$/i);
  if (mSec) {
    return Number(mSec[1]) * 60 + Number(mSec[2]);
  }
  return parsePtBrNumber(str, false);
}

export function fmtDurationMmSs(seconds: number | null | undefined): string {
  if (!okNum(seconds) || seconds < 0) return '—';
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function parseTextCell(val: any): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\u00A0/g, ' ').trim();
}

export interface HeaderRowReader {
  get: (row: any[], ...aliases: string[]) => any;
  getByPartial: (row: any[], ...keywords: string[]) => any;
  num: (row: any[], ...aliases: string[]) => number | null;
  pct100: (row: any[], ...aliases: string[]) => number | null;
  text: (row: any[], ...aliases: string[]) => string;
  date: (row: any[], ...aliases: string[]) => string | null;
  comp: (row: any[], ...aliases: string[]) => string | null;
  bool: (row: any[], ...aliases: string[]) => boolean;
  durationSec: (row: any[], ...aliases: string[]) => number | null;
  has: (...aliases: string[]) => boolean;
  headersNormalized: string[];
}

export function createHeaderReader(headerRow: any[]): HeaderRowReader {
  const indexMap = new Map<string, number>();
  const headersNormalized: string[] = [];
  (headerRow || []).forEach((h, i) => {
    const norm = normalizeHeader(String(h || ''));
    headersNormalized.push(norm);
    if (norm && !indexMap.has(norm)) {
      indexMap.set(norm, i);
    }
  });

  const findIdx = (aliases: string[]): number => {
    for (const alias of aliases) {
      const idx = indexMap.get(normalizeHeader(alias));
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const get = (row: any[], ...aliases: string[]) => {
    const idx = findIdx(aliases);
    return idx >= 0 && row ? row[idx] : undefined;
  };

  const getByPartial = (row: any[], ...keywords: string[]) => {
    for (const kw of keywords) {
      const normKw = normalizeHeader(kw);
      const idx = headersNormalized.findIndex((h) => h.includes(normKw));
      if (idx >= 0 && row) return row[idx];
    }
    return undefined;
  };

  return {
    get,
    getByPartial,
    num: (row, ...aliases) => parseNumCell(get(row, ...aliases)),
    pct100: (row, ...aliases) => parsePercent100Cell(get(row, ...aliases)),
    text: (row, ...aliases) => parseTextCell(get(row, ...aliases)),
    date: (row, ...aliases) => parseIsoDateCell(get(row, ...aliases)),
    comp: (row, ...aliases) => parseCompetenceCell(get(row, ...aliases)),
    bool: (row, ...aliases) => parseBoolCell(get(row, ...aliases)),
    durationSec: (row, ...aliases) => parseDurationSecondsCell(get(row, ...aliases)),
    has: (...aliases) => findIdx(aliases) >= 0,
    headersNormalized,
  };
}

export interface DurationStats {
  n: number;
  mean: number | null;
  median: number | null;
  p75: number | null;
  max: number | null;
  bands: [number, number, number, number, number];
}

export function computeDurationStats(durations: number[]): DurationStats {
  const sorted = durations.filter(okNum).slice().sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) {
    return { n: 0, mean: null, median: null, p75: null, max: null, bands: [0, 0, 0, 0, 0] };
  }
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const median = (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2;
  const p75 = sorted[Math.ceil(n * 0.75) - 1];
  const max = sorted[n - 1];
  const bands: [number, number, number, number, number] = [
    sorted.filter((v) => v <= 7).length,
    sorted.filter((v) => v > 7 && v <= 15).length,
    sorted.filter((v) => v > 15 && v <= 30).length,
    sorted.filter((v) => v > 30 && v <= 60).length,
    sorted.filter((v) => v > 60).length,
  ];
  return { n, mean, median, p75, max, bands };
}

export function downloadCsvFile(csvBody: string, filename: string): void {
  const blob = new Blob(['\ufeff' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const csvEscape = (val: unknown): string =>
  `"${String(val ?? '').replace(/"/g, '""')}"`;
