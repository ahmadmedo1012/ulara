/**
 * Dense-grid overflow check at 320 dp. A 7-column row must fit the content
 * width: columns x declared min cell width <= window - 2 x horizontal padding.
 * The cell style is read from the real screen source.
 */
import { describe, expect, test } from "@jest/globals";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sp, touchFloor } from "@/design/tokens";

const src = readFileSync(join(__dirname, "..", "..", "app", "student", "calendar.tsx"), "utf8");
const cell = (/cell:\s*\{([\s\S]*?)\n  \},/.exec(src)?.[1] ?? "").replace(/\/\/.*$/gm, "");
const COLUMNS = 7;
const PADDING = sp[20];

describe("calendar month grid", () => {
  test("the cell holds the 48 dp floor on height and declares no minWidth", () => {
    expect(cell).toMatch(/minHeight:\s*touchFloor/);
    expect(cell).not.toMatch(/minWidth/);
    expect(touchFloor).toBe(48);
  });

  test.each([320, 360, 393, 430])("a 7-column row fits a %i dp window", (window) => {
    const declaredMinWidth = /minWidth/.test(cell) ? touchFloor : 0;
    const available = window - 2 * PADDING;
    expect(COLUMNS * declaredMinWidth).toBeLessThanOrEqual(available);
    // and each cell still has a usable width (>= 40 dp, the 320 dp case)
    expect(Math.floor(available / COLUMNS)).toBeGreaterThanOrEqual(40);
  });
});
