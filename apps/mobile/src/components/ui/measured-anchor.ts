/**
 * measured-anchor — the shared geometry for sliding indicators that
 * must sit under one slot of a flex row in EITHER layout direction.
 *
 * r424-r3 B7 — extracted from Segmented's r424-r2 B4 cure so the
 * TabBar dot (and the next indicator) reuse the exact same measured
 * grammar instead of copy-pasting a near-twin that drifts:
 *
 *   · slots are measured with `onLayout` — Yoga rects are PHYSICAL
 *     (slots[0] reads x≈226 on a 300dp RTL row, x=0 on LTR);
 *   · the indicator anchors at the row's logical start under slot 0
 *     (its `start` inset is computed from slot 0's measured width),
 *     so translateX 0 seats it under the FIRST slot in either
 *     direction — right edge in RTL, left in LTR;
 *   · the spring target is the physical delta `rects[slot].x -
 *     rects[0].x` — negative toward the physical left in RTL,
 *     positive in LTR — with NO direction flag consulted at all.
 *
 * Why never the JS flag: `I18nManager.isRTL` disagrees with Yoga's
 * layout direction on the capture emulator (Pixel_7_API_36, the
 * r383 onboarding note). Every flag-keyed seat broke there: the
 * Segmented slab went white-on-white (tour frame 15), the SwipeRow
 * panel stranded under its row (frame 27), and the TabBar dot was
 * translated clean off the bar on all five slots (r424-r3 audit:
 * no dot pixels on any tab). Yoga resolves the logical `start`
 * anchor itself, and measured rects describe where Yoga actually
 * put the slots — those two always agree.
 *
 * A physical `left: 0` anchor was tried for Segmented first:
 * Yoga/RN resolve absolute `left` against the start edge in RTL
 * containers, which re-broke slot 0. Logical anchors only.
 */

/** A Yoga-measured slot rect (physical coordinates, dp). */
export interface MeasuredRect {
  x: number;
  width: number;
}

/**
 * The slot-delta geometry: physical offset of `slot` relative to
 * slot 0, plus both widths a consumer needs — the slot's own width
 * (Segmented's slab) and slot 0's width (the centred-dot anchor
 * inset). Returns null until both rects are measured (no guessed
 * indicator position — B4's lesson).
 */
export function slotDeltaFromRects(
  rects: ReadonlyArray<MeasuredRect | undefined>,
  slot: number,
): { offset: number; width: number; firstWidth: number } | null {
  const rect = rects[slot];
  const first = rects[0];
  if (!rect || !first || rect.width <= 4 || first.width <= 4) return null;
  return { offset: rect.x - first.x, width: rect.width, firstWidth: first.width };
}

/**
 * Immutable rects-state update for an `onLayout` fire: returns the
 * SAME array reference when the rect is unchanged (layout fires on
 * every parent pass — re-renders must not churn), else a copy with
 * slot `index` replaced. Shared by Segmented and the TabBar so the
 * measure bookkeeping cannot drift between the two indicators.
 */
export function withMeasuredRect(
  prev: ReadonlyArray<MeasuredRect | undefined>,
  index: number,
  rect: MeasuredRect,
): ReadonlyArray<MeasuredRect | undefined> {
  const cur = prev[index];
  if (cur && cur.x === rect.x && cur.width === rect.width) return prev;
  const next = [...prev];
  next[index] = rect;
  return next;
}
