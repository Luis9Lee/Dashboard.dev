import React from 'react';
import { fmtMoney, fmtNum, okNum } from '../../data/dashUtils';
import { EffDailySpendPoint } from '../../data/effEngine';

export interface ChartSeries<T> {
  name: string;
  color: string;
  get: (item: T) => number | null | undefined;
}

interface EvolutionChartProps<T> {
  data: T[];
  getLabel: (item: T) => string;
  isSelected?: (item: T) => boolean;
  series: ChartSeries<T>[];
  type?: 'line' | 'bar' | 'stack';
  target?: number | null;
  targetLabel?: string;
  formatY?: (v: number) => string;
  formatTooltip?: (v: number) => string;
  leftMargin?: number;
  ariaLabel?: string;
}

export function DashEvolutionChart<T>({
  data,
  getLabel,
  isSelected,
  series,
  type = 'line',
  target,
  targetLabel = 'Meta',
  formatY = (v) => fmtNum(v, 0),
  formatTooltip,
  leftMargin = 64,
  ariaLabel = 'Gráfico de evolução mensal',
}: EvolutionChartProps<T>) {
  const w = 720;
  const h = 224;
  const l = leftMargin;
  const r = 16;
  const t = 16;
  const b = 34;
  const pw = w - l - r;
  const ph = h - t - b;
  const tipFmt = formatTooltip || formatY;

  const vals: number[] = [1];
  if (okNum(target)) vals.push(target);
  for (const item of data) {
    if (type === 'stack') {
      const stacked = series.reduce((acc, s) => acc + (s.get(item) || 0), 0);
      vals.push(stacked);
    } else {
      for (const s of series) {
        const v = s.get(item);
        if (okNum(v)) vals.push(v);
      }
    }
  }
  const maxRaw = Math.max(...vals);
  const step0 = maxRaw / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(step0, 1e-6))));
  const step = Math.ceil(step0 / pow) * pow;
  const max = Math.max(step * 4, 1);

  const yPos = (v: number) => t + ph - (ph * v) / max;
  const n = Math.max(data.length, 1);
  const cell = pw / n;
  const xPos = (i: number) => l + cell * (i + 0.5);

  return (
    <div>
      <div className="dash-chart-legend">
        {series.map((s) => (
          <span key={s.name}>
            <i className="dash-chart-dot" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
        {okNum(target) && (
          <span>
            <i className="dash-chart-dot" style={{ background: '#b45309' }} />
            {targetLabel}
          </span>
        )}
      </div>

      <svg className="dash-svg-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={ariaLabel}>
        {/* Selected Month Background Highlights */}
        {isSelected &&
          data.map((item, i) =>
            isSelected(item) ? (
              <rect
                key={`sel-${i}`}
                x={l + i * cell + 2}
                y={t - 5}
                width={Math.max(1, cell - 4)}
                height={ph + 9}
                fill="#e6effa"
                rx={5}
              />
            ) : null
          )}

        {/* Horizontal Gridlines & Y Labels */}
        {[0, 1, 2, 3, 4].map((i) => {
          const v = step * i;
          const y = yPos(v);
          return (
            <g key={`grid-${i}`}>
              <line x1={l} x2={w - r} y1={y} y2={y} stroke="#e8eef5" strokeWidth={1} />
              <text x={l - 8} y={y + 3.5} textAnchor="end">
                {formatY(v)}
              </text>
            </g>
          );
        })}

        {/* Baseline Axis */}
        <line x1={l} x2={w - r} y1={yPos(0)} y2={yPos(0)} stroke="#dfe7f0" strokeWidth={1} />

        {/* Reference Target Dashed Line */}
        {okNum(target) && (
          <line
            x1={l}
            x2={w - r}
            y1={yPos(target)}
            y2={yPos(target)}
            stroke="#b45309"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}

        {/* Series Shapes */}
        {type === 'stack' &&
          data.map((item, i) => {
            let base = 0;
            const ww = Math.min(34, cell * 0.62);
            return series.map((s) => {
              const v = s.get(item) || 0;
              const top = yPos(base + v);
              const rectH = Math.max(0, (ph * v) / max);
              base += v;
              return (
                <rect
                  key={`st-${i}-${s.name}`}
                  x={xPos(i) - ww / 2}
                  y={top}
                  width={ww}
                  height={rectH}
                  fill={s.color}
                >
                  <title>{`${getLabel(item)} · ${s.name}: ${tipFmt(v)}`}</title>
                </rect>
              );
            });
          })}

        {type === 'bar' &&
          data.map((item, i) => {
            const ww = Math.min(36, (cell * 0.68) / series.length);
            return series.map((s, j) => {
              const v = s.get(item);
              if (!okNum(v)) return null;
              const rectH = Math.max(0, (ph * v) / max);
              const bx = xPos(i) - (series.length * ww) / 2 + j * ww;
              return (
                <rect
                  key={`br-${i}-${j}`}
                  x={bx}
                  y={yPos(v)}
                  width={Math.max(1, ww - 2)}
                  height={rectH}
                  rx={3}
                  fill={s.color}
                >
                  <title>{`${getLabel(item)} · ${s.name}: ${tipFmt(v)}`}</title>
                </rect>
              );
            });
          })}

        {type === 'line' &&
          series.map((s) => {
            const pts = data
              .map((item, i) => {
                const v = s.get(item);
                return okNum(v) ? `${xPos(i)},${yPos(v)}` : null;
              })
              .filter(Boolean)
              .join(' ');
            return (
              <g key={`ln-${s.name}`}>
                {pts && (
                  <polyline
                    points={pts}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.7}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {data.map((item, i) => {
                  const v = s.get(item);
                  if (!okNum(v)) return null;
                  return (
                    <circle
                      key={`pt-${i}`}
                      cx={xPos(i)}
                      cy={yPos(v)}
                      r={3.8}
                      fill={s.color}
                      stroke="#ffffff"
                      strokeWidth={1.3}
                    >
                      <title>{`${getLabel(item)} · ${s.name}: ${tipFmt(v)}`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}

        {/* X Axis Labels */}
        {data.map((item, i) => {
          const stepLabel = n > 18 ? Math.ceil(n / 16) : 1;
          if (i % stepLabel !== 0 && i !== n - 1) return null;
          const sel = isSelected?.(item) ?? false;
          return (
            <text
              key={`xl-${i}`}
              x={xPos(i)}
              y={h - 11}
              textAnchor="middle"
              style={sel ? { fontWeight: 800, fill: '#17468e' } : undefined}
            >
              {getLabel(item)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

interface DailyBudgetChartProps {
  points: EffDailySpendPoint[];
  budget: number;
  monthTitle: string;
}

export const DailyBudgetChart: React.FC<DailyBudgetChartProps> = ({
  points,
  budget,
  monthTitle,
}) => {
  if (!points.length) return null;
  const w = 720;
  const h = 248;
  const l = 74;
  const r = 20;
  const t = 18;
  const b = 34;
  const pw = w - l - r;
  const ph = h - t - b;
  const totalDays = points.length;
  const maxSpend = Math.max(budget * 1.1, ...points.map((p) => p.cumGroupSpend), 1);
  const xPos = (day: number) => l + ((day - 1) * pw) / Math.max(totalDays - 1, 1);
  const yPos = (v: number) => t + ph - (v / maxSpend) * ph;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(budget * f));

  return (
    <div>
      <div className="dash-chart-legend">
        <span>
          <i className="dash-chart-dot" style={{ background: '#2363ad' }} />
          Realizado acumulado
        </span>
        <span>
          <i className="dash-chart-dot" style={{ background: '#b45309' }} />
          Orçamento pro-rata
        </span>
      </div>
      <svg
        className="dash-svg-chart"
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`${monthTitle}: investimento acumulado por data de registro e orçamento proporcional`}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={l} x2={w - r} y1={yPos(v)} y2={yPos(v)} stroke="#e8eef5" strokeWidth={1} />
            <text x={l - 8} y={yPos(v) + 4} textAnchor="end">
              {v === 0 ? 'R$ 0' : `R$ ${Math.round(v / 1000)} mil`}
            </text>
          </g>
        ))}

        <polyline
          points={points.map((p) => `${xPos(p.day)},${yPos(p.proRataBudget)}`).join(' ')}
          fill="none"
          stroke="#b45309"
          strokeWidth={1.8}
          strokeDasharray="5 4"
        />
        <polyline
          points={points.map((p) => `${xPos(p.day)},${yPos(p.cumGroupSpend)}`).join(' ')}
          fill="none"
          stroke="#2363ad"
          strokeWidth={2.7}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {points.map((p) => (
          <g key={p.day}>
            {(p.hasRecord || p.day === 1 || p.day === totalDays) && (
              <circle cx={xPos(p.day)} cy={yPos(p.cumGroupSpend)} r={3.4} fill="#2363ad">
                <title>{`Dia ${p.day} · Realizado ${fmtMoney(p.cumGroupSpend)} · Orçamento ${fmtMoney(p.proRataBudget)}`}</title>
              </circle>
            )}
            {(p.day === 1 || p.day % 2 === 0 || p.day === totalDays) && (
              <text x={xPos(p.day)} y={h - 11} textAnchor="middle">
                {p.day}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
};
