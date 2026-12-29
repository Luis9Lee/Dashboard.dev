import React from 'react';
import { CardCalculationResult, formatPtBr } from '../data/compute';

interface Props {
  result: CardCalculationResult;
  isTvMode?: boolean;
  onClick?: () => void;
}

export const CardBars: React.FC<Props> = ({ result, isTvMode = false, onClick }) => {
  const { config, bars, missingColumnError } = result;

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

  const items = bars || [];

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      style={{ minWidth: 0 }}
      className="w-full h-full min-w-0 bg-white rounded-[14px] p-3.5 shadow-xs border border-black/5 flex flex-col justify-between transition-all cursor-pointer hover:shadow-md hover:border-black/10 select-none"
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

      {/* As barras, distribuídas na altura do card com palavras completas sem transbordar */}
      <div className="flex-1 flex flex-col justify-around py-1 w-full min-w-0">
        {items.length === 0 ? (
          <div className="text-[16px] text-black font-bold italic py-2">
            sem dados no mês
          </div>
        ) : (
          items.map((b) => {
            const widthPct = Math.max(6, Math.min(100, b.percentage ?? 0));
            const formattedVal = formatPtBr(b.value, 'integer');
            const pctStr = b.percentage !== undefined ? `${Math.round(b.percentage)}%` : '';

            return (
              <div key={b.id} className="space-y-1 w-full min-w-0">
                {/* Linha com rótulo à esquerda e valor à direita, em preto nítido */}
                <div className="flex items-center justify-between text-black leading-tight w-full min-w-0 gap-1.5">
                  <span
                    className="text-[16px] min-w-0 font-bold text-black leading-tight whitespace-nowrap"
                    title={b.label}
                  >
                    {b.label}
                  </span>
                  <span className="text-[16px] text-black font-black whitespace-nowrap shrink-0">
                    {formattedVal} {pctStr ? `· ${pctStr}` : ''}
                  </span>
                </div>

                {/* Barra colorida com cantos arredondados */}
                <div className="w-full h-3 bg-[#E2E8F0] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 shadow-2xs"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: b.color,
                    }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
