import React from 'react';
import { CardCalculationResult } from '../data/compute';

interface Props {
  result: CardCalculationResult;
  isTvMode?: boolean;
  onClick?: () => void;
}

export const CardInvestment: React.FC<Props> = ({ result, isTvMode = false, onClick }) => {
  const { config, investmentData } = result;

  // Fallback defaults if investmentData is not yet populated
  const data = investmentData || {
    orcamento: 100000,
    investimentoTotal: result.value,
    totalFormatted: result.formattedValue,
    totalPercentOfBudget: null,
    totalPercentFormatted: '—',
    cacValue: null,
    cacFormatted: '—',
    cacBarPercent: 0,
    cacSharePercentFormatted: '—',
    isCurrentMonth: false,
    ritmoMarkerPercent: 0,
    metaRitmo: 0,
    isWithinRitmo: true,
    ritmoText: 'dentro do ritmo',
    disponivel: 100000,
    isAboveBudget: false,
    aboveBudgetAmount: 0,
    budgetLineText: 'Orçamento R$ 100.000 · disponível R$ 100.000,00',
    pdValue: null,
    pdFormatted: '—',
    pdBarPercent: 0,
    pdSharePercentFormatted: '—',
    pdComCapturaValue: null,
    pdComCapturaFormatted: '—',
    pdSemCapturaValue: null,
    pdSemCapturaFormatted: '—',
    pdComCapturaPctOfPd: 0,
    pdSemCapturaPctOfPd: 0,
    hasPdData: false,
    ppValue: null,
    ppFormatted: '—',
    ppBarPercent: 0,
    ppSharePercentFormatted: '—',
    ppComCapturaValue: null,
    ppComCapturaFormatted: '—',
    ppSemCapturaValue: null,
    ppSemCapturaFormatted: '—',
    ppComCapturaPctOfPp: 0,
    ppSemCapturaPctOfPp: 0,
    hasPpData: false,
    grupoPdValue: null,
    grupoPdFormatted: '—',
    grupoPdBarPercent: 0,
    hasGrupoPdData: false,
    investmentRows: [],
    grupoPdRows: [],
  };

  const totalLen = data.totalFormatted.length;
  // O valor total continua sendo o maior número do card
  const totalFontSizeClass =
    totalLen > 15
      ? 'text-[34px]'
      : totalLen > 12
      ? 'text-[38px]'
      : 'text-[42px]';

  const cacLen = data.cacFormatted.length;
  const cacFontSizeClass =
    cacLen > 15
      ? 'text-[30px]'
      : cacLen > 12
      ? 'text-[33px]'
      : 'text-[35px]';

  // Tamanhos dos rótulos e percentuais
  const titleSizeClass = 'text-[17px] font-black text-black';
  const subLabelSizeClass = 'text-[18px] font-bold text-black';
  const percentTextSizeClass = 'text-[16px] font-bold text-black';
  const subValueSizeClass = 'text-[32px] font-bold text-black';

  const barHeightClass = 'h-[20px]';

  const totalBarWidth =
    data.investimentoTotal !== null
      ? Math.min(100, Math.max(0, (data.investimentoTotal / data.orcamento) * 100))
      : 0;

  return (
    <div
      onClick={onClick}
      style={{ height: '548px', boxSizing: 'border-box' }}
      className="w-full h-[548px] bg-white rounded-[16px] px-5 py-2.5 shadow-xs border border-blue-100 flex flex-col select-none cursor-pointer hover:shadow-md transition-shadow relative font-['Montserrat',sans-serif]"
    >
      {/* ---------------- FAIXA 1: INVESTIMENTO TOTAL DO MÊS ---------------- */}
      <div className="flex-1 min-h-0 flex flex-col justify-center py-1">
        {/* Título */}
        <div className="w-full min-w-0 flex items-center mb-0.5">
          <h3 className={`${titleSizeClass} leading-tight whitespace-normal break-words`}>
            {config.title}
          </h3>
        </div>

        {/* Valor total */}
        <div className="w-full overflow-visible my-0.5">
          <div
            className={`${totalFontSizeClass} font-bold tracking-tight text-black whitespace-nowrap leading-none`}
          >
            {data.totalFormatted}
          </div>
        </div>

        {/* Barra (investimento total ÷ orçamento) */}
        <div
          className={`relative w-full ${barHeightClass} bg-slate-100 rounded-full overflow-hidden border border-slate-200/70 my-1`}
        >
          <div
            className="h-full rounded-full transition-all duration-300 bg-[#0E3F8F]"
            style={{ width: `${totalBarWidth}%` }}
          />
        </div>

        {/* "X% do orçamento" */}
        <div className="flex items-center justify-end mt-0.5">
          <span className={`${percentTextSizeClass} text-right leading-none shrink-0`}>
            {data.totalPercentFormatted}
          </span>
        </div>
      </div>

      {/* Linha divisória fina */}
      <div className="border-t border-slate-200/80 w-full shrink-0" />

      {/* ---------------- FAIXA 2: VALOR INVESTIDO DE CAC ---------------- */}
      <div className="flex-1 min-h-0 flex flex-col justify-center py-1">
        {/* Rótulo */}
        <div className="w-full min-w-0 flex items-center mb-0.5">
          <span className={`${subLabelSizeClass} leading-tight whitespace-normal break-words`}>
            Valor investido de CAC
          </span>
        </div>

        {/* Valor CAC */}
        <div className="w-full overflow-visible my-0.5">
          <div
            className={`${cacFontSizeClass} font-bold tracking-tight text-black whitespace-nowrap leading-none`}
          >
            {data.cacFormatted}
          </div>
        </div>

        {/* Barra (valor de CAC ÷ investimento total) */}
        <div
          className={`relative w-full ${barHeightClass} bg-slate-100 rounded-full overflow-hidden border border-slate-200/70 my-1`}
        >
          <div
            className="h-full rounded-full transition-all duration-300 bg-[#0E3F8F]"
            style={{ width: `${data.cacBarPercent}%` }}
          />
        </div>

        {/* "X% do total" */}
        <div className="flex items-center justify-end mt-0.5">
          <span className={`${percentTextSizeClass} text-right leading-none shrink-0`}>
            {data.cacSharePercentFormatted}
          </span>
        </div>
      </div>

      {/* Linha divisória fina */}
      <div className="border-t border-slate-200/80 w-full shrink-0" />

      {/* ---------------- FAIXA 3: BLOCO PD ---------------- */}
      <div className="flex-1 min-h-0 flex flex-col justify-center py-1">
        {/* Rótulo */}
        <div className="flex items-center justify-between mb-0.5">
          <span className={`${subLabelSizeClass} tracking-wide uppercase leading-none`}>
            PD
          </span>
        </div>

        {/* Barra dividida em dois trechos: comprimento total é PD ÷ investimento total */}
        <div
          className={`w-full ${barHeightClass} bg-slate-100 rounded-full overflow-hidden border border-slate-200/60 my-1`}
        >
          <div
            className="h-full flex overflow-hidden rounded-full transition-all duration-300"
            style={{ width: `${data.pdBarPercent}%` }}
          >
            {/* Trecho escuro (#5EC0DB) = Valor investido no PD (com captura, entra no CAC) */}
            <div
              className="h-full bg-[#5EC0DB] transition-all duration-300"
              style={{ width: `${data.pdComCapturaPctOfPd}%` }}
              title={`CAC: ${data.pdComCapturaFormatted}`}
            />
            {/* Trecho claro (#BFE6F2) = Valor investido de investimento geral sem captura - PD */}
            <div
              className="h-full bg-[#BFE6F2] transition-all duration-300"
              style={{ width: `${data.pdSemCapturaPctOfPd}%` }}
              title={`Sem captura: ${data.pdSemCapturaFormatted}`}
            />
          </div>
        </div>

        {/* Embaixo da barra: valor do PD à esquerda e percentual (PD ÷ investimento total) à direita */}
        <div className="flex items-baseline justify-between mt-0.5">
          <span className={`${subValueSizeClass} tracking-tight leading-none`}>
            {data.pdFormatted}
          </span>
          <span className={`${percentTextSizeClass} leading-none`}>
            {data.pdSharePercentFormatted}
          </span>
        </div>

        {/* Linha abaixo: quadradinho na cor de cada trecho seguido do valor (sem corte lateral) */}
        <div className="flex flex-col gap-0.5 text-[13.5px] text-gray-800 font-semibold leading-tight mt-1">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-[2px] shrink-0 bg-[#5EC0DB]" />
              <span className="truncate">CAC</span>
            </span>
            <span className="tabular-nums font-bold shrink-0">{data.pdComCapturaFormatted}</span>
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-[2px] shrink-0 bg-[#BFE6F2]" />
              <span className="truncate">Sem captura</span>
            </span>
            <span className="tabular-nums font-bold shrink-0">{data.pdSemCapturaFormatted}</span>
          </div>
        </div>
      </div>

      {/* Linha divisória fina */}
      <div className="border-t border-slate-200/80 w-full shrink-0" />

      {/* ---------------- FAIXA 4: BLOCO PP ---------------- */}
      <div className="flex-1 min-h-0 flex flex-col justify-center py-1">
        {/* Rótulo */}
        <div className="flex items-center justify-between mb-0.5">
          <span className={`${subLabelSizeClass} tracking-wide uppercase leading-none`}>
            PP
          </span>
        </div>

        {/* Barra dividida em dois trechos: comprimento total é PP ÷ investimento total */}
        <div
          className={`w-full ${barHeightClass} bg-slate-100 rounded-full overflow-hidden border border-slate-200/60 my-1`}
        >
          <div
            className="h-full flex overflow-hidden rounded-full transition-all duration-300"
            style={{ width: `${data.ppBarPercent}%` }}
          >
            {/* Trecho escuro (#0E3F8F) = Valor investido no PP */}
            <div
              className="h-full bg-[#0E3F8F] transition-all duration-300"
              style={{ width: `${data.ppComCapturaPctOfPp}%` }}
              title={`CAC: ${data.ppComCapturaFormatted}`}
            />
            {/* Trecho claro (#9DB3DB) = Valor investido de investimento geral sem captura - PP */}
            <div
              className="h-full bg-[#9DB3DB] transition-all duration-300"
              style={{ width: `${data.ppSemCapturaPctOfPp}%` }}
              title={`Sem captura: ${data.ppSemCapturaFormatted}`}
            />
          </div>
        </div>

        {/* Embaixo da barra: valor do PP à esquerda e percentual (PP ÷ investimento total) à direita */}
        <div className="flex items-baseline justify-between mt-0.5">
          <span className={`${subValueSizeClass} tracking-tight leading-none`}>
            {data.ppFormatted}
          </span>
          <span className={`${percentTextSizeClass} leading-none`}>
            {data.ppSharePercentFormatted}
          </span>
        </div>

        {/* Linha abaixo: quadradinho na cor de cada trecho seguido do valor (sem corte lateral) */}
        <div className="flex flex-col gap-0.5 text-[13.5px] text-gray-800 font-semibold leading-tight mt-1">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-[2px] shrink-0 bg-[#0E3F8F]" />
              <span className="truncate">CAC</span>
            </span>
            <span className="tabular-nums font-bold shrink-0">{data.ppComCapturaFormatted}</span>
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-[2px] shrink-0 bg-[#9DB3DB]" />
              <span className="truncate">Sem captura</span>
            </span>
            <span className="tabular-nums font-bold shrink-0">{data.ppSemCapturaFormatted}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
