import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MetaCreativesPanel } from './MetaCreativesPanel';
import {
  ExecDataset,
  ExecMonth,
  ExecUnitFilter,
  ExecViewMode,
  formatExecPeriodLabel,
  formatExecWeekName,
  getExecAcquisitionRange,
  getExecAnnualAvgTotals,
  getExecExpectedWeekRange,
  getExecLegalAcquisitionSummary,
  getExecLpPeriodRows,
  getExecLpPeriodTotals,
  getExecLpTrafficInfo,
  getExecMonthEnd,
  getExecMonthMedia,
  getExecMonthStock,
  getExecOfficialInvestment,
  getExecPpAds,
  getExecReferenceWeek,
  getExecRollingCacAt,
  getExecShareOfSearchInfo,
  getExecSqlPeriodSummary,
  getExecUnitMedia,
  getExecWeekLP,
  getExecWeekMedia,
  getExecYearWeeklyRef,
  getRecruitmentCampaignBreakdown,
  getRecruitmentMonthlySeries,
  getRecruitmentPeriodSummary,
  getRecruitmentWeeklySeries,
  summarizeMetaCreatives,
} from '../../data/execEngine';
import { selectLatestMetaCreativeSnapshots } from '../../data/dashTabs';
import {
  addDaysIso,
  csvEscape,
  divStrict,
  downloadCsvFile,
  fmtDateDdMm,
  fmtDateDdMmYyyy,
  fmtDaysLong,
  fmtDaysShort,
  fmtHours,
  fmtMonthOnlyName,
  fmtMonthShort,
  fmtMoney,
  fmtNum,
  fmtPctFrac,
  okNum,
  sumPartial,
  sumStrict,
} from '../../data/dashUtils';
import { DashEvolutionChart } from '../shared/DashSvgChart';
import { ExecDetailId } from './ExecAnswersView';
import { ExecShareOfSearchDrawer } from './ExecShareOfSearchDrawer';
import { ExecVisitorsDrawer } from './ExecVisitorsDrawer';
import { isTmeEstimatedWeek, TmeEstimatedBadge } from './TmeEstimatedBadge';

const TITLES: Record<ExecDetailId, string> = {
  brand: 'Share of Search',
  creative: 'Novos criativos — Meta Ads',
  investment: 'Investimento em mídia',
  mql: 'MQLs na semana',
  sql: 'SQL',
  projection: 'Leads qualificados (MQL)',
  meet: 'Reuniões realizadas',
  consultasAgendadas: 'Consultas agendadas',
  cards: 'Cards pré-esteira jurídica / leads vendidos',
  cac: 'CAC das últimas quatro semanas',
  funnel: 'Funil comercial (razão entre volumes)',
  queue: 'Estoque atual da esteira jurídica',
  continuity: 'Desistência na liminar × início clínico',
  first: 'Tempo médio até atendimento',
  acq: 'Tempo de aquisição jurídica (MQL → ADV)',
  lp: 'Visitas ao site e às landing pages',
  siteLeads: 'Leads gerados pelos cinco formulários',
  siteMql: 'Quantos leads do site viraram MQL?',
  siteRate: 'Relação entre visitas e MQLs do site',
  quality: 'Fontes, critérios e cobertura',
};

const NAV_ORDER: ExecDetailId[] = [
  'brand',
  'creative',
  'lp',
  'siteLeads',
  'siteMql',
  'investment',
  'projection',
  'sql',
  'meet',
  'consultasAgendadas',
  'cards',
  'cac',
  'funnel',
  'queue',
  'continuity',
  'first',
  'acq',
];

interface Props {
  detailId: ExecDetailId | null;
  onClose: () => void;
  onNavigate: (id: ExecDetailId) => void;
  dataset: ExecDataset;
  view: ExecViewMode;
  unit: ExecUnitFilter;
  selectedMonths: ExecMonth[];
  selectedWeekStart: string;
  onToast: (msg: string) => void;
  loadError?: string | null;
}

interface HistoryBlockProps {
  title?: string;
  dataset: ExecDataset;
  selectedMonth: string;
  fields: { name: string; color?: string; get: (m: ExecMonth) => number | null | undefined }[];
  formatY?: (v: number) => string;
  formatTooltip?: (v: number) => string;
}

