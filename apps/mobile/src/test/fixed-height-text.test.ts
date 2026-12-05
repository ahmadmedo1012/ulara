/**
 * Font-scale law (Arabic at OS text scale 1.3 to 2.0): a View with a FIXED
 * `height: N` that holds text clips the glyphs when the text grows. Text
 * holders use `minHeight`. Heuristic: a `height: <n>,` style line whose
 * enclosing View/Pressable (up to its close tag, 25 lines max) renders <T>,
 * <Text> or <MonoLabel>. Reviewed non-issues go in REVIEWED with a reason.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..", "..");

/** Reviewed: text sits OUTSIDE the fixed box, or the box is a fixed art tile with room for the glyph at 2.0x. */
const REVIEWED = new Set([
  "app/student/skills.tsx", // 10x10 mastery squares; the % label is a sibling, not inside
  "app/student/courses/[offeringId].tsx", // 72x44 lecture ordinal tile: two mono digits, fits at 2.0x
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx") && !p.endsWith(".test.tsx")) out.push(p);
  }
  return out;
}

export function fixedHeightTextHolders(src: string): number[] {
  const L = src.split("\n");
  const hits: number[] = [];
  L.forEach((line, i) => {
    if (!/^\s*height: \d+,/.test(line)) return;
    let seg = L.slice(i, i + 25).join("\n");
    const ends = [seg.indexOf("</View>"), seg.indexOf("</Pressable>")].filter((x) => x >= 0);
    if (ends.length) seg = seg.slice(0, Math.min(...ends));
    if (/<(T|Text|MonoLabel)\b/.test(seg)) hits.push(i + 1);
  });
  return hits;
}

describe("fixed height holding text", () => {
  it("detector: flags a fixed-height box with text, passes minHeight", () => {
    const bad = "<View style={{\n  height: 20,\n}}>\n  <T>1</T>\n</View>";
    const good = "<View style={{\n  minHeight: 20,\n}}>\n  <T>1</T>\n</View>";
    expect(fixedHeightTextHolders(bad)).toEqual([2]);
    expect(fixedHeightTextHolders(good)).toEqual([]);
  });
  it("no app/src View pairs a fixed height with text (except reviewed)", () => {
    const bad: string[] = [];
    for (const f of [...walk(join(ROOT, "app")), ...walk(join(ROOT, "src"))]) {
      const rel = f.replace(ROOT + "/", "");
      if (REVIEWED.has(rel)) continue;
      for (const line of fixedHeightTextHolders(readFileSync(f, "utf8"))) bad.push(`${rel}:${line}`);
    }
    expect(bad).toEqual([]);
  });
});
