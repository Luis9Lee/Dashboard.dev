import React from 'react';
import { ExternalLink } from 'lucide-react';
import { UrlCatalogEntry } from '../../data/ga4Engine';

interface Props {
  entry: UrlCatalogEntry | null | undefined;
  showText?: boolean;
  text?: string;
  showPendingBadge?: boolean;
  showStatusPill?: boolean;
  className?: string;
}

export const ExternalPageLink: React.FC<Props> = ({
  entry,
  showText = false,
  text,
  showPendingBadge = false,
  showStatusPill = false,
  className = '',
}) => {
  if (!entry) {
    return showPendingBadge ? (
      <span className="eff-pill" title="URL pública ainda não cadastrada">
        Pendente
      </span>
    ) : null;
  }

  const label = text || (showText ? 'Abrir página' : '');
  const titleParts = [entry.status || 'URL pública'];
  if (entry.url) titleParts.push(entry.url);
  if (entry.isProvisional && entry.chaveDestino) {
    titleParts.push(`Destino alternativo: ${entry.chaveDestino}`);
  }

  return (
    <span className={`ext-link-wrap ${className}`.trim()}>
      {entry.isClickable && entry.url ? (
        <a
          href={entry.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={`ext-page-link ${entry.isProvisional ? 'is-provisional' : ''}`}
          title={titleParts.join(' · ')}
          aria-label={`Abrir ${entry.label || 'página'} em nova aba`}
        >
          <ExternalLink className="w-3 h-3 shrink-0" />
          {label ? <span>{label}</span> : null}
        </a>
      ) : showPendingBadge ? (
        <span className="eff-pill" title={titleParts.join(' · ')}>
          Pendente
        </span>
      ) : null}

      {entry.isProvisional && (
        <span
          className="eff-pill warn ext-provisional-badge"
          title={
            entry.destinoAlternativo
              ? `Redirecionamento ou destino provisório: ${entry.destinoAlternativo}`
              : 'Destino provisório na base — não comprova equivalência histórica'
          }
        >
          Destino provisório
        </span>
      )}

      {showStatusPill && !entry.isProvisional && !entry.isPending && entry.status && (
        <span className="eff-pill blue" title={entry.status}>
          {entry.status}
        </span>
      )}
    </span>
  );
};
