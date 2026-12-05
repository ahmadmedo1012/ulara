/**
 * r396 — the reading column's arithmetic (the tablet law's pure core).
 *
 * The thresholds decide whether a screen is a phone, a foldable or a
 * tablet; a wrong boundary silently full-bleeds an iPad. The cap itself is
 * a MAXIMUM, so these cases pin both halves: the class boundaries and the
 * "never narrower than the window" property of `contentColumn`.
 */
import { describe, expect, test } from "@jest/globals";
import {
  CONTENT_MAX_WIDTH,
  EXPANDED_MIN_WIDTH,
  MEDIUM_MIN_WIDTH,
  contentColumn,
  layoutClassFor,
} from "@/design/layout";

describe("layoutClassFor", () => {
  test("phones and split-screen halves are compact", () => {
    expect(layoutClassFor(320)).toBe("compact"); // iPhone SE, 360dp phone in split
    expect(layoutClassFor(393)).toBe("compact"); // Pixel 5
    expect(layoutClassFor(430)).toBe("compact"); // iPhone Pro Max
    expect(layoutClassFor(MEDIUM_MIN_WIDTH - 1)).toBe("compact");
  });

  test("the medium band is 600–839 (foldables, landscape phones, mini tablets)", () => {
    expect(layoutClassFor(MEDIUM_MIN_WIDTH)).toBe("medium");
    expect(layoutClassFor(700)).toBe("medium");
    expect(layoutClassFor(EXPANDED_MIN_WIDTH - 1)).toBe("medium");
  });

  test("840 and up is expanded (iPad, tablet landscape)", () => {
    expect(layoutClassFor(EXPANDED_MIN_WIDTH)).toBe("expanded");
    expect(layoutClassFor(1024)).toBe("expanded");
    expect(layoutClassFor(1366)).toBe("expanded");
  });

  test("an unmeasured first frame is never a tablet", () => {
    expect(layoutClassFor(0)).toBe("compact");
    expect(layoutClassFor(Number.NaN)).toBe("compact");
    expect(layoutClassFor(Number.POSITIVE_INFINITY)).toBe("compact");
  });

  test("the class boundaries are the platform's, not arbitrary", () => {
    expect(MEDIUM_MIN_WIDTH).toBe(600);
    expect(EXPANDED_MIN_WIDTH).toBe(840);
  });
});

describe("contentColumn", () => {
  test("caps at the reading measure and centres the column", () => {
    expect(contentColumn.maxWidth).toBe(CONTENT_MAX_WIDTH);
    expect(contentColumn.alignSelf).toBe("center");
    // width:100% is what makes the cap a MAXIMUM: below 640 the column is
    // exactly the window, above it the column stops growing.
    expect(contentColumn.width).toBe("100%");
  });

  test("the measure stays inside a readable Arabic line", () => {
    // 640dp at the 14px body rung ≈ 66 Arabic characters; the WCAG 1.4.8
    // reading target for a wide window is ≤ 80 characters.
    expect(CONTENT_MAX_WIDTH).toBe(640);
    expect(CONTENT_MAX_WIDTH).toBeGreaterThan(600);
  });
});
