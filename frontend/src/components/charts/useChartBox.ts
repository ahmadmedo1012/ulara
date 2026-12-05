/**
 * useChartBox — the measured drawing box every house SVG chart shares:
 * the viewBox width follows the figure's measured width (so type stays
 * 1:1 with the page), the height and side padding follow from it, and
 * the reading direction follows the document unless forced.
 */
import { useEffect, useRef, useState } from 'react';
import {
  VB_W_DEFAULT,
  VB_W_MIN,
  VB_W_MAX,
  PAD_X_WIDE,
  PAD_X_NARROW,
  PAD_TOP,
  PAD_BOTTOM,
  niceCeiling,
  vbHeight,
} from './chartGeometry';

export function useChartBox(
  dir: 'rtl' | 'ltr' | undefined,
  data: ReadonlyArray<{ value: number }>,
): {
  figRef: React.MutableRefObject<HTMLElement | null>;
  VB_W: number;
  VB_H: number;
  PAD_X: number;
  rtl: boolean;
  max: number;
  plotW: number;
  plotH: number;
} {
  const figRef = useRef<HTMLElement | null>(null);
  const [measured, setMeasured] = useState(VB_W_DEFAULT);
  useEffect(() => {
    const el = figRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(el);
      const inner =
        el.clientWidth - parseFloat(cs.paddingInlineStart || '0') - parseFloat(cs.paddingInlineEnd || '0');
      if (inner > 0) setMeasured(Math.round(Math.min(VB_W_MAX, Math.max(VB_W_MIN, inner))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const VB_W = measured;
  const VB_H = vbHeight(VB_W);
  const PAD_X = VB_W < 400 ? PAD_X_NARROW : PAD_X_WIDE;
  const rtl = (dir ?? (typeof document === 'undefined' ? 'rtl' : document.documentElement.dir || 'rtl')) !== 'ltr';
  const max = niceCeiling(Math.max(...data.map((d) => d.value), 0));
  return { figRef, VB_W, VB_H, PAD_X, rtl, max, plotW: VB_W - PAD_X * 2, plotH: VB_H - PAD_TOP - PAD_BOTTOM };
}
