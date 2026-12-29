import React from 'react';
import {
  CardCalculationResult,
  formatMeta,
  WEEKLY_INDICATOR_CARD_IDS,
} from '../data/compute';

interface Props {
  result: CardCalculationResult;
  isTvMode?: boolean;
  onClick?: () => void;
}

export const CardProgressBar: React.FC<Props> = ({ result, onClick }) => {
  const {
    config,
    formattedValue,
    meta,
    status,
    statusText,
    progressPercent,
    ritmo,
    weeklyIndicator,
    missingColumnError,
  } = result;

  const barPercent = Math.min(100, Math.max(0, progressPercent ?? 0));
  const isGreen = status === 'green';
  const isOrange = status === 'orange';
  const cleanMeta = meta ? formatMeta(meta.value, config.format) : null;
  const isNarrow = config.area === 'branding' || config.area === 'inbound';
  const showWeeklyIndicator =
    WEEKLY_INDICATOR_CARD_IDS.has(config.id) && Boolean(weeklyIndicator);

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

      {/* 2. Valor (grande, nítido e em destaque preto) + Indicador semanal à direita */}
      <div
        className={`${isNarrow ? 'my-0.5' : 'my-auto'} w-full min-w-0 flex flex-wrap items-center ${
          isNarrow ? 'gap-x-1.5 gap-y-0.5' : 'gap-x-3 gap-y-1'
        }`}
      >
        <div
          className={`${valueFontSizeClass} font-black tracking-tight text-black whitespace-nowrap leading-none`}
        >
          {formattedValue}
        </div>

        {showWeeklyIndicator && weeklyIndicator && (
          <div
            className="ml-auto flex flex-col items-end text-right shrink-0 min-w-0 leading-tight"
            title={
              weeklyIndicator.periodLabel
                ? weeklyIndicator.hasData
                  ? `Última semana encerrada (${weeklyIndicator.periodLabel}): ${weeklyIndicator.formattedValue}`
                  : `Última semana encerrada (${weeklyIndicator.periodLabel}): sem dados disponíveis`
                : 'Última semana encerrada: sem dados disponíveis'
            }
          >
            <span
              className={`${
                isNarrow ? 'text-[11px] tracking-tight' : 'text-[12px]'
              } font-semibold text-slate-600 whitespace-nowrap leading-tight`}
            >
              Última semana
            </span>
            <span
              className={`${
                !weeklyIndicator.hasData
                  ? `${isNarrow ? 'text-[12.5px]' : 'text-[13.5px]'} font-semibold text-slate-500`
                  : `${isNarrow ? 'text-[15px]' : 'text-[16px]'} font-extrabold ${
                      weeklyIndicator.isPositive
                        ? 'text-[#15803D]'
                        : weeklyIndicator.isNegative
                        ? 'text-[#DC2626]'
                        : 'text-slate-800'
                    }`
              } whitespace-nowrap leading-tight`}
            >
              {weeklyIndicator.formattedValue}
            </span>
          </div>
        )}
      </div>

      {/* 3. Barra com marcador de ritmo e 4. Linha de apoio */}
      <div className={`space-y-1.5 ${isNarrow ? 'my-1' : 'my-auto'} w-full min-w-0 shrink-0`}>
        <div className="relative w-full h-3.5 bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#1F5FAD] rounded-full transition-all duration-500"
            style={{ width: `${barPercent}%` }}
          />
          {ritmo && (
            <div
              className="absolute top-0 bottom-0 w-2 bg-[#D97706] z-10 rounded-full shadow-xs"
              style={{ left: `${ritmo.positionPercent}%` }}
              title={`Ritmo esperado: ${ritmo.text}`}
            />
          )}
        </div>

        {/* Linha de apoio: "% da meta" e ritmo contidos estritamente dentro do card */}
        <div className="flex items-center justify-between gap-1 text-black font-black leading-none w-full min-w-0">
          <span className="text-[16px] font-black text-black whitespace-nowrap shrink-0">
            {progressPercent !== null
              ? `${progressPercent.toLocaleString('pt-BR', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}% da meta`
              : '—'}
          </span>
          {ritmo && (
            <span
              className={`text-[16px] px-2.5 py-0.5 font-black rounded-full whitespace-nowrap shrink-0 shadow-2xs tracking-normal text-black ${
                ritmo.isOnTrack
                  ? 'bg-[#86EFAC] border border-[#22C55E]'
                  : 'bg-[#FDBA74] border border-[#FB923C]'
              }`}
            >
              {ritmo.text}
            </span>
          )}
        </div>
      </div>

      {/* 5. Rodapé: 2 linhas em Branding/Inbound e 1 linha em Performance (sem overflow-hidden e sem cortes) */}
      {isNarrow ? (
        <div className="pt-2 border-t border-gray-200 flex flex-col gap-1.5 shrink-0 w-full min-w-0">
          {/* Linha 1: texto da esquerda inteiro */}
          <div className="text-[16px] font-bold text-black whitespace-nowrap leading-none">
            {cleanMeta ? `Meta ${cleanMeta}` : 'Sem meta'}
          </div>

          {/* Linha 2: a pílula alinhada à esquerda */}
          {status !== 'neutral' && (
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

          {status === 'neutral' && (
            <div className="text-[16px] text-black font-bold whitespace-nowrap leading-none">
              {statusText}
            </div>
          )}
        </div>
      ) : (
        <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-1 shrink-0 w-full min-w-0">
          <span className="text-[16px] font-bold text-black whitespace-nowrap shrink-0">
            {cleanMeta ? `Meta ${cleanMeta}` : 'Sem meta'}
          </span>

          {status !== 'neutral' && (
            <span
              className={`text-[16px] px-2.5 py-0.5 font-black rounded-full whitespace-nowrap shrink-0 shadow-2xs tracking-normal text-black ${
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

          {status === 'neutral' && (
            <span className="text-[16px] text-black font-bold whitespace-nowrap shrink-0">
              {statusText}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
