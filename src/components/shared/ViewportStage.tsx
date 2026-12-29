import React, { useEffect, useRef, useState } from 'react';

export interface StageMetrics {
  availWidth: number;
  availHeight: number;
  stageWidth: number;
  stageHeight: number;
  scale: number;
  typoBoost: number;
  scaled: boolean;
}

export interface AdaptiveStageMetrics {
  stageWidth: number;
  stageHeight: number;
  scale: number;
  typoBoost: number;
}

export function computeStageLayout(
  availWidth: number,
  availHeight: number,
  refWidth: number,
  refHeight: number
): number {
  if (!availWidth || !availHeight || !refWidth || !refHeight) return 1;
  const scaleX = availWidth / refWidth;
  const scaleY = availHeight / refHeight;
  return Math.max(0.2, Math.min(scaleX, scaleY));
}

export function computeAdaptiveStageMetrics(opts: {
  availWidth: number;
  availHeight: number;
  baseWidth: number;
  baseHeight: number;
  maxWidthFactor?: number;
  maxHeightFactor?: number;
}): AdaptiveStageMetrics {
  const {
    availWidth,
    availHeight,
    baseWidth,
    baseHeight,
    maxWidthFactor = 1.24,
    maxHeightFactor = 1.2,
  } = opts;

  if (!availWidth || !availHeight || !baseWidth || !baseHeight) {
    return {
      stageWidth: baseWidth,
      stageHeight: baseHeight,
      scale: 1,
      typoBoost: 1,
    };
  }

  const baseScale = computeStageLayout(availWidth, availHeight, baseWidth, baseHeight);
  const rawStageW = availWidth / baseScale;
  const rawStageH = availHeight / baseScale;

  const maxW = Math.round(baseWidth * maxWidthFactor);
  const maxH = Math.round(baseHeight * maxHeightFactor);

  const stageWidth = Math.min(maxW, Math.max(baseWidth, Math.floor(rawStageW)));
  const stageHeight = Math.min(maxH, Math.max(baseHeight, Math.floor(rawStageH)));

  // Re-verify final scale after clamping aspect ratio so canvas never exceeds availWidth or availHeight
  const scale = Math.max(0.2, Math.min(availWidth / stageWidth, availHeight / stageHeight));

  // Continuous boost driven by free logical height/width headroom beyond base canvas
  const extraH = Math.max(0, (stageHeight - baseHeight) / baseHeight);
  const extraW = Math.max(0, (stageWidth - baseWidth) / baseWidth);
  const typoBoost = Math.round((1 + Math.min(0.14, extraH * 0.78 + extraW * 0.22)) * 1000) / 1000;

  return {
    stageWidth,
    stageHeight,
    scale,
    typoBoost,
  };
}

export function shouldUseScaledStage(opts: {
  availWidth: number;
  availHeight: number;
  forceScale?: boolean;
  isTvMode?: boolean;
  minNativeWidth?: number;
  minNativeHeight?: number;
}): boolean {
  const {
    availWidth,
    availHeight,
    forceScale = false,
    isTvMode = false,
    minNativeWidth = 1240,
    minNativeHeight = 740,
  } = opts;

  if (forceScale || isTvMode) return true;
  if (!availWidth || !availHeight) return false;

  const aspect = availWidth / Math.max(availHeight, 1);
  // Protect landscape TVs / short iframes / smaller laptops from vertical clipping or mobile stacking,
  // while keeping narrow mobile portrait phones (< 780px or portrait) in fluid mobile scroll mode.
  const isLandscapeEnough = availWidth >= 780 && aspect >= 1.25;
  if (!isLandscapeEnough) return false;

  return availHeight < minNativeHeight || availWidth < minNativeWidth;
}

interface ViewportStageProps {
  refWidth: number;
  refHeight: number;
  isTvMode?: boolean;
  forceScale?: boolean;
  adaptiveFill?: boolean;
  minNativeWidth?: number;
  minNativeHeight?: number;
  stageClassName?: string;
  wrapperClassName?: string;
  recalcKey?: string | number | boolean;
  children: (ctx: StageMetrics) => React.ReactNode;
}

export const ViewportStage: React.FC<ViewportStageProps> = ({
  refWidth,
  refHeight,
  isTvMode = false,
  forceScale = false,
  adaptiveFill = false,
  minNativeWidth = 1240,
  minNativeHeight = 740,
  stageClassName = '',
  wrapperClassName = '',
  recalcKey,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: refWidth, h: refHeight };
    return { w: window.innerWidth, h: window.innerHeight };
  });

  useEffect(() => {
    const el = containerRef.current;
    const measure = () => {
      if (el && el.clientWidth > 0 && el.clientHeight > 0) {
        setDims({ w: el.clientWidth, h: el.clientHeight });
      } else if (typeof window !== 'undefined') {
        setDims({ w: window.innerWidth, h: window.innerHeight });
      }
    };

    measure();
    const raf = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(measure) : null;

    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    }

    window.addEventListener('resize', measure);
    document.addEventListener('fullscreenchange', measure);

    return () => {
      if (raf !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(raf);
      }
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      document.removeEventListener('fullscreenchange', measure);
    };
  }, [isTvMode, forceScale, adaptiveFill, refWidth, refHeight, recalcKey]);

  const scaled = shouldUseScaledStage({
    availWidth: dims.w,
    availHeight: dims.h,
    forceScale,
    isTvMode,
    minNativeWidth,
    minNativeHeight,
  });

  if (!scaled) {
    return (
      <div
        ref={containerRef}
        className={`pd-viewport-stage-fluid ${wrapperClassName}`.trim()}
      >
        {children({
          availWidth: dims.w,
          availHeight: dims.h,
          stageWidth: dims.w,
          stageHeight: dims.h,
          scale: 1,
          typoBoost: 1,
          scaled: false,
        })}
      </div>
    );
  }

  const adaptive = adaptiveFill
    ? computeAdaptiveStageMetrics({
        availWidth: dims.w,
        availHeight: dims.h,
        baseWidth: refWidth,
        baseHeight: refHeight,
      })
    : {
        stageWidth: refWidth,
        stageHeight: refHeight,
        scale: computeStageLayout(dims.w, dims.h, refWidth, refHeight),
        typoBoost: 1,
      };

  const canvasStyle = {
    width: `${adaptive.stageWidth}px`,
    height: `${adaptive.stageHeight}px`,
    transform: `scale(${adaptive.scale})`,
    transformOrigin: 'center center',
    '--pd-stage-boost': String(adaptive.typoBoost),
  } as React.CSSProperties;

  return (
    <div
      ref={containerRef}
      className={`pd-viewport-stage-outer ${wrapperClassName}`.trim()}
      data-stage-scaled="true"
      data-stage-scale={adaptive.scale.toFixed(3)}
      data-stage-boost={adaptive.typoBoost.toFixed(3)}
    >
      <div
        className={`pd-viewport-stage-canvas is-stage ${stageClassName}`.trim()}
        style={canvasStyle}
      >
        {children({
          availWidth: dims.w,
          availHeight: dims.h,
          stageWidth: adaptive.stageWidth,
          stageHeight: adaptive.stageHeight,
          scale: adaptive.scale,
          typoBoost: adaptive.typoBoost,
          scaled: true,
        })}
      </div>
    </div>
  );
};
