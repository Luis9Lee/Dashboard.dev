/**
 * Data parsing and normalization functions for Google Sheets data.
 */

export interface ParsedDate {
  dateStr: string; // ISO date YYYY-MM-DD
  yearMonth: string; // YYYY-MM
  day: number;
  timestamp: number;
}

export interface DataQualityIssue {
  type: 'missing_column' | 'invalid_date' | 'unparseable_value';
  tab: string;
  column?: string;
  rowIndex?: number;
  rawValue?: any;
  message: string;
}

export interface IgnoredCellIssue {
  tab: string;
  rowIndex: number;
  column: string;
  rawValue: any;
  reason: string; // "sem data válida" | "não numérico" | "célula vazia"
}

export interface DataQualityReport {
  issues: DataQualityIssue[];
  missingColumns: { tab: string; column: string; cardTitle?: string }[];
  invalidDateRows: { tab: string; rowIndex: number; rawValue: any }[];
  unparseableValues: { tab: string; rowIndex: number; column: string; rawValue: any; reason?: string }[];
  ignoredCells: IgnoredCellIssue[];
  processedRowCount: Record<string, number>;
}

export function createEmptyQualityReport(): DataQualityReport {
  return {
    issues: [],
    missingColumns: [],
    invalidDateRows: [],
    unparseableValues: [],
    ignoredCells: [],
    processedRowCount: {},
  };
}

/**
 * Normalizes header strings:
 * - Removes leading/trailing spaces
 * - Collapses multiple spaces to single space
 * - Lowercase
 * - Removes accents/diacritics
 */
export function normalizeHeader(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks if a candidate header matches a target header or any of its aliases.
 * Strictly uses exact equality on normalized forms.
 */
export function matchesHeader(candidate: string, target: string, aliases: string[] = []): boolean {
  const normCandidate = normalizeHeader(candidate);
  if (normCandidate === normalizeHeader(target)) return true;
  return aliases.some((alias) => normCandidate === normalizeHeader(alias));
}

/**
 * Checks if a value represents an empty cell.
 * Empty cells NEVER mean zero.
 */
export function isEmptyCell(val: any): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') {
    const trimmed = val.replace(/[\s\u00A0\u202F]/g, '');
    return trimmed === '' || trimmed === '-' || trimmed === '—';
  }
  return false;
}

/**
 * Returns "AAAA-MM-DD" representing "hoje" in the America/Sao_Paulo timezone.
 * In the current month, rows from day 1 up to and including today are considered.
 */
export function getTodaySaoPaulo(refDate: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(refDate);
}

/**
 * Formats a date string into "dd/mm/aaaa".
 * Works for "AAAA-MM-DD" strings or raw input.
 */
export function formatDateToBr(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.replace(/[\u00A0\u202F]/g, ' ').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      const parts = trimmed.slice(0, 10).split('-');
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
  }
  const parsed = parseDate(val);
  if (parsed) {
    const [y, m, d] = parsed.dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  return String(val);
}

/**
 * Correção 7 — Tratamento estrito e determinístico de datas:
 * - Não usa new Date(texto), Date.parse nem conversão de fuso para decidir o mês de uma linha.
 * - Lê a data como texto e separa dia, mês e ano como números: "dd/mm/aaaa" (sempre dia primeiro) ou "aaaa-mm-dd".
 * - O mês da linha é o AAAA-MM desse texto. Uma linha de 01/10/2026 é sempre de outubro.
 * - "02/10/2026" nunca é lido como 10 de fevereiro (sempre 2 de outubro).
 * - "10/01/2026" é sempre 10 de janeiro.
 * - Compara datas como texto no formato "AAAA-MM-DD".
 */
export function parseDate(val: any): ParsedDate | null {
  if (isEmptyCell(val)) return null;

  // Se val for número (ex.: serial day do Google Sheets / Excel entre ~1955 e ~2119)
  if (typeof val === 'number' && !isNaN(val)) {
    if (val > 20000 && val < 80000) {
      const wholeDays = Math.floor(val);
      const utcDate = new Date(Date.UTC(1899, 11, 30 + wholeDays));
      const year = utcDate.getUTCFullYear();
      const month = utcDate.getUTCMonth() + 1;
      const day = utcDate.getUTCDate();
      const padM = String(month).padStart(2, '0');
      const padD = String(day).padStart(2, '0');
      const dateStr = `${year}-${padM}-${padD}`;
      const yearMonth = `${year}-${padM}`;
      const timestamp = Date.UTC(year, month - 1, day);
      return { dateStr, yearMonth, day, timestamp };
    }
  }

  const str = String(val).replace(/[\u00A0\u202F]/g, ' ').trim();

  // Pattern 1: dd/mm/aaaa (sempre dia primeiro) ou d/m/aaaa (separadores / - .)
  const brMatch = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/);
  if (brMatch) {
    const day = parseInt(brMatch[1], 10);
    const month = parseInt(brMatch[2], 10);
    let year = parseInt(brMatch[3], 10);
    if (year < 100) {
      year += 2000;
    }

    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const padM = String(month).padStart(2, '0');
      const padD = String(day).padStart(2, '0');
      const dateStr = `${year}-${padM}-${padD}`;
      const yearMonth = `${year}-${padM}`;
      const timestamp = Date.UTC(year, month - 1, day);
      return { dateStr, yearMonth, day, timestamp };
    }
  }

  // Pattern 2: aaaa-mm-dd ou aaaa/mm/dd (opcionalmente seguido por hora, ex: T00:00:00)
  const isoMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);

    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const padM = String(month).padStart(2, '0');
      const padD = String(day).padStart(2, '0');
      const dateStr = `${year}-${padM}-${padD}`;
      const yearMonth = `${year}-${padM}`;
      const timestamp = Date.UTC(year, month - 1, day);
      return { dateStr, yearMonth, day, timestamp };
    }
  }

  return null;
}

