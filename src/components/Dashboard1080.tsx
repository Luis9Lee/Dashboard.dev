import React, { useState, useEffect } from 'react';
import {
  Tv,
  RefreshCw,
  AlertTriangle,
  Calendar,
  Maximize,
  Minimize,
} from 'lucide-react';
import { CardCalculationResult, formatMonthName } from '../data/compute';
import { CardProgressBar } from './CardProgressBar';
import { CardRate } from './CardRate';
import { CardBars } from './CardBars';
import { CardAutomations } from './CardAutomations';
import { CardInvestment } from './CardInvestment';
import { ActiveDashboard } from './shared/DashboardSwitcher';
import { AppHeader } from './shared/AppHeader';
import { ViewportStage } from './shared/ViewportStage';

interface Props {
  results: Record<number, CardCalculationResult>;
  isTvMode: boolean;
  selectedMonth: string;
  onSelectMonth: (m: string) => void;
  availableMonths: string[];
  lastUpdated: Date | null;
  hasUpdateError: boolean;
  onRefresh: () => void;
  isLoading: boolean;
  onOpenQualityModal: () => void;
  qualityIssuesCount: number;
  onEnterTvMode: () => void;
  onExitTvMode: () => void;
  onSelectCard: (c: CardCalculationResult) => void;
  activeDashboard?: ActiveDashboard;
  onSelectDashboard?: (next: ActiveDashboard) => void;
  hideHeader?: boolean;
}