const ExecHistoryPanel: React.FC<HistoryBlockProps> = ({
  title = 'Histórico mensal',
  dataset,
  selectedMonth,
  fields,
  formatY = (v) => fmtNum(v, 0),
  formatTooltip,
}) => {
  const ms = dataset.months;
  const endIdx = Math.max(0, ms.findIndex((x) => x.month === selectedMonth));
  const defaultFrom = ms[Math.max(0, endIdx - 5)]?.month || ms[0]?.month || '';
  const defaultTo = ms[endIdx]?.month || ms.at(-1)?.month || '';

  const [fromM, setFromM] = useState(defaultFrom);
  const [toM, setToM] = useState(defaultTo);
  const [span, setSpan] = useState<3 | 6 | 11 | 'custom'>(6);

  useEffect(() => {
    setFromM(ms[Math.max(0, endIdx - 5)]?.month || ms[0]?.month || '');
    setToM(ms[endIdx]?.month || ms.at(-1)?.month || '');
    setSpan(6);
  }, [selectedMonth, ms.length]);

  const applySpan = (n: 3 | 6 | 11) => {
    setSpan(n);
    const end = ms[endIdx]?.month || ms.at(-1)?.month || '';
    const startIdx = n === 11 ? 0 : Math.max(0, endIdx - (n - 1));
    setFromM(ms[startIdx]?.month || ms[0]?.month || '');
    setToM(n === 11 ? ms.at(-1)?.month || end : end);
  };

  const rows = ms.filter((x) => x.month >= fromM && x.month <= toM);
  const colors = ['#245da6', '#63bdd1', '#8d82cc', '#1e9671', '#d98a31'];

  return (
    <section className="panel">
      <h3>{title}</h3>
      <div className="history-controls">
        <label style={{ fontSize: '11px', color: '#62758a' }}>De:</label>
        <select
          className="exec-control"
          value={fromM}
          onChange={(e) => {
            const v = e.target.value;
            setFromM(v);
            if (v > toM) setToM(v);
            setSpan('custom');
          }}
        >
          {ms.map((m) => (
            <option key={m.month} value={m.month}>
              {fmtMonthOnlyName(m.month)} de {m.month.slice(0, 4)}
            </option>
          ))}
        </select>
        <label style={{ fontSize: '11px', color: '#62758a' }}>Até:</label>
        <select
          className="exec-control"
          value={toM}
          onChange={(e) => {
            const v = e.target.value;
            setToM(v);
            if (v < fromM) setFromM(v);
            setSpan('custom');
          }}
        >
          {ms.map((m) => (
            <option key={m.month} value={m.month}>
              {fmtMonthOnlyName(m.month)} de {m.month.slice(0, 4)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`exec-control ${span === 3 ? 'active' : ''}`}
          onClick={() => applySpan(3)}
        >
          Últimos 3 meses
        </button>
        <button
          type="button"
          className={`exec-control ${span === 6 ? 'active' : ''}`}
          onClick={() => applySpan(6)}
        >
          Últimos 6 meses
        </button>
        <button
          type="button"
          className={`exec-control ${span === 11 ? 'active' : ''}`}
          onClick={() => applySpan(11)}
        >
          Tudo
        </button>
      </div>

      <DashEvolutionChart
        data={rows}
        getLabel={(m) => fmtMonthShort(m.month)}
        isSelected={(m) => m.month === selectedMonth}
        series={fields.map((f, idx) => ({
          name: f.name,
          color: f.color || colors[idx % colors.length],
          get: f.get,
        }))}
        type="bar"
        formatY={formatY}
        formatTooltip={formatTooltip}
      />

      <div className="table-wrap" style={{ marginTop: 10 }}>
        <table>
          <thead>
            <tr>
              <th>Mês</th>
              {fields.map((f) => (
                <th key={f.name}>{f.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.month} className={m.month === selectedMonth ? 'selected' : ''}>
                <td>{fmtMonthShort(m.month)}</td>
                {fields.map((f) => {
                  const v = f.get(m);
                  const txt = formatTooltip ? (okNum(v) ? formatTooltip(v) : '—') : formatY(v as number);
                  const display = okNum(v) ? txt : '—';
                  return (
                    <td key={f.name} className={display === '—' ? 'missing' : ''}>
                      {display}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

interface RecruitmentSectionProps {
  dataset: ExecDataset;
  view: ExecViewMode;
  unit: ExecUnitFilter;
  selectedMonths: ExecMonth[];
  selectedWeekStart: string;
}

const RECRUIT_COLORS = {
  google: '#2D5C8A',
  meta: '#5FA8D3',
};

const formatRecruitAxisBrl = (v: number): string => {
  if (v === 0) return 'R$ 0';
  if (Math.abs(v) < 100 || Math.abs(v % 1) >= 0.005) return fmtMoney(v);
  return `R$ ${fmtNum(v, 0)}`;
};

const formatWeekAxisShort = (startIso: string, endIso: string): string => {
  if (!startIso || !endIso) return '—';
  if (startIso === endIso) return fmtDateDdMm(startIso);
  if (startIso.slice(0, 7) === endIso.slice(0, 7)) {
    return `${startIso.slice(8, 10)}–${fmtDateDdMm(endIso)}`;
  }
  return `${fmtDateDdMm(startIso)}–${fmtDateDdMm(endIso)}`;
};

const ExecRecruitmentSection: React.FC<RecruitmentSectionProps> = ({
  dataset,
  view,
  unit,
  selectedMonths,
  selectedWeekStart,
}) => {
  const m = selectedMonths[selectedMonths.length - 1] || dataset.months[dataset.months.length - 1];
  const selectedMonth = m.month;
  const periodLabel = formatExecPeriodLabel(view, selectedMonths);

  const summary = getRecruitmentPeriodSummary(
    dataset,
    view,
    selectedMonths,
    selectedWeekStart,
    unit
  );

  // Monthly history capped strictly at selectedMonth
  const allMonthly = getRecruitmentMonthlySeries(dataset, unit, selectedMonth);
  const endIdx = Math.max(0, allMonthly.length - 1);
  const defaultFrom = allMonthly[Math.max(0, endIdx - 5)]?.month || allMonthly[0]?.month || selectedMonth;
  const defaultTo = allMonthly[endIdx]?.month || selectedMonth;

  const [fromM, setFromM] = useState(defaultFrom);
  const [toM, setToM] = useState(defaultTo);
  const [span, setSpan] = useState<3 | 6 | 'all' | 'custom'>('all');

  useEffect(() => {
    if (!allMonthly.length) return;
    setFromM(allMonthly[0].month);
    setToM(allMonthly[allMonthly.length - 1].month);
    setSpan('all');
  }, [selectedMonth, unit, allMonthly.length]);

  const applyMonthlySpan = (n: 3 | 6 | 'all') => {
    if (!allMonthly.length) return;
    setSpan(n);
    const lastIdx = allMonthly.length - 1;
    const startIdx = n === 'all' ? 0 : Math.max(0, lastIdx - (n - 1));
    setFromM(allMonthly[startIdx].month);
    setToM(allMonthly[lastIdx].month);
  };

  const visibleMonthly = allMonthly.filter((pt) => pt.month >= fromM && pt.month <= toM);

  // Weekly competence selector (capped at selectedMonth)
  const weeklyCompetences = allMonthly.map((pt) => pt.month);
  const [weekComp, setWeekComp] = useState(selectedMonth);

  useEffect(() => {
    setWeekComp(selectedMonth);
  }, [selectedMonth]);

  const activeWeekComp = weeklyCompetences.includes(weekComp) ? weekComp : selectedMonth;
  const weeklySeries = getRecruitmentWeeklySeries(dataset, activeWeekComp, unit);

  // Campaign breakdown
  const campaignMonths = selectedMonths.map((x) => x.month);
  const campaignBreakdown = getRecruitmentCampaignBreakdown(dataset, campaignMonths, unit);

  const googleCut = dataset.recruitment.platformCutoffByPlatform['Google Ads'];
  const metaCut = dataset.recruitment.platformCutoffByPlatform['Meta Ads'];
  const googleCutBr = googleCut ? fmtDateDdMmYyyy(googleCut) : '—';
  const metaCutBr = metaCut ? fmtDateDdMmYyyy(metaCut) : '—';

  const hasUnitCoverage = unit !== 'PP' && (summary.hasAnyUnitData || okNum(summary.ytdTotal));
  const isPartialNotice = unit === 'PP' || summary.periodPartial || summary.ytdPartial;

  const describePlatformStat = (
    val: number | null,
    platformName: 'Google Ads' | 'Meta Ads',
    cutStr: string
  ): string => {
    if (unit === 'PP') return 'Sem cobertura PP';
    if (val === 0) return 'Zero confirmado no período';
    if (val === null) return `Indisponível (corte ${cutStr})`;
    return `Corte ${platformName} até ${cutStr}`;
  };

  return (
    <>
      <section className="panel" aria-label="Investimento em recrutamento">
        <div className="rec-panel-head">
          <h3>Investimento em recrutamento</h3>
          <span className="rec-coverage-badge">
            Google Ads até {googleCutBr} · Meta Ads até {metaCutBr}
          </span>
        </div>

        <div className={`note ${isPartialNotice ? 'warn' : ''}`} style={{ marginTop: 0, marginBottom: 12 }}>
          <strong>Escopo isolado:</strong> campanhas de vagas e recrutamento não compõem o investimento oficial,
          captura operacional, CAC ou saldo de orçamento.{' '}
          {unit === 'PP' ? (
            <span>Não há cobertura de recrutamento para Próximos Passos (PP); valores exibidos como —.</span>
          ) : (
            <span>
              {unit === 'all' && summary.hasPd && !summary.hasPp
                ? 'Cobertura disponível somente para PD (PP sem registros). '
                : ''}
              Valores R$ 0,00 indicam zero confirmado; — indica ausência de cobertura no período.
            </span>
          )}
        </div>

        <div className="detail-grid cols-2">
          <div className="detail-stat">
            <label>
              {summary.isWeeklyGranularity
                ? 'Investimento em recrutamento (semana)'
                : 'Investimento em recrutamento no período'}
            </label>
            <strong>{fmtMoney(summary.periodTotal)}</strong>
            <small>
              {summary.isWeeklyGranularity && summary.weeklySliceLabel
                ? summary.periodCoverageNote
                : `${periodLabel} · ${summary.periodCoverageNote}`}
            </small>
          </div>

          <div className="detail-stat">
            <label>
              Acumulado no ano (até {fmtMonthShort(selectedMonth).toLowerCase()}/{selectedMonth.slice(0, 4)})
            </label>
            <strong>{fmtMoney(summary.ytdTotal)}</strong>
            <small>{summary.ytdCoverageNote}</small>
          </div>

          <div className="detail-stat">
            <label>Google Ads · recrutamento</label>
            <strong>{fmtMoney(summary.googleAds)}</strong>
            <small>{describePlatformStat(summary.googleAds, 'Google Ads', googleCutBr)}</small>
          </div>

          <div className="detail-stat">
            <label>Meta Ads · recrutamento</label>
            <strong>{fmtMoney(summary.metaAds)}</strong>
            <small>{describePlatformStat(summary.metaAds, 'Meta Ads', metaCutBr)}</small>
          </div>
        </div>

        <div className="rec-subsection">
          <h4 className="rec-subtitle">Histórico mensal · recrutamento</h4>
          <div className="history-controls">
            <label style={{ fontSize: '11px', color: '#62758a' }}>De:</label>
            <select
              className="exec-control"
              value={fromM}
              onChange={(e) => {
                const v = e.target.value;
                setFromM(v);
                if (v > toM) setToM(v);
                setSpan('custom');
              }}
            >
              {allMonthly.map((pt) => (
                <option key={pt.month} value={pt.month}>
                  {fmtMonthOnlyName(pt.month)} de {pt.month.slice(0, 4)}
                </option>
              ))}
            </select>
            <label style={{ fontSize: '11px', color: '#62758a' }}>Até:</label>
            <select
              className="exec-control"
              value={toM}
              onChange={(e) => {
                const v = e.target.value;
                setToM(v);
                if (v < fromM) setFromM(v);
                setSpan('custom');
              }}
            >
              {allMonthly.map((pt) => (
                <option key={pt.month} value={pt.month}>
                  {fmtMonthOnlyName(pt.month)} de {pt.month.slice(0, 4)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`exec-control ${span === 3 ? 'active' : ''}`}
              onClick={() => applyMonthlySpan(3)}
            >
              Últimos 3 meses
            </button>
            <button
              type="button"
              className={`exec-control ${span === 6 ? 'active' : ''}`}
              onClick={() => applyMonthlySpan(6)}
            >
              Últimos 6 meses
            </button>
            <button
              type="button"
              className={`exec-control ${span === 'all' ? 'active' : ''}`}
              onClick={() => applyMonthlySpan('all')}
            >
              Tudo
            </button>
          </div>

          <DashEvolutionChart
            data={visibleMonthly}
            getLabel={(pt) => fmtMonthShort(pt.month)}
            isSelected={(pt) => pt.month === selectedMonth}
            series={[
              { name: 'Google Ads', color: RECRUIT_COLORS.google, get: (pt) => pt.googleAds },
              { name: 'Meta Ads', color: RECRUIT_COLORS.meta, get: (pt) => pt.metaAds },
            ]}
            type="bar"
            leftMargin={82}
            formatY={formatRecruitAxisBrl}
            formatTooltip={(v) => fmtMoney(v)}
            ariaLabel="Histórico mensal de investimento em recrutamento por plataforma"
          />

          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table aria-label="Histórico mensal de investimento em recrutamento">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Google Ads</th>
                  <th>Meta Ads</th>
                  <th>Total disponível</th>
                  <th>Cobertura</th>
                </tr>
              </thead>
              <tbody>
                {visibleMonthly.map((pt) => (
                  <tr key={pt.month} className={pt.month === selectedMonth ? 'selected' : ''}>
                    <td>{fmtMonthShort(pt.month)}</td>
                    <td className={pt.googleAds === null ? 'missing' : ''}>{fmtMoney(pt.googleAds)}</td>
                    <td className={pt.metaAds === null ? 'missing' : ''}>{fmtMoney(pt.metaAds)}</td>
                    <td className={pt.totalAvailable === null ? 'missing' : ''}>
                      {fmtMoney(pt.totalAvailable)}
                    </td>
                    <td>{pt.coverageNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="panel" aria-label="Evolução semanal — recrutamento">
        <div className="rec-panel-head">
          <h3>Evolução semanal — recrutamento</h3>
          <div className="rec-week-toolbar">
            <label htmlFor="recWeekCompSelect" style={{ fontSize: '11px', color: '#62758a' }}>
              Competência:
            </label>
            <select
              id="recWeekCompSelect"
              className="exec-control"
              value={activeWeekComp}
              onChange={(e) => setWeekComp(e.target.value)}
            >
              {weeklyCompetences.map((comp) => (
                <option key={comp} value={comp}>
                  {fmtMonthOnlyName(comp)} de {comp.slice(0, 4)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {weeklySeries.length > 0 ? (
          <>
            <DashEvolutionChart
              data={weeklySeries}
              getLabel={(wk) => formatWeekAxisShort(wk.startIso, wk.endIso)}
              isSelected={(wk) => view === 'week' && wk.semanaInicio === selectedWeekStart}
              series={[
                { name: 'Google Ads', color: RECRUIT_COLORS.google, get: (wk) => wk.googleAds },
                { name: 'Meta Ads', color: RECRUIT_COLORS.meta, get: (wk) => wk.metaAds },
              ]}
              type="bar"
              leftMargin={82}
              formatY={formatRecruitAxisBrl}
              formatTooltip={(v) => fmtMoney(v)}
              ariaLabel={`Evolução semanal de investimento em recrutamento em ${fmtMonthOnlyName(activeWeekComp)}`}
            />

            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table aria-label="Evolução semanal de investimento em recrutamento">
                <thead>
                  <tr>
                    <th>Período</th>
                    <th>Google Ads</th>
                    <th>Meta Ads</th>
                    <th>Total disponível</th>
                    <th>Cobertura</th>
                  </tr>
                </thead>
                <tbody>
                  {weeklySeries.map((wk) => (
                    <tr
                      key={`${wk.competencia}-${wk.semanaInicio}`}
                      className={view === 'week' && wk.semanaInicio === selectedWeekStart ? 'selected' : ''}
                    >
                      <td>
                        {wk.startIso === wk.endIso
                          ? fmtDateDdMm(wk.startIso)
                          : `${fmtDateDdMm(wk.startIso)} a ${fmtDateDdMm(wk.endIso)}`}
                      </td>
                      <td className={wk.googleAds === null ? 'missing' : ''}>{fmtMoney(wk.googleAds)}</td>
                      <td className={wk.metaAds === null ? 'missing' : ''}>{fmtMoney(wk.metaAds)}</td>
                      <td className={wk.totalAvailable === null ? 'missing' : ''}>
                        {fmtMoney(wk.totalAvailable)}
                      </td>
                      <td>{wk.coverageLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="note warn" style={{ marginTop: 4 }}>
            {unit === 'PP'
              ? 'Ausência de cobertura semanal de recrutamento para Próximos Passos (PP).'
              : `Sem registros semanais de recrutamento disponíveis para ${fmtMonthOnlyName(activeWeekComp).toLowerCase()}.`}
          </div>
        )}

        <div className="note">
          Semanas seg–dom são exibidas conforme recorte real da competência, sem rateio linear do mês e sem soma com o fechamento mensal.
        </div>
      </section>

      <section className="panel" aria-label="Detalhamento por campanha — recrutamento">
        <h3>Detalhamento por campanha · recrutamento</h3>
        {view === 'week' && hasUnitCoverage && (
          <div className="note" style={{ marginTop: 0, marginBottom: 10 }}>
            Quebra por campanha disponível apenas em base mensal ({fmtMonthOnlyName(selectedMonth)} de{' '}
            {selectedMonth.slice(0, 4)}). Na visão semanal, acompanhe os totais por plataforma no bloco acima.
          </div>
        )}

        {campaignBreakdown.rows.length > 0 ? (
          <div className="table-wrap">
            <table aria-label="Detalhamento por campanha de recrutamento">
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Plataforma</th>
                  <th>Campanha</th>
                  <th>Investimento</th>
                  <th>Participação</th>
                </tr>
              </thead>
              <tbody>
                {campaignBreakdown.rows.map((r) => (
                  <tr key={`${r.unit}-${r.platform}-${r.campaign}`}>
                    <td>{r.unit}</td>
                    <td>{r.platform}</td>
                    <td style={{ whiteSpace: 'normal', minWidth: 180 }}>{r.campaign}</td>
                    <td>{fmtMoney(r.invest)}</td>
                    <td>{fmtPctFrac(r.share, 1)}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>{unit === 'all' ? 'Disponível' : unit}</td>
                  <td>Todas</td>
                  <td>Total disponível no período</td>
                  <td>{fmtMoney(campaignBreakdown.totalAvailable)}</td>
                  <td>{okNum(campaignBreakdown.totalAvailable) ? '100,0%' : '—'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="note warn" style={{ marginTop: 4 }}>
            {unit === 'PP'
              ? 'Sem campanhas de recrutamento registradas para Próximos Passos (PP).'
              : 'Sem campanhas de recrutamento lançadas no período selecionado.'}
          </div>
        )}
      </section>
    </>
  );
};

export const ExecDetailDrawer: React.FC<Props> = ({
  detailId,
  onClose,
  onNavigate,
  dataset,
  view,
  unit,
  selectedMonths,
  selectedWeekStart,
  onToast,
  loadError = null,
}) => {
  useEffect(() => {
    if (!detailId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [detailId, onClose]);

  if (!detailId) return null;

  const isAll = unit === 'all';
  const scopeLabel = isAll
    ? 'Grupo PD / PP'
    : unit === 'PD'
      ? 'Próximo Degrau'
      : 'Próximos Passos';
  const T = dataset.targets;
  const ms = selectedMonths;
  const m = ms[ms.length - 1] || dataset.months[dataset.months.length - 1];
  const periodLabel = formatExecPeriodLabel(view, ms);
  const pStart = `${ms[0]?.month || m.month}-01`;
  const pEnd = getExecMonthEnd(dataset, m.month);

  // Reference week
  const w = getExecReferenceWeek(dataset, view, selectedWeekStart, ms);
  const expectedWeek = getExecExpectedWeekRange(dataset, view, selectedWeekStart, ms);

  const wkText = w
    ? `${formatExecWeekName(dataset, w.week)}${
        w.bulkCommercial
          ? ' · carga acumulada'
          : !w.completeCommercial && w.corte
            ? ` · parcial até ${fmtDateDdMm(w.corte)}`
            : addDaysIso(w.week, 6) > dataset.cut
              ? ' · recorte parcial'
              : ' · semana de registro'
      }`
    : expectedWeek
      ? `${expectedWeek.shortLabel} · sem dados para esta semana`
      : 'Sem registro semanal válido';
  const wkEnd = w ? (addDaysIso(w.week, 6) > dataset.cut ? dataset.cut : addDaysIso(w.week, 6)) : pEnd;

  const weeklySet = dataset.weeks.filter(
    (x) => x.week <= pEnd && addDaysIso(x.week, 6) >= pStart
  );
  const yrWeekly = getExecYearWeeklyRef(dataset);
  const annAvg = getExecAnnualAvgTotals(dataset);
  const roll = getExecRollingCacAt(dataset, view === 'week' ? wkEnd : pEnd);
  const acqPeriod = getExecAcquisitionRange(dataset, pStart, pEnd);
  const legalAcq = getExecLegalAcquisitionSummary(dataset, view, ms, w, unit);

  const count = (k: 'mql' | 'meet' | 'card') => {
    if (isAll || k === 'mql') return sumStrict(ms.map((x) => x[k]));
    return sumStrict(ms.map((x) => (k === 'meet' ? x[`meet${unit}`] : x[`card${unit}`])));
  };
  const sumUnit = (k: 'in' | 'won' | 'lost' | 'quit') =>
    sumStrict(
      ms.map((x) =>
        isAll
          ? okNum(x[`${k}PD`]) && okNum(x[`${k}PP`])
            ? x[`${k}PD`]! + x[`${k}PP`]!
            : null
          : x[`${k}${unit}`]
      )
    );
  const weekVal = (k: 'mql' | 'meet' | 'card') => {
    if (!w || w.bulkCommercial) return null;
    if (k === 'mql' || isAll) return w[k];
    return k === 'meet' ? w[`meet${unit}`] : w[`card${unit}`];
  };

  const lp = getExecLpPeriodTotals(dataset, ms, unit, ms.length === dataset.months.length);
  const lpRows = getExecLpPeriodRows(dataset, ms, unit, ms.length === dataset.months.length);
  const lpTraffic = getExecWeekLP(w, unit);
  const lpPeriodTraffic = getExecLpTrafficInfo(dataset, ms, unit);
  const shareInfo = getExecShareOfSearchInfo(dataset, ms);
  const sqlSummary = getExecSqlPeriodSummary(ms);
  const media = [0, 1, 2, 3].map((i) => sumPartial(ms.map((x) => x.media[i])));
  const sv = sumStrict(ms.map((x) => x.siteVisitsKpi));
  const svc = m.service4;

  const pos = NAV_ORDER.indexOf(detailId);

  const queueStock = getExecMonthStock(m, unit);
  const queueStockCut = m.stockCrmCorte || m.corte || dataset.cut;
  const queueStockSource = m.stockCrmSource || 'RD CRM';
  const queueStockTooltip = okNum(queueStock)
    ? isAll && m.isPartial && okNum(m.stockCrmPD) && okNum(m.stockCrmPP)
      ? `${fmtNum(m.stockCrmPD)} PD + ${fmtNum(m.stockCrmPP)} PP = ${fmtNum(queueStock)} cards em andamento (sem Stand By; inclui INTERVENÇÃO quando em andamento) · ${queueStockSource} · corte ${fmtDateDdMm(queueStockCut)}`
      : `${fmtNum(queueStock)} cards em andamento (${scopeLabel}; sem Stand By; inclui INTERVENÇÃO quando em andamento) · ${queueStockSource} · corte ${fmtDateDdMm(queueStockCut)}`
    : undefined;

  const handleExportDrawerCsv = (tableEls: NodeListOf<HTMLTableElement>) => {
    const parts: string[] = [[csvEscape('Indicador'), csvEscape(TITLES[detailId]), csvEscape(periodLabel), csvEscape(unit)].join(';')];
    if (detailId === 'queue') {
      const wkInVal = w
        ? isAll
          ? sumStrict([w.inPD, w.inPP])
          : unit === 'PD'
            ? w.inPD
            : w.inPP
        : null;
      parts.push('');
      [
        ['Entradas no período', fmtNum(sumUnit('in'))],
        ['Estoque no corte', fmtNum(queueStock)],
        ...(m.isPartial && okNum(m.stockCrmPD) ? [['Estoque no corte · PD', fmtNum(m.stockCrmPD)]] : []),
        ...(m.isPartial && okNum(m.stockCrmPP) ? [['Estoque no corte · PP', fmtNum(m.stockCrmPP)]] : []),
        ['Entradas na semana', fmtNum(wkInVal)],
        ['Meta comercial', fmtNum(T.card * ms.length)],
        ['Corte do estoque', queueStockCut || ''],
        ['Fonte do estoque', queueStockSource],
        ...(unit !== 'PP' && m.isPartial && m.pdAgeBreakdown
          ? [
              ['PD · Kids (1–11 anos)', fmtNum(m.pdAgeBreakdown.kids)],
              ['PD · Teens (12–21 anos)', fmtNum(m.pdAgeBreakdown.teens)],
              ['PD · Acima de 21 anos', fmtNum(m.pdAgeBreakdown.above21)],
              ['PD · Sem idade identificada', fmtNum(m.pdAgeBreakdown.unknown)],
            ]
          : []),
        ...(m.stockCrmNote ? [['Observação do estoque', m.stockCrmNote]] : []),
        ...(m.apiDiagnosticStock && okNum(m.apiDiagnosticStock.total)
          ? [[
              'Diagnóstico API (não utilizado como principal)',
              `${fmtNum(m.apiDiagnosticStock.total)}${okNum(m.apiDiagnosticStock.pd) && okNum(m.apiDiagnosticStock.pp) ? ` (${fmtNum(m.apiDiagnosticStock.pd)} PD + ${fmtNum(m.apiDiagnosticStock.pp)} PP)` : ''} · ${m.apiDiagnosticStock.source}`,
            ]]
          : []),
      ].forEach(([k, v]) => {
        parts.push([csvEscape(k), csvEscape(v)].join(';'));
      });
    }
    tableEls.forEach((tbl) => {
      parts.push('');
      tbl.querySelectorAll('tr').forEach((tr) => {
        parts.push(
          Array.from(tr.children)
            .map((cell) => csvEscape(cell.textContent?.trim() || ''))
            .join(';')
        );
      });
    });
    downloadCsvFile(parts.join('\r\n'), `Grupo_PD_${detailId}_${m.month}.csv`);
    onToast('CSV exportado');
  };

  const renderLinks = (keys: string[]) => {
    const names: Record<string, string> = {
      kpi: 'Metas de KPIs',
      hub: 'Performance Hub',
      struct: 'Base Estrutural',
      lp: 'Histórico de LPs',
      exec: 'Dashboard Executivo',
      prod: 'Produtividade',
    };
    const validKeys = keys.filter((k) => dataset.sources[k]);
    if (!validKeys.length) return null;
    return (
      <div className="source-links">
        {validKeys.map((k) => (
          <a key={k} href={dataset.sources[k]} target="_blank" rel="noopener noreferrer">
            {names[k] || k} ↗
          </a>
        ))}
      </div>
    );
  };

  const renderWeekTable = () => (
    <section className="panel">
      <h3>Registros semanais — sem somar ao fechamento mensal</h3>
      <DashEvolutionChart
        data={weeklySet}
        getLabel={(x) => fmtDateDdMm(x.week)}
        isSelected={(x) => x.week === w?.week}
        series={[
          { name: 'MQLs', color: '#245da6', get: (x) => (x.bulkCommercial ? null : x.mql) },
          { name: 'Reuniões', color: '#63bdd1', get: (x) => (x.bulkCommercial ? null : x.meet) },
          { name: 'Cards', color: '#1e9671', get: (x) => (x.bulkCommercial ? null : x.card) },
        ]}
        type="bar"
      />
      <div className="table-wrap" style={{ marginTop: 10 }}>
        <table>
          <thead>
            <tr>
              <th>Semana</th>
              <th>MQLs</th>
              <th>Reuniões</th>
              <th>Cards</th>
              <th>Observação</th>
            </tr>
          </thead>
          <tbody>
            {weeklySet.map((x) => (
              <tr key={x.week} className={x.week === w?.week ? 'selected' : ''}>
                <td>{formatExecWeekName(dataset, x.week)}</td>
                <td>{fmtNum(x.bulkCommercial ? null : x.mql)}</td>
                <td>{fmtNum(x.bulkCommercial ? null : x.meet)}</td>
                <td>{fmtNum(x.bulkCommercial ? null : x.card)}</td>
                <td>
                  {x.bulkCommercial
                    ? 'Carga inicial acumulada'
                    : addDaysIso(x.week, 6) > dataset.cut
                      ? 'Parcial'
                      : !x.completeCommercial && x.corte
                        ? `Parcial até ${fmtDateDdMm(x.corte)}`
                        : x.mql == null
                          ? 'Sem lançamento'
                          : 'Registro operacional'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="note">
        Semanas seg–dom são exibidas inteiras; podem cruzar competências. A carga acumulada inicial de janeiro foi excluída das comparações semanais.
      </div>
    </section>
  );

  // Interpretation block per V12
  const getInterpretText = (): string => {
    const iv = getExecOfficialInvestment(ms, unit);
    const g = T.budget * ms.length;
    switch (detailId) {
      case 'investment':
        return isAll
          ? `${fmtMoney(iv)} (base oficial) consumiram ${fmtPctFrac(divStrict(iv, g), 1)} do orçamento de ${fmtMoney(g)}.`
          : `Investimento oficial de ${fmtMoney(iv)} na operação selecionada; não há orçamento individual aprovado para medir desvio.`;
      case 'projection':
      case 'mql':
        return `${fmtNum(count('mql'))} qualificados no período; ${fmtNum(weekVal('mql'))} na semana de referência.`;
      case 'sql':
        if (!okNum(sqlSummary.total)) {
          return 'Sem histórico oficial de SQL para o período selecionado (janeiro a abril não possuem registro oficial).';
        }
        return ms.length === 1
          ? `${fmtNum(sqlSummary.total)} SQLs registrados oficialmente no período selecionado para o Grupo PD/PP, sem divisão por unidade, meta configurada ou série semanal.`
          : `${fmtNum(sqlSummary.total)} SQLs acumulados no período (${sqlSummary.coveredCount} competência${sqlSummary.coveredCount === 1 ? '' : 's'} com registro oficial), somando apenas o último valor oficial de cada mês.`;
      case 'meet':
        return `${fmtNum(count('meet'))} reuniões realizadas no período. ${isAll ? `Meta configurada: ${fmtNum(T.meet * ms.length)}.` : 'Meta não dividida por operação.'}`;
      case 'consultasAgendadas': {
        const sched = isAll ? sumStrict(ms.map((x) => x.consultScheduled ?? null)) : null;
        const real = isAll
          ? sumStrict(ms.map((x) => x.consult))
          : sumStrict(ms.map((x) => (unit === 'PD' ? x.consultPD : x.consultPP)));
        return `${fmtNum(sched)} consultas agendadas no período (consolidado do grupo). Consultas realizadas (${fmtNum(real)}) são um indicador distinto e não substituem as agendadas.`;
      }
      case 'cards':
        return `${fmtNum(count('card'))} cards pré-esteira jurídica encaminhados pelo comercial. ${isAll ? `Meta configurada: ${fmtNum(T.card * ms.length)}.` : 'Meta não dividida por operação.'} Isso não equivale a entradas no ADV.`;
      case 'cac':
        return okNum(roll.value)
          ? `${fmtMoney(roll.cap)} em captura divididos por ${fmtNum(roll.cards)} cards = ${fmtMoney(roll.value)} por card.`
          : `Sem quatro semanas completas; CAC mensal registrado: ${fmtMoney(m.cac)}.`;
      case 'funnel':
        return 'Razões entre volumes do período (não representam conversão da mesma coorte). A razão consulta agendada → card pré-esteira pode superar 100% por diferenças de pessoa ou período.';
      case 'queue':
        return `Estoque atual de ${fmtNum(queueStock)} cartões em andamento${isAll && m.isPartial && okNum(m.stockCrmPD) && okNum(m.stockCrmPP) ? ` (${fmtNum(m.stockCrmPD)} PD + ${fmtNum(m.stockCrmPP)} PP)` : ''}; não equivale às entradas do período (${fmtNum(sumUnit('in'))}).`;
      case 'continuity':
        return 'Compara desistências na espera da liminar e inícios/retornos PD. Não dividir os dois volumes como se fossem taxa de retenção.';
      case 'first':
        return svc
          ? `Os atendimentos aguardaram em média ${fmtHours(svc[1])} no intervalo ${fmtDateDdMm(svc[3])} a ${fmtDateDdMm(svc[4])}.`
          : 'O RD Conversas não retornou histórico válido para o período.';
      case 'acq':
        return unit !== 'PP' && okNum(acqPeriod.adv)
          ? `Dos pacientes PD com vínculo confirmado, o intervalo médio ADV → início foi ${fmtDaysShort(acqPeriod.adv)} (${fmtNum(acqPeriod.n)} casos).`
          : 'Sem amostra clínica vinculada suficiente.';
      case 'brand':
        return `De cada 100 buscas estimadas pelas cinco marcas${shareInfo.competence ? ` (${fmtMonthOnlyName(shareInfo.competence).toLowerCase()}/${shareInfo.competence.slice(0, 4)})` : ''}, cerca de ${fmtNum(shareInfo.value, 1)} são por PD.`;
      case 'creative':
        return 'Mede novos materiais em circulação. IDs de anúncios e IDs de criativos são conceitos distintos.';
      case 'lp':
      case 'siteLeads':
      case 'siteMql':
      case 'siteRate':
        return `${fmtNum(lp[0])} leads → ${fmtNum(lp[1])} com card → ${fmtNum(lp[2])} qualificados (${fmtPctFrac(divStrict(lp[2], lp[0]), 2)}).${okNum(lpTraffic.leads) || okNum(lpTraffic.mql) ? ` Na semana: ${fmtNum(lpTraffic.leads)} leads → ${fmtNum(lpTraffic.cards)} com card → ${fmtNum(lpTraffic.mql)} MQLs (${fmtPctFrac(lpTraffic.leadToMql, 2)}).` : ''}`;
      default:
        return '';
    }
  };

  const portal = (
    <div
      className="dash-drawer-backdrop exec-drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={`dash-drawer-modal ${detailId === 'brand' ? 'dash-drawer-modal--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="execDialogTitle"
      >
        <div className="dash-drawer-header">
          <div>
            <div className="detail-nav" style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6 }}>
              <button
                type="button"
                className="exec-control"
                style={{ minHeight: 26, padding: '3px 9px' }}
                disabled={pos <= 0}
                onClick={() => pos > 0 && onNavigate(NAV_ORDER[pos - 1])}
                aria-label="Card anterior"
              >
                ‹
              </button>
              <button
                type="button"
                className="exec-control"
                style={{ minHeight: 26, padding: '3px 9px' }}
                disabled={pos < 0 || pos >= NAV_ORDER.length - 1}
                onClick={() => pos < NAV_ORDER.length - 1 && onNavigate(NAV_ORDER[pos + 1])}
                aria-label="Próximo card"
              >
                ›
              </button>
              <span style={{ fontSize: 11, color: '#50647b' }}>
                {pos >= 0 ? `Card ${pos + 1} de ${NAV_ORDER.length}` : 'Fontes e metodologia'}
              </span>
            </div>
            <h2 id="execDialogTitle">{TITLES[detailId]}</h2>
            <p>
              {periodLabel} · filtro {scopeLabel} · corte {fmtDateDdMm(dataset.cut)}
            </p>
          </div>
          <button
            type="button"
            className="dash-drawer-close"
            onClick={onClose}
            aria-label="Fechar detalhe"
          >
            ×
          </button>
        </div>

        <div className="dash-drawer-body" id="execDrawerBody">
          <div className="modal-tools">
            <span className="exec-hint">
              Histórico até a competência selecionada · valores indisponíveis = —
            </span>
            <button
              type="button"
              className="exec-control"
              onClick={() => {
                const root = document.getElementById('execDrawerBody');
                if (root) handleExportDrawerCsv(root.querySelectorAll('table'));
              }}
            >
              ↓ Exportar tabelas CSV
            </button>
          </div>

          {getInterpretText() && (
            <div className="manager-reading">
              <strong>Como interpretar</strong>
              <p>{getInterpretText()}</p>
            </div>
          )}

          {/* Specific body per detailId */}
          {detailId === 'investment' && (
            <>
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>Investimento selecionado</label>
                  <strong>{fmtMoney(getExecOfficialInvestment(ms, unit))}</strong>
                  <small>{scopeLabel}</small>
                </div>
                <div className="detail-stat">
                  <label>Orçamento consolidado</label>
                  <strong>{fmtMoney(T.budget * ms.length)}</strong>
                  <small>Meta configurada no painel</small>
                </div>
                <div className="detail-stat">
                  <label>Captura operacional · grupo</label>
                  <strong>{fmtMoney(sumStrict(ms.map((x) => x.capture)))}</strong>
                  <small>Base de cálculo do CAC</small>
                </div>
                <div className="detail-stat">
                  <label>
                    {isAll && (getExecOfficialInvestment(ms, unit) ?? 0) > T.budget * ms.length
                      ? 'Excesso sobre orçamento'
                      : 'Saldo do orçamento'}
                  </label>
                  <strong>
                    {isAll
                      ? fmtMoney(
                          Math.abs(
                            T.budget * ms.length - (getExecOfficialInvestment(ms, unit) ?? 0)
                          )
                        )
                      : '—'}
                  </strong>
                  <small>Sem rateio por operação</small>
                </div>
              </div>

              {m.investOfficial && (
                <section className="panel">
                  <h3>Resumo oficial · {fmtMonthOnlyName(m.month).toLowerCase()}</h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Operação</th>
                          <th>Com captura</th>
                          <th>Sem captura</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(isAll || unit === 'PD') && (
                          <tr>
                            <td>PD</td>
                            <td>{fmtMoney(m.investOfficial.capturePD)}</td>
                            <td>{fmtMoney(m.investOfficial.nonCapturePD)}</td>
                            <td>{fmtMoney(m.investOfficial.PD)}</td>
                          </tr>
                        )}
                        {(isAll || unit === 'PP') && (
                          <tr>
                            <td>PP</td>
                            <td>{fmtMoney(m.investOfficial.capturePP)}</td>
                            <td>{fmtMoney(m.investOfficial.nonCapturePP)}</td>
                            <td>{fmtMoney(m.investOfficial.PP)}</td>
                          </tr>
                        )}
                        {isAll && (
                          <tr className="total">
                            <td>Total oficial</td>
                            <td>{fmtMoney(m.capture)}</td>
                            <td>
                              {okNum(m.investKpi) && okNum(m.capture)
                                ? fmtMoney(m.investKpi - m.capture)
                                : '—'}
                            </td>
                            <td>{fmtMoney(m.investKpi)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {isAll && okNum(m.investOfficial.groupExcluded) && (
                    <div className="note">
                      Grupo PD: {fmtMoney(m.investOfficial.groupExcluded)} — não entra no total.
                    </div>
                  )}
                </section>
              )}

              <section className="panel">
                <h3>Relatórios de plataforma · por canal e operação</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Operação</th>
                        <th>Meta Ads</th>
                        <th>Google Ads</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>PD</td>
                        <td>{fmtMoney(media[0])}</td>
                        <td>{fmtMoney(media[1])}</td>
                        <td>{fmtMoney(sumPartial(media.slice(0, 2)))}</td>
                      </tr>
                      <tr>
                        <td>PP</td>
                        <td>{fmtMoney(media[2])}</td>
                        <td>{fmtMoney(media[3])}</td>
                        <td>{fmtMoney(sumPartial(media.slice(2, 4)))}</td>
                      </tr>
                      <tr className="total">
                        <td>Grupo</td>
                        <td>{fmtMoney(sumPartial([media[0], media[2]]))}</td>
                        <td>{fmtMoney(sumPartial([media[1], media[3]]))}</td>
                        <td>{fmtMoney(sumPartial(media))}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <ExecRecruitmentSection
                dataset={dataset}
                view={view}
                unit={unit}
                selectedMonths={ms}
                selectedWeekStart={selectedWeekStart}
              />

              <ExecHistoryPanel
                dataset={dataset}
                selectedMonth={m.month}
                fields={[
                  { name: 'Investimento oficial', get: (x) => getExecUnitMedia(x, unit) },
                  { name: 'Orçamento configurado', get: () => T.budget },
                ]}
                formatY={(v) => `R$ ${fmtNum(v / 1000, 0)} mil`}
                formatTooltip={(v) => fmtMoney(v)}
              />

              {(dataset.campaignsByMonth[m.month]?.length || 0) > 0 && (
                <section className="panel">
                  <h3>Campanhas de {fmtMonthOnlyName(m.month).toLowerCase()}</h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Unidade</th>
                          <th>Plataforma</th>
                          <th>Campanha</th>
                          <th>Investimento</th>
                          <th>Conversões / leads</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataset.campaignsByMonth[m.month]
                          .filter((c) => isAll || c.unit === unit)
                          .map((c, i) => (
                            <tr key={i}>
                              <td>{c.unit}</td>
                              <td>{c.platform}</td>
                              <td>{c.campaign}</td>
                              <td>{fmtMoney(c.invest)}</td>
                              <td>{fmtNum(c.conversions)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              {renderLinks(['kpi', 'hub', 'struct'])}
            </>
          )}

          {(detailId === 'mql' ||
            detailId === 'projection' ||
            detailId === 'meet' ||
            detailId === 'cards') && (() => {
            const k: 'mql' | 'meet' | 'card' =
              detailId === 'meet' ? 'meet' : detailId === 'cards' ? 'card' : 'mql';
            const title =
              k === 'mql'
                ? 'MQLs'
                : k === 'meet'
                  ? 'Reuniões realizadas'
                  : 'Cards pré-esteira jurídica';
            const tot = count(k);
            const g = k === 'mql' ? T.mql * ms.length : isAll ? T[k] * ms.length : null;
            return (
              <>
                <div className="detail-grid cols-2">
                  <div className="detail-stat">
                    <label>{title} no período</label>
                    <strong>{fmtNum(tot)}</strong>
                    <small>{periodLabel}</small>
                  </div>
                  <div className="detail-stat">
                    <label>{title} na semana</label>
                    <strong>{fmtNum(weekVal(k))}</strong>
                    <small>{wkText}</small>
                  </div>
                  <div className="detail-stat">
                    <label>Meta do período</label>
                    <strong>{fmtNum(g)}</strong>
                    <small>{isAll || k === 'mql' ? 'Configuração vigente' : 'Sem rateio por unidade'}</small>
                  </div>
                  <div className="detail-stat">
                    <label>
                      Média semanal {annAvg.firstShort}–{annAvg.lastShort}
                    </label>
                    <strong>{fmtNum(yrWeekly[k], 1)}</strong>
                    <small>Semanas válidas · grupo</small>
                  </div>
                </div>

                {k === 'card' && (() => {
                  const consultVal = isAll
                    ? sumStrict(ms.map((x) => x.consult))
                    : sumStrict(ms.map((x) => (unit === 'PD' ? x.consultPD : x.consultPP)));
                  const soldVal = isAll
                    ? sumStrict(ms.map((x) => x.sold ?? null))
                    : sumStrict(ms.map((x) => (unit === 'PD' ? (x.soldPD ?? null) : (x.soldPP ?? null))));
                  if (!okNum(consultVal) && !okNum(soldVal)) return null;
                  return (
                    <section className="panel">
                      <h3>Base Relatório / RESUMO 2 (referência mensal distinta)</h3>
                      <div className="detail-grid cols-2">
                        <div className="detail-stat">
                          <label>Consultas realizadas</label>
                          <strong>{fmtNum(consultVal)}</strong>
                          <small>
                            {isAll
                              ? `PD ${fmtNum(sumStrict(ms.map((x) => x.consultPD)))} / PP ${fmtNum(sumStrict(ms.map((x) => x.consultPP)))}`
                              : scopeLabel}
                          </small>
                        </div>
                        <div className="detail-stat">
                          <label>Leads vendidos</label>
                          <strong>{fmtNum(soldVal)}</strong>
                          <small>
                            {isAll
                              ? `PD ${fmtNum(sumStrict(ms.map((x) => x.soldPD ?? null)))} / PP ${fmtNum(sumStrict(ms.map((x) => x.soldPP ?? null)))}`
                              : scopeLabel}
                          </small>
                        </div>
                      </div>
                      {m.soldNote && <div className="note">{m.soldNote}</div>}
                    </section>
                  );
                })()}

                {k === 'mql' && okNum(m.mqlProjection) && (
                  <section className="panel">
                    <h3>Projeção de {fmtMonthOnlyName(m.month).toLowerCase()}</h3>
                    <div className="detail-grid cols-2">
                      <div className="detail-stat">
                        <label>Realizado</label>
                        <strong>{fmtNum(tot)}</strong>
                        <small>Até {fmtDateDdMm(m.sourceCutoffs?.kpiPerformance || m.corte || dataset.cut)}</small>
                      </div>
                      <div className="detail-stat">
                        <label>
                          {m.mqlProjectionUnverified
                            ? 'Projeção registrada (corte anterior / não verificada)'
                            : 'Projeção'}
                        </label>
                        <strong>{fmtNum(m.mqlProjection)}</strong>
                        <small>
                          {m.mqlProjectionUnverified
                            ? m.mqlProjectionCorte
                              ? `Última memória em DASH BASE DIÁRIA: ${fmtDateDdMm(m.mqlProjectionCorte)} · não recalculada`
                              : 'Regra de dias úteis/recessos não verificada · não recalculada'
                            : 'Extrapolação linear operacional'}
                        </small>
                      </div>
                    </div>
                    {m.mqlProjectionUnverified && m.mqlProjectionNote && (
                      <div className="note" style={{ marginTop: 10 }}>
                        {m.mqlProjectionNote}
                      </div>
                    )}
                  </section>
                )}

                <ExecHistoryPanel
                  dataset={dataset}
                  selectedMonth={m.month}
                  fields={[
                    {
                      name: title,
                      get: (x) =>
                        isAll || k === 'mql' ? x[k] : k === 'meet' ? x[`meet${unit}`] : x[`card${unit}`],
                    },
                    { name: 'Meta configurada', get: () => T[k] },
                  ]}
                />

                {renderWeekTable()}

                <section className="panel">
                  <h3>Fechamento oficial × base operacional</h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Mês</th>
                          <th>Referência mensal</th>
                          <th>Operacional</th>
                          <th>Meta</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataset.months.map((x) => (
                          <tr key={x.month} className={x.month === m.month ? 'selected' : ''}>
                            <td>{fmtMonthShort(x.month)}</td>
                            <td>{fmtNum(x[k])}</td>
                            <td>{fmtNum(k === 'mql' ? x.mqlOp : k === 'meet' ? x.meetOp : x.cardOp)}</td>
                            <td>{fmtNum(T[k])}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                {renderLinks(['kpi', 'hub'])}
              </>
            );
          })()}

          {detailId === 'sql' && (
            <>
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>SQL no período</label>
                  <strong>{fmtNum(sqlSummary.total)}</strong>
                  <small>
                    {periodLabel}
                    {sqlSummary.hasMissingMonths &&
                    sqlSummary.firstCoveredMonth &&
                    sqlSummary.lastCoveredMonth
                      ? ` · cobertura ${fmtMonthShort(sqlSummary.firstCoveredMonth)}–${fmtMonthShort(sqlSummary.lastCoveredMonth)}`
                      : ''}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Escopo</label>
                  <strong>Grupo PD / PP</strong>
                  <small>Sem divisão por unidade</small>
                </div>
                <div className="detail-stat">
                  <label>Competências com histórico</label>
                  <strong>
                    {sqlSummary.coveredCount} de {sqlSummary.totalSelectedCount}
                  </strong>
                  <small>Último valor oficial por mês</small>
                </div>
                <div className="detail-stat">
                  <label>Periodicidade</label>
                  <strong>Mensal oficial</strong>
                  <small>Sem meta ou série semanal</small>
                </div>
              </div>

              <ExecHistoryPanel
                dataset={dataset}
                selectedMonth={m.month}
                fields={[{ name: 'SQL', get: (x) => x.sql }]}
              />

              <section className="panel">
                <h3>Histórico mensal oficial · SQL</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th>SQL</th>
                        <th>Situação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.months.map((x) => (
                        <tr key={x.month} className={x.month === m.month ? 'selected' : ''}>
                          <td>{fmtMonthShort(x.month)}</td>
                          <td className={!okNum(x.sql) ? 'missing' : ''}>{fmtNum(x.sql)}</td>
                          <td>
                            {!okNum(x.sql)
                              ? 'Sem histórico oficial'
                              : x.isPartial
                                ? `Parcial (${fmtDateDdMm(x.corte || dataset.cut)})`
                                : 'Fechamento oficial'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="note">
                  Leitura oficial mensal (DASH EXECUTIVO MENSAL · coluna SQL / base diária sql_relatorio). Competências sem histórico oficial exibem — e não são recalculadas a partir de MQL, CRM ou reuniões.
                </div>
              </section>
              {renderLinks(['kpi', 'exec'])}
            </>
          )}

          {detailId === 'cac' && (
            <>
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>CAC móvel</label>
                  <strong>{fmtMoney(roll.value)}</strong>
                  <small>
                    {roll.first && roll.last
                      ? `${fmtDateDdMm(roll.first)} a ${fmtDateDdMm(roll.last)}`
                      : 'Sem intervalo válido'}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Meta</label>
                  <strong>{fmtMoney(T.cac)}</strong>
                  <small>Referência configurada</small>
                </div>
                <div className="detail-stat">
                  <label>Captura da janela</label>
                  <strong>{fmtMoney(roll.cap)}</strong>
                  <small>{roll.source}</small>
                </div>
                <div className="detail-stat">
                  <label>Cards operacionais</label>
                  <strong>{fmtNum(roll.cards)}</strong>
                  <small>Denominador da mesma janela</small>
                </div>
              </div>

              <ExecHistoryPanel
                title="Histórico: média móvel versus CAC mensal"
                dataset={dataset}
                selectedMonth={m.month}
                fields={[
                  {
                    name: 'CAC móvel',
                    get: (x) => getExecRollingCacAt(dataset, getExecMonthEnd(dataset, x.month)).value,
                  },
                  { name: 'CAC mensal', get: (x) => x.cac },
                  { name: 'Meta', get: () => T.cac },
                ]}
                formatY={(v) => `R$ ${fmtNum(v, 0)}`}
                formatTooltip={(v) => fmtMoney(v)}
              />

              <section className="panel">
                <h3>Janelas e composição</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th>Janela móvel</th>
                        <th>Captura</th>
                        <th>Cards</th>
                        <th>CAC</th>
                        <th>Fonte</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.months.map((x) => {
                        const r = getExecRollingCacAt(dataset, getExecMonthEnd(dataset, x.month));
                        return (
                          <tr key={x.month} className={x.month === m.month ? 'selected' : ''}>
                            <td>{fmtMonthShort(x.month)}</td>
                            <td>
                              {r.first && r.last
                                ? `${fmtDateDdMm(r.first)} a ${fmtDateDdMm(r.last)}`
                                : 'Sem intervalo válido'}
                            </td>
                            <td>{fmtMoney(r.cap)}</td>
                            <td>{fmtNum(r.cards)}</td>
                            <td>{fmtMoney(r.value)}</td>
                            <td>{r.source}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
              {renderLinks(['kpi', 'hub'])}
            </>
          )}

          {detailId === 'funnel' && (
            <>
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>MQLs na semana</label>
                  <strong>{fmtNum(w && !w.bulkCommercial ? w.mql : null)}</strong>
                  <small>{wkText}</small>
                </div>
                <div className="detail-stat">
                  <label>Reuniões na semana</label>
                  <strong>{fmtNum(w && !w.bulkCommercial ? w.meet : null)}</strong>
                </div>
                <div className="detail-stat">
                  <label>Cards na semana</label>
                  <strong>{fmtNum(w && !w.bulkCommercial ? w.card : null)}</strong>
                </div>
                <div className="detail-stat">
                  <label>MQL → card</label>
                  <strong>
                    {fmtPctFrac(
                      w && !w.bulkCommercial ? divStrict(w.card, w.mql) : null,
                      1
                    )}
                  </strong>
                  <small>Razão de volumes da semana</small>
                </div>
              </div>

              <section className="panel">
                <h3>Comparação de todas as etapas</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Razão</th>
                        <th>Semana</th>
                        <th>
                          {annAvg.firstShort}–{annAvg.lastShort}
                        </th>
                        <th>Diferença (p.p.)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        [
                          'MQL → reunião',
                          w && !w.bulkCommercial ? divStrict(w.meet, w.mql) : null,
                          divStrict(annAvg.meet, annAvg.mql),
                        ],
                        [
                          'Reunião → card',
                          w && !w.bulkCommercial ? divStrict(w.card, w.meet) : null,
                          divStrict(annAvg.card, annAvg.meet),
                        ],
                        [
                          'MQL → card',
                          w && !w.bulkCommercial ? divStrict(w.card, w.mql) : null,
                          divStrict(annAvg.card, annAvg.mql),
                        ],
                      ].map(([label, a, b]) => (
                        <tr key={String(label)}>
                          <td>{label}</td>
                          <td>{fmtPctFrac(a as number | null, 1)}</td>
                          <td>{fmtPctFrac(b as number | null, 1)}</td>
                          <td>
                            {okNum(a) && okNum(b)
                              ? `${fmtNum(((a as number) - (b as number)) * 100, 1)} p.p.`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="note">
                  <strong>Razões mensais do período (não é coorte):</strong>{' '}
                  {(() => {
                    const mqlTot = sumStrict(ms.map((x) => x.mql));
                    const sqlTot = sqlSummary.total;
                    const meetTot = sumStrict(ms.map((x) => x.meet));
                    const schedTot = sumStrict(ms.map((x) => x.consultScheduled ?? null));
                    const cardTot = sumStrict(ms.map((x) => x.card));
                    return `MQL → SQL: ${fmtPctFrac(divStrict(sqlTot, mqlTot), 1)} · SQL → reunião realizada: ${fmtPctFrac(divStrict(meetTot, sqlTot), 1)} · Reunião realizada → consulta agendada: ${fmtPctFrac(divStrict(schedTot, meetTot), 1)} · Consulta agendada → card pré-esteira: ${fmtPctFrac(divStrict(cardTot, schedTot), 1)} (pode superar 100% por envolver pessoas ou períodos distintos).`;
                  })()}
                </div>
                <div className="note">
                  SQL no período ({fmtNum(sqlSummary.total)}): consolidado mensal da Base Relatório; sem abertura semanal ou por unidade.
                </div>
              </section>

              {(() => {
                const consultVal = isAll
                  ? sumStrict(ms.map((x) => x.consult))
                  : sumStrict(ms.map((x) => (unit === 'PD' ? x.consultPD : x.consultPP)));
                const soldVal = isAll
                  ? sumStrict(ms.map((x) => x.sold ?? null))
                  : sumStrict(ms.map((x) => (unit === 'PD' ? (x.soldPD ?? null) : (x.soldPP ?? null))));
                if (!okNum(consultVal) && !okNum(soldVal)) return null;
                return (
                  <section className="panel">
                    <h3>Etapas posteriores · Base Relatório / RESUMO 2</h3>
                    <div className="detail-grid cols-2">
                      <div className="detail-stat">
                        <label>Consultas realizadas</label>
                        <strong>{fmtNum(consultVal)}</strong>
                        <small>
                          {isAll
                            ? `PD ${fmtNum(sumStrict(ms.map((x) => x.consultPD)))} / PP ${fmtNum(sumStrict(ms.map((x) => x.consultPP)))}`
                            : scopeLabel}
                        </small>
                      </div>
                      <div className="detail-stat">
                        <label>Leads vendidos</label>
                        <strong>{fmtNum(soldVal)}</strong>
                        <small>
                          {isAll
                            ? `PD ${fmtNum(sumStrict(ms.map((x) => x.soldPD ?? null)))} / PP ${fmtNum(sumStrict(ms.map((x) => x.soldPP ?? null)))}`
                            : scopeLabel}
                        </small>
                      </div>
                    </div>
                    {m.soldNote && <div className="note">{m.soldNote}</div>}
                  </section>
                );
              })()}

              <ExecHistoryPanel
                dataset={dataset}
                selectedMonth={m.month}
                fields={[
                  { name: 'MQLs', get: (x) => x.mql },
                  { name: 'Reuniões', get: (x) => x.meet },
                  { name: 'Cards', get: (x) => x.card },
                ]}
              />
              {renderWeekTable()}
              {renderLinks(['kpi', 'hub'])}
            </>
          )}

          {detailId === 'consultasAgendadas' && (() => {
            const schedTot = isAll
              ? sumStrict(ms.map((x) => x.consultScheduled ?? null))
              : null;
            const realTot = isAll
              ? sumStrict(ms.map((x) => x.consult))
              : sumStrict(ms.map((x) => (unit === 'PD' ? x.consultPD : x.consultPP)));
            const realPD = sumStrict(ms.map((x) => x.consultPD));
            const realPP = sumStrict(ms.map((x) => x.consultPP));
            const meetTot = isAll ? sumStrict(ms.map((x) => x.meet)) : null;
            const cardTot = isAll ? sumStrict(ms.map((x) => x.card)) : null;
            const baseRelCut = m.sourceCutoffs?.baseRelatorio || null;
            return (
              <>
                <div className="detail-grid cols-2">
                  <div className="detail-stat">
                    <label>Consultas agendadas</label>
                    <strong>{fmtNum(schedTot)}</strong>
                    <small>
                      {isAll
                        ? m.consultScheduledSource?.includes('col. CD')
                          ? 'HUB AGENDA DIÁRIA · col. CD (Grupo PD/PP)'
                          : baseRelCut
                            ? `Grupo PD/PP · ref. ${fmtDateDdMm(baseRelCut)}`
                            : 'Grupo PD/PP · consolidado mensal'
                        : 'Consolidado do grupo'}
                    </small>
                  </div>
                  <div className="detail-stat">
                    <label>Consultas realizadas (distinto)</label>
                    <strong>{fmtNum(realTot)}</strong>
                    <small>
                      {isAll
                        ? `PD ${fmtNum(realPD)} / PP ${fmtNum(realPP)}`
                        : scopeLabel}
                    </small>
                  </div>
                  <div className="detail-stat">
                    <label>Reunião realizada → agendada</label>
                    <strong>{fmtPctFrac(divStrict(schedTot, meetTot), 1)}</strong>
                    <small>Razão entre volumes do período</small>
                  </div>
                  <div className="detail-stat">
                    <label>Agendada → card pré-esteira</label>
                    <strong>{fmtPctFrac(divStrict(cardTot, schedTot), 1)}</strong>
                    <small>Pode superar 100% (não é coorte)</small>
                  </div>
                </div>
                <div className="note" style={{ marginTop: 10 }}>
                  <strong>Indicadores distintos:</strong> Consultas agendadas ({fmtNum(schedTot)}) e Consultas realizadas ({fmtNum(realTot)}) medem eventos diferentes. A razão entre consulta agendada e card pré-esteira jurídica pode ultrapassar 100% porque os registros podem pertencer a pessoas ou períodos distintos.
                </div>
                {renderLinks(['kpi', 'hub'])}
              </>
            );
          })()}

          {detailId === 'queue' && (
            <>
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>Entradas no período</label>
                  <strong>{fmtNum(sumUnit('in'))}</strong>
                  <small>{scopeLabel}</small>
                </div>
                <div className="detail-stat" title={queueStockTooltip}>
                  <label>Estoque no corte</label>
                  <strong>{fmtNum(queueStock)}</strong>
                  <small>
                    {isAll && m.isPartial && okNum(m.stockCrmPD) && okNum(m.stockCrmPP)
                      ? `${fmtNum(m.stockCrmPD)} PD + ${fmtNum(m.stockCrmPP)} PP · corte ${fmtDateDdMm(queueStockCut)}`
                      : m.isPartial
                        ? `Funil ADV ${unit} · corte ${fmtDateDdMm(queueStockCut)}`
                        : 'Fotografia ativa do período'}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Entradas na semana</label>
                  <strong>
                    {fmtNum(
                      w
                        ? isAll
                          ? sumStrict([w.inPD, w.inPP])
                          : unit === 'PD'
                            ? w.inPD
                            : w.inPP
                        : null
                    )}
                  </strong>
                  <small>{wkText}</small>
                </div>
                <div className="detail-stat">
                  <label>Meta comercial</label>
                  <strong>{fmtNum(T.card * ms.length)}</strong>
                  <small>20 cards pré-esteira/mês; não meta jurídica</small>
                </div>
              </div>

              {unit !== 'PP' && m.isPartial && m.pdAgeBreakdown && (
                <section className="panel">
                  <h3>Divisão por idade · somente PD ({fmtNum(m.stockCrmPD)} cartões)</h3>
                  <div className="detail-grid cols-2">
                    <div className="detail-stat">
                      <label>Kids (1–11 anos)</label>
                      <strong>{fmtNum(m.pdAgeBreakdown.kids)}</strong>
                    </div>
                    <div className="detail-stat">
                      <label>Teens (12–21 anos)</label>
                      <strong>{fmtNum(m.pdAgeBreakdown.teens)}</strong>
                    </div>
                    <div className="detail-stat">
                      <label>Acima de 21 anos</label>
                      <strong>{fmtNum(m.pdAgeBreakdown.above21)}</strong>
                    </div>
                    <div className="detail-stat">
                      <label>Sem idade identificada</label>
                      <strong>{fmtNum(m.pdAgeBreakdown.unknown)}</strong>
                    </div>
                  </div>
                  <div className="note" style={{ marginTop: 8 }}>
                    PP ({fmtNum(m.stockCrmPP)} cartões) não possui divisão por idade.
                  </div>
                </section>
              )}

              {loadError && (
                <div className="note" style={{ marginTop: 10 }}>
                  <strong>Dados potencialmente desatualizados:</strong> falha ao atualizar ({loadError}).
                  Exibindo último corte disponível ({fmtDateDdMm(queueStockCut)}) · {queueStockSource}.
                </div>
              )}

              {m.stockCrmNote && (
                <div className="note" style={{ marginTop: 10 }}>
                  <strong>{queueStockSource}:</strong> {m.stockCrmNote}
                </div>
              )}

              {m.apiDiagnosticStock && okNum(m.apiDiagnosticStock.total) && (
                <div className="note" style={{ marginTop: 8 }}>
                  <strong>Diagnóstico da API (não utilizado como principal):</strong>{' '}
                  {fmtNum(m.apiDiagnosticStock.total)}
                  {okNum(m.apiDiagnosticStock.pd) && okNum(m.apiDiagnosticStock.pp)
                    ? ` (${fmtNum(m.apiDiagnosticStock.pd)} PD + ${fmtNum(m.apiDiagnosticStock.pp)} PP)`
                    : ''}{' '}
                  · {m.apiDiagnosticStock.source}.
                </div>
              )}

              <ExecHistoryPanel
                dataset={dataset}
                selectedMonth={m.month}
                fields={[
                  {
                    name: 'Entradas ADV',
                    get: (x) =>
                      isAll ? sumPartial([x.inPD, x.inPP]) : unit === 'PD' ? x.inPD : x.inPP,
                  },
                  {
                    name: 'Encerrados com ganho',
                    get: (x) =>
                      isAll ? sumPartial([x.wonPD, x.wonPP]) : unit === 'PD' ? x.wonPD : x.wonPP,
                  },
                  {
                    name: 'Perdas',
                    get: (x) =>
                      isAll ? sumPartial([x.lostPD, x.lostPP]) : unit === 'PD' ? x.lostPD : x.lostPP,
                  },
                ]}
              />

              <section className="panel">
                <h3>Histórico de movimentações e saldo</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th>Entradas PD</th>
                        <th>Entradas PP</th>
                        <th>Ganhos</th>
                        <th>Perdas</th>
                        <th>Saldo ADV</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.months.map((x) => (
                        <tr key={x.month} className={x.month === m.month ? 'selected' : ''}>
                          <td>{fmtMonthShort(x.month)}</td>
                          <td>{fmtNum(x.inPD)}</td>
                          <td>{fmtNum(x.inPP)}</td>
                          <td>{fmtNum(sumPartial([x.wonPD, x.wonPP]))}</td>
                          <td>{fmtNum(sumPartial([x.lostPD, x.lostPP]))}</td>
                          <td>{fmtNum(x.stock ?? x.stockRebuilt ?? x.stockCrmSemStandby)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel">
                <h3>Entradas ADV por semana</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Semana</th>
                        <th>PD</th>
                        <th>PP</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {weeklySet.map((x) => (
                        <tr key={x.week}>
                          <td>{formatExecWeekName(dataset, x.week)}</td>
                          <td>{fmtNum(x.inPD)}</td>
                          <td>{fmtNum(x.inPP)}</td>
                          <td>{fmtNum(sumStrict([x.inPD, x.inPP]))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {renderLinks(['hub', 'struct'])}
            </>
          )}

          {detailId === 'continuity' && (
            <>
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>Desistências na liminar</label>
                  <strong>
                    {fmtNum(unit === 'PP' ? null : sumStrict(ms.map((x) => x.quitLiminar)))}
                  </strong>
                  <small>PD · etapa confirmada</small>
                </div>
                <div className="detail-stat">
                  <label>Desistências gerais ADV</label>
                  <strong>{fmtNum(sumUnit('quit'))}</strong>
                  <small>{scopeLabel}</small>
                </div>
                <div className="detail-stat">
                  <label>Primeiras entradas PD</label>
                  <strong>{fmtNum(unit === 'PP' ? null : sumStrict(ms.map((x) => x.newPD)))}</strong>
                </div>
                <div className="detail-stat">
                  <label>Retornos PD</label>
                  <strong>{fmtNum(unit === 'PP' ? null : sumStrict(ms.map((x) => x.returnPD)))}</strong>
                </div>
              </div>

              <ExecHistoryPanel
                dataset={dataset}
                selectedMonth={m.month}
                fields={[
                  { name: 'Desistências na liminar PD', get: (x) => x.quitLiminar },
                  { name: 'Primeiras entradas PD', get: (x) => x.newPD },
                  { name: 'Retornos PD', get: (x) => x.returnPD },
                ]}
              />

              <section className="panel">
                <h3>Movimentação clínica e jurídica</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Mês</th>
                        <th>Desist. gerais PD</th>
                        <th>Desist. gerais PP</th>
                        <th>Liminar PD</th>
                        <th>Novos PD</th>
                        <th>Retornos PD</th>
                        <th>Entrantes PD</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.months.map((x) => (
                        <tr key={x.month} className={x.month === m.month ? 'selected' : ''}>
                          <td>{fmtMonthShort(x.month)}</td>
                          <td>{fmtNum(x.quitPD)}</td>
                          <td>{fmtNum(x.quitPP)}</td>
                          <td>{fmtNum(x.quitLiminar)}</td>
                          <td>{fmtNum(x.newPD)}</td>
                          <td>{fmtNum(x.returnPD)}</td>
                          <td>
                            {okNum(x.newPD) && okNum(x.returnPD)
                              ? fmtNum(x.newPD + x.returnPD)
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {renderLinks(['hub'])}
            </>
          )}

          {detailId === 'first' && (
            <>
              <div className="detail-grid cols-2">
                <div className="detail-stat">
                  <label>TME · 4 semanas</label>
                  <strong>{fmtHours(svc?.[1])}</strong>
                  <small>
                    {svc ? `${fmtDateDdMm(svc[3])} a ${fmtDateDdMm(svc[4])}` : 'Sem histórico'}
                  </small>
                </div>
                <div className="detail-stat">
                  <label>Atendimentos</label>
                  <strong>{fmtNum(svc?.[0])}</strong>
                </div>
                <div className="detail-stat">
                  <label>TMA</label>
                  <strong>{fmtHours(svc?.[2])}</strong>
                </div>
                <div className="detail-stat">
                  <label>Primeira mensagem humana</label>
                  <strong>Não disponível</strong>
                  <small>Não substituir pelo TME sem identificação</small>
                </div>
              </div>

              <ExecHistoryPanel
                title="Tempo de espera — histórico disponível"
                dataset={dataset}
                selectedMonth={m.month}
                fields={[
                  { name: 'TME últimas 4 semanas', get: (x) => x.service4?.[1] },
                  { name: 'TME mês', get: (x) => x.tmeMonth },
                ]}
                formatY={(v) => fmtHours(v)}
              />

              <section className="panel">
                <h3>Semanas recentes</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Semana</th>
                        <th>Atendimentos</th>
                        <th>TME</th>
                        <th>TMA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.weeks
                        .filter((x) => okNum(x.serviceN))
                        .map((x) => (
                          <tr key={x.week}>
                            <td>{formatExecWeekName(dataset, x.week)}</td>
                            <td>{fmtNum(x.serviceN)}</td>
                            <td>
                              {isTmeEstimatedWeek(x.week, x.tme) ? (
                                <span className="tme-est-inline">
                                  <span>{fmtHours(x.tme)}</span>
                                  <TmeEstimatedBadge variant="table" />
                                </span>
                              ) : (
                                fmtHours(x.tme)
                              )}
                            </td>
                            <td>{fmtHours(x.tma)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {renderLinks(['struct', 'hub'])}
            </>
          )}

          {detailId === 'acq' && (
            <>
              <div className="detail-explain">
                Mede o tempo até a entrada jurídica (MQL → ADV). Sem carimbo de data de qualificação validado no CRM, a leitura oficial permanece como <strong>Sem data validada</strong> e não é substituída pelo tempo de criação SDR → ADV nem pelo histórico clínico.
              </div>

              <section className="panel">
                <h3>Tempo oficial (MQL → ADV) vs. Estimativa (criação SDR → ADV)</h3>
                <div className="detail-grid cols-2">
                  <div className="detail-stat">
                    <label>MQL → ADV oficial ({view === 'week' ? 'semana' : 'período'})</label>
                    <strong>
                      {legalAcq.hasExactPeriod
                        ? fmtDaysLong(legalAcq.period.exactMean)
                        : legalAcq.period.exactStatus === 'SEM_DATA_QUALIFICACAO'
                          ? 'Sem data validada'
                          : (legalAcq.period.entries ?? 0) === 0
                            ? 'Sem amostra'
                            : 'Sem dados'}
                    </strong>
                    <small>
                      {fmtNum(legalAcq.period.exactN)} amostra(s) exata(s) · {fmtNum(legalAcq.period.entries)} entrada(s) ADV
                    </small>
                  </div>
                  <div className="detail-stat">
                    <label>MQL → ADV oficial (semana)</label>
                    <strong>
                      {legalAcq.hasExactWeek
                        ? fmtDaysLong(legalAcq.week.exactMean)
                        : legalAcq.week.exactStatus === 'SEM_DATA_QUALIFICACAO'
                          ? 'Sem data validada'
                          : (legalAcq.week.entries ?? 0) === 0
                            ? 'Sem amostra'
                            : 'Sem dados'}
                    </strong>
                    <small>{wkText}</small>
                  </div>
                  <div className="detail-stat">
                    <label>Estimativa (criação SDR → ADV · período)</label>
                    <strong>
                      {okNum(legalAcq.period.proxyMean)
                        ? fmtDaysLong(legalAcq.period.proxyMean)
                        : 'Sem amostra'}
                    </strong>
                    <small>
                      Mediana: {okNum(legalAcq.period.proxyMedian) ? fmtDaysLong(legalAcq.period.proxyMedian) : 'Sem amostra'} ·{' '}
                      {fmtNum(legalAcq.period.proxyN)}/{fmtNum(legalAcq.period.entries)} vínculos
                    </small>
                  </div>
                  <div className="detail-stat">
                    <label>Estimativa (semana / 4 semanas)</label>
                    <strong>
                      {okNum(legalAcq.week.proxyMean)
                        ? `${fmtDaysShort(legalAcq.week.proxyMean)}`
                        : 'Sem amostra'}
                      {' · '}
                      {okNum(legalAcq.rolling4.proxyMean)
                        ? `${fmtDaysShort(legalAcq.rolling4.proxyMean)}`
                        : 'Sem amostra'}
                    </strong>
                    <small>
                      Sem.: {fmtNum(legalAcq.week.proxyN)}/{fmtNum(legalAcq.week.entries)} · 4 sem. ({legalAcq.rolling4Range ? `${fmtDateDdMm(legalAcq.rolling4Range.startIso)}–${fmtDateDdMm(legalAcq.rolling4Range.endIso)}` : '—'}): {fmtNum(legalAcq.rolling4.proxyN)}/{fmtNum(legalAcq.rolling4.entries)}
                    </small>
                  </div>
                </div>

                <div className="table-wrap" style={{ marginTop: 12 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Unidade</th>
                        <th>Mês/Período (víns. · média · mediana)</th>
                        <th>Última semana (víns. · média · mediana)</th>
                        <th>4 semanas (víns. · média · mediana)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {legalAcq.byUnit.map((row) => (
                        <tr key={row.unit} className={unit === row.unit || (unit === 'all' && row.unit === 'Grupo') ? 'selected' : ''}>
                          <td>{row.unit}</td>
                          <td>
                            {fmtNum(row.period.proxyN)}/{fmtNum(row.period.entries)} ·{' '}
                            {okNum(row.period.proxyMean) ? fmtDaysLong(row.period.proxyMean) : 'Sem amostra'} ·{' '}
                            {okNum(row.period.proxyMedian) ? fmtDaysLong(row.period.proxyMedian) : 'Sem amostra'}
                          </td>
                          <td>
                            {fmtNum(row.week.proxyN)}/{fmtNum(row.week.entries)} ·{' '}
                            {okNum(row.week.proxyMean) ? fmtDaysLong(row.week.proxyMean) : 'Sem amostra'} ·{' '}
                            {okNum(row.week.proxyMedian) ? fmtDaysLong(row.week.proxyMedian) : 'Sem amostra'}
                          </td>
                          <td>
                            {fmtNum(row.rolling4.proxyN)}/{fmtNum(row.rolling4.entries)} ·{' '}
                            {okNum(row.rolling4.proxyMean) ? fmtDaysLong(row.rolling4.proxyMean) : 'Sem amostra'} ·{' '}
                            {okNum(row.rolling4.proxyMedian) ? fmtDaysLong(row.rolling4.proxyMedian) : 'Sem amostra'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {legalAcq.rolling4.cards.length > 0 && (
                <section className="panel">
                  <h3>
                    Cards considerados na janela móvel de 4 semanas (
                    {legalAcq.rolling4Range
                      ? `${fmtDateDdMm(legalAcq.rolling4Range.startIso)} a ${fmtDateDdMm(legalAcq.rolling4Range.endIso)}`
                      : '4 semanas'}
                    )
                  </h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Entrada ADV</th>
                          <th>Unidade</th>
                          <th>Card / Lead</th>
                          <th>Criação SDR</th>
                          <th>Duração (proxy)</th>
                          <th>Vínculo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {legalAcq.rolling4.cards.map((c, idx) => (
                          <tr key={`${c.detalhe}-${c.advEntryIso}-${idx}`}>
                            <td>{fmtDateDdMmYyyy(c.advEntryIso)}</td>
                            <td>{c.unit}</td>
                            <td>{c.detalhe}</td>
                            <td>{c.sdrCreatedIso ? fmtDateDdMmYyyy(c.sdrCreatedIso) : '—'}</td>
                            <td className={c.isAmbiguous ? 'missing' : ''}>
                              {c.isAmbiguous || !okNum(c.days) ? 'Sem amostra' : fmtDaysLong(c.days)}
                            </td>
                            <td>{c.isAmbiguous ? 'Ambíguo (excluído)' : 'Vinculado'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <section className="panel">
                <h3>Histórico clínico preservado (ADV → início clínico PD)</h3>
                <div className="detail-grid cols-2">
                  <div className="detail-stat">
                    <label>ADV → início clínico</label>
                    <strong>{okNum(acqPeriod.adv) ? fmtDaysShort(acqPeriod.adv) : 'Sem amostra'}</strong>
                    <small>
                      {fmtDateDdMm(acqPeriod.start)} a {fmtDateDdMm(acqPeriod.end)}
                    </small>
                  </div>
                  <div className="detail-stat">
                    <label>Pacientes vinculados (ADV)</label>
                    <strong>{fmtNum(acqPeriod.n)}</strong>
                    <small>Amostra PD</small>
                  </div>
                  <div className="detail-stat">
                    <label>Documentação → início</label>
                    <strong>{okNum(acqPeriod.doc) ? fmtDaysShort(acqPeriod.doc) : 'Sem amostra'}</strong>
                  </div>
                  <div className="detail-stat">
                    <label>Pacientes vinculados (Doc)</label>
                    <strong>{fmtNum(acqPeriod.dn)}</strong>
                    <small>Amostra PD</small>
                  </div>
                </div>
              </section>

              <ExecHistoryPanel
                title="Histórico por mês de início clínico PD"
                dataset={dataset}
                selectedMonth={m.month}
                fields={[
                  {
                    name: 'ADV → início',
                    get: (x) =>
                      getExecAcquisitionRange(
                        dataset,
                        `${x.month}-01`,
                        getExecMonthEnd(dataset, x.month)
                      ).adv,
                  },
                  {
                    name: 'Documentação → início',
                    get: (x) =>
                      getExecAcquisitionRange(
                        dataset,
                        `${x.month}-01`,
                        getExecMonthEnd(dataset, x.month)
                      ).doc,
                  },
                ]}
                formatY={(v) => fmtDaysShort(v)}
              />
              {renderLinks(['hub'])}
            </>
          )}

          {detailId === 'brand' && (
            <ExecShareOfSearchDrawer
              dataset={dataset}
              selectedMonths={ms}
              shareInfo={shareInfo}
              onToast={onToast}
              renderLinks={renderLinks}
              renderHistoryPanel={() => (
                <ExecHistoryPanel
                  title="Histórico mensal estimado"
                  dataset={dataset}
                  selectedMonth={shareInfo.competence || m.month}
                  fields={[
                    {
                      name: 'Share of Search PD (%)',
                      get: (x) => (x.month === m.month && shareInfo.isCarriedForward ? null : x.share),
                    },
                  ]}
                  formatY={(v) => (okNum(v) ? `${fmtNum(v, 2)}%` : '—')}
                />
              )}
            />
          )}

          {detailId === 'creative' && (() => {
            const ppAdsForMonth = getExecPpAds(dataset, m.month);
            const kpiPdHist = sumStrict(ms.map((x) => x.creativePD));
            const compSet = new Set(ms.map((x) => x.month));
            const snapRows = dataset.hasMetaCriativos
              ? selectLatestMetaCreativeSnapshots(dataset.metaCriativos, compSet)
              : [];
            const snapSum = snapRows.length > 0 ? summarizeMetaCreatives(snapRows, kpiPdHist) : null;
            const rawPdCurrent = snapSum && snapSum.pdRawRows > 0 ? snapSum.pdEffectiveCount : null;
            const demoExcludedCurrent = snapSum ? snapSum.pdDemoExcludedRows.length : 0;
            const isPendingReconcil =
              (okNum(rawPdCurrent) &&
                okNum(kpiPdHist) &&
                rawPdCurrent !== kpiPdHist &&
                demoExcludedCurrent === 0) ||
              m.creativeAuditStatus === 'pending_reconciliation';
            const ppCurrentCount =
              snapSum && snapRows.length > 0 ? snapSum.ppRows : ppAdsForMonth.length;

            return (
              <>
                <div className="detail-grid cols-2">
                  {okNum(rawPdCurrent) && isPendingReconcil ? (
                    <>
                      <div className="detail-stat">
                        <label>PD: IDs brutos atuais (HUB)</label>
                        <strong>{fmtNum(rawPdCurrent)}</strong>
                        <small>Fotografia atual · 0 demonstrativo identificado</small>
                      </div>
                      <div className="detail-stat">
                        <label>PD: KPI histórico (não conciliado)</label>
                        <strong>{fmtNum(kpiPdHist)}</strong>
                        <small>Valor histórico preservado · pendência aberta</small>
                      </div>
                    </>
                  ) : (
                    <div className="detail-stat">
                      <label>
                        {isPendingReconcil
                          ? 'PD: KPI histórico (não conciliado)'
                          : 'PD: criativos no período'}
                      </label>
                      <strong>{fmtNum(kpiPdHist)}</strong>
                      <small>
                        {isPendingReconcil
                          ? 'Valor histórico preservado · pendente'
                          : 'IDs distintos'}
                      </small>
                    </div>
                  )}
                  <div className="detail-stat">
                    <label>PD: novos na semana</label>
                    <strong>{fmtNum(w?.creativeDeliveryPD ?? w?.adNew?.[0] ?? null)}</strong>
                    <small>{wkText}</small>
                  </div>
                  <div className="detail-stat">
                    <label>
                      {snapSum && snapRows.length > 0
                        ? 'PP: linhas na fotografia atual'
                        : 'PP: anúncios identificados'}
                    </label>
                    <strong>{fmtNum(ppCurrentCount)}</strong>
                    <small>
                      {snapSum && snapRows.length > 0
                        ? 'HUB META CRIATIVOS · CSV manual (sem deduplicar por nome)'
                        : 'DASH META PP'}
                    </small>
                  </div>
                </div>

                {m.creativeAuditNote && (
                  <div className="note" style={{ marginBottom: 12 }}>
                    <strong>Auditoria Meta Ads:</strong> {m.creativeAuditNote}
                  </div>
                )}

                <MetaCreativesPanel
                  dataset={dataset}
                  selectedMonth={m}
                  selectedMonths={ms}
                  unitFilter={unit}
                  loadError={loadError}
                />

                <ExecHistoryPanel
                  dataset={dataset}
                  selectedMonth={m.month}
                  fields={[
                    {
                      name: isPendingReconcil
                        ? 'PD: KPI histórico (não conciliado)'
                        : 'PD: IDs de criativo',
                      get: (x) => x.creativePD,
                    },
                    { name: 'PD: novos IDs anúncio (proxy)', get: (x) => x.adNew?.[0] },
                  ]}
                />

                {ppAdsForMonth.length > 0 && !dataset.hasMetaCriativos && (
                  <section className="panel">
                    <h3>Anúncios PP — {fmtMonthOnlyName(m.month).toLowerCase()}</h3>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Anúncio</th>
                            <th>Investimento</th>
                            <th>Resultados</th>
                            <th>Tipo</th>
                            <th>Impressões</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ppAdsForMonth.map((a, idx) => (
                            <tr key={idx}>
                              <td>{a.nome}</td>
                              <td>{fmtMoney(a.investimento)}</td>
                              <td>{fmtNum(a.resultados)}</td>
                              <td>{a.tipoResultado || '—'}</td>
                              <td>{fmtNum(a.impressoes)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </>
            );
          })()}

          {(detailId === 'lp' ||
            detailId === 'siteLeads' ||
            detailId === 'siteMql' ||
            detailId === 'siteRate') && (
            <ExecVisitorsDrawer
              dataset={dataset}
              detailId={detailId}
              unit={unit}
              selectedMonths={ms}
              selectedWeek={w}
              periodLabel={periodLabel}
              scopeLabel={scopeLabel}
              lp={lp}
              lpRows={lpRows}
              lpTraffic={lpTraffic}
              lpPeriodTraffic={lpPeriodTraffic}
              sv={sv}
              onToast={onToast}
              renderLinks={renderLinks}
            />
          )}

          {detailId === 'quality' && (
            <>
              <div className="detail-explain">
                Todas as métricas são lidas dinamicamente da planilha conectada (`view=all`), separando períodos, operações e metodologias sem estimar valores ausentes.
              </div>
              <section className="panel">
                <h3>Cortes automáticos por fonte</h3>
                <div className="detail-grid cols-2">
                  <div className="detail-stat">
                    <label>Corte geral do painel</label>
                    <strong>{dataset.cut ? fmtDateDdMmYyyy(dataset.cut) : '—'}</strong>
                    <small>Atualizado automaticamente pelos registros</small>
                  </div>
                  <div className="detail-stat">
                    <label>Corte GA4 (site e LPs)</label>
                    <strong>{dataset.coverage.gaCut ? fmtDateDdMmYyyy(dataset.coverage.gaCut) : '—'}</strong>
                    <small>Última data confirmada no GA4</small>
                  </div>
                  <div className="detail-stat">
                    <label>Corte mídia e captura</label>
                    <strong>{dataset.coverage.mediaCut ? fmtDateDdMmYyyy(dataset.coverage.mediaCut) : '—'}</strong>
                    <small>Google Ads + Meta Ads</small>
                  </div>
                  <div className="detail-stat">
                    <label>Corte base clínica</label>
                    <strong>{dataset.coverage.clinicalCut ? fmtDateDdMmYyyy(dataset.coverage.clinicalCut) : '—'}</strong>
                    <small>Esteira e tempo até ingresso</small>
                  </div>
                </div>
              </section>
              <section className="panel">
                <h3>Conciliações e coberturas registradas</h3>
                <div className="quality-list">
                  {dataset.coverage.conciliations.slice(0, 20).map((c, i) => (
                    <div key={i} className="quality-row">
                      <div>
                        <b>
                          {c.category} · {c.key}
                        </b>
                        <p>{c.detail || '—'}</p>
                      </div>
                      <span className="eff-pill blue">{c.cut || 'Vigente'}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="panel">
                <h3>Fontes de referência</h3>
                {renderLinks(['kpi', 'hub', 'struct', 'lp', 'exec', 'prod'])}
              </section>
            </>
          )}
        </div>
      </section>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(portal, document.body) : portal;
};
