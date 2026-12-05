/**
 * chartGeometry — shared drawing math for the ULARA-native SVG charts
 * (r395 data-viz language).
 *
 * Extracted so ULChart / ULLineChart / future house charts share ONE
 * axis-scales-never-lie rule: the y ceiling rounds up to a calm
 * 1/2/5 × 10^n rung. Pure functions, no DOM, no tokens — the CSS
 * layer owns every visual value.
 */

/** Round the axis ceiling up to a calm 1/2/5 × 10^n rung. */
export function niceCeiling(max: number): number {
  if (max <= 0) return 1;
  const exp = Math.floor(Math.log10(max));
  const base = 10 ** exp;
  const mant = max / base;
  const step = mant <= 1 ? 1 : mant <= 2 ? 2 : mant <= 5 ? 5 : 10;
  return step * base;
}

/** Greedy word wrap into at most two lines of `max` chars; the second
    line is ellipsised when it still overflows. */
export function wrap2(t: string, max: number): string[] {
  if (t.length <= max) return [t];
  const words = t.split(' ');
  let first = '';
  let i = 0;
  while (i < words.length && `${first} ${words[i]}`.trim().length <= max) {
    first = `${first} ${words[i]}`.trim();
    i += 1;
  }
  if (!first) return [clipTo(t, max)];
  return [first, clipTo(words.slice(i).join(' '), max)];
}

export const clipTo = (t: string, max: number): string =>
  t.length > max ? `${t.slice(0, Math.max(max - 1, 1))}…` : t;

/** A first word every label shares («كلية …») carries no information
    on the axis: the drawing drops it, the sr table keeps it whole. */
export function stripSharedLead(labels: string[]): string[] {
  if (labels.length < 2) return labels;
  const lead = labels[0]?.split(' ')[0] ?? '';
  if (!lead || !labels.every((l) => l.startsWith(`${lead} `) && l.length > lead.length + 1))
    return labels;
  return labels.map((l) => l.slice(lead.length + 1));
}

/* the drawing space: the viewBox WIDTH follows the figure's measured
   width (so type stays 1:1 with the page at 320 and at 1920). */
export const VB_W_DEFAULT = 560;
export const VB_W_MIN = 260;
export const VB_W_MAX = 720;
export const PAD_X_WIDE = 44;
export const PAD_X_NARROW = 30; /* below 400px the axis captions tuck in */
export const PAD_TOP = 24;
export const PAD_BOTTOM = 44;
export const GRID_ROWS = 4;
export const vbHeight = (w: number): number =>
  Math.round(Math.min(320, Math.max(220, w * 0.54)));
