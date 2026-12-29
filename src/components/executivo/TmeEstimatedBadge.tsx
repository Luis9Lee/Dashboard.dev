import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { okNum } from '../../data/dashUtils';

export const TME_ESTIMATED_WEEK_START = '2026-11-30';
export const TME_ESTIMATED_NOTICE =
  'Valor estimado devido a uma inconsistência no RD Conversas, que contabilizou indevidamente o tempo de contatos inseridos automaticamente na fila de atendimento.';

export function isTmeEstimatedWeek(
  weekStart: string | null | undefined,
  tme: number | null | undefined
): boolean {
  return weekStart === TME_ESTIMATED_WEEK_START && okNum(tme);
}

interface TmeEstimatedBadgeProps {
  variant?: 'card' | 'table';
}

interface PopoverCoords {
  top: number;
  left: number;
  placeAbove: boolean;
}

export const TmeEstimatedBadge: React.FC<TmeEstimatedBadgeProps> = ({ variant = 'card' }) => {
  const [hovered, setHovered] = useState(false);
  const [popoverHovered, setPopoverHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const tooltipId = useId();

  const isOpen = hovered || popoverHovered || focused || pinned;

  const updatePosition = useCallback(() => {
    const el = btnRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const maxWidth = Math.min(310, window.innerWidth - 24);
    const placeAbove = rect.top > 150;
    const rawLeft = rect.right - maxWidth;
    const clampedLeft = Math.max(12, Math.min(rawLeft, window.innerWidth - maxWidth - 12));
    setCoords({
      top: placeAbove ? rect.top - 8 : rect.bottom + 8,
      left: clampedLeft,
      placeAbove,
    });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    const handleReposition = () => updatePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!pinned) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (btnRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setPinned(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(false);
        setHovered(false);
        setFocused(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pinned]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`tme-est-badge ${variant === 'table' ? 'tme-est-badge--table' : ''}`}
        aria-label={`Valor estimado. ${TME_ESTIMATED_NOTICE}`}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? tooltipId : undefined}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.stopPropagation();
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            setPinned(false);
            setHovered(false);
            setFocused(false);
          }
        }}
      >
        Valor estimado
      </button>
      {isOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            role="tooltip"
            className={`tme-est-popover ${coords.placeAbove ? 'is-above' : 'is-below'}`}
            style={{ top: coords.top, left: coords.left }}
            onMouseEnter={() => setPopoverHovered(true)}
            onMouseLeave={() => setPopoverHovered(false)}
            onClick={(e) => e.stopPropagation()}
          >
            {TME_ESTIMATED_NOTICE}
          </div>,
          document.body
        )}
    </>
  );
};