/**
 * Tolerant number parser:
 * - Remova espaços comuns e não separáveis antes de converter ("5,5 %" → 5,5%).
 * - Com um único separador:
 *   - vírgula é sempre decimal.
 *   - ponto seguido de exatamente 3 dígitos é milhar ("1.553" → 1553);
 *   - qualquer outro ponto é decimal ("5.5%" → 5,5%).
 * - Valores > 1 em campos percentuais tornam-se fração (79,03 → 0,7903).
 */
export function parsePtBrNumber(val: any, isPercent: boolean = false): number | null {
  if (isEmptyCell(val)) return null;

  if (typeof val === 'number') {
    if (isNaN(val)) return null;
    if (isPercent && val > 1) {
      return val / 100;
    }
    return val;
  }

  let str = String(val);

  // 1. Remove all standard and non-breaking spaces (\u00A0, \u202F, \uFEFF, etc.)
  str = str.replace(/[\s\u00A0\u202F\uFEFF]/g, '');

  const hasPercentSign = str.includes('%');
  // Strip currency prefixes, %, quotes
  str = str.replace(/R\$/gi, '').replace(/%/g, '').replace(/["']/g, '');

  if (str === '' || str === '-' || str === '—') return null;

  const commaCount = (str.match(/,/g) || []).length;
  const dotCount = (str.match(/\./g) || []).length;

  if (commaCount > 0 && dotCount > 0) {
    // Both comma and dot: standard pt-BR thousand dot and decimal comma (e.g. "1.553,86")
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (commaCount === 1 && dotCount === 0) {
    // Com um único separador, vírgula é sempre decimal ("5,5" -> 5.5, "1553,86" -> 1553.86)
    str = str.replace(',', '.');
  } else if (dotCount === 1 && commaCount === 0) {
    // Com um único separador:
    // Ponto seguido de exatamente 3 dígitos é milhar ("1.553" → 1553, "18.513" → 18513);
    // exceto se começar com 0 (ex. "0.829" ou "0.790" são frações decimais)
    const milharMatch = str.match(/^(-?[1-9]\d*)\.(\d{3})$/);
    if (milharMatch) {
      str = milharMatch[1] + milharMatch[2]; // remove dot
    } else {
      // Qualquer outro ponto é decimal ("5.5%" → 5.5, "0.829" → 0.829)
      // Dot is already standard decimal in JS
    }
  } else if (dotCount > 1 && commaCount === 0) {
    // Multiple dots (e.g. "1.000.000") -> thousands
    str = str.replace(/\./g, '');
  } else if (commaCount > 1 && dotCount === 0) {
    // Multiple commas
    str = str.replace(/,/g, '');
  }

  const num = parseFloat(str);
  if (isNaN(num)) return null;

  if ((isPercent || hasPercentSign) && num > 1) {
    return num / 100;
  }

  return num;
}

/**
 * Parses hours in text format:
 * Accepts: "24h", "24 h", "24", "24,5h", "24.5h", "1h30", "1h30min", "90min", "24:00:00", "01:30:00"
 * Returns decimal hours: 24, 24.5, 1.5, etc.
 */
export function parseHours(val: any): number | null {
  if (isEmptyCell(val)) return null;

  if (typeof val === 'number') {
    return isNaN(val) ? null : val;
  }

  let str = String(val).replace(/[\s\u00A0\u202F]/g, '').toLowerCase();

  // Format hh:mm:ss or hh:mm
  const timeMatch = str.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
  if (timeMatch) {
    const h = parseInt(timeMatch[1], 10);
    const m = parseInt(timeMatch[2], 10);
    const s = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
    return h + m / 60 + s / 3600;
  }

  // Format "1h30", "1h30min"
  const hMinMatch = str.match(/^(\d+)h(\d+)(?:min)?$/);
  if (hMinMatch) {
    const h = parseInt(hMinMatch[1], 10);
    const m = parseInt(hMinMatch[2], 10);
    return h + m / 60;
  }

  // Format "90min"
  const minOnlyMatch = str.match(/^(\d+(?:[.,]\d+)?)min$/);
  if (minOnlyMatch) {
    const mins = parseFloat(minOnlyMatch[1].replace(',', '.'));
    return mins / 60;
  }

  // Format "24h", "24,5h" or just "24", "24,5"
  const hMatch = str.match(/^(\d+(?:[.,]\d+)?)h?$/);
  if (hMatch) {
    return parseFloat(hMatch[1].replace(',', '.'));
  }

  return null;
}
