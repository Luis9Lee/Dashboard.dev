import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Database,
  Calendar,
  TrendingUp,
  Table as TableIcon,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  CardCalculationResult,
  computeMonthlyHistoricalSeries,
  computeDailySeries,
  computeSingleCard,
  HistoricoKpi2026Data,
  MONTH_NAMES_SHORT,
  formatPtBr,
  formatMeta,
  formatMonthName,
  SheetRow,
} from '../data/compute';
import { getTodaySaoPaulo } from '../data/parse';
import { SheetTabName } from '../kpiConfig';

interface Props {
  cardResult: CardCalculationResult | null;
  onClose: () => void;
  targetMonth: string;
  tabRows: Record<SheetTabName, SheetRow[]>;
  tabNormalizedHeaders: Record<SheetTabName, string[]>;
  historicoData?: HistoricoKpi2026Data;
  availableMonths?: string[];
  drawerPeriod?: { from: string; to: string } | null;
  onPeriodChange?: (from: string, to: string) => void;
  onNavigateCard?: (cardId: number) => void;
}

/**
 * Formatação específica para exibição nos gráficos e tooltips do detalhamento.
 * - Valores monetários inteiros são exibidos como "R$ 56.400" e "R$ 100.000"
 * - Inteiros são formatados com separador de milhar pt-BR ("1.863", "1.000")
 * - Percentuais com 1 casa decimal ("12,5%")
 */
export function formatDrawerValue(
  val: number | null | undefined,
  format: string
): string {
  if (val === null || val === undefined) return '—';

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

  return formatPtBr(val, format);
}

/**
 * Eixo Y com valores compactos numa linha só:
 * "R$ 100 mil", "R$ 50 mil", "1,2 mil"
 */
