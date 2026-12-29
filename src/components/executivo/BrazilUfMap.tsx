import React, { useMemo, useRef, useState } from 'react';
import brazilMap from '@svg-maps/brazil';
import { BR_UF_NAMES, ShareUfCoverageRow } from '../../data/execEngine';
import { fmtNum } from '../../data/dashUtils';
import { normalizeHeader } from '../../data/parse';

export type CoverageStatusKey = 'Coberto' | 'Parcial' | 'Lacuna crítica' | 'Lacuna';
export type MapViewMode = 'count' | 'coverage';
export type MapCountFilter = 'ALL' | 'mapped' | 'unmapped';

interface BrazilUfMapProps {
  coverageRows: ShareUfCoverageRow[];
  selectedUf: string; // 'ALL' or 2-letter UF code
  viewMode: MapViewMode;
  statusFilter: string; // 'ALL' | CoverageStatusKey
  countFilter: MapCountFilter;
  onSelectUf: (uf: string) => void;
  onChangeViewMode: (mode: MapViewMode) => void;
  onChangeStatusFilter: (status: string) => void;
  onChangeCountFilter: (filter: MapCountFilter) => void;
  nationalRecordsCount: number;
}

interface LabelPlacement {
  x: number;
  y: number;
  anchorX?: number;
  anchorY?: number;
  callout?: boolean;
}

// Calibrated inside @svg-maps/brazil viewBox="0 0 613 639" expanded to "-10 -8 688 656"
const UF_LABEL_PLACEMENTS: Record<string, LabelPlacement> = {
  AC: { x: 60, y: 226 },
  AM: { x: 145, y: 142 },
  RR: { x: 192, y: 58 },
  RO: { x: 168, y: 252 },
  PA: { x: 332, y: 146 },
  AP: { x: 342, y: 62 },
  TO: { x: 401, y: 230 },
  MA: { x: 446, y: 170 },
  PI: { x: 482, y: 192 },
  CE: { x: 540, y: 165 },
  RN: { x: 634, y: 162, anchorX: 590, anchorY: 174, callout: true },
  PB: { x: 634, y: 186, anchorX: 593, anchorY: 192, callout: true },
  PE: { x: 634, y: 210, anchorX: 575, anchorY: 212, callout: true },
  AL: { x: 634, y: 234, anchorX: 588, anchorY: 232, callout: true },
  SE: { x: 634, y: 258, anchorX: 575, anchorY: 248, callout: true },
  BA: { x: 498, y: 292 },
  MT: { x: 282, y: 284 },
  GO: { x: 374, y: 342 },
  DF: { x: 432, y: 306, anchorX: 409, anchorY: 330, callout: true },
  MS: { x: 304, y: 412 },
  MG: { x: 452, y: 376 },
  ES: { x: 558, y: 392, anchorX: 521, anchorY: 392, callout: true },
  RJ: { x: 534, y: 440, anchorX: 489, anchorY: 433, callout: true },
  SP: { x: 396, y: 444 },
  PR: { x: 356, y: 478 },
  SC: { x: 360, y: 529 },
  RS: { x: 320, y: 578 },
};

export function getStatusCssKey(status: string | null | undefined): CoverageStatusKey {
  const n = normalizeHeader(status || '');
  if (n.includes('coberto')) return 'Coberto';
  if (n.includes('parcial')) return 'Parcial';
  if (n.includes('critica')) return 'Lacuna crítica';
  return 'Lacuna';
}

export interface BlueScaleThresholds {
  maxCount: number;
  t1Max: number;
  t2Max: number;
  t3Max: number;
}

export function buildBlueScaleThresholds(maxCount: number): BlueScaleThresholds {
  const safeMax = Math.max(1, maxCount);
  const t1Max = Math.max(1, Math.floor(safeMax * 0.12));
  const t2Max = Math.max(t1Max + 1, Math.round(safeMax * 0.28));
  const t3Max = Math.max(t2Max + 1, Math.round(safeMax * 0.56));
  return { maxCount: safeMax, t1Max, t2Max, t3Max };
}

export function getBlueTierIndex(count: number, th: BlueScaleThresholds): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= th.t1Max) return 1;
  if (count <= th.t2Max) return 2;
  if (count <= th.t3Max) return 3;
  return 4;
}

