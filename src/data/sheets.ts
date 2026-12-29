import {
  SPREADSHEET_ID,
  SheetTabName,
  SHEET_TABS,
  DATE_COLUMN_CONFIG,
  DATA_API_ALL_URL,
} from '../kpiConfig';
import {
  parseSheetData,
  parseHistoricoKpi2026,
  HistoricoKpi2026Data,
  SheetRow,
} from './compute';
import {
  DataQualityReport,
  createEmptyQualityReport,
  normalizeHeader,
} from './parse';

export interface RawValueRange {
  range: string;
  values: any[][];
}

export interface FetchedSpreadsheetState {
  spreadsheetName: string;
  spreadsheetId: string;
  rawTabs: Record<SheetTabName, any[][]>;
  rawAllRanges: RawValueRange[];
  parsedRows: Record<SheetTabName, SheetRow[]>;
  tabNormalizedHeaders: Record<SheetTabName, string[]>;
  tabOriginalHeaders: Record<SheetTabName, string[]>;
  historicoData?: HistoricoKpi2026Data;
  qualityReport: DataQualityReport;
  availableMonths: string[]; // sorted 'YYYY-MM'
  isLive: boolean;
  lastSuccessfulUpdate: Date | null;
  error: string | null;
}

let cachedState: FetchedSpreadsheetState | null = null;

const LOCAL_STORAGE_CACHE_KEY = 'kpi_dashboard_cache_v4';

export function stripLargeTabsForStorage(
  valueRanges: RawValueRange[],
  includeGa4Strip = false
): RawValueRange[] {
  return (valueRanges || []).filter((vr) => {
    const norm = normalizeHeader((vr?.range || '').replace(/'/g, ''));
    if (norm.includes('dash base diaria')) return false;
    if (includeGa4Strip && norm.includes('dash ga4 paginas')) return false;
    return true;
  });
}

function buildStateFromValueRanges(
  valueRanges: any[],
  lastUpdate: Date,
  isLive = true
): FetchedSpreadsheetState {
  const qualityReport = createEmptyQualityReport();
  const rawTabs: Record<SheetTabName, any[][]> = {
    'BRANDING E EVENTOS': [],
    'PERFORMANCE E INBOUND MARKETING': [],
    COMERCIAL: [],
    RELACIONAMENTO: [],
  };

  let historicoData: HistoricoKpi2026Data | undefined;
  const rawAllRanges: RawValueRange[] = [];

  for (const vr of valueRanges) {
    const rangeStr: string = vr.range || '';
    const values: any[][] = Array.isArray(vr.values) ? vr.values : [];
    rawAllRanges.push({ range: rangeStr, values });

    const normRange = normalizeHeader(rangeStr.replace(/'/g, ''));
    if (normRange.includes('historico kpis 2026')) {
      historicoData = parseHistoricoKpi2026(values, rangeStr);
      continue;
    }

    for (const tab of SHEET_TABS) {
      // Aceita com ou sem aspas simples
      const cleanRange = rangeStr.replace(/^'/, '');
      if (cleanRange.startsWith(tab) || rangeStr.includes(tab)) {
        rawTabs[tab] = values;
        break;
      }
    }
  }

  // Parse all 4 operational tabs for KPIs dashboard
  const parsedRows: Record<SheetTabName, SheetRow[]> = {
    'BRANDING E EVENTOS': [],
    'PERFORMANCE E INBOUND MARKETING': [],
    COMERCIAL: [],
    RELACIONAMENTO: [],
  };
  const tabNormalizedHeaders: Record<SheetTabName, string[]> = {
    'BRANDING E EVENTOS': [],
    'PERFORMANCE E INBOUND MARKETING': [],
    COMERCIAL: [],
    RELACIONAMENTO: [],
  };
  const tabOriginalHeaders: Record<SheetTabName, string[]> = {
    'BRANDING E EVENTOS': [],
    'PERFORMANCE E INBOUND MARKETING': [],
    COMERCIAL: [],
    RELACIONAMENTO: [],
  };

  const monthSet = new Set<string>();

  for (const tab of SHEET_TABS) {
    const rawGrid = rawTabs[tab] || [];
    const dateConfig = DATE_COLUMN_CONFIG[tab];
    const { rows, headers, normalizedHeaders } = parseSheetData(
      tab,
      rawGrid,
      dateConfig,
      qualityReport
    );

    parsedRows[tab] = rows;
    tabNormalizedHeaders[tab] = normalizedHeaders;
    tabOriginalHeaders[tab] = headers;

    rows.forEach((r) => {
      if (r.yearMonth) monthSet.add(r.yearMonth);
    });
  }

  const availableMonths = Array.from(monthSet).sort((a, b) => a.localeCompare(b));

  return {
    spreadsheetName: 'Metas de KPIs',
    spreadsheetId: SPREADSHEET_ID,
    rawTabs,
    rawAllRanges,
    parsedRows,
    tabNormalizedHeaders,
    tabOriginalHeaders,
    historicoData,
    qualityReport,
    availableMonths: availableMonths.length > 0 ? availableMonths : ['2026-10'],
    isLive,
    lastSuccessfulUpdate: lastUpdate,
    error: null,
  };
}

function tryLoadCachedStateFromStorage(): FetchedSpreadsheetState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.valueRanges)) return null;
    return buildStateFromValueRanges(data.valueRanges, new Date(data.timestamp || Date.now()), false);
  } catch {
    return null;
  }
}

function saveStateToStorage(valueRanges: any[], timestamp: Date): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const lightRanges = stripLargeTabsForStorage(valueRanges, false);
    localStorage.setItem(
      LOCAL_STORAGE_CACHE_KEY,
      JSON.stringify({ valueRanges: lightRanges, timestamp: timestamp.toISOString() })
    );
  } catch {
    try {
      const minimalRanges = stripLargeTabsForStorage(valueRanges, true);
      localStorage.setItem(
        LOCAL_STORAGE_CACHE_KEY,
        JSON.stringify({ valueRanges: minimalRanges, timestamp: timestamp.toISOString() })
      );
    } catch {
      // Ignore QuotaExceededError safely
    }
  }
}