export function formatCompactYAxis(v: number, format: string): string {
  if (v === 0) {
    return format === 'currency' ? 'R$ 0' : format === 'percent' ? '0%' : '0';
  }

  if (format === 'percent') {
    return `${(v * 100).toFixed(0)}%`;
  }

  if (format === 'currency') {
    const abs = Math.abs(v);
    if (abs >= 1_000_000) {
      const val = (v / 1_000_000).toLocaleString('pt-BR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
      return `R$ ${val} mi`;
    }
    if (abs >= 1_000) {
      const val = (v / 1_000).toLocaleString('pt-BR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
      return `R$ ${val} mil`;
    }
    return `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
  }

  // Contagem / Quantidade
  const abs = Math.abs(v);
  if (abs >= 1_000_000) {
    const val = (v / 1_000_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
    return `${val} mi`;
  }
  if (abs >= 1_000) {
    const val = (v / 1_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
    return `${val} mil`;
  }

  return Number.isInteger(v)
    ? String(v)
    : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

/**
 * Seleciona quais ticks do eixo X exibir para evitar sobreposição em períodos longos,
 * garantindo SEMPRE a visibilidade do primeiro e do último mês do intervalo.
 */
function shouldShowTick(index: number, total: number): boolean {
  if (total <= 12) return true;
  if (index === 0 || index === total - 1) return true;

  const step = total > 24 ? 3 : 2;
  const lastIndex = total - 1;

  // Evita exibir tick imediatamente adjacente ao último mês
  if (index > lastIndex - step) return false;

  return index % step === 0;
}

export const CardDetailDrawer: React.FC<Props> = ({
  cardResult,
  onClose,
  targetMonth,
  tabRows,
  tabNormalizedHeaders,
  historicoData,
  availableMonths,
  drawerPeriod,
  onPeriodChange,
  onNavigateCard,
}) => {
  if (!cardResult) return null;

  const { config, meta, rawRows, ignoredRows, formattedValue } = cardResult;

  // Nomenclatura das séries e verificação de meta
  const isInvestment = config.type === 'investment';
  // Cards sem meta: Visitas por origem (5), Automações (7, 8), Reuniões por centro (14), Cards por centro (16)
  const hasMeta =
    meta !== null &&
    meta.value !== null &&
    ![5, 7, 8, 14, 16].includes(config.id);

  const metaLabel = isInvestment ? 'Orçamento' : 'Meta';
  const dailyMetaLabel = isInvestment
    ? 'Orçamento até o dia'
    : config.type === 'rate'
    ? 'Meta'
    : 'Meta até o dia';

  // 1. Gráfico 1: Evolução diária do mês selecionado
  const dailySeries = computeDailySeries(cardResult, targetMonth);

  // Eixo Y: de 0 até o maior valor entre a meta e o realizado, para a meta nunca sair do gráfico
  const validDailyRealizado = dailySeries
    .map((d) => d.realizado)
    .filter((v): v is number => v !== null && v !== undefined);
  const metaDailyVal = hasMeta && meta && meta.value !== null ? meta.value : 0;
  const maxDailyRealizado =
    validDailyRealizado.length > 0 ? Math.max(...validDailyRealizado) : 0;
  const maxDailyVal = Math.max(maxDailyRealizado, metaDailyVal);
  const yDomainDailyMax =
    maxDailyVal > 0
      ? config.format === 'percent'
        ? maxDailyVal * 1.15
        : Math.ceil(maxDailyVal * 1.08)
      : 1;

  // 2. Gráfico 2: Histórico mensal com seletores De / Até
  const todayStr = getTodaySaoPaulo();
  const currentYearMonth = todayStr.slice(0, 7);

  const rawMonths =
    availableMonths && availableMonths.length > 0
      ? availableMonths
      : [targetMonth];
  const minMonth = rawMonths[0] < targetMonth ? rawMonths[0] : targetMonth;
  const maxMonth =
    rawMonths[rawMonths.length - 1] > currentYearMonth
      ? rawMonths[rawMonths.length - 1]
      : currentYearMonth;

  // Gerar lista contínua de meses do primeiro mês disponível até o mês atual
  const allAvailableMonths = useMemo(() => {
    const list: string[] = [];
    const [minY, minM] = minMonth.split('-').map(Number);
    const [maxY, maxM] = maxMonth.split('-').map(Number);
    let y = minY;
    let m = minM;
    while (y < maxY || (y === maxY && m <= maxM)) {
      list.push(`${y}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    return list;
  }, [minMonth, maxMonth]);

  // Período padrão ao abrir: os 6 meses que terminam no mês escolhido no painel principal
  const targetIdx = allAvailableMonths.indexOf(targetMonth);
  const safeEndIdx = targetIdx !== -1 ? targetIdx : allAvailableMonths.length - 1;
  const defaultStartMonth =
    allAvailableMonths[Math.max(0, safeEndIdx - 5)] || allAvailableMonths[0];
  const defaultEndMonth = allAvailableMonths[safeEndIdx] || targetMonth;

  const [internalPeriod, setInternalPeriod] = useState<{ from: string; to: string }>({
    from: defaultStartMonth,
    to: defaultEndMonth,
  });

  const activeFrom = drawerPeriod?.from || internalPeriod.from;
  const activeTo = drawerPeriod?.to || internalPeriod.to;

  // Se "De" ficar depois de "Até", inverta os dois automaticamente.
  const effectiveFrom = activeFrom <= activeTo ? activeFrom : activeTo;
  const effectiveTo = activeFrom <= activeTo ? activeTo : activeFrom;

  const updatePeriod = (from: string, to: string) => {
    const validFrom = from <= to ? from : to;
    const validTo = from <= to ? to : from;
    if (onPeriodChange) {
      onPeriodChange(validFrom, validTo);
    }
    setInternalPeriod({ from: validFrom, to: validTo });
  };

  const handleFromChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newFrom = e.target.value;
    if (newFrom > effectiveTo) {
      updatePeriod(effectiveTo, newFrom);
    } else {
      updatePeriod(newFrom, effectiveTo);
    }
  };

  const handleToChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newTo = e.target.value;
    if (newTo < effectiveFrom) {
      updatePeriod(newTo, effectiveFrom);
    } else {
      updatePeriod(effectiveFrom, newTo);
    }
  };

  // Quatro atalhos rápidos requisitados
  const handle3Months = () => {
    const endIdx = allAvailableMonths.indexOf(effectiveTo);
    const safeIdx = endIdx !== -1 ? endIdx : allAvailableMonths.length - 1;
    const newFrom = allAvailableMonths[Math.max(0, safeIdx - 2)];
    updatePeriod(newFrom, effectiveTo);
  };

  const handle6Months = () => {
    const endIdx = allAvailableMonths.indexOf(effectiveTo);
    const safeIdx = endIdx !== -1 ? endIdx : allAvailableMonths.length - 1;
    const newFrom = allAvailableMonths[Math.max(0, safeIdx - 5)];
    updatePeriod(newFrom, effectiveTo);
  };

  const handle12Months = () => {
    const endIdx = allAvailableMonths.indexOf(effectiveTo);
    const safeIdx = endIdx !== -1 ? endIdx : allAvailableMonths.length - 1;
    const newFrom = allAvailableMonths[Math.max(0, safeIdx - 11)];
    updatePeriod(newFrom, effectiveTo);
  };

  const handleAll = () => {
    updatePeriod(
      allAvailableMonths[0],
      allAvailableMonths[allAvailableMonths.length - 1]
    );
  };

  // Série mensal calculada para o intervalo
  const monthlyHistoricalSeries = computeMonthlyHistoricalSeries(
    config,
    effectiveFrom,
    effectiveTo,
    tabRows,
    tabNormalizedHeaders,
    new Date(),
    historicoData
  );

  const validMonthlyRealizado = monthlyHistoricalSeries
    .map((s) => s.value)
    .filter((v): v is number => v !== null && v !== undefined);
  const validMonthlyMeta = hasMeta
    ? monthlyHistoricalSeries
        .map((s) => s.meta)
        .filter((v): v is number => v !== null && v !== undefined)
    : [];
  const maxMonthlyVal = Math.max(...validMonthlyRealizado, ...validMonthlyMeta, 0);
  const yDomainMonthlyMax =
    maxMonthlyVal > 0
      ? config.format === 'percent'
        ? maxMonthlyVal * 1.15
        : Math.ceil(maxMonthlyVal * 1.08)
      : 1;

  // Verificação de atalhos ativos
  const currentEndIdx = allAvailableMonths.indexOf(effectiveTo);
  const isAllActive =
    effectiveFrom === allAvailableMonths[0] &&
    effectiveTo === allAvailableMonths[allAvailableMonths.length - 1];
  const is3MonthsActive =
    !isAllActive &&
    currentEndIdx !== -1 &&
    effectiveFrom === allAvailableMonths[Math.max(0, currentEndIdx - 2)];
  const is6MonthsActive =
    !isAllActive &&
    currentEndIdx !== -1 &&
    effectiveFrom === allAvailableMonths[Math.max(0, currentEndIdx - 5)];
  const is12MonthsActive =
    !isAllActive &&
    currentEndIdx !== -1 &&
    effectiveFrom === allAvailableMonths[Math.max(0, currentEndIdx - 11)];

  // Renderizador personalizado de tick do eixo X com rotação suave e proteção de sobreposição
  const renderCustomXAxisTick = (props: any) => {
    const { x, y, payload } = props;
    if (!payload) return null;
    const total = monthlyHistoricalSeries.length;
    const index =
      payload.index !== undefined
        ? payload.index
        : monthlyHistoricalSeries.findIndex((s) => s.monthLabel === payload.value);

    if (!shouldShowTick(index, total)) {
      return null;
    }

    const isRotated = total > 6;

    return (
      <g transform={`translate(${x},${y})`}>
        <text
          x={0}
          y={0}
          dy={isRotated ? 14 : 10}
          textAnchor={isRotated ? 'end' : 'middle'}
          fill="#94A3B8"
          fontSize={10}
          fontWeight={600}
          transform={isRotated ? 'rotate(-35)' : undefined}
        >
          {payload.value}
        </text>
      </g>
    );
  };

  // Raw row summary stats
  const validNumbers = rawRows
    .map((r) => r.parsedNumeric)
    .filter((n): n is number => n !== null);

  const rawSum = validNumbers.length > 0 ? validNumbers.reduce((a, b) => a + b, 0) : null;
  const rawAvg = validNumbers.length > 0 ? rawSum! / validNumbers.length : null;
  const rawLast = validNumbers.length > 0 ? validNumbers[validNumbers.length - 1] : null;

  const cleanMeta = meta ? formatMeta(meta.value, config.format) : null;

  // Comparações de investimento com o mesmo período do mês anterior
  const investmentComparisons = useMemo(() => {
    if (config.type !== 'investment' || !cardResult.investmentData) return null;
    const inv = cardResult.investmentData;
    if (inv.totalComparison || inv.cacComparison || inv.pdComparison || inv.ppComparison || inv.grupoPdComparison) {
      return {
        total: inv.totalComparison || cardResult.comparisonVsPrevMonth,
        cac: inv.cacComparison,
        pd: inv.pdComparison,
        pp: inv.ppComparison,
        grupoPd: inv.grupoPdComparison,
      };
    }

    // Fallback dinâmico se chamado sem computeDashboardMonth prévio
    const [tYear, tMonth] = targetMonth.split('-').map(Number);
    const prevDate = new Date(tYear, tMonth - 2, 1);
    const prevMonthStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const prevName = MONTH_NAMES_SHORT[prevDate.getMonth()];
    const todayStr = getTodaySaoPaulo(new Date());
    const isCurMonth = targetMonth === todayStr.slice(0, 7);
    const curDay = Number(todayStr.slice(8, 10));

    const prevRows = (tabRows[config.tab] || []).filter(
      (r) => (isCurMonth ? r.day <= curDay : true)
    );
    const prevRes = computeSingleCard(config, prevMonthStr, prevRows, tabNormalizedHeaders[config.tab] || []);
    const prevInv = prevRes.investmentData;
    const compLabel = isCurMonth ? (curDay === 1 ? `1 ${prevName}` : `1–${curDay} ${prevName}`) : prevName;

    const calcComp = (c: number | null, p: number | null) => {
      if (c === null || p === null) return undefined;
      if (p !== 0) {
        const diffPct = ((c - p) / Math.abs(p)) * 100;
        const sign = diffPct > 0 ? '+' : diffPct < 0 ? '−' : '';
        const absPct = Math.abs(Math.round(diffPct));
        return `${sign}${absPct}% vs ${compLabel}`;
      } else {
        const diff = c - p;
        const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
        return `${sign}${formatPtBr(Math.abs(diff), 'currency')} vs ${compLabel}`;
      }
    };

    return {
      total: cardResult.comparisonVsPrevMonth || calcComp(inv.investimentoTotal, prevInv?.investimentoTotal ?? null),
      cac: calcComp(inv.cacValue, prevInv?.cacValue ?? null),
      pd: calcComp(inv.pdValue, prevInv?.pdValue ?? null),
      pp: calcComp(inv.ppValue, prevInv?.ppValue ?? null),
      grupoPd: calcComp(inv.grupoPdValue, prevInv?.grupoPdValue ?? null),
    };
  }, [config, cardResult, targetMonth, tabRows, tabNormalizedHeaders]);

  // Travar o scroll da página atrás do painel enquanto estiver aberto e fechar com Escape
  React.useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const drawerElement = (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end font-['Montserrat',sans-serif]">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over panel: largura min(760px, 92vw) e container com position: fixed; top: 0; right: 0; height: 100dvh; display: flex; flex-direction: column */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          bottom: 0,
          right: 0,
          width: 'min(760px, 92vw)',
          maxWidth: 'min(760px, 92vw)',
          display: 'flex',
          flexDirection: 'column',
        }}
        className="bg-white shadow-2xl z-10 overflow-hidden"
      >
        {/* Cabeçalho fixo no topo do painel */}
        <div className="shrink-0 bg-white border-b border-gray-100 p-6 flex items-start justify-between z-20">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                Card #{config.id}
              </span>
              {onNavigateCard && (
                <div className="flex items-center bg-gray-100 rounded-lg p-0.5 border border-gray-200">
                  <button
                    onClick={() => onNavigateCard(config.id > 1 ? config.id - 1 : 17)}
                    className="p-1 text-gray-500 hover:text-gray-900 hover:bg-white rounded-md transition-colors cursor-pointer"
                    title="Card anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onNavigateCard(config.id < 17 ? config.id + 1 : 1)}
                    className="p-1 text-gray-500 hover:text-gray-900 hover:bg-white rounded-md transition-colors cursor-pointer"
                    title="Próximo card"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {config.area}
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100/70 text-blue-900 border border-blue-200">
                {cardResult.groupLabel}
              </span>
            </div>
            {/* Título do card: 28px */}
            <h2 className="text-[28px] font-bold text-gray-900 mt-1 leading-tight">{config.title}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              {/* Número do cabeçalho: 22px */}
              <span className="text-[14px] text-gray-600">
                {formatMonthName(targetMonth)} · Realizado consolidado:{' '}
                <strong className="text-gray-950 text-[22px] font-bold leading-none inline-block ml-1">
                  {formattedValue}
                </strong>
              </span>
              {cardResult.comparisonVsPrevMonth && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-100">
                  {cardResult.comparisonVsPrevMonth}
                </span>
              )}
            </div>

            {cardResult.selectedRowDetail && (
              <div className="mt-2.5 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-900 text-[11px]">
                    Linha #{cardResult.selectedRowDetail.rowIndex}
                  </span>
                  <span className="text-amber-900 font-medium">
                    {cardResult.selectedRowDetail.isAnterior
                      ? `Último registro anterior (${cardResult.selectedRowDetail.dateFormatted})`
                      : `Linha da planilha utilizada no fechamento (${cardResult.selectedRowDetail.dateFormatted})`}
                  </span>
                </div>
                <span className="text-amber-950 font-bold font-mono">
                  {cardResult.formattedValue}
                </span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
            title="Fechar painel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Área de conteúdo: flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain */}
        <div
          data-testid="kpi-drawer-body"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
          }}
          className="p-6 space-y-8 min-w-0 max-w-full overflow-x-hidden"
        >
          {/* ========================================================= */}
          {/* BLOCO DE RESUMO DO INVESTIMENTO (Apenas Card 17) */}
          {/* ========================================================= */}
          {config.type === 'investment' && cardResult.investmentData && (
            <div className="bg-gray-50/70 border border-gray-200 rounded-xl p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-200">
                {/* Título da seção: 14px em caixa alta */}
                <span className="text-[14px] font-bold uppercase tracking-wider text-gray-700">
                  Resumo do mês · {formatMonthName(targetMonth)}
                </span>
                <span className="text-[13px] font-semibold px-2.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-100">
                  Acumulado do mês
                </span>
              </div>

              {/* Quatro blocos principais: Investimento total, Valor investido de CAC, PD, PP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Investimento total */}
                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs flex flex-col justify-between min-w-0">
                  <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                    <span className="text-[13px] font-bold text-gray-600 block">
                      Investimento total
                    </span>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 whitespace-nowrap">
                      100% do total
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap mt-auto">
                    {/* Valor do resumo: 22px */}
                    <span className="text-[22px] font-bold text-[#0E3F8F] leading-none whitespace-nowrap">
                      {cardResult.investmentData.investimentoTotal !== null
                        ? formatPtBr(cardResult.investmentData.investimentoTotal, 'currency')
                        : cardResult.investmentData.totalFormatted}
                    </span>
                    {investmentComparisons?.total && (
                      <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-100 whitespace-nowrap">
                        {investmentComparisons.total}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. Valor investido de CAC */}
                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs flex flex-col justify-between min-w-0">
                  <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                    <span className="text-[13px] font-bold text-gray-600 block">
                      Valor investido de CAC
                    </span>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 whitespace-nowrap">
                      {cardResult.investmentData.cacSharePercentFormatted}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap mt-auto">
                    {/* Valor do resumo: 22px */}
                    <span className="text-[22px] font-bold text-gray-900 leading-none whitespace-nowrap">
                      {cardResult.investmentData.cacFormatted}
                    </span>
                    {investmentComparisons?.cac && (
                      <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-100 whitespace-nowrap">
                        {investmentComparisons.cac}
                      </span>
                    )}
                  </div>
                </div>

                {/* 3. PD */}
                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs flex flex-col justify-between min-w-0">
                  <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                    <span className="text-[13px] font-bold text-gray-600 block">
                      PD
                    </span>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 whitespace-nowrap">
                      {cardResult.investmentData.pdSharePercentFormatted} do total
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap mt-auto">
                    {/* Valor do resumo: 22px */}
                    <span className="text-[22px] font-bold text-gray-900 leading-none whitespace-nowrap">
                      {cardResult.investmentData.pdFormatted}
                    </span>
                    {investmentComparisons?.pd && (
                      <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-100 whitespace-nowrap">
                        {investmentComparisons.pd}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 pt-2 border-t border-gray-100 text-[11px] font-medium text-gray-500 leading-tight">
                    com captura (CAC): <strong className="text-gray-800 font-semibold">{cardResult.investmentData.pdComCapturaFormatted}</strong> · sem captura: <strong className="text-gray-800 font-semibold">{cardResult.investmentData.pdSemCapturaFormatted}</strong>
                  </div>
                </div>

                {/* 4. PP */}
                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-2xs flex flex-col justify-between min-w-0">
                  <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                    <span className="text-[13px] font-bold text-gray-600 block">
                      PP
                    </span>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 whitespace-nowrap">
                      {cardResult.investmentData.ppSharePercentFormatted} do total
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap mt-auto">
                    {/* Valor do resumo: 22px */}
                    <span className="text-[22px] font-bold text-gray-900 leading-none whitespace-nowrap">
                      {cardResult.investmentData.ppFormatted}
                    </span>
                    {investmentComparisons?.pp && (
                      <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-100 whitespace-nowrap">
                        {investmentComparisons.pp}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 pt-2 border-t border-gray-100 text-[11px] font-medium text-gray-500 leading-tight">
                    com captura (CAC): <strong className="text-gray-800 font-semibold">{cardResult.investmentData.ppComCapturaFormatted}</strong> · sem captura: <strong className="text-gray-800 font-semibold">{cardResult.investmentData.ppSemCapturaFormatted}</strong>
                  </div>
                </div>
              </div>

              {/* Grupo PD numa linha inteira abaixo, separado por linha divisória com o selo não entra no total */}
              <div className="mt-3 pt-3 border-t border-gray-200 bg-white p-4 rounded-lg border border-gray-200 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <span className="text-[13px] font-bold text-gray-700">Grupo PD</span>
                  <span className="text-[12px] font-medium text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    não entra no total
                  </span>
                </div>
                <div className="flex items-baseline gap-2 flex-wrap">
                  {/* Valor do resumo: 22px */}
                  <span className="text-[22px] font-bold text-gray-900 leading-none whitespace-nowrap">
                    {cardResult.investmentData.grupoPdValue !== null
                      ? formatPtBr(cardResult.investmentData.grupoPdValue, 'currency')
                      : (cardResult.investmentData.grupoPdFormatted !== '—'
                        ? cardResult.investmentData.grupoPdFormatted
                        : 'R$ 0,00')}
                  </span>
                  {investmentComparisons?.grupoPd && (
                    <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-100 whitespace-nowrap">
                      {investmentComparisons.grupoPd}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SEÇÃO 1: Gráfico 1 — Evolução do Mês */}
          {/* ========================================================= */}
          <div className="bg-gray-50/70 border border-gray-100 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                {/* Título da seção: 14px em caixa alta */}
                <h3 className="text-[14px] font-bold text-gray-800 uppercase tracking-wider">
                  {config.type === 'investment'
                    ? '1. Acumulado diário vs orçamento pro-rata'
                    : config.type === 'progress'
                    ? '1. Acumulado diário vs meta pro-rata'
                    : '1. Série diária vs meta'}
                </h3>
              </div>
              <span className="text-[13px] font-semibold text-gray-500">
                {formatMonthName(targetMonth)}
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailySeries} margin={{ top: 10, right: 15, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  {/* Eixo X mostrando do dia 1 ao último dia do mês sem cortar */}
                  <XAxis
                    dataKey="dayLabel"
                    stroke="#94A3B8"
                    fontSize={13}
                    tickLine={false}
                    interval="preserveStartEnd"
                    padding={{ left: 8, right: 8 }}
                  />
                  {/* Eixo Y com valores compactos numa linha só: "R$ 100 mil", "R$ 50 mil", "1,2 mil" */}
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={13}
                    domain={[0, yDomainDailyMax]}
                    tickLine={false}
                    width={68}
                    tickFormatter={(v) => formatCompactYAxis(v, config.format)}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const metaEntry = payload.find(
                        (p: any) => p.dataKey === 'metaProRata' || p.dataKey === 'metaConstant'
                      );
                      const realizadoEntry = payload.find((p: any) => p.dataKey === 'realizado');
                      const hasRealizado =
                        realizadoEntry &&
                        realizadoEntry.value !== null &&
                        realizadoEntry.value !== undefined;
                      const hasMetaValue =
                        hasMeta &&
                        metaEntry &&
                        metaEntry.value !== null &&
                        metaEntry.value !== undefined;

                      if (!hasRealizado && !hasMetaValue) return null;

                      return (
                        <div className="bg-white p-3 rounded-xl shadow-lg border border-gray-200 text-xs font-medium space-y-1.5 z-30">
                          <div className="font-bold text-gray-900 border-b border-gray-100 pb-1 mb-1">
                            Dia {label}
                          </div>
                          {hasMetaValue && (
                            <div className="flex items-center gap-1.5 text-[#D97706]">
                              <span className="w-2.5 h-0.5 border-t-2 border-dashed border-[#F59E0B] inline-block" />
                              <span>{dailyMetaLabel}:</span>
                              <span className="font-bold">
                                {formatDrawerValue(Number(metaEntry.value), config.format)}
                              </span>
                            </div>
                          )}
                          {hasRealizado && (
                            <div className="flex items-center gap-1.5 text-[#1F5FAD]">
                              <span className="w-2 h-2 rounded-full inline-block bg-[#1F5FAD]" />
                              <span>Realizado:</span>
                              <span className="font-bold">
                                {formatDrawerValue(Number(realizadoEntry.value), config.format)}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  {/* Linha Realizado */}
                  <Line
                    type="monotone"
                    dataKey="realizado"
                    name="Realizado"
                    stroke="#1F5FAD"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: '#1F5FAD' }}
                    activeDot={{ r: 5, fill: '#1F5FAD' }}
                    connectNulls={false}
                  />
                  {/* Linha Meta (apenas se houver meta) */}
                  {hasMeta && (
                    <Line
                      type="monotone"
                      dataKey={config.type === 'rate' ? 'metaConstant' : 'metaProRata'}
                      name={dailyMetaLabel}
                      stroke="#F59E0B"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={false}
                      activeDot={{ r: 4, fill: '#F59E0B' }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Legenda do Gráfico 1: 13-14px */}
            <div className="flex items-center justify-center gap-6 mt-3 text-[13px] font-bold text-gray-700">
              <div className="flex items-center gap-1.5 text-[#1F5FAD]">
                <span className="w-3.5 h-1 bg-[#1F5FAD] rounded-full inline-block" /> Realizado
              </div>
              {hasMeta && (
                <div className="flex items-center gap-1.5 text-[#D97706]">
                  <span className="w-3.5 h-0.5 border-t-2 border-dashed border-[#F59E0B] inline-block" />{' '}
                  {dailyMetaLabel}
                </div>
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* SEÇÃO 2: Gráfico 2 — Histórico Mensal com Seletores De/Até */}
          {/* ========================================================= */}
          <div className="bg-gray-50/70 border border-gray-100 rounded-xl p-5">
            {/* Cabeçalho do Histórico Mensal com Seletores e Atalhos */}
            <div className="flex flex-col gap-3 mb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-[14px] font-bold text-gray-800 uppercase tracking-wider">
                    2. Histórico Mensal
                  </h3>
                </div>
                <span className="text-[13px] text-gray-500 font-semibold">
                  {hasMeta
                    ? isInvestment
                      ? 'Com orçamento mensal'
                      : 'Com meta mensal'
                    : 'Sem meta'}
                </span>
              </div>

              {/* Barra de Filtros: Seletores De / Até + Quatro Atalhos */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-gray-200/60">
                {/* Seletores De e Até */}
                <div className="flex items-center gap-1.5 text-xs text-gray-700 bg-white px-2.5 py-1 rounded-lg border border-gray-200 shadow-2xs">
                  <span className="font-bold text-gray-500">De:</span>
                  <select
                    value={effectiveFrom}
                    onChange={handleFromChange}
                    className="bg-transparent font-bold text-gray-900 focus:outline-hidden cursor-pointer"
                  >
                    {allAvailableMonths.map((m) => (
                      <option key={m} value={m}>
                        {formatMonthName(m)}
                      </option>
                    ))}
                  </select>
                  <span className="font-bold text-gray-400 mx-0.5">·</span>
                  <span className="font-bold text-gray-500">Até:</span>
                  <select
                    value={effectiveTo}
                    onChange={handleToChange}
                    className="bg-transparent font-bold text-gray-900 focus:outline-hidden cursor-pointer"
                  >
                    {allAvailableMonths.map((m) => (
                      <option key={m} value={m}>
                        {formatMonthName(m)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quatro Atalhos Rápidos */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={handle3Months}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      is3MonthsActive
                        ? 'bg-[#1F5FAD] text-white shadow-2xs'
                        : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                    }`}
                  >
                    Últimos 3 meses
                  </button>
                  <button
                    onClick={handle6Months}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      is6MonthsActive
                        ? 'bg-[#1F5FAD] text-white shadow-2xs'
                        : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                    }`}
                  >
                    Últimos 6 meses
                  </button>
                  <button
                    onClick={handle12Months}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      is12MonthsActive
                        ? 'bg-[#1F5FAD] text-white shadow-2xs'
                        : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                    }`}
                  >
                    Últimos 12 meses
                  </button>
                  <button
                    onClick={handleAll}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      isAllActive
                        ? 'bg-[#1F5FAD] text-white shadow-2xs'
                        : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                    }`}
                  >
                    Tudo
                  </button>
                </div>
              </div>
            </div>

            {/* Gráfico de Barras Mensais */}
            <div className={`${monthlyHistoricalSeries.length > 6 ? 'h-64' : 'h-56'} w-full`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyHistoricalSeries}
                  margin={{
                    top: 10,
                    right: 15,
                    left: 10,
                    bottom: monthlyHistoricalSeries.length > 6 ? 28 : 0,
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="monthLabel"
                    tickLine={false}
                    interval={0}
                    height={monthlyHistoricalSeries.length > 6 ? 50 : 28}
                    tick={renderCustomXAxisTick}
                  />
                  {/* Eixo Y com valores compactos numa linha só: "R$ 100 mil", "R$ 50 mil", "1,2 mil" */}
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={13}
                    domain={[0, yDomainMonthlyMax]}
                    tickLine={false}
                    width={68}
                    tickFormatter={(v) => formatCompactYAxis(v, config.format)}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const realizadoEntry = payload.find((p: any) => p.dataKey === 'value');
                      const metaEntry = payload.find((p: any) => p.dataKey === 'meta');
                      const hasRealizado =
                        realizadoEntry &&
                        realizadoEntry.value !== null &&
                        realizadoEntry.value !== undefined;
                      const hasMetaValue =
                        hasMeta &&
                        metaEntry &&
                        metaEntry.value !== null &&
                        metaEntry.value !== undefined;

                      if (!hasRealizado && !hasMetaValue) return null;

                      return (
                        <div className="bg-white p-3 rounded-xl shadow-lg border border-gray-200 text-xs font-medium space-y-1.5 z-30">
                          <div className="font-bold text-gray-900 border-b border-gray-100 pb-1 mb-1">
                            {label}
                          </div>
                          {hasRealizado && (
                            <div className="flex items-center gap-1.5 text-[#1F5FAD]">
                              <span className="w-2.5 h-2.5 rounded-xs inline-block bg-[#1F5FAD]" />
                              <span>Realizado:</span>
                              <span className="font-bold">
                                {formatDrawerValue(Number(realizadoEntry.value), config.format)}
                              </span>
                            </div>
                          )}
                          {hasMetaValue && (
                            <div className="flex items-center gap-1.5 text-slate-600">
                              <span className="w-2.5 h-2.5 rounded-xs inline-block bg-[#94A3B8]" />
                              <span>{metaLabel}:</span>
                              <span className="font-bold">
                                {formatDrawerValue(Number(metaEntry.value), config.format)}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  {/* Barra Realizado */}
                  <Bar
                    dataKey="value"
                    name="Realizado"
                    fill="#1F5FAD"
                    radius={[4, 4, 0, 0]}
                  />
                  {/* Barra Meta (somente se o card possui meta) */}
                  {hasMeta && (
                    <Bar
                      dataKey="meta"
                      name={metaLabel}
                      fill="#94A3B8"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Legenda do Gráfico 2: 13-14px */}
            <div className="flex items-center justify-center gap-6 mt-3 text-[13px] font-bold text-gray-700">
              <div className="flex items-center gap-1.5 text-[#1F5FAD]">
                <span className="w-3.5 h-3 bg-[#1F5FAD] rounded-xs inline-block" /> Realizado
              </div>
              {hasMeta && (
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3.5 h-3 bg-[#94A3B8] rounded-xs inline-block" />{' '}
                  {metaLabel}
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Data Origin & Calculation Formula */}
          <div className="bg-blue-50/40 border border-blue-100 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Database className="w-4 h-4 text-blue-700" />
              <h3 className="text-[14px] font-bold text-blue-900 uppercase tracking-wider">
                3. Origem do Dado & Regra de Cálculo
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-white p-3 rounded-lg border border-blue-100/80 shadow-2xs">
                <span className="font-semibold text-gray-700 block mb-1">Aba antiga na planilha:</span>
                <code className="text-blue-800 bg-blue-50 px-2 py-0.5 rounded font-mono font-bold">
                  {config.tab}
                </code>
              </div>

              <div className="bg-white p-3 rounded-lg border border-blue-100/80 shadow-2xs">
                <span className="font-semibold text-gray-700 block mb-1">Coluna(s) mapeada(s):</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {config.columns.map((col, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded text-gray-800 font-mono text-[11px]"
                    >
                      {col.header}
                      {col.role && <span className="text-gray-400">({col.role})</span>}
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-white p-3 rounded-lg border border-blue-100/80 shadow-2xs">
                <span className="font-semibold text-gray-700 block mb-1">Grupo de cálculo:</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-100/70 text-blue-900 font-bold text-xs uppercase tracking-wider">
                  {cardResult.groupLabel}
                </span>
              </div>

              <div className="bg-white p-3 rounded-lg border border-blue-100/80 shadow-2xs">
                <span className="font-semibold text-gray-700 block mb-1">Regra de cálculo:</span>
                <p className="text-gray-800 font-medium leading-relaxed">
                  {config.calculationRule}
                </p>
              </div>

              {meta && (
                <div className="bg-white p-3 rounded-lg border border-blue-100/80 shadow-2xs flex items-center justify-between">
                  <span className="font-semibold text-gray-700">Meta vigente no mês:</span>
                  <span className="font-bold text-gray-900">
                    {cleanMeta} (desde {meta.validFrom},{' '}
                    {meta.direction === 'higher' ? 'maior é melhor' : 'menor é melhor'})
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Raw Records Table for Month / Accumulated */}
          {config.type === 'investment' && cardResult.investmentData ? (
            <div className="space-y-6">
              {/* Tabela de Lançamentos do Investimento Total (PD e PP) */}
              <div className="bg-gray-50/70 border border-gray-100 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <TableIcon className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-[14px] font-bold text-gray-800 uppercase tracking-wider">
                      4. Lançamentos de Investimento (PD e PP) ({cardResult.investmentData.investmentRows.length} linhas)
                    </h3>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-200">
                    Entram no total
                  </span>
                </div>

                {cardResult.investmentData.investmentRows.length === 0 ? (
                  <div className="text-center py-6 text-sm text-gray-400 italic">
                    Nenhum lançamento válido de PD ou PP em {formatMonthName(targetMonth)}.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-gray-200 rounded-lg bg-white shadow-2xs">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-gray-100 text-gray-600 font-semibold border-b border-gray-200">
                        <tr>
                          <th className="py-2.5 px-3">Linha</th>
                          <th className="py-2.5 px-3">Data</th>
                          <th className="py-2.5 px-3 text-right">PD (com captura / CAC)</th>
                          <th className="py-2.5 px-3 text-right">PD (sem captura)</th>
                          <th className="py-2.5 px-3 text-right">PP (com captura / CAC)</th>
                          <th className="py-2.5 px-3 text-right">PP (sem captura)</th>
                          <th className="py-2.5 px-3 text-right">Total Linha</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {cardResult.investmentData.investmentRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="py-2 px-3 font-mono text-gray-500">#{row.rowIndex}</td>
                            <td className="py-2 px-3 font-medium text-gray-700">{row.dateStr}</td>
                            <td className="py-2 px-3 text-right font-mono font-medium text-[#0F172A]">
                              {row.pdComCapturaValue !== null && row.pdComCapturaValue !== undefined
                                ? formatPtBr(row.pdComCapturaValue, 'currency')
                                : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-medium text-gray-700">
                              {row.pdSemCapturaValue !== null && row.pdSemCapturaValue !== undefined
                                ? formatPtBr(row.pdSemCapturaValue, 'currency')
                                : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-medium text-[#0F172A]">
                              {row.ppComCapturaValue !== null && row.ppComCapturaValue !== undefined
                                ? formatPtBr(row.ppComCapturaValue, 'currency')
                                : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-medium text-gray-700">
                              {row.ppSemCapturaValue !== null && row.ppSemCapturaValue !== undefined
                                ? formatPtBr(row.ppSemCapturaValue, 'currency')
                                : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#0E3F8F]">
                              {row.totalValue !== null ? formatPtBr(row.totalValue, 'currency') : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50/90 font-semibold text-gray-800 border-t border-gray-200">
                        <tr>
                          <td colSpan={2} className="py-2.5 px-3 text-gray-600">
                            Totais do mês:
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-gray-900">
                            {cardResult.investmentData.pdComCapturaFormatted}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-gray-700">
                            {cardResult.investmentData.pdSemCapturaFormatted}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-gray-900">
                            {cardResult.investmentData.ppComCapturaFormatted}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-gray-700">
                            {cardResult.investmentData.ppSemCapturaFormatted}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-[#0E3F8F]">
                            Total: {cardResult.investmentData.totalFormatted}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>

              {/* Tabela de Lançamentos do Grupo PD — Marcada como fora do total */}
              <div className="bg-amber-50/40 border border-amber-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <TableIcon className="w-4 h-4 text-amber-600" />
                    <h3 className="text-[14px] font-bold text-amber-950 uppercase tracking-wider">
                      Lançamentos do Grupo PD ({cardResult.investmentData.grupoPdRows.length} linhas)
                    </h3>
                  </div>
                  <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 uppercase tracking-wider">
                    fora do total
                  </span>
                </div>
                <p className="text-xs text-amber-800 mb-3">
                  Métrica independente da aba Performance — os valores abaixo não entram no cálculo do Investimento Total do mês.
                </p>

                {cardResult.investmentData.grupoPdRows.length === 0 ? (
                  <div className="text-center py-6 text-sm text-gray-400 italic">
                    Nenhum lançamento válido de Grupo PD em {formatMonthName(targetMonth)}.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-amber-200 rounded-lg bg-white shadow-2xs">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-amber-100/70 text-amber-900 font-semibold border-b border-amber-200">
                        <tr>
                          <th className="py-2.5 px-3">Linha</th>
                          <th className="py-2.5 px-3">Data</th>
                          <th className="py-2.5 px-3 text-right">Valor Grupo PD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {cardResult.investmentData.grupoPdRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-amber-50/50">
                            <td className="py-2 px-3 font-mono text-gray-500">#{row.rowIndex}</td>
                            <td className="py-2 px-3 font-medium text-gray-700">{row.dateStr}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#2A9D8F]">
                              {row.grupoPdValue !== null ? formatPtBr(row.grupoPdValue, 'currency') : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-amber-50/90 font-semibold text-amber-950 border-t border-amber-200">
                        <tr>
                          <td colSpan={2} className="py-2.5 px-3">
                            Total Grupo PD acumulado:
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-[#2A9D8F]">
                            {cardResult.investmentData.grupoPdFormatted}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-gray-50/70 border border-gray-100 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TableIcon className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-[14px] font-bold text-gray-800 uppercase tracking-wider">
                    {cardResult.group === 'acumulado_total'
                      ? `4. Lançamentos que Entraram na Soma (${rawRows.length} linhas)`
                      : `4. Lançamentos Considerados no Mês (${rawRows.length} linhas)`}
                  </h3>
                </div>
                <span className="text-xs text-gray-500">Para conferência humana</span>
              </div>

              {cardResult.selectedRowDetail?.isAnterior && (
                <div className="mb-3 px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold px-2 py-0.5 bg-amber-200 rounded text-amber-900">
                      Linha #{cardResult.selectedRowDetail.rowIndex}
                    </span>
                    <span>
                      Mês sem lançamentos. Valor obtido do último registro anterior em{' '}
                      <strong>{cardResult.selectedRowDetail.dateFormatted}</strong>:
                    </span>
                  </div>
                  <strong className="font-mono text-sm">{cardResult.formattedValue}</strong>
                </div>
              )}

              {rawRows.length === 0 ? (
                <div className="text-center py-6 text-sm text-gray-400 italic">
                  {cardResult.group === 'acumulado_total'
                    ? `Nenhum lançamento válido registrado até o fim de ${formatMonthName(targetMonth)}.`
                    : `Nenhum lançamento válido registrado nesta aba para ${formatMonthName(targetMonth)}.`}
                </div>
              ) : (
                <div className="overflow-x-auto border border-gray-200 rounded-lg bg-white shadow-2xs">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-gray-100 text-gray-600 font-semibold border-b border-gray-200">
                      <tr>
                        <th className="py-2.5 px-3">Linha</th>
                        <th className="py-2.5 px-3">Data</th>
                        <th className="py-2.5 px-3">Valor Bruto</th>
                        <th className="py-2.5 px-3 text-right">Interpretado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {rawRows.map((row, idx) => {
                        const rawEntries = Object.entries(row.rawValues);
                        const isUsedRow =
                          row.isSelectedLastRow ||
                          (!cardResult.selectedRowDetail?.isAnterior &&
                            row.rowIndex === cardResult.selectedRowDetail?.rowIndex);
                        return (
                          <tr
                            key={idx}
                            className={
                              isUsedRow
                                ? 'bg-amber-100/70 font-semibold border-l-4 border-l-amber-500'
                                : 'hover:bg-gray-50'
                            }
                          >
                            <td className="py-2 px-3 font-mono">
                              <span className={isUsedRow ? 'text-amber-950 font-bold' : 'text-gray-400'}>
                                #{row.rowIndex}
                              </span>
                              {isUsedRow && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] uppercase font-bold tracking-wider">
                                  Linha usada
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-medium text-gray-700">{row.dateStr}</td>
                            <td className="py-2 px-3 text-gray-600">
                              {rawEntries.map(([k, v]) => (
                                <div key={k} className="truncate max-w-[200px]">
                                  {String(v ?? '')}
                                </div>
                              ))}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-medium text-gray-900">
                              {row.parsedNumeric !== null
                                ? formatPtBr(row.parsedNumeric, config.format)
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    {/* Summary Footer */}
                    <tfoot className="bg-gray-50/90 font-semibold text-gray-800 border-t border-gray-200">
                      <tr>
                        <td colSpan={2} className="py-2.5 px-3 text-gray-600">
                          Totais para conferência:
                        </td>
                        <td colSpan={2} className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-4 text-xs font-mono">
                            <span>Soma: {formatPtBr(rawSum, config.format)}</span>
                            <span>Média: {formatPtBr(rawAvg, config.format)}</span>
                            <span className="text-blue-700 font-bold">
                              Último: {formatPtBr(rawLast, config.format)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Section 5: Linhas Ignoradas daquela coluna no mês (Auditoria de Conferência) */}
          <div className="bg-amber-50/40 border border-amber-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h3 className="text-[14px] font-bold text-amber-900 uppercase tracking-wider">
                  5. Linhas Ignoradas ou Sem Lançamento ({ignoredRows.length})
                </h3>
              </div>
              <span className="text-xs text-amber-800 font-medium">Auditoria de divergência</span>
            </div>

            {ignoredRows.length === 0 ? (
              <div className="text-xs text-emerald-800 bg-emerald-50/70 p-3 rounded-lg border border-emerald-100 flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Nenhuma linha com data deste mês foi ignorada para esta coluna.
              </div>
            ) : (
              <div className="overflow-x-auto border border-amber-200/80 rounded-lg bg-white shadow-2xs">
                <table className="w-full text-xs text-left">
                  <thead className="bg-amber-100/70 text-amber-950 font-semibold border-b border-amber-200">
                    <tr>
                      <th className="py-2 px-3">Linha</th>
                      <th className="py-2 px-3">Data</th>
                      <th className="py-2 px-3">Motivo / Causa</th>
                      <th className="py-2 px-3 text-right">Conteúdo Bruto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-100">
                    {ignoredRows.map((ig, idx) => (
                      <tr key={idx} className="hover:bg-amber-50/30">
                        <td className="py-2 px-3 text-gray-500 font-mono">#{ig.rowIndex}</td>
                        <td className="py-2 px-3 font-medium text-gray-700">{ig.dateStr || '—'}</td>
                        <td className="py-2 px-3 text-amber-900 font-medium">{ig.reason}</td>
                        <td className="py-2 px-3 text-right font-mono text-gray-600">
                          {typeof ig.rawValue === 'object' && ig.rawValue !== null
                            ? JSON.stringify(ig.rawValue)
                            : String(ig.rawValue ?? 'vazio')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerElement, document.body)
    : drawerElement;
};