export const Dashboard1080: React.FC<Props> = ({
  results,
  isTvMode,
  selectedMonth,
  onSelectMonth,
  availableMonths,
  lastUpdated,
  hasUpdateError,
  onRefresh,
  isLoading,
  onOpenQualityModal,
  qualityIssuesCount,
  onEnterTvMode,
  onExitTvMode,
  onSelectCard,
  activeDashboard = 'kpis',
  onSelectDashboard,
  hideHeader = false,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasHeight = hideHeader ? 992 : 1080;

  // Monitor fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if ((document.documentElement as any).webkitRequestFullscreen) {
          await (document.documentElement as any).webkitRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }
  };

  const timeFormatted = lastUpdated
    ? lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  const card1 = results[1];
  const card2 = results[2];
  const card3 = results[3];
  const card4 = results[4];
  const card5 = results[5];
  const card6 = results[6];
  const card7 = results[7];
  const card8 = results[8];
  const card9 = results[9];
  const card10 = results[10];
  const card11 = results[11];
  const card12 = results[12];
  const card13 = results[13];
  const card14 = results[14];
  const card15 = results[15];
  const card16 = results[16];
  const card17 = results[17];

  const isCleanMode = isTvMode || isFullscreen;

  return (
    <ViewportStage
      refWidth={1920}
      refHeight={canvasHeight}
      forceScale={true}
      isTvMode={isTvMode}
      recalcKey={`${hideHeader}-${isTvMode}`}
      wrapperClassName={
        hideHeader
          ? "w-full h-full bg-[#E8EFF8] select-none font-['Montserrat',sans-serif]"
          : "fixed inset-0 bg-[#E8EFF8] select-none font-['Montserrat',sans-serif]"
      }
      stageClassName="bg-[#E8EFF8] flex flex-col justify-between shrink-0 overflow-hidden"
    >
      {() => (
        <div
          style={{
            width: '1920px',
            height: `${canvasHeight}px`,
            padding: hideHeader ? '8px 20px 12px' : '24px',
            boxSizing: 'border-box',
          }}
          className="bg-[#E8EFF8] flex flex-col justify-between shrink-0 overflow-hidden"
        >
          {/* CABEÇALHO standalone (exibido apenas se hideHeader=false) */}
          {!hideHeader && (
            <AppHeader
              variant="kpis1080"
              title="Dashboard de KPIs · Grupo PD"
              activeDashboard={activeDashboard}
              onSelectDashboard={onSelectDashboard}
              isTvMode={isTvMode}
              onExitTvMode={onExitTvMode}
              centerSlot={
                !isCleanMode ? (
                  <div className="flex items-center gap-2 bg-white px-3.5 h-10 rounded-xl border border-blue-200/80 shadow-2xs">
                    <Calendar className="w-4 h-4 text-blue-700" />
                    <select
                      value={selectedMonth}
                      onChange={(e) => onSelectMonth(e.target.value)}
                      className="bg-transparent text-[18px] font-black text-black pr-3 py-0.5 focus:outline-hidden cursor-pointer"
                    >
                      {availableMonths.map((m) => (
                        <option key={m} value={m} className="text-black font-bold">
                          {formatMonthName(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="text-[18px] font-black text-black">
                    {formatMonthName(selectedMonth)}
                  </div>
                )
              }
              rightSlot={
                isCleanMode ? (
                  <>
                    <div className="text-[16px] text-black font-extrabold mr-1">
                      {hasUpdateError ? (
                        <span className="text-[#C2410C] font-black">
                          Falha ao atualizar — dados de {timeFormatted}
                        </span>
                      ) : (
                        <span>Atualizado às {timeFormatted}</span>
                      )}
                    </div>

                    {isFullscreen ? (
                      <button
                        onClick={toggleFullscreen}
                        className="h-10 px-4 bg-white hover:bg-gray-100 text-black rounded-xl border border-gray-200 shadow-2xs transition-all flex items-center gap-2 text-sm font-black cursor-pointer"
                        title="Sair da tela cheia"
                      >
                        <Minimize className="w-4 h-4 text-blue-700" />
                        <span>Sair da Tela Cheia</span>
                      </button>
                    ) : isTvMode ? (
                      <button
                        onClick={toggleFullscreen}
                        className="h-10 px-4 bg-white hover:bg-gray-100 text-black rounded-xl border border-gray-200 shadow-2xs transition-all flex items-center gap-2 text-sm font-black cursor-pointer"
                        title="Expandir para tela cheia"
                      >
                        <Maximize className="w-4 h-4 text-blue-700" />
                        <span>Tela Cheia</span>
                      </button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <div className="text-[16px] text-black font-extrabold mr-1">
                      {hasUpdateError ? (
                        <span className="text-[#C2410C] font-black">
                          Falha — {timeFormatted}
                        </span>
                      ) : (
                        <span>Atualizado às {timeFormatted}</span>
                      )}
                    </div>

                    <button
                      onClick={onRefresh}
                      disabled={isLoading}
                      className="h-10 w-10 flex items-center justify-center bg-white hover:bg-gray-100 text-black rounded-xl border border-gray-200 shadow-2xs transition-all disabled:opacity-50 cursor-pointer"
                      title="Atualizar dados"
                    >
                      <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
                    </button>

                    <button
                      onClick={onOpenQualityModal}
                      className="h-10 px-3.5 bg-white hover:bg-gray-100 text-black rounded-xl border border-gray-200 shadow-2xs transition-colors flex items-center gap-1.5 text-xs font-bold relative cursor-pointer"
                      title="Auditoria de qualidade dos dados"
                    >
                      <AlertTriangle
                        className={`w-4 h-4 ${
                          qualityIssuesCount > 0 ? 'text-amber-500' : 'text-gray-500'
                        }`}
                      />
                      <span>Qualidade</span>
                      {qualityIssuesCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-amber-500 absolute -top-0.5 -right-0.5 ring-2 ring-white" />
                      )}
                    </button>

                    <button
                      onClick={toggleFullscreen}
                      className="h-10 px-3.5 bg-white hover:bg-gray-100 text-black rounded-xl border border-gray-200 shadow-2xs transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                      title={isFullscreen ? 'Sair da tela cheia' : 'Expandir para tela cheia'}
                    >
                      {isFullscreen ? (
                        <>
                          <Minimize className="w-4 h-4 text-blue-700" />
                          <span>Janela</span>
                        </>
                      ) : (
                        <>
                          <Maximize className="w-4 h-4 text-blue-700" />
                          <span>Tela Cheia</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={onEnterTvMode}
                      className="h-10 px-4 bg-[#1F5FAD] hover:bg-[#164885] text-white rounded-xl shadow-2xs transition-all flex items-center gap-1.5 text-xs font-black cursor-pointer"
                    >
                      <Tv className="w-4 h-4" />
                      <span>Modo TV</span>
                    </button>
                  </>
                )
              }
            />
          )}

          {/* FAIXA 1 (altura 340px) */}
          <div style={{ height: '340px' }} className={`flex gap-4 shrink-0 ${hideHeader ? '' : 'mt-4'}`}>
            {/* Área Branding (largura fixa 797px, altura 340px) */}
            <div
              style={{ width: '797px', height: '340px', padding: '16px', boxSizing: 'border-box' }}
              className="bg-[#7FA6DA] rounded-[16px] flex flex-col shrink-0"
            >
              <div style={{ height: '28px' }} className="flex items-center mb-3 shrink-0">
                <h2 className="text-[26px] font-black text-white tracking-wide uppercase leading-none drop-shadow-xs">
                  BRANDING
                </h2>
              </div>
              <div
                style={{
                  height: '268px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '12px',
                  minWidth: 0,
                }}
              >
                {card1 && (
                  <div style={{ minWidth: 0 }} className="min-w-0 w-full h-[268px]">
                    <CardProgressBar result={card1} isTvMode={isTvMode} onClick={() => onSelectCard(card1)} />
                  </div>
                )}
                {card2 && (
                  <div style={{ minWidth: 0 }} className="min-w-0 w-full h-[268px]">
                    <CardProgressBar result={card2} isTvMode={isTvMode} onClick={() => onSelectCard(card2)} />
                  </div>
                )}
                {card3 && (
                  <div style={{ minWidth: 0 }} className="min-w-0 w-full h-[268px]">
                    <CardRate result={card3} isTvMode={isTvMode} onClick={() => onSelectCard(card3)} />
                  </div>
                )}
              </div>
            </div>

            {/* Área Inbound e Dados (ocupa o resto, altura 340px) */}
            <div
              style={{ height: '340px', padding: '16px', boxSizing: 'border-box' }}
              className="flex-1 bg-[#B3AFE0] rounded-[16px] flex flex-col shrink-0"
            >
              <div style={{ height: '28px' }} className="flex items-center mb-3 shrink-0">
                <h2 className="text-[26px] font-black text-white tracking-wide uppercase leading-none drop-shadow-xs">
                  INBOUND E DADOS
                </h2>
              </div>
              <div
                style={{
                  height: '268px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: '12px',
                  minWidth: 0,
                }}
              >
                {card4 && (
                  <div style={{ minWidth: 0 }} className="min-w-0 w-full h-[268px]">
                    <CardProgressBar result={card4} isTvMode={isTvMode} onClick={() => onSelectCard(card4)} />
                  </div>
                )}
                {card5 && (
                  <div style={{ minWidth: 0 }} className="min-w-0 w-full h-[268px]">
                    <CardBars result={card5} isTvMode={isTvMode} onClick={() => onSelectCard(card5)} />
                  </div>
                )}
                {card6 && (
                  <div style={{ minWidth: 0 }} className="min-w-0 w-full h-[268px]">
                    <CardRate result={card6} isTvMode={isTvMode} onClick={() => onSelectCard(card6)} />
                  </div>
                )}
                {card7 && card8 && (
                  <div style={{ minWidth: 0 }} className="min-w-0 w-full h-[268px]">
                    <CardAutomations
                      resultCreated={card7}
                      resultTime={card8}
                      isTvMode={isTvMode}
                      onClick={() => onSelectCard(card7)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* FAIXA 2 (altura 620px): Área Performance */}
          <div
            style={{ height: '620px', padding: '16px', boxSizing: 'border-box' }}
            className="w-full bg-[#9ED6EE] rounded-[16px] flex flex-col shrink-0 mt-3"
          >
            <div style={{ height: '28px' }} className="flex items-center mb-3 shrink-0">
              <h2 className="text-[26px] font-black text-[#0E3F8F] tracking-wide uppercase leading-none">
                PERFORMANCE
              </h2>
            </div>
            <div
              style={{
                height: '548px',
                display: 'grid',
                gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                gridTemplateRows: '268px 268px',
                gap: '12px',
                minWidth: 0,
              }}
            >
              {card17 && (
                <div
                  style={{
                    minWidth: 0,
                    gridColumn: '1',
                    gridRow: '1 / span 2',
                    height: '548px',
                  }}
                  className="min-w-0 w-full h-[548px]"
                >
                  <CardInvestment
                    result={card17}
                    isTvMode={isTvMode}
                    onClick={() => onSelectCard(card17)}
                  />
                </div>
              )}

              {card9 && (
                <div
                  style={{ minWidth: 0, gridColumn: '2', gridRow: '1' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardProgressBar result={card9} isTvMode={isTvMode} onClick={() => onSelectCard(card9)} />
                </div>
              )}
              {card10 && (
                <div
                  style={{ minWidth: 0, gridColumn: '2', gridRow: '2' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardRate result={card10} isTvMode={isTvMode} onClick={() => onSelectCard(card10)} />
                </div>
              )}

              {card11 && (
                <div
                  style={{ minWidth: 0, gridColumn: '3', gridRow: '1' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardProgressBar result={card11} isTvMode={isTvMode} onClick={() => onSelectCard(card11)} />
                </div>
              )}
              {card12 && (
                <div
                  style={{ minWidth: 0, gridColumn: '3', gridRow: '2' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardRate result={card12} isTvMode={isTvMode} onClick={() => onSelectCard(card12)} />
                </div>
              )}

              {card13 && (
                <div
                  style={{ minWidth: 0, gridColumn: '4', gridRow: '1' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardProgressBar result={card13} isTvMode={isTvMode} onClick={() => onSelectCard(card13)} />
                </div>
              )}
              {card14 && (
                <div
                  style={{ minWidth: 0, gridColumn: '4', gridRow: '2' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardBars result={card14} isTvMode={isTvMode} onClick={() => onSelectCard(card14)} />
                </div>
              )}

              {card15 && (
                <div
                  style={{ minWidth: 0, gridColumn: '5', gridRow: '1' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardProgressBar result={card15} isTvMode={isTvMode} onClick={() => onSelectCard(card15)} />
                </div>
              )}
              {card16 && (
                <div
                  style={{ minWidth: 0, gridColumn: '5', gridRow: '2' }}
                  className="min-w-0 w-full h-[268px]"
                >
                  <CardBars result={card16} isTvMode={isTvMode} onClick={() => onSelectCard(card16)} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ViewportStage>
  );
};
