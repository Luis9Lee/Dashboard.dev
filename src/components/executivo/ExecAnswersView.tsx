import React, { useEffect, useState } from 'react';
import {
  ExecDataset,
  ExecMonth,
  EXEC_LP_ORDER,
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
  getExecPpAds,
  getExecReferenceWeek,
  getExecRollingCacAt,
  getExecShareOfSearchInfo,
  getExecWeekLP,
  getExecWeeksBelongingToMonth,
  getExecYearWeeklyRef,
} from '../../data/execEngine';
import {
  addDaysIso,
  divStrict,
  fmtDateDdMm,
  fmtDaysLong,
  fmtDaysShort,
  fmtMonthOnlyName,
  fmtMoney,
  fmtNum,
  fmtPctFrac,
  okNum,
  sumPartial,
} from '../../data/dashUtils';
import { ExternalPageLink } from '../shared/ExternalPageLink';
import { ViewportStage } from '../shared/ViewportStage';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type ExecDetailId =
  | 'brand'
  | 'creative'
  | 'lp'
  | 'siteLeads'
  | 'siteMql'
  | 'siteRate'
  | 'investment'
  | 'mql'
  | 'sql'
  | 'projection'
  | 'meet'
  | 'consultasAgendadas'
  | 'cards'
  | 'cac'
  | 'funnel'
  | 'queue'
  | 'continuity'
  | 'first'
  | 'acq'
  | 'quality';

interface Props {
  dataset: ExecDataset;
  selectedMonth: string;
  onOpenDetail: (id: ExecDetailId) => void;
  onPrintAnswers: () => void;
  isTvMode?: boolean;
}

const TV_ANSWER_PAGES = [
  { id: 0, label: '1 · Resumo e Mídia (01–02)' },
  { id: 1, label: '2 · Performance (03–05)' },
  { id: 2, label: '3 · Relacionamento e Marca (06–09)' },
  { id: 3, label: '4 · Site e LPs (10)' },
] as const;

