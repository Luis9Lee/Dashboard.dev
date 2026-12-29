import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ExternalLink, X } from 'lucide-react';
import {
  BR_UF_NAMES,
  ShareUfCompetitorRow,
} from '../../data/execEngine';
import { fmtMonthShort, fmtNum, okNum } from '../../data/dashUtils';

interface Props {
  competitor: ShareUfCompetitorRow | null;
  onClose: () => void;
}

function isHttpUrl(url: string | null | undefined): boolean {
  return !!url && /^https?:\/\//i.test(url.trim());
}

export const ShareCompetitorModal: React.FC<Props> = ({ competitor, onClose }) => {
  useEffect(() => {
    if (!competitor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [competitor, onClose]);

  if (!competitor) return null;

  const cleanSiteUrl = competitor.siteClinica.split(/\s+\(/)[0].trim();
  const siteUrlValid = isHttpUrl(cleanSiteUrl);
  const sourceUrlValid = isHttpUrl(competitor.urlFonte);
  const seo = competitor.seoCurrent;

  const availabilityLabel = (() => {
    switch (competitor.volumeAvailability) {
      case 'with_volume':
        return 'Volume nacional estimado disponível (Semrush BR)';
      case 'zero_estimated':
        return 'Zero confirmado pelo Semrush (0 estimado — não é ausência de consulta)';
      case 'no_semrush_return':
        return 'Sem retorno na consulta Semrush BR (—)';
      default:
        return competitor.isExcludedFromDenominator
          ? 'Excluído do denominador competitivo conforme fonte'
          : 'Sem termo sugerido mapeado';
    }
  })();

  const sortedTermHistory = competitor.termHistory
    .slice()
    .sort((a, b) => a.competencia.localeCompare(b.competencia));

  const sortedSeoHistory = competitor.seoHistory
    .slice()
    .sort((a, b) => a.competencia.localeCompare(b.competencia));

  const modalNode = (
    <div
      className="sos-submodal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes de ${competitor.concorrente}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sos-submodal">
        <div className="sos-submodal-head">
          <div>
            <div className="sos-submodal-kicker">
              <span>{competitor.uf} · {BR_UF_NAMES[competitor.uf] || competitor.regiao}</span>
              <span aria-hidden="true">·</span>
              <span>{competitor.tipoClinica || 'Tipo não informado'}</span>
              <span aria-hidden="true">·</span>
              <span>Prioridade: {competitor.prioridade || '—'}</span>
            </div>
            <h3>{competitor.concorrente}</h3>
          </div>
          <button
            type="button"
            className="sos-submodal-close"
            onClick={onClose}
            aria-label="Fechar detalhes do concorrente"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sos-submodal-body">
          {/* Quick Links & Presença */}
          <div className="sos-submodal-meta-row">
            <div>
              <strong>Presença mapeada:</strong>{' '}
              <span>{competitor.presencaEstado || '—'}</span>
              {competitor.isMultiUf && (
                <span> · Presente em {competitor.ufsForBrand.length} UFs ({competitor.ufsForBrand.join(', ')})</span>
              )}
              {okNum(competitor.emailUnidades) && (
                <span> · {fmtNum(competitor.emailUnidades)} unid. (e-mail)</span>
              )}
            </div>
            <div className="sos-submodal-links">
              {siteUrlValid && (
                <a href={cleanSiteUrl} target="_blank" rel="noopener noreferrer" className="sos-ext-link">
                  Site oficial <ExternalLink size={12} />
                </a>
              )}
              {sourceUrlValid && (
                <a href={competitor.urlFonte} target="_blank" rel="noopener noreferrer" className="sos-ext-link">
                  Fonte cadastral <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>

          {competitor.divergenciaUnidades && (
            <div className="note warn" style={{ margin: '0 0 12px' }}>
              <strong>Divergência de unidades preservada:</strong> {competitor.divergenciaUnidades}
            </div>
          )}

          {competitor.isExcludedFromDenominator && (
            <div className="note warn" style={{ margin: '0 0 12px' }}>
              <AlertTriangle size={14} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              <strong>Excluído do denominador:</strong> registro marcado como <code>Excluir</code> na fonte oficial; mantido apenas para auditoria cadastral.
            </div>
          )}

          {/* Grid: Disponibilidade + SEO Atual */}
          <div className="sos-submodal-grid">
            <section className="sos-submodal-section">
              <h4>Disponibilidade dos dados e busca nacional</h4>
              <dl className="sos-dl">
                <div>
                  <dt>Termo principal</dt>
                  <dd>
                    <code>{competitor.termoSugerido || '—'}</code>
                    {competitor.displayIsAlternative && (
                      <span className="sos-muted-inline"> · sem dados no Semrush</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Buscas mensais BR</dt>
                  <dd className="tabular-nums">
                    {competitor.isExcludedFromDenominator ? (
                      'Excluído'
                    ) : competitor.displayIsAlternative && okNum(competitor.displayVolume) ? (
                      <>
                        <strong>{fmtNum(competitor.displayVolume)}</strong>{' '}
                        <span className="sos-alt-badge">Termo alternativo</span>{' '}
                        <code>{competitor.displayTerm}</code>
                      </>
                    ) : okNum(competitor.volume) ? (
                      fmtNum(competitor.volume)
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Disponibilidade</dt>
                  <dd>{availabilityLabel}</dd>
                </div>
                <div>
                  <dt>Ambiguidade do termo</dt>
                  <dd>{competitor.ambiguity || 'Não informada'}</dd>
                </div>
                <div>
                  <dt>Confiança da evidência</dt>
                  <dd>{competitor.confiancaEvidencia || '—'}</dd>
                </div>
                <div>
                  <dt>Fonte</dt>
                  <dd>{competitor.fonte || '—'}</dd>
                </div>
              </dl>
            </section>

            <section className="sos-submodal-section">
              <h4>SEO do domínio (Semrush BR)</h4>
              {!seo ? (
                <p className="sos-muted-copy">
                  Sem registro de SEO de domínio vinculado a este concorrente na consulta atual.
                </p>
              ) : (
                <>
                  <dl className="sos-dl">
                    <div>
                      <dt>Domínio / Alvo</dt>
                      <dd>{seo.dominio || '—'}</dd>
                    </div>
                    <div>
                      <dt>Escopo</dt>
                      <dd>{seo.escopo || '—'}</dd>
                    </div>
                    <div>
                      <dt>Tráfego orgânico est.</dt>
                      <dd className="tabular-nums">
                        {okNum(seo.organicTraffic) ? fmtNum(seo.organicTraffic) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt>Palavras-chave orgânicas</dt>
                      <dd className="tabular-nums">
                        {okNum(seo.organicKeywords) ? fmtNum(seo.organicKeywords) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt>Top 3 / Top 4–10 / Top 10</dt>
                      <dd className="tabular-nums">
                        {okNum(seo.top3) ? fmtNum(seo.top3) : '—'} ·{' '}
                        {okNum(seo.top4to10) ? fmtNum(seo.top4to10) : '—'} ·{' '}
                        {okNum(seo.top10) ? fmtNum(seo.top10) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt>Rank BR / Pago</dt>
                      <dd className="tabular-nums">
                        {okNum(seo.rank) ? `#${fmtNum(seo.rank)}` : '—'} ·{' '}
                        {okNum(seo.paidTraffic) ? `${fmtNum(seo.paidTraffic)} tráf. pago` : '—'}
                      </dd>
                    </div>
                  </dl>
                  <p className="sos-footnote">
                    Top 10 inclui Top 3. Estimativas SEO não equivalem a sessões GA4 nem a Share of Search.
                  </p>
                </>
              )}
            </section>
          </div>

          {/* Histórico do termo (Jan / Abr / Jul / Out) */}
          <section className="sos-submodal-section">
            <h4>Histórico do termo — referências nacionais (sem interpolação)</h4>
            {sortedTermHistory.length === 0 ? (
              <p className="sos-muted-copy">
                Sem fotografias trimestrais (jan/abr/jul/out) associadas a este termo.
              </p>
            ) : (
              <div className="sos-hist-strip">
                {sortedTermHistory.map((h) => (
                  <div key={h.id} className="sos-hist-cell">
                    <span>{fmtMonthShort(h.competencia)}/{h.competencia.slice(2, 4)}</span>
                    <strong className="tabular-nums">
                      {okNum(h.volume) ? fmtNum(h.volume) : '—'}
                    </strong>
                    <small>
                      {h.availability === 'zero_estimated'
                        ? 'Zero est.'
                        : h.availability === 'no_semrush_return'
                          ? 'Sem retorno'
                          : 'Estimado'}
                    </small>
                  </div>
                ))}
                <div className="sos-hist-cell is-current">
                  <span>Atual (BR)</span>
                  <strong className="tabular-nums">
                    {competitor.isExcludedFromDenominator
                      ? 'Excluído'
                      : okNum(competitor.volume)
                        ? fmtNum(competitor.volume)
                        : '—'}
                  </strong>
                  <small>
                    {competitor.volumeAvailability === 'zero_estimated'
                      ? 'Zero est.'
                      : competitor.volumeAvailability === 'no_semrush_return'
                        ? 'Sem retorno'
                        : competitor.volumeAvailability === 'with_volume'
                          ? 'Estimado'
                          : 'N/A'}
                  </small>
                </div>
              </div>
            )}
          </section>

          {/* Termos alternativos / Variantes & Métricas Expandidas */}
          <section className="sos-submodal-section">
            <h4>Termos alternativos, variantes e tendência Semrush (não aditivos)</h4>
            {competitor.variantProxy && (
              <div className="sos-variant-callout">
                <strong>Variante alternativa ({competitor.variantProxy.status}):</strong>{' '}
                <code>{competitor.variantProxy.termoAlternativo}</code> →{' '}
                <b className="tabular-nums">
                  {okNum(competitor.variantProxy.volume) ? fmtNum(competitor.variantProxy.volume) : '—'}
                </b>
                <small>
                  {' '}· Proxy não aditiva; nunca somar ao termo principal ({competitor.variantProxy.termoOriginal}).
                </small>
              </div>
            )}

            {competitor.expandedTerms.length === 0 ? (
              <p className="sos-muted-copy">
                Nenhuma variação ampliada registrada para esta marca.
              </p>
            ) : (
              <div className="sos-exp-list">
                {competitor.expandedTerms.map((ex) => {
                  const maxTrend = ex.trend && ex.trend.length ? Math.max(...ex.trend, 1) : 1;
                  return (
                    <div key={ex.id} className="sos-exp-item">
                      <div className="sos-exp-main">
                        <div className="sos-exp-term-line">
                          <code>{ex.termo}</code>
                          <span className={`sos-tag ${ex.isVariant ? 'sos-tag--warn' : 'sos-tag--info'}`}>
                            {ex.isVariant ? 'Variante não aditiva' : 'Termo principal'}
                          </span>
                        </div>
                        <div className="sos-exp-metrics">
                          <span>
                            Vol: <b className="tabular-nums">{okNum(ex.volume) ? fmtNum(ex.volume) : '—'}</b>
                          </span>
                          <span>·</span>
                          <span>
                            CPC: <b className="tabular-nums">{okNum(ex.cpcUsd) ? `US$ ${fmtNum(ex.cpcUsd, 2)}` : '—'}</b>
                          </span>
                          <span>·</span>
                          <span>
                            Conc. Ads: <b className="tabular-nums">{okNum(ex.concorrenciaAds) ? fmtNum(ex.concorrenciaAds, 2) : '—'}</b>
                          </span>
                          <span>·</span>
                          <span>
                            Dif. SEO: <b className="tabular-nums">{okNum(ex.dificuldadeSeo) ? fmtNum(ex.dificuldadeSeo, 0) : '—'}</b>
                          </span>
                        </div>
                      </div>
                      {ex.trend && ex.trend.length > 0 && (
                        <div className="sos-trend-bars" title="Índice relativo de tendência (12 posições, não volume mensal)">
                          {ex.trend.map((v, ti) => (
                            <span
                              key={ti}
                              className="sos-trend-bar"
                              style={{ height: `${Math.max(10, Math.round((v / maxTrend) * 100))}%` }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Evolução SEO mensal se for rede estratégica */}
          {sortedSeoHistory.length > 0 && (
            <section className="sos-submodal-section">
              <h4>Histórico SEO do domínio ({sortedSeoHistory[0].dominio})</h4>
              <div className="sos-seo-mini-grid">
                {sortedSeoHistory.map((sh) => (
                  <div key={sh.competencia} className="sos-hist-cell">
                    <span>{fmtMonthShort(sh.competencia)}/{sh.competencia.slice(2, 4)}</span>
                    <strong className="tabular-nums">
                      {okNum(sh.organicTraffic) ? fmtNum(sh.organicTraffic) : '—'}
                    </strong>
                    <small className="tabular-nums">
                      {okNum(sh.organicKeywords) ? `${fmtNum(sh.organicKeywords)} kw` : '—'} · Top10: {okNum(sh.top10) ? fmtNum(sh.top10) : '—'}
                    </small>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Observações */}
          <section className="sos-submodal-section">
            <h4>Observações cadastrais</h4>
            <p className="sos-obs-copy">{competitor.observacao || 'Sem observações adicionais registradas.'}</p>
            {competitor.volumeNota && (
              <p className="sos-footnote">{competitor.volumeNota}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
