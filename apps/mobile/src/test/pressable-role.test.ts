/**
 * B4 a11y net: every <Pressable> in app/ and src/ declares a role
 * (accessibilityRole or role) so TalkBack/VoiceOver announce what it is.
 * Spread props ({...x}) are trusted. A new bare Pressable fails here.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..", "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx") && !p.endsWith(".test.tsx")) out.push(p);
  }
  return out;
}

/** The opening tag text of the Pressable starting at `start` (brace-aware). */
function openingTag(src: string, start: number): string {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0 && src[i - 1] !== "=") return src.slice(start, i);
  }
  return src.slice(start);
}

export function bareTags(src: string): number[] {
  const lines: number[] = [];
  for (const m of src.matchAll(/<Pressable\b/g)) {
    const tag = openingTag(src, m.index!);
    if (!/accessibilityRole|\brole=|\{\.\.\./.test(tag)) lines.push(src.slice(0, m.index).split("\n").length);
  }
  return lines;
}

describe("Pressable roles", () => {
  it("detector flags a bare Pressable and passes a roled one", () => {
    expect(bareTags("<Pressable onPress={() => 1} />")).toEqual([1]);
    expect(bareTags('x\n<Pressable accessibilityRole="button" onPress={f} />')).toEqual([]);
  });
  it("no Pressable under app/ or src/ lacks a role", () => {
    const bad: string[] = [];
    for (const f of [...walk(join(ROOT, "app")), ...walk(join(ROOT, "src"))]) {
      for (const line of bareTags(readFileSync(f, "utf8"))) bad.push(`${f.replace(ROOT, "")}:${line}`);
    }
    expect(bad).toEqual([]);
  });
});