export const ExecAnswersView: React.FC<Props> = ({
  dataset,
  selectedMonth,
  onOpenDetail,
  onPrintAnswers,
  isTvMode = false,
}) => {
  const [tvPage, setTvPage] = useState<number>(0);

  useEffect(() => {
    if (!isTvMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setTvPage((p) => (p + 1) % TV_ANSWER_PAGES.length);
      } else if (e.key === 'ArrowLeft') {
        setTvPage((p) => (p - 1 + TV_ANSWER_PAGES.length) % TV_ANSWER_PAGES.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isTvMode]);

  const matchedMonth = dataset.months.find((x) => x.month === selectedMonth);

  if (!matchedMonth) {
    const monthLabel = `${fmtMonthOnlyName(selectedMonth)} de ${selectedMonth.slice(0, 4)}`;
    const emptyAnswers = (
      <main
        className={`exec-answers-main ${isTvMode ? 'is-tv-answers' : ''}`}
        aria-label="Painel de respostas executivas"
      >
        <div className="exec-empty-month">
          <strong>Sem lançamentos operacionais para {monthLabel}</strong>
          <p>
            A competência selecionada ainda não possui registros nas abas executivas da planilha.
            Selecione outro mês no topo ou aguarde novos lançamentos.
          </p>
        </div>
      </main>
    );

    if (isTvMode) {
      return (
        <ViewportStage
          refWidth={1840}
          refHeight={960}
          isTvMode={true}
          forceScale={true}
          adaptiveFill={true}
          recalcKey={`answers-empty-${selectedMonth}`}
          wrapperClassName="exec-ans-tv-stage-wrap"
          stageClassName="exec-ans-tv-stage"
        >
          {() => emptyAnswers}
        </ViewportStage>
      );
    }
    return emptyAnswers;
  }

  const m: ExecMonth = matchedMonth;
  const T = dataset.targets;
  const pEnd = getExecMonthEnd(dataset, m.month);
  const lo = `${m.month}-01`;

  // Weeks belonging to this month (end date within month, or active partial week; excluding initial Jan bulk row)
  const monthWeeks = getExecWeeksBelongingToMonth(dataset, m.month);
  const wComplete = getExecReferenceWeek(dataset, 'month', '', [m]);
  const expectedWeek = getExecExpectedWeekRange(dataset, 'month', '', [m]);

  const invTotal = getExecMonthMedia(m);
  const invPct = divStrict(invTotal, T.budget);
  const mqlVal = m.mql;
  const meetVal = m.meet;
  const cardVal = m.card;
  const rolling = okNum(m.rolling4?.cac) ? m.rolling4! : getExecRollingCacAt(dataset, pEnd);
  const rollingCac = 'cac' in rolling ? rolling.cac : rolling.value;

  const meetPct = divStrict(meetVal, T.meet);
  const cardPct = divStrict(cardVal, T.card);

  // Diagnosis line
  const diagParts: string[] = [];
  if (okNum(mqlVal)) {
    diagParts.push(mqlVal >= T.mql ? 'meta de MQL superada' : 'MQL abaixo da meta');
  }
  if (okNum(cardVal)) {
    diagParts.push(cardVal >= T.card ? 'meta de cards superada' : 'cards abaixo da meta');
  }
  if (okNum(invTotal)) {
    diagParts.push(invTotal > T.budget ? 'mídia acima do orçamento' : 'mídia dentro do orçamento');
  }
  const lowItems: string[] = [];
  if (okNum(meetVal) && meetVal < T.meet) lowItems.push('Reuniões');
  if (okNum(rollingCac) && rollingCac > T.cac) lowItems.push('CAC');

  // Invest official split
  const off = m.investOfficial;
  const capTotal = m.capture;
  const nonCapTotal =
    okNum(invTotal) && okNum(capTotal) ? Math.round((invTotal - capTotal) * 100) / 100 : null;
  const platTotal = m.investPlataformas ?? sumPartial(m.media);
  const metaTotal = sumPartial([m.media[0], m.media[2]]);
  const googleTotal = sumPartial([m.media[1], m.media[3]]);
  const pdPlatTotal = sumPartial([m.media[0], m.media[1]]);
  const ppPlatTotal = sumPartial([m.media[2], m.media[3]]);

  // ADV + cards
  const advMonthTotal =
    okNum(m.inPD) && okNum(m.inPP) ? m.inPD + m.inPP : m.inPD ?? m.inPP ?? null;
  const advWeekTotal =
    wComplete && okNum(wComplete.inPD) && okNum(wComplete.inPP)
      ? wComplete.inPD + wComplete.inPP
      : wComplete
        ? (wComplete.inPD ?? wComplete.inPP ?? null)
        : null;
  const stockTotal = getExecMonthStock(m, 'all');
  const stockPD = m.stockCrmPD;
  const stockPP = m.stockCrmPP;

  // MQL weeks list for card 03
  const mqlWeeksTable = monthWeeks.filter((w) => okNum(w.mql));

  // Rolling 4 weeks list for card 04
  const rollEnd = ('end' in rolling && rolling.end) || ('last' in rolling && rolling.last) || pEnd;
  const rolling4Weeks = dataset.weeks
    .filter((w) => addDaysIso(w.week, 6) <= rollEnd && !w.bulkCommercial && w.completeCommercial)
    .slice(-4);
  const rolling4CapSum = rolling4Weeks.reduce((acc, w) => acc + (w.capture ?? 0), 0);
  const rolling4CardsSum = rolling4Weeks.reduce((acc, w) => acc + (w.card ?? 0), 0);

  // Annual weekly reference (Jan–Oct closed)
  const yrWeekly = getExecYearWeeklyRef(dataset);
  const annAvg = getExecAnnualAvgTotals(dataset);
  const annCardsPerMql = divStrict(annAvg.card, annAvg.mql);

  // Service 4w, legal acquisition (MQL -> ADV) & clinical acquisition
  const svc4 = m.service4;
  const legalAcq = getExecLegalAcquisitionSummary(dataset, 'month', [m], wComplete, 'all');
  const acqAdvN = m.acqSample.advN;
  const acqAdvMean = m.acqSample.advMean;
  const acqDocN = m.acqSample.docN;
  const acqDocMean = m.acqSample.docMean;
  const acqRangeFallback = getExecAcquisitionRange(dataset, lo, pEnd);
  const finalAdvMean = acqAdvMean ?? acqRangeFallback.adv;
  const finalAdvN = acqAdvN ?? acqRangeFallback.n;
  const finalDocMean = acqDocMean ?? acqRangeFallback.doc;
  const finalDocN = acqDocN ?? acqRangeFallback.dn;

  // Continuity
  const quitTotal =
    okNum(m.quitPD) && okNum(m.quitPP) ? m.quitPD + m.quitPP : m.quitPD ?? m.quitPP ?? null;
  const clinicalInPD =
    okNum(m.newPD) || okNum(m.returnPD) ? (m.newPD ?? 0) + (m.returnPD ?? 0) : null;

  // Share of Search
  const firstMonthShare = dataset.months[0]?.share ?? null;
  const shareInfo = getExecShareOfSearchInfo(dataset, [m]);
  const shareVar =
    okNum(shareInfo.value) && okNum(firstMonthShare) ? shareInfo.value - firstMonthShare : null;
  const brandsTotal = dataset.brands.reduce((a, b) => a + b.volume, 0);

  // Creatives
  const recentCreativeWeeks = dataset.weeks
    .filter((w) => w.week <= pEnd && okNum(w.creativeDeliveryPD))
    .slice(-5);
  const ppAdsForMonth = getExecPpAds(dataset, m.month);
  const ppFormAds = ppAdsForMonth.filter((a) =>
    a.nome.toLowerCase().includes('formul')
  );

  // LP flow (Card 10)
  const lpRows = getExecLpPeriodRows(dataset, [m], 'all', false);
  const lpTot = getExecLpPeriodTotals(dataset, [m], 'all', false);
  const lpTrafficMonth = getExecLpTrafficInfo(dataset, [m], 'all');
  const lpVisitsMonth = m.visitasLpRd ?? m.sessoesLpGa4;
  const lpConvEventsMonth = m.conversoesLpRd;
  const lpShareOfMql = divStrict(lpTot[2], mqlVal);
  const wlComplete = getExecWeekLP(wComplete, 'all');

  const monthUpper = fmtMonthOnlyName(m.month).toUpperCase();
  const yearStr = m.month.slice(0, 4);

  const renderSummaryStrip = (compact = false) => (
    <>
      {!compact && (
        <section className="ans-intro">
          <div>
            <span className="ans-eyebrow">
              RESPOSTAS EXECUTIVAS · {monthUpper} {yearStr}
            </span>
            <h2>O que os dados deste mês respondem?</h2>
            <p>
              Grupo PD / PP · atualização até {fmtDateDdMm(dataset.cut)}
              {wComplete ? ` · semana ${formatExecWeekName(dataset, wComplete.week)}` : ''}
              {svc4 ? ` · janela móvel ${fmtDateDdMm(svc4[3])} a ${fmtDateDdMm(svc4[4])}` : ''}.
            </p>
          </div>
          {!isTvMode && (
            <button id="printAnswers" className="exec-control" type="button" onClick={onPrintAnswers}>
              Imprimir / salvar PDF
            </button>
          )}
        </section>
      )}

      <div className={`ans-summary ${compact ? 'is-tv-compact' : ''}`}>
        <div className="ans-metrics">
          <div className="ans-metric">
            <span>Investimento / orçamento</span>
            <strong className={okNum(invPct) && invPct > 1 ? 'orange' : 'blue'}>
              {fmtPctFrac(invPct, 1)}
            </strong>
          </div>
          <div className="ans-metric">
            <span>MQL / meta</span>
            <strong className={okNum(mqlVal) && mqlVal >= T.mql ? 'green' : 'orange'}>
              {fmtNum(mqlVal)} / {fmtNum(T.mql)}
            </strong>
          </div>
          <div className="ans-metric">
            <span>Reuniões / meta</span>
            <strong className={okNum(meetPct) && meetPct >= 1 ? 'green' : 'orange'}>
              {fmtNum(meetVal)} / {fmtNum(T.meet)}
            </strong>
          </div>
          <div className="ans-metric">
            <span>Cards / meta</span>
            <strong className={okNum(cardPct) && cardPct >= 1 ? 'green' : 'orange'}>
              {fmtNum(cardVal)} / {fmtNum(T.card)}
            </strong>
          </div>
          <div className="ans-metric">
            <span>CAC móvel</span>
            <strong className={okNum(rollingCac) && rollingCac > T.cac ? 'orange' : 'green'}>
              {fmtMoney(rollingCac)}
            </strong>
          </div>
        </div>
        <p>
          <b>Diagnóstico ({monthUpper} {yearStr}):</b> {diagParts.join(' e ')}
          {lowItems.length
            ? `. ${lowItems.join(' e ')} ${lowItems.length > 1 ? 'continuam' : 'continua'} abaixo do desempenho desejado.`
            : '.'}
        </p>
      </div>
    </>
  );

  const answersContent = (
    <main
      className={`exec-answers-main ${isTvMode ? 'is-tv-answers' : ''}`}
      aria-label="Painel de respostas executivas"
    >
      {isTvMode && (
        <div className="exec-ans-tv-pager" role="navigation" aria-label="Paginação de respostas executivas">
          <div className="exec-ans-tv-tabs">
            {TV_ANSWER_PAGES.map((pg) => (
              <button
                key={pg.id}
                type="button"
                className={tvPage === pg.id ? 'active' : ''}
                onClick={() => setTvPage(pg.id)}
              >
                {pg.label}
              </button>
            ))}
          </div>
          <div className="exec-ans-tv-controls">
            <button
              type="button"
              className="exec-control"
              onClick={() => setTvPage((p) => (p - 1 + TV_ANSWER_PAGES.length) % TV_ANSWER_PAGES.length)}
              aria-label="Página anterior"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>
            <span className="exec-ans-tv-counter">
              Página {tvPage + 1} de {TV_ANSWER_PAGES.length}
            </span>
            <button
              type="button"
              className="exec-control"
              onClick={() => setTvPage((p) => (p + 1) % TV_ANSWER_PAGES.length)}
              aria-label="Próxima página"
            >
              <span>Próxima</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {(!isTvMode || tvPage === 0) && renderSummaryStrip(isTvMode)}

      {/* INVESTIMENTO E PERFORMANCE COMERCIAL */}
      {(!isTvMode || tvPage === 0 || tvPage === 1) && (
      <section className={`ans-section ans-performance ${isTvMode ? 'is-tv-page-section' : ''}`}>
        <h2>Investimento e performance comercial</h2>
        <div className={`ans-grid ${isTvMode && tvPage === 1 ? 'is-tv-cols-3' : ''}`}>
          {/* Answer 01 */}
          {(!isTvMode || tvPage === 0) && (
          <article className="ans-card" id="answer-1">
            <div className="ans-q">
              <span className="ans-index">01</span>
              <h3>Quanto investimos em mídia por canal e unidade, em relação ao orçamento?</h3>
            </div>
            <p className="ans-headline">
              {fmtMoney(invTotal)} realizados na base oficial, frente a {fmtMoney(T.budget)} de orçamento.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>Realizado</span>
                <strong className="blue">{fmtMoney(invTotal)}</strong>
              </div>
              <div className="ans-metric">
                <span>Orçado</span>
                <strong>{fmtMoney(T.budget)}</strong>
              </div>
              <div className="ans-metric">
                <span>{okNum(invTotal) && invTotal > T.budget ? 'Excesso' : 'Saldo'}</span>
                <strong className={okNum(invTotal) && invTotal > T.budget ? 'orange' : 'green'}>
                  {okNum(invTotal) ? fmtMoney(Math.abs(invTotal - T.budget)) : '—'}
                </strong>
              </div>
            </div>
            <div className="ans-progress">
              <div style={{ width: `${Math.min(100, (invPct ?? 0) * 100)}%` }} />
            </div>
            <div className="ans-progress-note">{fmtPctFrac(invPct, 1)} da referência</div>

            {off && (
              <>
                <div className="ans-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Base oficial KPI</th>
                        <th>Captura</th>
                        <th>Sem captura</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>PD</td>
                        <td>{fmtMoney(off.capturePD)}</td>
                        <td>{fmtMoney(off.nonCapturePD)}</td>
                        <td>{fmtMoney(off.PD)}</td>
                      </tr>
                      <tr>
                        <td>PP</td>
                        <td>{fmtMoney(off.capturePP)}</td>
                        <td>{fmtMoney(off.nonCapturePP)}</td>
                        <td>{fmtMoney(off.PP)}</td>
                      </tr>
                      <tr className="total">
                        <td>Total oficial</td>
                        <td>{fmtMoney(capTotal)}</td>
                        <td>{fmtMoney(nonCapTotal)}</td>
                        <td>{fmtMoney(invTotal)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                {okNum(off.groupExcluded) && (
                  <p className="ans-limit">
                    Grupo PD: {fmtMoney(off.groupExcluded)} — não entra no total.
                  </p>
                )}
              </>
            )}

            <p>
              <strong>Conciliação por canal — relatórios de plataforma</strong>
            </p>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Canal</th>
                    <th>PD</th>
                    <th>PP</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Meta Ads</td>
                    <td>{fmtMoney(m.media[0])}</td>
                    <td>{fmtMoney(m.media[2])}</td>
                    <td>{fmtMoney(metaTotal)}</td>
                  </tr>
                  <tr>
                    <td>Google Ads</td>
                    <td>{fmtMoney(m.media[1])}</td>
                    <td>{fmtMoney(m.media[3])}</td>
                    <td>{fmtMoney(googleTotal)}</td>
                  </tr>
                  <tr className="total">
                    <td>Total plataformas</td>
                    <td>{fmtMoney(pdPlatTotal)}</td>
                    <td>{fmtMoney(ppPlatTotal)}</td>
                    <td>{fmtMoney(platTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                {okNum(invTotal) && invTotal > T.budget
                  ? `O investimento ultrapassou o orçamento em ${fmtMoney(invTotal - T.budget)}`
                  : `O investimento está ${fmtMoney(T.budget - (invTotal ?? 0))} abaixo do orçamento`}
                {off && okNum(invTotal) && invTotal > 0
                  ? `; PD concentra ${fmtPctFrac(divStrict(off.PD, invTotal), 1)} e PP ${fmtPctFrac(divStrict(off.PP, invTotal), 1)} do total oficial.`
                  : '.'}
              </p>
            </div>
            <p className="ans-limit">
              Corte até {fmtDateDdMm(dataset.cut)}.
              {okNum(platTotal) && okNum(invTotal)
                ? ` Os relatórios de plataforma somam ${fmtMoney(platTotal)} (${fmtMoney(Math.abs(platTotal - invTotal))} ${platTotal >= invTotal ? 'acima' : 'abaixo'} do KPI oficial).`
                : ''}{' '}
              O orçamento e o CAC usam a base KPI. Não há rateio de orçamento aprovado por unidade/canal.
            </p>
            <div className="ans-card-foot">
              <span>Painel KPI oficial · Meta PD API · CSVs de mídia</span>
              <button
                type="button"
                className="ans-link"
                onClick={() => onOpenDetail('investment')}
              >
                Ver detalhamento ↗
              </button>
            </div>
          </article>
          )}

          {/* Answer 02 */}
          {(!isTvMode || tvPage === 0) && (
          <article className="ans-card" id="answer-2">
            <div className="ans-q">
              <span className="ans-index">02</span>
              <h3>Quantas famílias entraram na esteira jurídica na semana e no mês, frente à meta?</h3>
            </div>
            <p className="ans-headline">
              {fmtNum(advMonthTotal)} entradas ADV no mês; {fmtNum(advWeekTotal)} na última semana
              {wComplete
                ? ` (${formatExecWeekName(dataset, wComplete.week)}${
                    !wComplete.completeCommercial && wComplete.corte
                      ? ` · parcial até ${fmtDateDdMm(wComplete.corte)}`
                      : ''
                  })`
                : expectedWeek
                  ? ` (${expectedWeek.shortLabel} · sem dados)`
                  : ''}.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>Cards ADV em andamento</span>
                <strong className="blue">{fmtNum(stockTotal)}</strong>
              </div>
              <div className="ans-metric">
                <span>Entradas ADV mês</span>
                <strong>{fmtNum(advMonthTotal)}</strong>
              </div>
              <div className="ans-metric">
                <span>Entradas ADV semana</span>
                <strong>{fmtNum(advWeekTotal)}</strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Indicador</th>
                    <th>Semana</th>
                    <th>Mês</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Entrada ADV PD</td>
                    <td>{fmtNum(wComplete?.inPD)}</td>
                    <td>{fmtNum(m.inPD)}</td>
                  </tr>
                  <tr>
                    <td>Entrada ADV PP</td>
                    <td>{fmtNum(wComplete?.inPP)}</td>
                    <td>{fmtNum(m.inPP)}</td>
                  </tr>
                  <tr>
                    <td>Total ADV</td>
                    <td>{fmtNum(advWeekTotal)}</td>
                    <td>{fmtNum(advMonthTotal)}</td>
                  </tr>
                  <tr>
                    <td>Cards pré-esteira jurídica PD</td>
                    <td>{fmtNum(wComplete?.cardPD)}</td>
                    <td>{fmtNum(m.cardPD)}</td>
                  </tr>
                  <tr>
                    <td>Cards pré-esteira jurídica PP</td>
                    <td>{fmtNum(wComplete?.cardPP)}</td>
                    <td>{fmtNum(m.cardPP)}</td>
                  </tr>
                  <tr className="total">
                    <td>Total cards pré-esteira</td>
                    <td>{fmtNum(wComplete?.card)}</td>
                    <td>{fmtNum(cardVal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                {okNum(cardVal) && cardVal >= T.card
                  ? `A meta de ${fmtNum(T.card)} cards comerciais foi superada: ${fmtNum(cardVal)} cards (${fmtPctFrac(divStrict(cardVal, T.card), 0)} da meta; ${fmtNum(m.cardPD)} PD e ${fmtNum(m.cardPP)} PP).`
                  : `${fmtNum(cardVal)} cards pré-esteira jurídica frente à meta de ${fmtNum(T.card)}.`}{' '}
                {okNum(stockTotal)
                  ? `O estoque atual é de ${fmtNum(stockTotal)} cards em andamento${okNum(stockPD) && okNum(stockPP) ? `, ${fmtNum(stockPD)} PD e ${fmtNum(stockPP)} PP` : ''}.`
                  : ''}
              </p>
            </div>
            <p className="ans-limit">
              A conciliação de família por identificação civil não foi refeita. Não há meta específica ADV.
            </p>
            <div className="ans-card-foot">
              <span>Performance Hub · RD CRM · KPIs</span>
              <button type="button" className="ans-link" onClick={() => onOpenDetail('queue')}>
                Ver detalhamento ↗
              </button>
            </div>
          </article>
          )}

          {/* Answer 03 */}
          {(!isTvMode || tvPage === 1) && (
          <article className="ans-card" id="answer-3">
            <div className="ans-q">
              <span className="ans-index">03</span>
              <h3>Qual foi o MQL da semana e a projeção de fechamento do mês?</h3>
            </div>
            <p className="ans-headline">
              {fmtNum(wComplete?.mql)} MQLs registrados na semana; {fmtNum(mqlVal)} acumulados no mês.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>Última semana</span>
                <strong>{fmtNum(wComplete?.mql)}</strong>
              </div>
              <div className="ans-metric">
                <span>Acumulado</span>
                <strong className="blue">{fmtNum(mqlVal)}</strong>
              </div>
              <div className="ans-metric">
                <span>Meta</span>
                <strong className="green">{fmtNum(T.mql)}</strong>
              </div>
            </div>
            <div className="ans-progress">
              <div style={{ width: `${Math.min(100, (divStrict(mqlVal, T.mql) ?? 0) * 100)}%` }} />
            </div>
            <div className="ans-progress-note">{fmtPctFrac(divStrict(mqlVal, T.mql), 1)} da referência</div>

            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Semana de registro</th>
                    <th>MQL</th>
                  </tr>
                </thead>
                <tbody>
                  {mqlWeeksTable.map((w) => (
                    <tr key={w.week}>
                      <td>
                        {w.week > pEnd ? w.week : formatExecWeekName(dataset, w.week)}
                        {w.completeCommercial ? '' : ' parcial'}
                      </td>
                      <td>{fmtNum(w.mql)}</td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td>Total semanas listadas</td>
                    <td>{fmtNum(mqlWeeksTable.reduce((acc, w) => acc + (w.mql ?? 0), 0))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                {okNum(mqlVal) && mqlVal >= T.mql
                  ? `Meta superada em ${fmtNum(mqlVal - T.mql)} MQLs (${fmtPctFrac(divStrict(mqlVal - T.mql, T.mql), 1)}).`
                  : `${fmtNum(mqlVal)} MQLs frente à meta de ${fmtNum(T.mql)}.`}{' '}
                {okNum(m.mqlProjection)
                  ? m.mqlProjectionUnverified
                    ? `Projeção registrada na planilha (corte anterior / sem memória de cálculo atual): ${fmtNum(m.mqlProjection)} MQLs.`
                    : `Projeção linear para o mês: ${fmtNum(m.mqlProjection)} MQLs.`
                  : ''}
              </p>
            </div>
            <p className="ans-limit">
              {m.isPartial
                ? 'Competência ainda parcial; lançamentos do último dia podem incluir acumulados do fim de semana.'
                : 'Competência encerrada na base oficial.'}
            </p>
            <div className="ans-card-foot">
              <span>Metas de KPIs · RD CRM</span>
              <button
                type="button"
                className="ans-link"
                onClick={() => onOpenDetail('projection')}
              >
                Ver detalhamento ↗
              </button>
            </div>
          </article>
          )}

          {/* Answer 04 */}
          {(!isTvMode || tvPage === 1) && (
          <article className="ans-card" id="answer-4">
            <div className="ans-q">
              <span className="ans-index">04</span>
              <h3>Qual o CAC das últimas quatro semanas em relação à meta?</h3>
            </div>
            <p className="ans-headline">
              {fmtMoney(rollingCac)} por card nas quatro semanas de registro.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>CAC móvel</span>
                <strong className={okNum(rollingCac) && rollingCac > T.cac ? 'orange' : 'green'}>
                  {fmtMoney(rollingCac)}
                </strong>
              </div>
              <div className="ans-metric">
                <span>Meta</span>
                <strong>{fmtMoney(T.cac)}</strong>
              </div>
              <div className="ans-metric">
                <span>CAC mensal</span>
                <strong className={okNum(m.cac) && m.cac > T.cac ? 'orange' : 'green'}>
                  {fmtMoney(m.cac)}
                </strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Semana</th>
                    <th>Captura KPI</th>
                    <th>Cards</th>
                  </tr>
                </thead>
                <tbody>
                  {rolling4Weeks.map((w) => (
                    <tr key={w.week}>
                      <td>{fmtDateDdMm(w.week)}</td>
                      <td>{fmtMoney(w.capture)}</td>
                      <td>{fmtNum(w.card)}</td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td>Total</td>
                    <td>{fmtMoney(m.rolling4?.capture ?? rolling4CapSum)}</td>
                    <td>{fmtNum(m.rolling4?.cards ?? rolling4CardsSum)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                {okNum(rollingCac)
                  ? `Cada card custou ${fmtMoney(rollingCac)} de captura, ${fmtPctFrac(Math.abs(rollingCac / T.cac - 1), 1)} ${rollingCac > T.cac ? 'acima' : 'abaixo'} da meta.`
                  : 'Sem quatro semanas válidas na janela.'}
              </p>
            </div>
            <p className="ans-limit">
              Janela móvel por data de registro; CAC mensal recalculado ={' '}
              {fmtMoney(m.capture)} ÷ {fmtNum(cardVal)} = {fmtMoney(m.cac)}.
            </p>
            <div className="ans-card-foot">
              <span>Metas de KPIs</span>
              <button type="button" className="ans-link" onClick={() => onOpenDetail('cac')}>
                Ver detalhamento ↗
              </button>
            </div>
          </article>
          )}

          {/* Answer 05 */}
          {(!isTvMode || tvPage === 1) && (
          <article className="ans-card" id="answer-5">
            <div className="ans-q">
              <span className="ans-index">05</span>
              <h3>Como MQL → reunião → card da semana se compara à média anual?</h3>
            </div>
            <p className="ans-headline">
              {fmtNum(wComplete?.mql)} MQLs, {fmtNum(wComplete?.meet)} reuniões e {fmtNum(wComplete?.card)} cards na semana.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>MQLs</span>
                <strong className="blue">{fmtNum(wComplete?.mql)}</strong>
              </div>
              <div className="ans-metric">
                <span>Reuniões</span>
                <strong
                  className={
                    okNum(wComplete?.meet) && okNum(yrWeekly.meet) && wComplete!.meet >= yrWeekly.meet
                      ? 'green'
                      : 'orange'
                  }
                >
                  {fmtNum(wComplete?.meet)}
                </strong>
              </div>
              <div className="ans-metric">
                <span>Cards</span>
                <strong
                  className={
                    okNum(wComplete?.card) && okNum(yrWeekly.card) && wComplete!.card >= yrWeekly.card
                      ? 'green'
                      : 'orange'
                  }
                >
                  {fmtNum(wComplete?.card)}
                </strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Etapa</th>
                    <th>Semana</th>
                    <th>
                      Média {annAvg.firstShort}–{annAvg.lastShort}
                    </th>
                    <th>Variação</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>MQL</td>
                    <td>{fmtNum(wComplete?.mql)}</td>
                    <td>{fmtNum(yrWeekly.mql, 1)}</td>
                    <td>
                      {okNum(wComplete?.mql) && okNum(yrWeekly.mql) && yrWeekly.mql > 0
                        ? fmtPctFrac(wComplete!.mql / yrWeekly.mql - 1, 1)
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>Reuniões</td>
                    <td>{fmtNum(wComplete?.meet)}</td>
                    <td>{fmtNum(yrWeekly.meet, 1)}</td>
                    <td>
                      {okNum(wComplete?.meet) && okNum(yrWeekly.meet) && yrWeekly.meet > 0
                        ? fmtPctFrac(wComplete!.meet / yrWeekly.meet - 1, 1)
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>Cards</td>
                    <td>{fmtNum(wComplete?.card)}</td>
                    <td>{fmtNum(yrWeekly.card, 1)}</td>
                    <td>
                      {okNum(wComplete?.card) && okNum(yrWeekly.card) && yrWeekly.card > 0
                        ? fmtPctFrac(wComplete!.card / yrWeekly.card - 1, 1)
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>Cards / MQL</td>
                    <td>{fmtPctFrac(divStrict(wComplete?.card, wComplete?.mql), 1)}</td>
                    <td>{fmtPctFrac(annCardsPerMql, 1)}</td>
                    <td>
                      {okNum(divStrict(wComplete?.card, wComplete?.mql)) && okNum(annCardsPerMql)
                        ? `${fmtNum(((divStrict(wComplete?.card, wComplete?.mql) ?? 0) - annCardsPerMql) * 100, 1)} p.p.`
                        : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                A razão cards/MQL da semana é{' '}
                {fmtPctFrac(divStrict(wComplete?.card, wComplete?.mql), 1)} (referência anual de{' '}
                {fmtPctFrac(annCardsPerMql, 1)}). No mês, {fmtNum(cardVal)} cards / {fmtNum(mqlVal)}{' '}
                MQLs = {fmtPctFrac(divStrict(cardVal, mqlVal), 2)} (razão de volumes, não conversão individual).
              </p>
            </div>
            <p className="ans-limit">Comparação de volumes registrados, não conversão individual.</p>
            <div className="ans-card-foot">
              <span>
                Metas de KPIs · histórico {annAvg.firstShort}–{annAvg.lastShort}
              </span>
              <button type="button" className="ans-link" onClick={() => onOpenDetail('funnel')}>
                Ver detalhamento ↗
              </button>
            </div>
          </article>
          )}
        </div>
      </section>
      )}

      {/* RELACIONAMENTO E JURÍDICO + MARCA E CRIATIVOS */}
      {(!isTvMode || tvPage === 2) && (
      <div className={isTvMode ? 'exec-ans-tv-row-pg3' : ''}>
      <section className={`ans-section ans-relationship ${isTvMode ? 'is-tv-page-section' : ''}`}>
        <h2>Relacionamento e jurídico</h2>
        <div className="ans-grid">
          {/* Answer 06 */}
          <article className="ans-card" id="answer-6">
            <div className="ans-q">
              <span className="ans-index">06</span>
              <h3>Qual o tempo até primeiro contato e o tempo de aquisição?</h3>
            </div>
            <p className="ans-headline">
              {okNum(svc4?.[1]) ? `${fmtNum(svc4![1], 0)} h de espera média; ` : ''}
              {legalAcq.hasExactPeriod
                ? `${fmtDaysShort(legalAcq.period.exactMean)} MQL → ADV validado.`
                : okNum(legalAcq.period.proxyMean)
                  ? `MQL → ADV oficial sem data validada; estimativa criação SDR → ADV de ${fmtDaysShort(legalAcq.period.proxyMean)} no mês.`
                  : okNum(finalAdvMean)
                    ? `${fmtNum(finalAdvMean, 0)} dias de ADV até início clínico PD (amostra).`
                    : 'Sem amostra vinculada suficiente no período.'}
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>TME · 4 semanas</span>
                <strong className="orange">
                  {okNum(svc4?.[1]) ? `${fmtNum(svc4![1], 0)} h` : '—'}
                </strong>
              </div>
              <div className="ans-metric">
                <span>MQL → ADV (oficial)</span>
                <strong className="blue">
                  {legalAcq.hasExactPeriod
                    ? fmtDaysShort(legalAcq.period.exactMean)
                    : 'Sem data validada'}
                </strong>
              </div>
              <div className="ans-metric">
                <span>SDR → ADV (proxy mês)</span>
                <strong>
                  {okNum(legalAcq.period.proxyMean)
                    ? fmtDaysShort(legalAcq.period.proxyMean)
                    : 'Sem amostra'}
                </strong>
              </div>
              <div className="ans-metric">
                <span>ADV → início clínico</span>
                <strong>{okNum(finalAdvMean) ? `${fmtNum(finalAdvMean, 0)} dias` : 'Sem amostra'}</strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Indicador</th>
                    <th>Amostra / valor</th>
                    <th>Período</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Espera média (4 sem.)</td>
                    <td>{okNum(svc4?.[0]) ? `${fmtNum(svc4![0])} atendimentos` : 'Sem amostra'}</td>
                    <td>{svc4 ? `${fmtDateDdMm(svc4[3])}–${fmtDateDdMm(svc4[4])}` : '—'}</td>
                  </tr>
                  <tr>
                    <td>MQL → ADV oficial</td>
                    <td>
                      {legalAcq.hasExactPeriod
                        ? `${fmtDaysLong(legalAcq.period.exactMean)} (${fmtNum(legalAcq.period.exactN)} víns.)`
                        : `Sem data validada (${fmtNum(legalAcq.period.entries)} entradas)`}
                    </td>
                    <td>{fmtDateDdMm(lo)}–{fmtDateDdMm(pEnd)}</td>
                  </tr>
                  <tr>
                    <td>Estimativa SDR → ADV (mês / 4 sem.)</td>
                    <td>
                      {okNum(legalAcq.period.proxyMean) ? fmtDaysLong(legalAcq.period.proxyMean) : 'Sem amostra'}
                      {' / '}
                      {okNum(legalAcq.rolling4.proxyMean) ? fmtDaysLong(legalAcq.rolling4.proxyMean) : 'Sem amostra'}
                    </td>
                    <td>
                      {fmtNum(legalAcq.period.proxyN)}/{fmtNum(legalAcq.period.entries)} · {fmtNum(legalAcq.rolling4.proxyN)}/{fmtNum(legalAcq.rolling4.entries)}
                    </td>
                  </tr>
                  <tr>
                    <td>ADV → início clínico PD</td>
                    <td>{okNum(finalAdvN) ? `${fmtNum(finalAdvN)} pacientes PD (${fmtNum(finalAdvMean, 1)} d)` : 'Sem amostra'}</td>
                    <td>
                      {fmtDateDdMm(lo)}–{fmtDateDdMm(pEnd)}*
                    </td>
                  </tr>
                  <tr>
                    <td>Documentação → início clínico PD</td>
                    <td>{okNum(finalDocN) ? `${fmtNum(finalDocN)} pacientes PD (${fmtNum(finalDocMean, 1)} d)` : 'Sem amostra'}</td>
                    <td>
                      {fmtDateDdMm(lo)}–{fmtDateDdMm(pEnd)}*
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                {legalAcq.hasExactPeriod
                  ? `Aquisição jurídica oficial em ${fmtDaysLong(legalAcq.period.exactMean)}.`
                  : `Ainda sem carimbo de data de qualificação validado para MQL → ADV; a estimativa SDR → ADV é de ${okNum(legalAcq.period.proxyMean) ? fmtDaysLong(legalAcq.period.proxyMean) : 'Sem amostra'} no mês e ${okNum(legalAcq.rolling4.proxyMean) ? fmtDaysLong(legalAcq.rolling4.proxyMean) : 'Sem amostra'} em 4 semanas.`}{' '}
                {okNum(finalAdvMean)
                  ? `No histórico clínico PD, entrada jurídica até início clínico teve média de ${fmtNum(finalAdvMean / 30.44, 1)} meses.`
                  : 'Sem amostra clínica vinculada nesta competência.'}
              </p>
            </div>
            <p className="ans-limit">
              TME não mede a primeira mensagem humana. *Grade PD disponível até{' '}
              {dataset.coverage.clinicalCut ? fmtDateDdMm(dataset.coverage.clinicalCut) : 'corte'}. Não há jornada integral SDR → tratamento nem grade clínica PP comprovada.
            </p>
            <div className="ans-card-foot">
              <span>RD Conversas · Performance Hub / grade PD</span>
              <button type="button" className="ans-link" onClick={() => onOpenDetail('first')}>
                Ver detalhamento ↗
              </button>
            </div>
          </article>

          {/* Answer 07 */}
          <article className="ans-card" id="answer-7">
            <div className="ans-q">
              <span className="ans-index">07</span>
              <h3>Quantas famílias desistiram na espera da liminar, comparadas aos inícios de tratamento?</h3>
            </div>
            <p className="ans-headline">
              {fmtNum(m.quitLiminar)} desistências registradas nessa etapa; {fmtNum(clinicalInPD)} inícios clínicos PD confirmados.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>Desistências na liminar</span>
                <strong className="green">{fmtNum(m.quitLiminar)}</strong>
              </div>
              <div className="ans-metric">
                <span>Desistências gerais ADV</span>
                <strong>{fmtNum(quitTotal)}</strong>
              </div>
              <div className="ans-metric">
                <span>Inícios clínicos PD</span>
                <strong className="blue">{fmtNum(clinicalInPD)}</strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Indicador</th>
                    <th>PD</th>
                    <th>PP</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Desistências gerais ADV</td>
                    <td>{fmtNum(m.quitPD)}</td>
                    <td>{fmtNum(m.quitPP)}</td>
                  </tr>
                  <tr>
                    <td>Novos pacientes</td>
                    <td>{fmtNum(m.newPD)}</td>
                    <td>Não confirmado</td>
                  </tr>
                  <tr>
                    <td>Retornos</td>
                    <td>{fmtNum(m.returnPD)}</td>
                    <td>Não confirmado</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                {m.quitLiminar === 0
                  ? 'Nenhuma desistência na etapa Protocolado/Distribuído registrada na base disponível.'
                  : `${fmtNum(m.quitLiminar)} desistências na etapa Protocolado/Distribuído.`}{' '}
                Os inícios clínicos são eventos de tratamento, não ganhos jurídicos.
              </p>
            </div>
            <p className="ans-limit">
              Grade PD até {dataset.coverage.clinicalCut ? fmtDateDdMm(dataset.coverage.clinicalCut) : 'corte'}; PP não confirmado.
            </p>
            <div className="ans-card-foot">
              <span>Performance Hub · grade PD</span>
              <button
                type="button"
                className="ans-link"
                onClick={() => onOpenDetail('continuity')}
              >
                Ver detalhamento ↗
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* MARCA E CRIATIVOS */}
      <section className={`ans-section ans-branding ${isTvMode ? 'is-tv-page-section' : ''}`}>
        <h2>Marca e criativos</h2>
        <div className="ans-grid">
          {/* Answer 08 */}
          <article className="ans-card" id="answer-8">
            <div className="ans-q">
              <span className="ans-index">08</span>
              <h3>Qual é a participação da marca nas buscas (Share of Search)?</h3>
            </div>
            <p className="ans-headline">
              {okNum(shareInfo.value) ? `${fmtNum(shareInfo.value, 2)}%` : '—'} de participação estimada nas buscas das cinco marcas.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>
                  Share of Search PD
                  {shareInfo.competence ? ` (${fmtMonthOnlyName(shareInfo.competence).toLowerCase()})` : ''}
                </span>
                <strong className="blue">
                  {okNum(shareInfo.value) ? `${fmtNum(shareInfo.value, 2)}%` : '—'}
                </strong>
              </div>
              <div className="ans-metric">
                <span>Janeiro</span>
                <strong>{okNum(firstMonthShare) ? `${fmtNum(firstMonthShare, 2)}%` : '—'}</strong>
              </div>
              <div className="ans-metric">
                <span>Variação</span>
                <strong className="green">
                  {okNum(shareVar)
                    ? `${shareVar >= 0 ? '+' : ''}${fmtNum(shareVar, 2)} p.p.`
                    : '—'}
                </strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Marca</th>
                    <th>Buscas estimadas</th>
                    <th>Participação</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.brands
                    .slice()
                    .sort((a, b) => b.volume - a.volume)
                    .map((b) => (
                      <tr key={b.brand}>
                        <td>{b.brand}</td>
                        <td>{fmtNum(b.volume)}</td>
                        <td>{fmtPctFrac(divStrict(b.volume, brandsTotal), 2)}</td>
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
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                {okNum(shareInfo.value)
                  ? `Cerca de ${fmtNum(shareInfo.value, 0)} a cada 100 buscas estimadas são pelo PD.`
                  : ''}{' '}
                A participação aumentou desde janeiro.
              </p>
            </div>
            <p className="ans-limit">
              Estimativa Semrush Brasil dos cinco termos selecionados sem acento; não é market share. PP não isolado.
            </p>
            <div className="ans-card-foot">
              <span>
                Semrush ·{' '}
                {shareInfo.competence
                  ? `${fmtMonthOnlyName(shareInfo.competence).toLowerCase()}/${shareInfo.competence.slice(0, 4)}`
                  : fmtMonthOnlyName(m.month).toLowerCase()}
              </span>
              <button type="button" className="ans-link" onClick={() => onOpenDetail('brand')}>
                Ver detalhamento ↗
              </button>
            </div>
          </article>

          {/* Answer 09 */}
          <article className="ans-card" id="answer-9">
            <div className="ans-q">
              <span className="ans-index">09</span>
              <h3>Quantos novos criativos foram testados por semana e operação?</h3>
            </div>
            <p className="ans-headline">
              {fmtNum(wComplete?.creativeDeliveryPD)} IDs de criativo PD com primeira veiculação na semana;{' '}
              {fmtNum(m.creativePD)} no mês.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>PD · semana</span>
                <strong className="blue">{fmtNum(wComplete?.creativeDeliveryPD)}</strong>
              </div>
              <div className="ans-metric">
                <span>PD · mês</span>
                <strong>{fmtNum(m.creativePD)}</strong>
              </div>
              <div className="ans-metric">
                <span>PP · linhas de anúncios</span>
                <strong>{fmtNum(ppAdsForMonth.length)}</strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Semana</th>
                    <th>IDs PD criados e veiculados</th>
                  </tr>
                </thead>
                <tbody>
                  {recentCreativeWeeks.map((w) => (
                    <tr key={w.week}>
                      <td>{fmtDateDdMm(w.week)}</td>
                      <td>{fmtNum(w.creativeDeliveryPD)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {ppFormAds.length > 0 && (
              <div className="ans-table">
                <table>
                  <thead>
                    <tr>
                      <th>Anúncio PP · formulário</th>
                      <th>Investimento</th>
                      <th>Leads</th>
                      <th>CPL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ppFormAds.map((a) => (
                      <tr key={a.nome}>
                        <td>{a.nome}</td>
                        <td>{fmtMoney(a.investimento)}</td>
                        <td>{fmtNum(a.resultados)}</td>
                        <td>{fmtMoney(divStrict(a.investimento, a.resultados))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                PD colocou {fmtNum(wComplete?.creativeDeliveryPD)} novos IDs em circulação na semana e{' '}
                {fmtNum(m.creativePD)} no mês.
              </p>
            </div>
            <p className="ans-limit">
              Relatório PP tem {fmtNum(ppAdsForMonth.length)} linhas sem IDs/data de primeira impressão; não comprova teste A/B.
            </p>
            <div className="ans-card-foot">
              <span>Meta Ads PD · DASH META PP</span>
              <button type="button" className="ans-link" onClick={() => onOpenDetail('creative')}>
                Ver detalhamento ↗
              </button>
            </div>
          </article>
        </div>
      </section>
      </div>
      )}

      {/* SITE E CONVERSÃO */}
      {(!isTvMode || tvPage === 3) && (
      <section className={`ans-section ans-site ${isTvMode ? 'is-tv-page-section' : ''}`}>
        <h2>Site e conversão</h2>
        <div className="ans-grid">
          <article className="ans-card ans-wide" id="answer-10">
            <div className="ans-q">
              <span className="ans-index">10</span>
              <h3>Quantas visitas ao site viraram MQL pelos cinco formulários?</h3>
            </div>
            <p className="ans-headline">
              {fmtNum(lpTot[2])} MQLs confirmados pelas cinco LPs em {fmtMonthOnlyName(m.month).toLowerCase()}.
            </p>
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>Visitas gerais · mês</span>
                <strong>{fmtNum(m.siteVisitsKpi)}</strong>
              </div>
              <div className="ans-metric">
                <span>Visitas LPs (RD) · mês</span>
                <strong className="blue">{fmtNum(lpVisitsMonth)}</strong>
              </div>
              <div className="ans-metric">
                <span>Sessões GA4 LPs · mês</span>
                <strong>{fmtNum(lpTrafficMonth.gaSessions)}</strong>
              </div>
              <div className="ans-metric">
                <span>MQL das LPs · mês</span>
                <strong className="green">{fmtNum(lpTot[2])}</strong>
              </div>
            </div>
            <div className="ans-flow">
              <div>
                <span>Visitas LP (RD)</span>
                <b>{fmtNum(lpVisitsMonth)}</b>
              </div>
              <div>
                <span>Eventos conv. RD</span>
                <b>{fmtNum(lpConvEventsMonth)}</b>
              </div>
              <div>
                <span>Leads únicos</span>
                <b>{fmtNum(lpTot[0])}</b>
              </div>
              <div>
                <span>Com card</span>
                <b>{fmtNum(lpTot[1])}</b>
              </div>
              <div>
                <span>MQL</span>
                <b>{fmtNum(lpTot[2])}</b>
              </div>
            </div>
            {wComplete &&
              (okNum(wComplete.siteVisitsKpi) ||
                okNum(wlComplete.gaSessions) ||
                okNum(wlComplete.rdVisits) ||
                okNum(wlComplete.leads) ||
                okNum(wlComplete.mql)) && (
                <p className="ans-limit" style={{ marginTop: 6, marginBottom: 6 }}>
                  <strong>Semana ({formatExecWeekName(dataset, wComplete.week)}):</strong>{' '}
                  Site geral {fmtNum(wComplete.siteVisitsKpi)} · Sessões GA4 LPs{' '}
                  {fmtNum(wlComplete.gaSessions)} · Visitas RD LPs {fmtNum(wlComplete.rdVisits)} ·{' '}
                  Eventos conv. RD {fmtNum(wlComplete.conv)} · Leads únicos {fmtNum(wlComplete.leads)} ·{' '}
                  Com card {fmtNum(wlComplete.cards)} · MQLs {fmtNum(wlComplete.mql)} (Lead → MQL{' '}
                  {fmtPctFrac(wlComplete.leadToMql, 2)}).
                </p>
              )}
            <div className="ans-metrics">
              <div className="ans-metric">
                <span>Visita LP → MQL</span>
                <strong className="blue">
                  {fmtPctFrac(divStrict(lpTot[2], lpVisitsMonth), 3)}
                </strong>
              </div>
              <div className="ans-metric">
                <span>Lead → MQL</span>
                <strong>{fmtPctFrac(divStrict(lpTot[2], lpTot[0]), 2)}</strong>
              </div>
              <div className="ans-metric">
                <span>Participação indicativa nos MQLs totais</span>
                <strong>{fmtPctFrac(lpShareOfMql, 2)}</strong>
              </div>
            </div>
            <div className="ans-table">
              <table>
                <thead>
                  <tr>
                    <th>Landing page</th>
                    <th>Visitas</th>
                    <th>Eventos</th>
                    <th>Leads</th>
                    <th>Com card</th>
                    <th>MQL</th>
                    <th>Lead → MQL</th>
                  </tr>
                </thead>
                <tbody>
                  {lpRows.map((row) => {
                    const lpSummary = dataset.lps.find((x) => x.name === row.name);
                    const lpMeta = EXEC_LP_ORDER.find((o) => o.name === row.name);
                    const urlEntry = dataset.urlCatalog.resolve({
                      idLpRd: lpMeta?.rdId,
                      chavePagina: lpMeta?.chavePagina,
                      name: row.name,
                    });
                    const rd = lpSummary?.rdByMonth[m.month];
                    return (
                      <tr key={row.name}>
                        <td>
                          <div className="vis-lp-name-cell">
                            <span>{row.name}</span>
                            <ExternalPageLink entry={urlEntry} />
                          </div>
                        </td>
                        <td>{fmtNum(rd?.[0])}</td>
                        <td>{fmtNum(rd?.[1])}</td>
                        <td>{fmtNum(row.counts[0])}</td>
                        <td>{fmtNum(row.counts[1])}</td>
                        <td>{fmtNum(row.counts[2])}</td>
                        <td>{fmtPctFrac(divStrict(row.counts[2], row.counts[0]), 2)}</td>
                      </tr>
                    );
                  })}
                  <tr className="total">
                    <td>Total</td>
                    <td>{fmtNum(lpVisitsMonth)}</td>
                    <td>{fmtNum(lpConvEventsMonth)}</td>
                    <td>{fmtNum(lpTot[0])}</td>
                    <td>{fmtNum(lpTot[1])}</td>
                    <td>{fmtNum(lpTot[2])}</td>
                    <td>{fmtPctFrac(divStrict(lpTot[2], lpTot[0]), 2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="ans-reading">
              <strong>Leitura gerencial</strong>
              <p>
                Os {fmtNum(lpTot[2])} MQLs representam {fmtPctFrac(lpShareOfMql, 2)} do volume comercial do mês. A relação com visitas é indicativa, não um rastreio individual.
              </p>
            </div>
            <p className="ans-limit">
              Vínculo por e-mail e card criado após a conversão; qualificação atual no CRM, não data de qualificação. A comparação visita/MQL é indicativa.
            </p>
            <div className="ans-card-foot">
              <span>RD Marketing · RD CRM</span>
              <button type="button" className="ans-link" onClick={() => onOpenDetail('siteMql')}>
                Ver detalhamento ↗
              </button>
            </div>
          </article>
        </div>
      </section>
      )}

      {!isTvMode && (
        <div className="ans-bottom">
          <b>Nota de leitura:</b> base atualizada até {fmtDateDdMm(dataset.cut)}. Não se somam visitas GA4 e RD, nem se confundem cards comerciais, entradas ADV e pacientes clínicos.
        </div>
      )}
    </main>
  );

  if (isTvMode) {
    return (
      <ViewportStage
        refWidth={1840}
        refHeight={960}
        isTvMode={true}
        forceScale={true}
        adaptiveFill={true}
        recalcKey={`answers-${tvPage}-${m.month}`}
        wrapperClassName="exec-ans-tv-stage-wrap"
        stageClassName="exec-ans-tv-stage"
      >
        {() => answersContent}
      </ViewportStage>
    );
  }

  return answersContent;
};
