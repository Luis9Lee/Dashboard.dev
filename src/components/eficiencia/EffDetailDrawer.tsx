import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  EffDataset,
  EffMonth,
  aggregateEffMonths,
  formatEffPeriodLabel,
  formatEffWeekLabel,
} from '../../data/effEngine';
import {
  fmtDateDdMm,
  fmtDaysLong,
  fmtHours,
  fmtMoney,
  fmtNum,
  fmtPct100,
  monthLastCalendarDay,
  okNum,
} from '../../data/dashUtils';
import { DailyBudgetChart, DashEvolutionChart } from '../shared/DashSvgChart';

export type EffDetailKey =
  | 'invest'
  | 'cac'
  | 'mql'
  | 'origin'
  | 'conv'
  | 'time'
  | 'share'
  | 'hours';

const EFF_TITLES: Record<EffDetailKey, string> = {
  invest: 'Investimento e orçamento',
  cac: 'CAC',
  mql: 'MQLs por mês',
  origin: 'Origem dos MQLs',
  conv: 'Conversão MQL → Card',
  time: 'Tempo comercial SDR (referência)',
  share: 'Share of Search',
  hours: 'Horas economizadas com IA e automações',
};

interface Props {
  detailKey: EffDetailKey | null;
  onClose: () => void;
  dataset: EffDataset;
  selectedMonths: EffMonth[];
  onExportCsv: () => void;
}