/**
 * Loads spreadsheet data via public Google Apps Script endpoint (view=all).
 * No login, no OAuth, no custom headers (avoids CORS preflight).
 * Falls back to local proxy if cross-origin redirect fails in TV browser.
 */
export async function loadSpreadsheetData(
  forceRefresh = false
): Promise<FetchedSpreadsheetState> {
  if (!cachedState) {
    cachedState = tryLoadCachedStateFromStorage();
  }

  let json: any = null;
  let lastError = '';
  const cacheBust = `&_t=${Date.now()}`;
  const liveUrl = `${DATA_API_ALL_URL}${cacheBust}`;
  const proxyUrl = `/api/data?_t=${Date.now()}`;

  // 1. Preferência pelo proxy /api/data (mantém credenciais e tokens fora do navegador)
  try {
    const res = await fetch(proxyUrl, { cache: 'no-store' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('json')) {
        const data = await res.json();
        if (data && !data.erro && Array.isArray(data.valueRanges)) {
          json = data;
        } else {
          lastError = data?.erro
            ? `Apps Script retornou erro: ${data.erro}`
            : 'Resposta do proxy /api/data sem valueRanges válidos.';
        }
      } else {
        lastError = `Proxy /api/data retornou conteúdo não-JSON (${contentType || 'desconhecido'}).`;
      }
    } else {
      lastError = `Proxy /api/data retornou HTTP ${res.status}.`;
    }
  } catch (err: any) {
    lastError = `Falha no proxy /api/data: ${err?.message || 'erro de rede'}.`;
    console.warn('Proxy /api/data falhou, tentando fallback direto:', err);
  }

  // 2. Fallback direto ao Apps Script apenas se o proxy não estiver disponível (ex.: hospedagem estática)
  if (!json) {
    try {
      const res = await fetch(liveUrl);
      if (res.ok) {
        const data = await res.json();
        if (data && !data.erro && Array.isArray(data.valueRanges)) {
          json = data;
        } else {
          lastError = data?.erro
            ? `Apps Script retornou erro: ${data.erro}`
            : 'Resposta do Apps Script sem valueRanges válidos.';
        }
      } else {
        lastError = `Apps Script retornou HTTP ${res.status}.`;
      }
    } catch (err: any) {
      lastError = `Falha ao acessar Apps Script: ${err?.message || 'erro de rede'}.`;
      console.warn('Fetch direto ao Apps Script falhou:', err);
    }
  }

  // Se ambas as leituras falharam:
  if (!json || !Array.isArray(json.valueRanges)) {
    const detailedError = lastError || 'Não foi possível carregar os dados do endpoint.';
    if (cachedState) {
      return {
        ...cachedState,
        isLive: false,
        error: detailedError,
      };
    }
    throw new Error(detailedError);
  }

  // Sucesso na leitura: recria integralmente o estado com todas as abas e linhas recebidas
  const now = new Date();
  const newState = buildStateFromValueRanges(json.valueRanges, now);
  cachedState = newState;
  if (forceRefresh && typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.removeItem(LOCAL_STORAGE_CACHE_KEY);
    } catch {
      // Ignore storage error
    }
  }
  saveStateToStorage(json.valueRanges, now);
  return newState;
}

export function getCachedSpreadsheetState(): FetchedSpreadsheetState | null {
  if (!cachedState) {
    cachedState = tryLoadCachedStateFromStorage();
  }
  return cachedState;
}

export function clearSpreadsheetCache(): void {
  cachedState = null;
}
