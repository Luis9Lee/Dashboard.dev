import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { ActiveDashboard, DashboardSwitcher } from './DashboardSwitcher';

interface AppHeaderProps {
  title: string;
  activeDashboard: ActiveDashboard;
  onSelectDashboard?: (next: ActiveDashboard) => void;
  isTvMode?: boolean;
  onExitTvMode?: () => void;
  centerSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  variant?: 'kpis1080' | 'fluid' | 'global';
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  activeDashboard,
  onSelectDashboard,
  isTvMode = false,
  onExitTvMode,
  centerSlot,
  rightSlot,
  variant = 'fluid',
}) => {
  const isKpis1080 = variant === 'kpis1080';
  const isGlobal = variant === 'global';

  const baseClass = isKpis1080
    ? 'flex items-center justify-between shrink-0'
    : isGlobal
      ? `app-global-header ${isTvMode ? 'is-tv-header' : ''}`
      : `app-fluid-header ${isTvMode ? 'is-tv-header' : ''}`;

  return (
    <header
      style={isKpis1080 ? { height: '40px' } : undefined}
      className={baseClass.trim()}
    >
      {/* Esquerda: Sair do Modo TV + Logo PD + Título + Seletor sempre visível na mesma posição */}
      <div
        className={`app-header-left flex items-center gap-2 sm:gap-2.5 min-w-0 ${
          isKpis1080 ? 'shrink-0' : ''
        }`}
      >
        {isTvMode && onExitTvMode ? (
          <button
            type="button"
            onClick={onExitTvMode}
            className={`${
              isKpis1080
                ? 'h-10 px-3.5 text-sm'
                : 'h-8 px-2.5 text-[11.5px]'
            } bg-white hover:bg-gray-100 rounded-xl border border-gray-200 shadow-xs transition-colors flex items-center gap-1.5 font-extrabold text-gray-800 cursor-pointer shrink-0 whitespace-nowrap`}
            title="Sair do Modo TV"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-gray-800 shrink-0" />
            <span>{isKpis1080 ? 'Sair do Modo TV' : 'Sair TV'}</span>
          </button>
        ) : null}

        <div
          className={`${
            isKpis1080
              ? 'w-10 h-10 text-lg'
              : isTvMode
                ? 'w-7 h-7 text-[12px] rounded-lg'
                : 'w-9 h-9 text-[15px] rounded-xl'
          } bg-gradient-to-br from-[#1F5FAD] to-[#0E3F8F] flex items-center justify-center text-white font-black shadow-sm shrink-0 rounded-xl`}
        >
          PD
        </div>

        <h1
          className={`${
            isKpis1080
              ? 'text-[24px] whitespace-nowrap'
              : isGlobal
                ? 'app-global-title'
                : 'text-[15px] sm:text-[18px] xl:text-[19px] sm:whitespace-nowrap'
          } font-black text-black tracking-tight leading-none`}
        >
          {title}
        </h1>

        {onSelectDashboard && (
          <div className="app-header-switcher shrink-0">
            <DashboardSwitcher
              compact={isKpis1080 || isTvMode}
              active={activeDashboard}
              onChange={onSelectDashboard}
            />
          </div>
        )}
      </div>

      {/* Centro: Seletor de mês sincronizado + Fixar mês */}
      <div className="app-header-center">{centerSlot || null}</div>

      {/* Direita: Controles globais uniformes e atualização */}
      <div
        className={`app-header-right flex items-center ${
          isKpis1080 ? 'gap-3 shrink-0' : 'gap-1.5 justify-end'
        }`}
      >
        {rightSlot || null}
      </div>
    </header>
  );
};
