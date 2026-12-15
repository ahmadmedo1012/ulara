/**
 * r424-r3 B7 — the shared measured-anchor grammar (Segmented slab +
 * TabBar dot). Pure pins: physical deltas in RTL and LTR rows, the
 * slot-0-relative contract, and the no-churn rects updater.
 */
import { slotDeltaFromRects, withMeasuredRect } from "./measured-anchor";

describe("slotDeltaFromRects — measured, never direction-flagged", () => {
  const rtlRects = [
    { x: 240, width: 60 },
    { x: 180, width: 60 },
    { x: 120, width: 60 },
    { x: 60, width: 60 },
    { x: 0, width: 60 },
  ];
  const ltrRects = [...rtlRects].reverse();

  it("RTL row: slot 0 is the physical right; later slots offset negative", () => {
    expect(slotDeltaFromRects(rtlRects, 0)).toEqual({ offset: 0, width: 60, firstWidth: 60 });
    expect(slotDeltaFromRects(rtlRects, 4)).toEqual({ offset: -240, width: 60, firstWidth: 60 });
    expect(slotDeltaFromRects(rtlRects, 2)?.offset).toBe(-120);
  });

  it("LTR row: same slots, mirrored physical rects, positive offsets", () => {
    expect(slotDeltaFromRects(ltrRects, 0)?.offset).toBe(0);
    expect(slotDeltaFromRects(ltrRects, 4)?.offset).toBe(240);
  });

  it("carries slot 0's width even when the selected slot differs", () => {
    const uneven = [
      { x: 200, width: 100 },
      { x: 0, width: 200 },
    ];
    expect(slotDeltaFromRects(uneven, 1)).toEqual({ offset: -200, width: 200, firstWidth: 100 });
  });

  it("returns null until both rects are measured (no guessed indicator)", () => {
    expect(slotDeltaFromRects([], 0)).toBeNull();
    expect(slotDeltaFromRects([undefined], 0)).toBeNull();
    expect(slotDeltaFromRects([{ x: 0, width: 60 }], 1)).toBeNull();
    expect(slotDeltaFromRects([{ x: 0, width: 0 }], 0)).toBeNull();
    expect(slotDeltaFromRects([{ x: 0, width: 60 }, { x: 60, width: 3 }], 1)).toBeNull();
  });
});

describe("withMeasuredRect — no churn on repeated layout fires", () => {
  it("returns the same reference for an unchanged rect", () => {
    const prev = [{ x: 0, width: 60 }];
    expect(withMeasuredRect(prev, 0, { x: 0, width: 60 })).toBe(prev);
  });

  it("replaces immutably when the rect moved or resized", () => {
    const prev = [{ x: 0, width: 60 }];
    const next = withMeasuredRect(prev, 0, { x: 10, width: 60 });
    expect(next).not.toBe(prev);
    expect(next[0]).toEqual({ x: 10, width: 60 });
    expect(prev[0]).toEqual({ x: 0, width: 60 });
    const grown = withMeasuredRect(next, 1, { x: 70, width: 60 });
    expect(grown).toHaveLength(2);
    expect(grown[1]).toEqual({ x: 70, width: 60 });
  });
});