export const BrazilUfMap: React.FC<BrazilUfMapProps> = ({
  coverageRows,
  selectedUf,
  viewMode,
  statusFilter,
  countFilter,
  onSelectUf,
  onChangeViewMode,
  onChangeStatusFilter,
  onChangeCountFilter,
  nationalRecordsCount,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [hoveredUf, setHoveredUf] = useState<string | null>(null);
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);

  const coverageMap = useMemo(() => {
    const map = new Map<string, ShareUfCoverageRow>();
    for (const row of coverageRows) {
      map.set(row.uf.toUpperCase(), row);
    }
    return map;
  }, [coverageRows]);

  const getUfCount = (cov: ShareUfCoverageRow | undefined): number =>
    cov ? cov.distinctCompetitorCount || cov.competitorCount || cov.linhasMapeadas || 0 : 0;

  const { statusCounts, countStats, blueThresholds } = useMemo(() => {
    const sCounts: Record<CoverageStatusKey, number> = {
      Coberto: 0,
      Parcial: 0,
      'Lacuna crítica': 0,
      Lacuna: 0,
    };
    let maxC = 0;
    let mappedUfs = 0;
    let unmappedUfs = 0;

    for (const row of coverageRows) {
      const k = getStatusCssKey(row.status);
      sCounts[k] += 1;
      const c = getUfCount(row);
      if (c > 0) mappedUfs += 1;
      else unmappedUfs += 1;
      if (c > maxC) maxC = c;
    }
    const th = buildBlueScaleThresholds(maxC);
    const tierCounts: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    for (const row of coverageRows) {
      const idx = getBlueTierIndex(getUfCount(row), th);
      tierCounts[idx] += 1;
    }

    return {
      statusCounts: sCounts,
      countStats: { maxC, mappedUfs, unmappedUfs, tierCounts },
      blueThresholds: th,
    };
  }, [coverageRows]);

  const totalUfsCount = coverageRows.length > 0 ? coverageRows.length : 27;
  const hoveredCov = hoveredUf ? coverageMap.get(hoveredUf) || null : null;

  const updateTooltipFromEvent = (e: React.MouseEvent<SVGElement | HTMLButtonElement>, uf: string) => {
    setHoveredUf(uf);
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    setTipPos({ x: relX, y: relY });
  };

  const handleStateFocus = (uf: string) => {
    setHoveredUf(uf);
    setTipPos(null);
  };

  // Put selected state last so its highlight stroke paints cleanly on top of neighbors
  const orderedLocations = useMemo(() => {
    const selNorm = selectedUf.toUpperCase();
    return [...brazilMap.locations].sort((a, b) => {
      const aSel = a.id.toUpperCase() === selNorm ? 1 : 0;
      const bSel = b.id.toUpperCase() === selNorm ? 1 : 0;
      return aSel - bSel;
    });
  }, [selectedUf]);

  const statusChipOptions: { id: string; label: string; count: number; dotClass?: string }[] = [
    { id: 'ALL', label: 'Todas', count: totalUfsCount },
    { id: 'Coberto', label: 'Coberto', count: statusCounts.Coberto, dotClass: 'is-coberto' },
    { id: 'Parcial', label: 'Parcial', count: statusCounts.Parcial, dotClass: 'is-parcial' },
    {
      id: 'Lacuna crítica',
      label: 'Lacuna crítica',
      count: statusCounts['Lacuna crítica'],
      dotClass: 'is-critica',
    },
    { id: 'Lacuna', label: 'Lacuna', count: statusCounts.Lacuna, dotClass: 'is-lacuna' },
  ];

  const countChipOptions: { id: MapCountFilter; label: string; count: number; dotClass?: string }[] = [
    { id: 'ALL', label: 'Todas', count: totalUfsCount },
    {
      id: 'mapped',
      label: 'Com mapeados',
      count: countStats.mappedUfs,
      dotClass: 'is-blue-high',
    },
    {
      id: 'unmapped',
      label: 'Sem mapeados (0)',
      count: countStats.unmappedUfs,
      dotClass: 'is-lacuna',
    },
  ];

  const getVisualClassesForUf = (cov: ShareUfCoverageRow | undefined, isSelected: boolean) => {
    const statusKey = getStatusCssKey(cov?.status);
    const compCount = getUfCount(cov);

    if (viewMode === 'count') {
      const tier = getBlueTierIndex(compCount, blueThresholds);
      const isDimmed =
        !isSelected &&
        ((countFilter === 'mapped' && compCount === 0) ||
          (countFilter === 'unmapped' && compCount > 0));
      const fillClass = `uf-blue-${tier}`;
      const isLightLabel = tier >= 3;
      return { fillClass, isDimmed, isLightLabel, statusKey, compCount };
    }

    const isDimmed = statusFilter !== 'ALL' && statusKey !== statusFilter && !isSelected;
    let fillClass = 'uf-lacuna';
    if (statusKey === 'Coberto') fillClass = 'uf-coberto';
    else if (statusKey === 'Parcial') fillClass = 'uf-parcial';
    else if (statusKey === 'Lacuna crítica') fillClass = 'uf-critica';
    const isLightLabel = statusKey !== 'Lacuna';
    return { fillClass, isDimmed, isLightLabel, statusKey, compCount };
  };

  const formatRangeLabel = (min: number, max: number) =>
    min === max ? `${fmtNum(min)}` : `${fmtNum(min)}–${fmtNum(max)}`;

  const blueLegendItems = [
    { tier: 0, label: '0 mapeados', count: countStats.tierCounts[0] },
    {
      tier: 1,
      label: formatRangeLabel(1, blueThresholds.t1Max),
      count: countStats.tierCounts[1],
    },
    {
      tier: 2,
      label: formatRangeLabel(blueThresholds.t1Max + 1, blueThresholds.t2Max),
      count: countStats.tierCounts[2],
    },
    {
      tier: 3,
      label: formatRangeLabel(blueThresholds.t2Max + 1, blueThresholds.t3Max),
      count: countStats.tierCounts[3],
    },
    {
      tier: 4,
      label:
        blueThresholds.maxCount > blueThresholds.t3Max
          ? `${fmtNum(blueThresholds.t3Max + 1)}+`
          : `${fmtNum(blueThresholds.t3Max)}`,
      count: countStats.tierCounts[4],
    },
  ];

  const hoveredCompCount = hoveredCov ? getUfCount(hoveredCov) : 0;

  return (
    <div className="sos-map-card" ref={wrapRef}>
      {/* Visualization Mode Selector + National Button */}
      <div className="sos-map-modebar">
        <div className="sos-map-mode-group" role="group" aria-label="Modo de visualização do mapa">
          <span className="sos-map-mode-label">Visualização do mapa:</span>
          <div className="exec-view-tabs">
            <button
              type="button"
              className={viewMode === 'count' ? 'active' : ''}
              aria-pressed={viewMode === 'count'}
              onClick={() => onChangeViewMode('count')}
            >
              Quantidade de concorrentes
            </button>
            <button
              type="button"
              className={viewMode === 'coverage' ? 'active' : ''}
              aria-pressed={viewMode === 'coverage'}
              onClick={() => onChangeViewMode('coverage')}
            >
              Cobertura da pesquisa
            </button>
          </div>
        </div>

        <button
          type="button"
          className={`sos-national-btn ${selectedUf === 'ALL' ? 'is-active' : ''}`}
          onClick={() => onSelectUf('ALL')}
        >
          Brasil / Todas as UFs ({fmtNum(totalUfsCount)} UFs)
        </button>
      </div>

      {/* Mode-aware Quick Filter Chips */}
      <div className="sos-map-topbar">
        {viewMode === 'count' ? (
          <div className="sos-map-chips" role="group" aria-label="Filtrar UFs por presença de mapeamento">
            {countChipOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`sos-map-chip ${countFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => onChangeCountFilter(opt.id)}
              >
                {opt.dotClass && <span className={`sos-map-chip-swatch ${opt.dotClass}`} aria-hidden="true" />}
                <span>{opt.label}</span>
                <span className="sos-map-chip-num">{fmtNum(opt.count)}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="sos-map-chips" role="group" aria-label="Filtrar UFs por status no mapa">
            {statusChipOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`sos-map-chip ${statusFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => onChangeStatusFilter(opt.id)}
              >
                {opt.dotClass && <span className={`sos-map-chip-swatch ${opt.dotClass}`} aria-hidden="true" />}
                <span>{opt.label}</span>
                <span className="sos-map-chip-num">{fmtNum(opt.count)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="sos-map-canvas-wrap">
        <svg
          className="sos-br-svg"
          viewBox="-10 -8 688 656"
          role="img"
          aria-label={
            viewMode === 'count'
              ? 'Mapa interativo do Brasil por quantidade de concorrentes identificados nas 27 UFs'
              : 'Mapa interativo do Brasil por classificação de cobertura da pesquisa nas 27 UFs'
          }
          onMouseLeave={() => {
            setHoveredUf(null);
            setTipPos(null);
          }}
        >
          <defs>
            <filter id="sosUfSelectedShadow" x="-12%" y="-12%" width="124%" height="124%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* 27 UF Polygons */}
          <g>
            {orderedLocations.map((loc) => {
              const uf = loc.id.toUpperCase();
              const cov = coverageMap.get(uf);
              const isSelected = selectedUf.toUpperCase() === uf;
              const isHovered = hoveredUf === uf;
              const vis = getVisualClassesForUf(cov, isSelected);
              const stateName = cov?.ufName || BR_UF_NAMES[uf] || loc.name;

              return (
                <path
                  key={uf}
                  d={loc.path}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSelected}
                  aria-label={`${stateName} (${uf}): ${fmtNum(vis.compCount)} concorrente(s) mapeado(s), status ${cov?.status || 'Lacuna'}`}
                  className={`sos-uf-path ${vis.fillClass} ${isSelected ? 'is-selected' : ''} ${isHovered ? 'is-hovered' : ''} ${vis.isDimmed ? 'is-dimmed' : ''}`}
                  filter={isSelected ? 'url(#sosUfSelectedShadow)' : undefined}
                  onMouseMove={(e) => updateTooltipFromEvent(e, uf)}
                  onMouseEnter={(e) => updateTooltipFromEvent(e, uf)}
                  onFocus={() => handleStateFocus(uf)}
                  onBlur={() => setHoveredUf(null)}
                  onClick={() => onSelectUf(isSelected ? 'ALL' : uf)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectUf(isSelected ? 'ALL' : uf);
                    }
                  }}
                />
              );
            })}
          </g>

          {/* Leader lines for coastal/compact UFs */}
          <g aria-hidden="true">
            {brazilMap.locations.map((loc) => {
              const uf = loc.id.toUpperCase();
              const pos = UF_LABEL_PLACEMENTS[uf];
              if (!pos?.callout || pos.anchorX === undefined || pos.anchorY === undefined) return null;
              const cov = coverageMap.get(uf);
              const isSelected = selectedUf.toUpperCase() === uf;
              const vis = getVisualClassesForUf(cov, isSelected);
              return (
                <g key={`line-${uf}`} className={vis.isDimmed ? 'sos-callout-dim' : ''}>
                  <line
                    x1={pos.anchorX}
                    y1={pos.anchorY}
                    x2={pos.x - (pos.x > pos.anchorX ? 14 : -14)}
                    y2={pos.y}
                    stroke={isSelected ? '#0f172a' : '#64748b'}
                    strokeWidth={isSelected ? 1.5 : 0.9}
                  />
                  <circle
                    cx={pos.anchorX}
                    cy={pos.anchorY}
                    r={isSelected ? 3 : 2.1}
                    fill={isSelected ? '#0f172a' : '#334155'}
                  />
                </g>
              );
            })}
          </g>

          {/* UF Labels (27 states) */}
          <g>
            {brazilMap.locations.map((loc) => {
              const uf = loc.id.toUpperCase();
              const pos = UF_LABEL_PLACEMENTS[uf];
              if (!pos) return null;
              const cov = coverageMap.get(uf);
              const isSelected = selectedUf.toUpperCase() === uf;
              const vis = getVisualClassesForUf(cov, isSelected);

              if (pos.callout) {
                return (
                  <g
                    key={`lbl-${uf}`}
                    className={`sos-uf-callout ${isSelected ? 'is-selected' : ''} ${vis.isDimmed ? 'is-dimmed' : ''}`}
                    onMouseMove={(e) => updateTooltipFromEvent(e, uf)}
                    onMouseEnter={(e) => updateTooltipFromEvent(e, uf)}
                    onClick={() => onSelectUf(isSelected ? 'ALL' : uf)}
                  >
                    <rect
                      x={pos.x - 14}
                      y={pos.y - 9}
                      width={28}
                      height={18}
                      rx={4}
                      className={`sos-callout-box ${vis.fillClass}`}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 3.5}
                      textAnchor="middle"
                      className={`sos-callout-text ${vis.isLightLabel ? 'is-light' : 'is-dark'}`}
                    >
                      {uf}
                    </text>
                  </g>
                );
              }

              return (
                <text
                  key={`lbl-${uf}`}
                  x={pos.x}
                  y={pos.y + 3.5}
                  textAnchor="middle"
                  className={`sos-uf-label ${vis.isLightLabel ? 'is-light' : 'is-dark'} ${isSelected ? 'is-selected' : ''} ${vis.isDimmed ? 'is-dimmed' : ''}`}
                  pointerEvents="none"
                >
                  {uf}
                </text>
              );
            })}
          </g>
        </svg>

        {/* Interactive Hover / Focus / Touch Tooltip */}
        {hoveredCov && (
          <div
            className={`sos-map-tooltip ${!tipPos ? 'is-pinned' : ''}`}
            style={
              tipPos
                ? {
                    left: Math.min(Math.max(tipPos.x + 14, 12), (wrapRef.current?.clientWidth || 440) - 250),
                    top: Math.max(tipPos.y - 12, 10),
                  }
                : undefined
            }
            role="status"
          >
            <div className="sos-map-tooltip-head">
              <strong>
                {hoveredCov.ufName} ({hoveredCov.uf})
              </strong>
              <span>{hoveredCov.regiao}</span>
            </div>
            <div className="sos-map-tooltip-meta">
              <span className="sos-tooltip-count">
                <b>{fmtNum(hoveredCompCount)}</b> concorrente(s) mapeado(s)
              </span>
              <span className={`sos-tag sos-tag--${hoveredCov.status === 'Coberto' ? 'good' : hoveredCov.status === 'Parcial' ? 'info' : hoveredCov.status.includes('crítica') ? 'crit' : 'neutral'}`}>
                {hoveredCov.status}
              </span>
            </div>
            {hoveredCompCount === 0 ? (
              <p className="sos-map-tooltip-step">
                Nenhum concorrente mapeado na pesquisa atual (não significa ausência de concorrência no estado).
              </p>
            ) : (
              hoveredCov.termsWithVolumeCount > 0 && (
                <p className="sos-map-tooltip-step">
                  {fmtNum(hoveredCov.termsWithVolumeCount)} termo(s) com buscas BR · Clique para abrir detalhes.
                </p>
              )
            )}
          </div>
        )}
      </div>

      {/* Dynamic Explanatory Legend per Selected Visualization */}
      <div className="sos-map-legend">
        {viewMode === 'count' ? (
          <>
            <div className="sos-map-legend-head">
              <strong>Legenda — Quantidade de concorrentes mapeados por UF</strong>
              <span>Azul mais intenso = maior número de concorrentes identificados</span>
            </div>
            <div className="sos-map-legend-items">
              {blueLegendItems.map((item) => (
                <span key={item.tier} className="sos-legend-item">
                  <i className={`sos-legend-box is-blue-${item.tier}`} />
                  {item.label} ({fmtNum(item.count)} {item.count === 1 ? 'UF' : 'UFs'})
                </span>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="sos-map-legend-head">
              <strong>Legenda — Classificação da cobertura da pesquisa</strong>
              <span>Indica o estágio atual do levantamento cadastral em cada estado</span>
            </div>
            <div className="sos-map-legend-items">
              <span className="sos-legend-item" title="Mapeamento cadastral consolidado no estado">
                <i className="sos-legend-box is-coberto" /> Coberto ({statusCounts.Coberto})
              </span>
              <span className="sos-legend-item" title="Mapeamento inicial iniciado, ainda incompleto">
                <i className="sos-legend-box is-parcial" /> Parcial ({statusCounts.Parcial})
              </span>
              <span className="sos-legend-item" title="Estado prioritário com cobertura insuficiente">
                <i className="sos-legend-box is-critica" /> Lacuna crítica ({statusCounts['Lacuna crítica']})
              </span>
              <span className="sos-legend-item" title="Sem concorrentes mapeados até o momento">
                <i className="sos-legend-box is-lacuna" /> Lacuna ({statusCounts.Lacuna})
              </span>
            </div>
          </>
        )}

        <div className="sos-map-disclaimer">
          <strong>Importante:</strong> Nenhum concorrente mapeado (<code>0</code> ou status <em>Lacuna</em>) indica que ainda não há registros catalogados na pesquisa para aquela UF — <strong>não significa ausência de concorrência real no estado</strong>. Volumes de busca e SEO são estimativas nacionais (BR).
          {nationalRecordsCount > 0
            ? ` ${fmtNum(nationalRecordsCount)} redes nacionais são exibidas na visão consolidada.`
            : ''}
        </div>
      </div>
    </div>
  );
};
