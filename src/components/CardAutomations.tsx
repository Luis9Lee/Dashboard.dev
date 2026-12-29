import React from 'react';
import { CardCalculationResult, formatPtBr } from '../data/compute';

interface Props {
  resultCreated: CardCalculationResult;
  resultTime: CardCalculationResult;
  isTvMode?: boolean;
  onClick?: () => void;
}

export const CardAutomations: React.FC<Props> = ({
  resultCreated,
  resultTime,
  isTvMode = false,
  onClick,
}) => {
  const createdVal = resultCreated.value;
  const timeVal = resultTime.value;

  const createdFormatted = createdVal !== null ? formatPtBr(createdVal, 'integer') : '—';
  const timeFormatted = timeVal !== null ? formatPtBr(timeVal, 'hours') : '—';

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      style={{ minWidth: 0 }}
      className="w-full h-full min-w-0 bg-white rounded-[14px] p-3.5 shadow-xs border border-black/5 flex flex-col justify-between transition-all cursor-pointer hover:shadow-md hover:border-black/10 select-none"
    >
      {/* 1. Título (alinhado aos demais cards com 17px peso 900) */}
      <div className="w-full min-w-0 min-h-[40px] flex items-center shrink-0">
        <h3
          className="text-[17px] font-black text-black leading-tight whitespace-normal break-words"
          title="Automações"
        >
          Automações
        </h3>
      </div>

      {/* Dois blocos empilhados: Automações criadas e Tempo economizado */}
      <div className="flex-1 flex flex-col justify-around py-1 w-full min-w-0">
        {/* Bloco 1: Automações criadas */}
        <div className="w-full min-w-0">
          <div className="text-[16px] text-black font-black leading-none mb-1 whitespace-nowrap">
            Automações criadas
          </div>
          <div className="text-[38px] font-black tracking-tight text-black whitespace-nowrap leading-none">
            {createdFormatted}
          </div>
          {createdVal !== null && (
            <div className="text-[14px] text-slate-600 font-semibold leading-tight mt-1 whitespace-nowrap">
              Acumulado geral
            </div>
          )}
        </div>

        {/* Bloco 2: Tempo economizado com azul em alto destaque */}
        <div className="pt-2 border-t border-gray-200 w-full min-w-0">
          <div className="text-[16px] text-black font-black leading-none mb-1 whitespace-nowrap">
            Tempo economizado
          </div>
          <div className="text-[38px] font-black tracking-tight text-[#1D4ED8] whitespace-nowrap leading-none">
            {timeFormatted}
          </div>
          {timeVal !== null && (
            <div className="text-[14px] text-slate-600 font-semibold leading-tight mt-1 whitespace-nowrap">
              Acumulado geral
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