export const EffDetailDrawer: React.FC<Props> = ({
  detailKey,
  onClose,
  dataset,
  selectedMonths,
  onExportCsv,
}) => {
  const [chartWindow, setChartWindow] = useState<'all' | 'selected'>('all');

  useEffect(() => {
    setChartWindow('all');
  }, [detailKey]);

  useEffect(() => {
    if (!detailKey) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [detailKey, onClose]);

  if (!detailKey || !selectedMonths.length) return null;

  const s = aggregateEffMonths(selectedMonths);
  const lastM = selectedMonths[selectedMonths.length - 1];
  const w = lastM.lastCompleteWeek;
  const hist = chartWindow === 'selected' ? selectedMonths : dataset.months;
  const pTotal = aggregateEffMonths(hist);
  const tLabel = hist.length === 1 ? hist[0].name : 'Consolidado';
  const selectedIdxSet = new Set(selectedMonths.map((r) => r.i));
  const goals = dataset.goals;
  const brands = dataset.brands;
  const brandsTotal = brands.reduce((a, b) => a + b.volume, 0);

  const moneyOrDash = (v: number | null | undefined) => (okNum(v) ? fmtMoney(v) : '—');
  const firstMonthShare = dataset.months[0]?.share ?? null;

  const renderLinks = (keys: ('kpi' | 'hub' | 'exec' | 'prod')[]) => {
    const labels: Record<string, string> = {
      kpi: 'Planilha Metas de KPIs',
      hub: 'Performance Hub',
      exec: 'Base Executiva',
      prod: 'Planilha de respostas do Forms',
    };
    const links = keys
      .map((k) => ({ k, url: dataset.sources[k] }))
      .filter((x) => Boolean(x.url));
    if (!links.length) return null;
    return (
      <div className="source-links">
        {links.map((x) => (
          <a key={x.k} href={x.url} target="_blank" rel="noopener noreferrer">
            {labels[x.k] || x.k} ↗
          </a>
        ))}
      </div>
    );
  };

  // Weekly breakdown inside drawer
  const renderWeeklyPanel = () => {
    let items: [string, string, string?][] = [];
    let explain = '';

    if (detailKey === 'invest') {
      const daysInMonth = Number(monthLastCalendarDay(lastM.month).slice(8, 10)) || 30;
      items = [
        ['Investimento na semana', moneyOrDash(w.invest)],
        ['Captura', moneyOrDash(w.capture)],
        [
          'Orçamento pro-rata (7 dias)',
          fmtMoney((goals.budget * 7) / daysInMonth),
          lastM.budgetConfirmed ? 'Confirmado no Hub' : 'Referência configurada',
        ],
      ];
      explain = !w.hasPpSpendCoverage
        ? `O backup tem somente PD conciliado nesta semana. Total PD ${moneyOrDash(w.backupInvest)}; captura PD ${moneyOrDash(w.backupCapture)}. Não tratados como total do Grupo PD/PP.`
        : w.spendNote === 'Referência: backup PD'
          ? 'Referência histórica do backup de mídia PD; PP ainda não operava.'
          : 'Soma dos lançamentos da semana na planilha operacional; não inclui o investimento separado Grupo PD.';
    } else if (detailKey === 'cac') {
      items = [
        ['CAC da semana', moneyOrDash(w.cac)],
        ['Captura', moneyOrDash(w.capture)],
        ['Cards enviados', fmtNum(w.card)],
      ];
      explain = w.isBulkInitial
        ? 'A semana contém carga inicial acumulada do início da série; não há denominador semanal comparável.'
        : !w.hasPpSpendCoverage
          ? 'A captura semanal de PP não foi conciliada. Não calculamos CAC de grupo usando apenas captura de PD.'
          : `Captura da semana ÷ cards enviados na mesma semana. ${w.spendNote}. Não representa uma coorte.`;
    } else if (detailKey === 'mql') {
      items = [['MQLs da semana', fmtNum(w.mql)]];
      explain = w.isBulkInitial
        ? 'Carga inicial acumulada; não corresponde aos sete dias.'
        : `Soma dos registros operacionais da semana (${fmtDateDdMm(w.start)} a ${fmtDateDdMm(w.end)}).`;
    } else if (detailKey === 'origin') {
      items = [
        ['Pago', fmtNum(w.paid), fmtPct100(w.paidPct, 2)],
        ['Orgânico*', fmtNum(w.organic), fmtPct100(w.organicPct, 2)],
        ['Total CRM', fmtNum(w.originTotal)],
        ['Sem origem', fmtNum(w.unknown), 'Incluídos em orgânico*'],
      ];
      explain =
        'RD CRM: funil SDR, Qualificado = Sim, data de criação da negociação dentro da semana (horário de São Paulo). Pago: Busca Paga e Outros | paid. As demais origens são classificadas como orgânico*, inclusive desconhecidas. O total não é o mesmo universo do KPI operacional.';
    } else if (detailKey === 'conv') {
      items = [
        ['Conversão da semana', fmtPct100(w.conv, 2)],
        ['MQLs', fmtNum(w.mql)],
        ['Cards enviados', fmtNum(w.card)],
        ['Cards PD', fmtNum(w.pd)],
        ['Cards PP', fmtNum(w.pp)],
      ];
      explain = w.isBulkInitial
        ? 'Carga inicial acumulada: sem razão semanal comparável.'
        : 'Cards enviados / MQLs operacionais da semana. Os volumes podem pertencer a coortes diferentes.';
    } else if (detailKey === 'time') {
      items = [
        ['Mediana da semana', w.time.n > 0 ? fmtDaysLong(w.time.median) : 'Sem amostra'],
        ['Média da semana', w.time.n > 0 ? fmtDaysLong(w.time.mean) : 'Sem amostra'],
        ['Vendidos SDR', fmtNum(w.time.n)],
      ];
      explain =
        'RD CRM: negócios vendidos no funil SDR, Qualificado = Sim, com fechamento dentro da semana em horário de São Paulo. Duração = fechamento menos criação. Amostras pequenas devem ser interpretadas com cautela.';
    } else if (detailKey === 'share') {
      items = [['Share of Search semanal', 'Mensal', 'Sem fotografia semanal']];
      explain =
        'A série Semrush preservada é mensal. O valor mensal não é repetido como se fosse um dado da semana.';
    } else if (detailKey === 'hours') {
      items = [
        [
          'Horas economizadas na semana',
          okNum(w.hours) ? fmtHours(w.hours) : 'Sem dados',
          okNum(w.hours)
            ? `${okNum(w.registrosProdutividade) ? `${fmtNum(w.registrosProdutividade)} reg. válidos` : 'Coletado'}`
            : 'Sem registros',
        ],
        [
          'Horas economizadas no mês',
          okNum(s.hours) ? fmtHours(s.hours) : 'Sem dados',
          okNum(s.hours)
            ? `${okNum(lastM.registrosProdutividade) ? `${fmtNum(lastM.registrosProdutividade)} reg. válidos` : 'Coletado'}`
            : 'Sem registros',
        ],
      ];
      explain =
        'Preenchimento semanal pela equipe no Forms e consolidação mensal por data de referência. Registros sem data válida ou sem frequência ficam separados e não entram no total validado.';
    }

    return (
      <section className="panel">
        <h3>Última semana completa · {formatEffWeekLabel(w)}</h3>
        <div className="detail-grid">
          {items.map(([label, val, noteText]) => (
            <div className="detail-stat" key={label}>
              <label>{label}</label>
              <b>{val}</b>
              {noteText && <small>{noteText}</small>}
            </div>
          ))}
        </div>
        <div className="note">{explain}</div>
      </section>
    );
  };

  // Covered splits for investment composition
  const coveredSplits = selectedMonths.filter((r) => Boolean(r.investSplit));
  const dailyMonths = selectedMonths.filter((r) => r.dailyCurve.length > 0);
  const activeDailyMonth = dailyMonths.at(-1) || null;

  const portal = (
    <div
      className="dash-drawer-backdrop eff-drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="dash-drawer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="effDrawerTitle"
      >
        <div className="dash-drawer-header">
          <div>
            <h2 id="effDrawerTitle">{EFF_TITLES[detailKey]}</h2>
            <p>
              {formatEffPeriodLabel(selectedMonths)} · Grupo PD / PP
              {detailKey === 'share' ? ' · PD' : ''} · Semana {formatEffWeekLabel(w)}
            </p>
          </div>
          <button
            type="button"
            className="dash-drawer-close"
            onClick={onClose}
            aria-label="Fechar detalhes"
          >
            ×
          </button>
        </div>

        <div className="dash-drawer-body">
          <div className="drawer-nav">
            <div className="eff-switch">
              <button
                type="button"
                className={chartWindow === 'all' ? 'active' : ''}
                onClick={() => setChartWindow('all')}
              >
                Ano inteiro
              </button>
              <button
                type="button"
                className={chartWindow === 'selected' ? 'active' : ''}
                onClick={() => setChartWindow('selected')}
              >
                Período selecionado
              </button>
            </div>
            <button type="button" className="eff-control" onClick={onExportCsv}>
              ⇩ CSV do período
            </button>
          </div>

          {/* STATS SUMMARY */}
          {detailKey === 'invest' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>Investimento realizado</label>
                <b>{fmtMoney(s.invest)}</b>
              </div>
              <div className="detail-stat">
                <label>Orçamento consolidado</label>
                <b>{fmtMoney(s.budget)}</b>
                <small>
                  {s.budgetConfirmed
                    ? 'Confirmado no Hub'
                    : 'Referência configurada'}
                </small>
              </div>
              <div className="detail-stat">
                <label>Consumo do orçamento</label>
                <b>{fmtPct100(s.budgetUse, 2)}</b>
              </div>
              <div className="detail-stat">
                <label>{s.invest > s.budget ? 'Excesso' : 'Saldo'}</label>
                <b>{fmtMoney(Math.abs(s.budget - s.invest))}</b>
              </div>
              <div className="detail-stat">
                <label>Captura (CAC)</label>
                <b>{fmtMoney(s.capture)}</b>
              </div>
              <div className="detail-stat">
                <label>Sem captura</label>
                <b>{fmtMoney(s.noncapture)}</b>
              </div>
            </div>
          )}

          {detailKey === 'cac' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>CAC no período</label>
                <b>{moneyOrDash(s.cac)}</b>
              </div>
              <div className="detail-stat">
                <label>Captura</label>
                <b>{fmtMoney(s.capture)}</b>
                <small>Google Ads + Meta Ads</small>
              </div>
              <div className="detail-stat">
                <label>Cards enviados</label>
                <b>{fmtNum(s.card)}</b>
              </div>
              <div className="detail-stat">
                <label>Meta de referência</label>
                <b>{fmtMoney(goals.cac)}</b>
              </div>
              <div className="detail-stat">
                <label>Diferença vs. meta</label>
                <b>{okNum(s.cac) ? fmtMoney(s.cac - goals.cac) : '—'}</b>
              </div>
              <div className="detail-stat">
                <label>Orçamento de mídia</label>
                <b>{fmtMoney(s.budget)}</b>
                <small>{fmtPct100(s.budgetUse, 2)} realizado (total, não CAC)</small>
              </div>
            </div>
          )}

          {detailKey === 'mql' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>MQLs operacionais</label>
                <b>{fmtNum(s.mql)}</b>
              </div>
              <div className="detail-stat">
                <label>Meta de referência</label>
                <b>{fmtNum(goals.mql * selectedMonths.length)}</b>
              </div>
              <div className="detail-stat">
                <label>Atingimento</label>
                <b>{fmtPct100((100 * s.mql) / Math.max(goals.mql * selectedMonths.length, 1), 1)}</b>
              </div>
            </div>
          )}

          {detailKey === 'origin' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>MQLs pagos</label>
                <b>{fmtNum(s.paid)}</b>
                <small>{fmtPct100(s.paidPct, 2)}</small>
              </div>
              <div className="detail-stat">
                <label>MQLs orgânicos*</label>
                <b>{fmtNum(s.organic)}</b>
                <small>{fmtPct100(s.organicPct, 2)}</small>
              </div>
              <div className="detail-stat">
                <label>Total CRM</label>
                <b>{fmtNum(s.originTotal)}</b>
              </div>
              <div className="detail-stat">
                <label>Sem origem identificada</label>
                <b>{fmtNum(s.unknown)}</b>
                <small>Incluídos em orgânico*</small>
              </div>
              <div className="detail-stat">
                <label>Orgânico sem desconhecidos</label>
                <b>{fmtNum(s.organic - s.unknown)}</b>
                <small>Demais fontes não pagas por regra</small>
              </div>
              <div className="detail-stat">
                <label>Diferença CRM × KPI</label>
                <b>{fmtNum(s.originTotal - s.mql)}</b>
                <small>Universos diferentes</small>
              </div>
            </div>
          )}

          {detailKey === 'conv' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>Conversão operacional</label>
                <b>{fmtPct100(s.conv, 2)}</b>
              </div>
              <div className="detail-stat">
                <label>MQLs</label>
                <b>{fmtNum(s.mql)}</b>
              </div>
              <div className="detail-stat">
                <label>Cards enviados</label>
                <b>{fmtNum(s.card)}</b>
              </div>
              <div className="detail-stat">
                <label>Cards PD</label>
                <b>{fmtNum(s.pd)}</b>
              </div>
              <div className="detail-stat">
                <label>Cards PP</label>
                <b>{fmtNum(s.pp)}</b>
              </div>
              <div className="detail-stat">
                <label>Meta de cards (referência)</label>
                <b>{fmtNum(goals.card * selectedMonths.length)}</b>
              </div>
            </div>
          )}

          {detailKey === 'time' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>Mediana</label>
                <b>{fmtDaysLong(s.time.median)}</b>
              </div>
              <div className="detail-stat">
                <label>Média</label>
                <b>{fmtDaysLong(s.time.mean)}</b>
              </div>
              <div className="detail-stat">
                <label>Negociações</label>
                <b>{fmtNum(s.time.n)}</b>
              </div>
              <div className="detail-stat">
                <label>75% em até</label>
                <b>{fmtDaysLong(s.time.p75)}</b>
              </div>
              <div className="detail-stat">
                <label>Até 15 dias</label>
                <b>
                  {s.time.n > 0
                    ? fmtPct100((100 * (s.time.bands[0] + s.time.bands[1])) / s.time.n, 1)
                    : '—'}
                </b>
              </div>
              <div className="detail-stat">
                <label>Maior duração</label>
                <b>{fmtDaysLong(s.time.max)}</b>
              </div>
            </div>
          )}

          {detailKey === 'share' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>Share of Search PD</label>
                <b>{fmtPct100(s.share, 2)}</b>
                <small>Último mês do período</small>
              </div>
              <div className="detail-stat">
                <label>{dataset.months[0]?.name || 'Janeiro'}</label>
                <b>{fmtPct100(firstMonthShare, 2)}</b>
              </div>
              <div className="detail-stat">
                <label>Variação desde o início</label>
                <b>
                  {okNum(s.share) && okNum(firstMonthShare)
                    ? `${s.share - firstMonthShare >= 0 ? '+' : ''}${fmtNum(s.share - firstMonthShare, 2)} p.p.`
                    : '—'}
                </b>
              </div>
              <div className="detail-stat">
                <label>Marcas comparadas</label>
                <b>{brands.length || 5}</b>
                <small>Semrush · Brasil</small>
              </div>
              <div className="detail-stat">
                <label>Mês de referência</label>
                <b>{lastM.name}</b>
              </div>
              <div className="detail-stat">
                <label>Escopo</label>
                <b>PD</b>
                <small>PP não validado</small>
              </div>
            </div>
          )}

          {detailKey === 'hours' && (
            <div className="detail-grid">
              <div className="detail-stat">
                <label>Horas economizadas</label>
                <b>{okNum(s.hours) ? fmtHours(s.hours, 1) : '—'}</b>
                <small>{okNum(s.hours) ? 'Coleta mensal confirmada' : 'Aguardando coleta'}</small>
              </div>
              <div className="detail-stat">
                <label>Registros recebidos</label>
                <b>{fmtNum(lastM.registrosProdutividade ?? 0)}</b>
                <small>Na verificação da planilha de respostas</small>
              </div>
              <div className="detail-stat">
                <label>Áreas monitoradas</label>
                <b>Marketing</b>
                <small>Toda a equipe</small>
              </div>
            </div>
          )}

          {/* WEEKLY SNAPSHOT PANEL */}
          {renderWeeklyPanel()}

          {/* EVOLUTION CHART */}
          <section className="panel">
            <h3>Evolução mensal</h3>
            {detailKey === 'invest' && (
              <DashEvolutionChart
                data={hist}
                getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                isSelected={(r) => selectedIdxSet.has(r.i)}
                series={[
                  { name: 'Realizado', color: '#2363ad', get: (r) => r.invest },
                  { name: 'Orçamento de referência', color: '#b45309', get: (r) => r.budget },
                ]}
                formatY={(v) => `${fmtNum(v / 1000, 0)} mil`}
                formatTooltip={(v) => fmtMoney(v)}
              />
            )}
            {detailKey === 'cac' && (
              <DashEvolutionChart
                data={hist}
                getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                isSelected={(r) => selectedIdxSet.has(r.i)}
                series={[{ name: 'CAC calculado', color: '#2363ad', get: (r) => r.cac }]}
                target={goals.cac}
                targetLabel="Meta"
                formatY={(v) => fmtMoney(v).replace(/,\d\d$/, '')}
                formatTooltip={(v) => fmtMoney(v)}
              />
            )}
            {detailKey === 'mql' && (
              <DashEvolutionChart
                data={hist}
                getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                isSelected={(r) => selectedIdxSet.has(r.i)}
                type="bar"
                series={[{ name: 'MQLs', color: '#2363ad', get: (r) => r.mql }]}
                target={goals.mql}
                targetLabel="Meta"
              />
            )}
            {detailKey === 'origin' && (
              <DashEvolutionChart
                data={hist}
                getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                isSelected={(r) => selectedIdxSet.has(r.i)}
                type="stack"
                series={[
                  { name: 'Pago', color: '#2363ad', get: (r) => r.paid },
                  { name: 'Orgânico*', color: '#21a76b', get: (r) => r.organic },
                ]}
              />
            )}
            {detailKey === 'conv' && (
              <DashEvolutionChart
                data={hist}
                getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                isSelected={(r) => selectedIdxSet.has(r.i)}
                series={[{ name: 'Conversão operacional', color: '#2363ad', get: (r) => r.conv }]}
                formatY={(v) => fmtPct100(v, 0)}
                formatTooltip={(v) => fmtPct100(v, 2)}
              />
            )}
            {detailKey === 'time' && (
              <DashEvolutionChart
                data={hist}
                getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                isSelected={(r) => selectedIdxSet.has(r.i)}
                series={[
                  { name: 'Média', color: '#94a3b8', get: (r) => r.time.mean },
                  { name: 'Mediana', color: '#2363ad', get: (r) => r.time.median },
                ]}
                formatY={(v) => `${fmtNum(v, 0)} d`}
                formatTooltip={(v) => fmtDaysLong(v)}
              />
            )}
            {detailKey === 'share' && (
              <DashEvolutionChart
                data={hist}
                getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                isSelected={(r) => selectedIdxSet.has(r.i)}
                series={[{ name: 'Share of Search PD', color: '#2363ad', get: (r) => r.share }]}
                formatY={(v) => fmtPct100(v, 0)}
                formatTooltip={(v) => fmtPct100(v, 2)}
              />
            )}
            {detailKey === 'hours' &&
              (hist.some((r) => okNum(r.hours)) ? (
                <DashEvolutionChart
                  data={hist}
                  getLabel={(r) => `${r.short}${r.isPartial ? '*' : ''}`}
                  isSelected={(r) => selectedIdxSet.has(r.i)}
                  type="bar"
                  series={[{ name: 'Horas economizadas', color: '#2363ad', get: (r) => r.hours }]}
                  formatY={(v) => fmtHours(v, 1)}
                />
              ) : (
                <div className="eff-collect">
                  A série de produtividade será construída a partir das respostas do Forms.
                  <br />
                  Não há valores mensais confirmados na coleta atual.
                </div>
              ))}
          </section>

          {/* BASE MENSAL TABLE */}
          <section className="panel">
            <h3>Base mensal</h3>
            <div className="table-wrap">
              {detailKey === 'invest' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Realizado</th>
                      <th>Orçamento</th>
                      <th>% utilizado</th>
                      <th>Saldo (+) / excesso (−)</th>
                      <th>Situação da meta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td>{fmtMoney(r.invest)}</td>
                        <td>{fmtMoney(r.budget)}</td>
                        <td>{fmtPct100((100 * r.invest) / r.budget, 2)}</td>
                        <td>{fmtMoney(r.budget - r.invest)}</td>
                        <td>{r.budgetConfirmed ? 'Confirmado' : 'Referência'}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>{tLabel}</td>
                      <td>{fmtMoney(pTotal.invest)}</td>
                      <td>{fmtMoney(pTotal.budget)}</td>
                      <td>{fmtPct100(pTotal.budgetUse, 2)}</td>
                      <td>{fmtMoney(pTotal.budget - pTotal.invest)}</td>
                      <td>{pTotal.budgetConfirmed ? 'Confirmado' : 'Inclui referência'}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {detailKey === 'cac' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Captura (R$)</th>
                      <th>Cards</th>
                      <th>CAC calculado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td>{fmtMoney(r.capture)}</td>
                        <td>{fmtNum(r.card)}</td>
                        <td>{moneyOrDash(r.cac)}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>{tLabel}</td>
                      <td>{fmtMoney(pTotal.capture)}</td>
                      <td>{fmtNum(pTotal.card)}</td>
                      <td>{moneyOrDash(pTotal.cac)}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {detailKey === 'mql' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>MQLs</th>
                      <th>Meta</th>
                      <th>Atingimento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td>{fmtNum(r.mql)}</td>
                        <td>{fmtNum(goals.mql)}</td>
                        <td>{fmtPct100((100 * r.mql) / goals.mql, 1)}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>{tLabel}</td>
                      <td>{fmtNum(pTotal.mql)}</td>
                      <td>{fmtNum(goals.mql * hist.length)}</td>
                      <td>{fmtPct100((100 * pTotal.mql) / Math.max(goals.mql * hist.length, 1), 1)}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {detailKey === 'origin' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Pago</th>
                      <th>Orgânico*</th>
                      <th>Total CRM</th>
                      <th>% Pago</th>
                      <th>% Org.</th>
                      <th>Sem origem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td>{fmtNum(r.paid)}</td>
                        <td>{fmtNum(r.organic)}</td>
                        <td>{fmtNum(r.originTotal)}</td>
                        <td>{fmtPct100(r.paidPct, 2)}</td>
                        <td>{fmtPct100(r.organicPct, 2)}</td>
                        <td>{fmtNum(r.unknown)}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>{tLabel}</td>
                      <td>{fmtNum(pTotal.paid)}</td>
                      <td>{fmtNum(pTotal.organic)}</td>
                      <td>{fmtNum(pTotal.originTotal)}</td>
                      <td>{fmtPct100(pTotal.paidPct, 2)}</td>
                      <td>{fmtPct100(pTotal.organicPct, 2)}</td>
                      <td>{fmtNum(pTotal.unknown)}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {detailKey === 'conv' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>MQLs</th>
                      <th>Cards</th>
                      <th>PD</th>
                      <th>PP</th>
                      <th>Conversão</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td>{fmtNum(r.mql)}</td>
                        <td>{fmtNum(r.card)}</td>
                        <td>{fmtNum(r.pd)}</td>
                        <td>{fmtNum(r.pp)}</td>
                        <td>{fmtPct100(r.conv, 2)}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>{tLabel}</td>
                      <td>{fmtNum(pTotal.mql)}</td>
                      <td>{fmtNum(pTotal.card)}</td>
                      <td>{fmtNum(pTotal.pd)}</td>
                      <td>{fmtNum(pTotal.pp)}</td>
                      <td>{fmtPct100(pTotal.conv, 2)}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {detailKey === 'time' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Vendidos SDR</th>
                      <th>Média</th>
                      <th>Mediana</th>
                      <th>P75</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td>{fmtNum(r.time.n)}</td>
                        <td>{fmtDaysLong(r.time.mean)}</td>
                        <td>{fmtDaysLong(r.time.median)}</td>
                        <td>{fmtDaysLong(r.time.p75)}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>{tLabel}</td>
                      <td>{fmtNum(pTotal.time.n)}</td>
                      <td>{fmtDaysLong(pTotal.time.mean)}</td>
                      <td>{fmtDaysLong(pTotal.time.median)}</td>
                      <td>{fmtDaysLong(pTotal.time.p75)}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {detailKey === 'share' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Share of Search PD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td>{fmtPct100(r.share, 2)}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>Último mês</td>
                      <td>{fmtPct100(pTotal.share, 2)}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {detailKey === 'hours' && (
                <table>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Horas economizadas</th>
                      <th>Registros</th>
                      <th>Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hist.map((r) => (
                      <tr key={r.month} className={selectedIdxSet.has(r.i) ? 'selected' : ''}>
                        <td>{r.name}{r.isPartial ? '*' : ''}</td>
                        <td className={!okNum(r.hours) ? 'missing' : ''}>
                          {okNum(r.hours) ? fmtHours(r.hours) : 'Sem dados'}
                        </td>
                        <td>{okNum(r.registrosProdutividade) ? fmtNum(r.registrosProdutividade) : '—'}</td>
                        <td>{okNum(r.hours) ? 'Coletado' : 'Sem dados'}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>Consolidado</td>
                      <td>{okNum(pTotal.hours) ? fmtHours(pTotal.hours) : 'Sem dados'}</td>
                      <td>—</td>
                      <td>{okNum(pTotal.hours) ? 'Coletado' : 'Sem dados'}</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </section>

          {/* SPECIAL PANELS */}
          {detailKey === 'invest' && (
            <>
              <section className="panel">
                <h3>Composição do investimento</h3>
                {!coveredSplits.length ? (
                  <div className="note">
                    A divisão PD/PP por tipo de investimento não foi conciliada antes da cobertura atual. O total e o CAC históricos foram preservados.
                  </div>
                ) : (
                  (() => {
                    const cPD = coveredSplits.reduce((a, r) => a + (r.investSplit?.capturePD || 0), 0);
                    const cPP = coveredSplits.reduce((a, r) => a + (r.investSplit?.capturePP || 0), 0);
                    const nPD = coveredSplits.reduce((a, r) => a + (r.investSplit?.nonCapturePD || 0), 0);
                    const nPP = coveredSplits.reduce((a, r) => a + (r.investSplit?.nonCapturePP || 0), 0);
                    const grp = coveredSplits.reduce((a, r) => a + (r.investSplit?.groupExcluded || 0), 0);
                    const totPD = cPD + nPD;
                    const totPP = cPP + nPP;
                    const totAll = totPD + totPP;
                    return (
                      <>
                        <p>
                          Divisão conciliada:{' '}
                          {coveredSplits.length === 1
                            ? `${coveredSplits[0].name}/${coveredSplits[0].month.slice(0, 4)}`
                            : `${coveredSplits[0].short} a ${coveredSplits.at(-1)!.short}/${coveredSplits.at(-1)!.month.slice(0, 4)}`}
                          {lastM.corteInvest ? ` · corte ${fmtDateDdMm(lastM.corteInvest)}` : ''}.{' '}
                          {coveredSplits.length < selectedMonths.length
                            ? 'Cobertura parcial do período selecionado.'
                            : ''}
                        </p>
                        <div className="detail-grid">
                          <div className="detail-stat">
                            <label>PD · total</label>
                            <b>{fmtMoney(totPD)}</b>
                            <small>{fmtPct100(totAll > 0 ? (100 * totPD) / totAll : 0, 1)} do total</small>
                          </div>
                          <div className="detail-stat">
                            <label>PP · total</label>
                            <b>{fmtMoney(totPP)}</b>
                            <small>{fmtPct100(totAll > 0 ? (100 * totPP) / totAll : 0, 1)} do total</small>
                          </div>
                          <div className="detail-stat">
                            <label>Captura</label>
                            <b>{fmtMoney(cPD + cPP)}</b>
                          </div>
                        </div>
                        <div className="table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>Operação</th>
                                <th>Captura (CAC)</th>
                                <th>Sem captura</th>
                                <th>Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td>PD</td>
                                <td>{fmtMoney(cPD)}</td>
                                <td>{fmtMoney(nPD)}</td>
                                <td>{fmtMoney(totPD)}</td>
                              </tr>
                              <tr>
                                <td>PP</td>
                                <td>{fmtMoney(cPP)}</td>
                                <td>{fmtMoney(nPP)}</td>
                                <td>{fmtMoney(totPP)}</td>
                              </tr>
                              <tr className="total">
                                <td>Total</td>
                                <td>{fmtMoney(cPD + cPP)}</td>
                                <td>{fmtMoney(nPD + nPP)}</td>
                                <td>{fmtMoney(totAll)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        {grp > 0 && (
                          <div className="note">
                            Grupo PD: {fmtMoney(grp)} — valor separado, não entra no total nem no CAC.
                          </div>
                        )}
                        <div className="note">
                          Não há rateio de orçamento validado para PD, PP ou plataformas.
                        </div>
                      </>
                    );
                  })()
                )}
              </section>

              {activeDailyMonth && (
                <section className="panel">
                  <h3>
                    Acumulado diário vs. orçamento pro-rata · {activeDailyMonth.name}/
                    {activeDailyMonth.month.slice(0, 4)}
                  </h3>
                  <DailyBudgetChart
                    points={activeDailyMonth.dailyCurve}
                    budget={activeDailyMonth.budget}
                    monthTitle={activeDailyMonth.name}
                  />
                  <div className="note">
                    Fonte: Metas de KPIs, PERFORMANCE E INBOUND MARKETING. Curva por data de registro; dias sem lançamento mantêm o acumulado (não significam gasto zero). Orçamento pro-rata = {fmtMoney(activeDailyMonth.budget)} × dia / {activeDailyMonth.dailyCurve.length}.
                  </div>
                </section>
              )}
            </>
          )}

          {detailKey === 'time' && (
            <section className="panel">
              <h3>Distribuição no período selecionado</h3>
              {[
                'Até 7 dias',
                'Mais de 7 a 15 dias',
                'Mais de 15 a 30 dias',
                'Mais de 30 a 60 dias',
                'Acima de 60 dias',
              ].map((lbl, idx) => {
                const count = s.time.bands[idx];
                const pctVal = s.time.n > 0 ? (100 * count) / s.time.n : 0;
                return (
                  <div key={lbl}>
                    <div className="dist-row">
                      <span>{lbl}</span>
                      <b>
                        {fmtNum(count)} · {fmtPct100(pctVal, 1)}
                      </b>
                    </div>
                    <div className="eff-track">
                      <div className="eff-fill" style={{ width: `${Math.min(100, pctVal)}%` }} />
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {detailKey === 'share' && brands.length > 0 && (
            <section className="panel">
              <h3>Cesta de referência</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Marca</th>
                      <th>Volume estimado</th>
                      <th>Participação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brands.map((b) => (
                      <tr key={b.brand}>
                        <td>{b.brand}</td>
                        <td>{fmtNum(b.volume)}</td>
                        <td>{fmtPct100(brandsTotal > 0 ? (100 * b.volume) / brandsTotal : 0, 2)}</td>
                      </tr>
                    ))}
                    <tr className="total">
                      <td>Total</td>
                      <td>{fmtNum(brandsTotal)}</td>
                      <td>100%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="note">
                Estimativa Semrush Brasil para os termos de marca da cesta de referência.
              </div>
            </section>
          )}

          {detailKey === 'hours' && (
            <section className="panel">
              <h3>Estrutura de coleta e pendências</h3>
              {(okNum(dataset.hoursPending.pendingHours) || okNum(dataset.hoursPending.noFreqCount)) && (
                <div className="detail-grid" style={{ marginBottom: 12 }}>
                  <div className="detail-stat">
                    <label>Pendentes de data válida</label>
                    <b>{okNum(dataset.hoursPending.pendingHours) ? fmtHours(dataset.hoursPending.pendingHours) : '0 h'}</b>
                    <small>{okNum(dataset.hoursPending.pendingCount) ? `${fmtNum(dataset.hoursPending.pendingCount)} registro(s) excluído(s)` : 'Sem pendências'}</small>
                  </div>
                  <div className="detail-stat">
                    <label>Sem frequência</label>
                    <b>{okNum(dataset.hoursPending.noFreqCount) ? fmtNum(dataset.hoursPending.noFreqCount) : '0'}</b>
                    <small>Registro(s) sem frequência informada</small>
                  </div>
                </div>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Campo</th>
                      <th>Uso</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Data de referência</td>
                      <td>Competência mensal</td>
                    </tr>
                    <tr>
                      <td>Área / colaborador</td>
                      <td>Consolidar produtividade</td>
                    </tr>
                    <tr>
                      <td>Atividade / ferramenta</td>
                      <td>Classificar entregas</td>
                    </tr>
                    <tr>
                      <td>Quantidade</td>
                      <td>Multiplicador</td>
                    </tr>
                    <tr>
                      <td>Tempo manual e com IA (min)</td>
                      <td>Calcular economia líquida</td>
                    </tr>
                    <tr>
                      <td>Base da estimativa</td>
                      <td>Qualidade da medição</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="note">
                Planilha conectada ao Forms. Registros pendentes de data válida ou sem frequência não entram no total validado. O histórico acumulado de horas do painel KPI não é atribuído a meses individuais sem competência validada.
              </div>
            </section>
          )}

          {/* METODOLOGIA E FONTES */}
          <section className="panel">
            <h3>Metodologia e fontes</h3>
            <p>
              {detailKey === 'invest' &&
                'Investimento total = captura PD + captura PP + sem captura PD + sem captura PP. Grupo PD separado não entra no total. O CAC utiliza apenas captura.'}
              {detailKey === 'cac' &&
                'CAC = investimento em mídia de captura (Meta Ads + Google Ads) ÷ cards enviados. Para períodos de vários meses, usa-se a soma dos gastos dividida pela soma dos cards, sem tirar média simples dos CACs.'}
              {detailKey === 'mql' &&
                'Volume mensal de leads qualificados da planilha operacional de KPIs. Não substituído pela contagem do CRM por mês de criação.'}
              {detailKey === 'origin' &&
                'Negociações do funil SDR com Qualificado = Sim, agrupadas por mês de criação. Pago: Google, Meta e outras fontes com sinal de mídia paga. Orgânico*: todas as demais fontes, inclusive tráfego direto, formulários, referências e origem vazia, conforme regra definida para este dashboard.'}
              {detailKey === 'conv' &&
                'Razão operacional: cards efetivamente enviados no período ÷ MQLs do mesmo período × 100. Os dois volumes podem pertencer a coortes diferentes.'}
              {detailKey === 'time' &&
                'Tempo entre a criação da negociação e o fechamento como Vendido no SDR, considerando Qualificado = Sim. Média e mediana de períodos são calculadas sobre as durações individuais combinadas da aba DASH TEMPOS COMERCIAIS.'}
              {detailKey === 'share' &&
                'Volume estimado de buscas pela marca Próximo Degrau dividido pela soma dos volumes estimados das cinco marcas de referência (Semrush Brasil). Para períodos acumulados utiliza-se o último mês.'}
              {detailKey === 'hours' &&
                'Horas economizadas = (tempo manual − tempo com IA/automação) × entregas ÷ 60. Sem respostas mensais confirmadas para o período, o card exibe “—” e mantém o alerta de coleta em implantação.'}
            </p>
            {detailKey === 'origin' && (
              <div className="note warn">
                Os volumes do CRM por data de criação não são forçados a coincidir com os MQLs operacionais por data de lançamento. A classificação sem origem em orgânico* é convenção acordada para o painel.
              </div>
            )}
            {detailKey === 'time' && (
              <div className="note warn">
                A data de entrada em Qualificado e a data de envio individual ao jurídico não estão conciliadas no histórico completo; mede-se criação até fechamento Vendido no SDR.
              </div>
            )}
            {detailKey === 'invest' && renderLinks(['kpi', 'hub', 'exec'])}
            {detailKey === 'cac' && renderLinks(['kpi', 'exec'])}
            {detailKey === 'mql' && renderLinks(['kpi'])}
            {detailKey === 'origin' && renderLinks(['hub'])}
            {detailKey === 'conv' && renderLinks(['kpi', 'hub'])}
            {detailKey === 'time' && renderLinks(['hub'])}
            {detailKey === 'share' && renderLinks(['exec'])}
            {detailKey === 'hours' && renderLinks(['prod'])}
          </section>
        </div>
      </section>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(portal, document.body) : portal;
};
