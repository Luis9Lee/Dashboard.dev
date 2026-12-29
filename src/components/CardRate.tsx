import React from 'react';
import { CardCalculationResult } from '../data/compute';

interface Props {
  result: CardCalculationResult;
  isTvMode?: boolean;
  onClick?: () => void;
}

export const CardRate: React.FC<Props> = ({ result, isTvMode = false, onClick }) => {
  const {
    config,
    value,
    formattedValue,
    status,
    statusText,
    rateDiffText,
    missingColumnError,
    isAnteriorValue,
    anteriorDateFormatted,
    selectedDateFormatted,
  } = result;

  const isGreen = status === 'green';
  const isOrange = status === 'orange';
  const hasValue = value !== null;

  const valueColorClass = isGreen
    ? 'text-[#15803D]'
    : isOrange
    ? 'text-[#EA580C]'
    : 'text-black';

  const valLen = formattedValue.length;
  const valueFontSizeClass =
    valLen > 11
      ? 'text-[30px]'
      : valLen > 8
      ? 'text-[36px]'
      : 'text-[44px]';

  if (missingColumnError) {
    return (
      <div
        onClick={onClick}
        className="w-full h-full min-w-0 bg-white rounded-[14px] p-4 shadow-xs border border-red-200 flex flex-col justify-between cursor-pointer hover:shadow-md transition-all"
      >
        <div className="w-full min-w-0">
          <h3 className="text-[17px] font-black text-black whitespace-nowrap block">
            {config.title}
          </h3>
        </div>
        <div className="text-red-600 font-bold text-[14px] py-2">
          {missingColumnError}
        </div>
        <div className="text-[13px] text-black font-bold">Clique para inspecionar</div>
      </div>
    );
  }

  const isNarrow = config.area === 'branding' || config.area === 'inbound';

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      style={{ minWidth: 0 }}
      className={`w-full h-full min-w-0 bg-white rounded-[14px] ${
        isNarrow ? 'p-3' : 'p-3.5'
      } shadow-xs border border-black/5 flex flex-col justify-between transition-all cursor-pointer hover:shadow-md hover:border-black/10 select-none`}
    >
      {/* 1. Título (palavras completas sem corte) */}
      <div className="w-full min-w-0 min-h-[40px] flex items-center shrink-0">
        <h3
          className="text-[17px] font-black text-black leading-tight whitespace-normal break-words"
          title={config.title}
        >
          {config.title}
        </h3>
      </div>

      {/* 2. Valor (grande, nítido e colorido em destaque) */}
      <div className={`${isNarrow ? 'my-0.5' : 'my-auto'} w-full min-w-0`}>
        <div
          className={`${valueFontSizeClass} font-black tracking-tight whitespace-nowrap leading-none ${valueColorClass}`}
        >
          {formattedValue}
        </div>
      </div>

      {/* 3. Linha de apoio: "▲ 0,5 p.p. vs meta 3%" com palavras completas e sem vazar */}
      <div className={`${isNarrow ? 'my-1' : 'my-auto'} w-full min-w-0 shrink-0`}>
        {hasValue && rateDiffText ? (
          <div
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-black text-[16px] leading-tight whitespace-nowrap shadow-2xs tracking-normal text-black ${
              isGreen
                ? 'bg-[#86EFAC] border border-[#22C55E]'
                : isOrange
                ? 'bg-[#FDBA74] border border-[#FB923C]'
                : 'text-black font-black'
            }`}
          >
            {rateDiffText}
          </div>
        ) : (
          <div className="h-[22px]" />
        )}
      </div>

      {/* 4. Rodapé: 2 linhas em Branding/Inbound e 1 linha em Performance (sem ellipsis) */}
      {isNarrow ? (
        <div className="pt-2 border-t border-gray-200 flex flex-col gap-1.5 shrink-0 w-full min-w-0">
          {/* Linha 1: texto da esquerda inteiro */}
          <div className="text-[16px] text-black font-bold whitespace-nowrap leading-none">
            {hasValue && (selectedDateFormatted || anteriorDateFormatted)
              ? `registro de ${selectedDateFormatted || anteriorDateFormatted}`
              : '—'}
          </div>

          {/* Linha 2: a pílula alinhada à esquerda */}
          {hasValue && status !== 'neutral' && (
            <div className="flex justify-start">
              <span
                className={`text-[16px] px-2.5 py-0.5 font-black rounded-full whitespace-nowrap shadow-2xs tracking-normal text-black ${
                  isGreen
                    ? 'bg-[#86EFAC] border border-[#22C55E]'
                    : isOrange
                    ? 'bg-[#FDBA74] border border-[#FB923C]'
                    : 'bg-gray-100 text-black'
                }`}
              >
                {statusText}
              </span>
            </div>
          )}

          {(!hasValue || status === 'neutral') && (
            <div className="text-[16px] text-black font-bold whitespace-nowrap leading-none">
              {statusText}
            </div>
          )}
        </div>
      ) : (
        <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-1 shrink-0 w-full min-w-0">
          <span className="text-[16px] text-black font-bold whitespace-nowrap shrink-0">
            {hasValue && (selectedDateFormatted || anteriorDateFormatted)
              ? `registro de ${selectedDateFormatted || anteriorDateFormatted}`
              : '—'}
          </span>

          {hasValue && status !== 'neutral' && (
            <span
              className={`text-[16px] px-2.5 py-0.5 font-black rounded-full whitespace-nowrap shadow-2xs tracking-normal text-black ${
                isGreen
                  ? 'bg-[#86EFAC] border border-[#22C55E]'
                  : isOrange
                  ? 'bg-[#FDBA74] border border-[#FB923C]'
                  : 'bg-gray-100 text-black'
              }`}
            >
              {statusText}
            </span>
          )}

          {(!hasValue || status === 'neutral') && (
            <span className="text-[16px] text-black font-bold whitespace-nowrap shrink-0">
              {statusText}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
