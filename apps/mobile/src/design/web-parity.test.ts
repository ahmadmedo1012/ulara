/**
 * Web <-> mobile token parity. Both sides are generated from
 * shared/design-tokens.json; this test reads the two generated outputs and
 * proves they still say the same thing after var() resolution: every
 * palette seat that exists on both sides has the same colour in light and
 * dark, and the radius ladder matches. A hand edit to either generated file
 * fails here as well as in `tokens:check`.
 */
import { describe, expect, test } from "@jest/globals";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { dsEase, ds, motion, radius, sp } from "./tokens";

const css = readFileSync(
  resolve(__dirname, "../../../../frontend/src/styles/tokens/tokens.generated.css"),
  "utf8",
);

function block(selector: string): string {
  const start = css.indexOf(selector);
  const open = css.indexOf("{", start);
  const close = css.indexOf("\n  }", open);
  return css.slice(open + 1, close);
}

function vars(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/gi)) out[m[1]] = m[2].trim();
  return out;
}

function resolveVar(name: string, scope: Record<string, string>, depth = 0): string | null {
  const raw = scope[name];
  if (!raw || depth > 8) return null;
  const ref = /^var\((--[a-z0-9-]+)\)$/i.exec(raw);
  if (ref) return resolveVar(ref[1], scope, depth + 1);
  return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toUpperCase() : null;
}

const kebab = (k: string) => "--" + k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

describe.each([
  ["light", '[data-theme="light"]'],
  ["dark", '[data-theme="dark"]'],
] as const)("web/mobile palette parity (%s)", (theme, selector) => {
  const scope = { ...vars(block(":root")), ...vars(block(selector)) };
  const palette = ds[theme] as unknown as Record<string, string>;

  test("a healthy number of seats is compared (the parser did not silently skip)", () => {
    const compared = Object.keys(palette).filter((k) => resolveVar(kebab(k), scope));
    expect(compared.length).toBeGreaterThanOrEqual(15);
  });

  test("every seat present on both sides carries the same colour", () => {
    const mismatches: string[] = [];
    for (const [key, value] of Object.entries(palette)) {
      const web = resolveVar(kebab(key), scope);
      if (web && /^#[0-9a-f]{6}$/i.test(value) && web !== value.toUpperCase()) {
        mismatches.push(`${key}: mobile ${value} vs web ${web}`);
      }
    }
    expect(mismatches).toEqual([]);
  });
});

describe("web/mobile radius parity", () => {
  test("the --r-* ladder equals the mobile radius ladder", () => {
    const scope = vars(block(":root"));
    const mismatches: string[] = [];
    for (const [k, v] of Object.entries(radius)) {
      const web = scope[`--r-${k}`];
      if (web !== undefined && typeof v === "number" && web !== `${v}px`) mismatches.push(`${k}: ${v} vs ${web}`);
    }
    expect(mismatches).toEqual([]);
    expect(scope["--r-md"]).toBe("14px");
  });
});

describe("web/mobile spacing and motion parity", () => {
  const root = vars(block(":root"));
  const px = (v: string) => Number(/^(\d+)px$/.exec(v)?.[1]);

  test("the set of spacing rungs (px) is identical on both sides", () => {
    const web = Object.entries(root)
      .filter(([k]) => k.startsWith("--sp-"))
      .map(([, v]) => px(v))
      .sort((a, b) => a - b);
    const mobile = Object.values(sp).sort((a, b) => a - b);
    expect(mobile).toEqual(web);
    expect(web.length).toBeGreaterThanOrEqual(19);
  });

  test("every motion duration equals its web --t-* twin", () => {
    const twin: Record<string, string> = {
      micro: "--t-micro",
      fast: "--t-fast",
      base: "--t-base",
      slow: "--t-slow",
      slower: "--t-slower",
      cinema: "--t-cinema",
      sheetExit: "--t-sheet-exit",
      guestReveal: "--t-guest-reveal",
    };
    // Iterate the twin map, not the motion object: motion carries extra
    // keys with no web --t-* twin (dsEase, durationPress, durationNav).
    const mismatches = Object.entries(twin)
      .filter(([k, varName]) => root[varName] !== `${motion[k as keyof typeof motion]}ms`)
      .map(([k, varName]) => `${k}: mobile ${motion[k as keyof typeof motion]} vs web ${root[varName]}`);
    expect(mismatches).toEqual([]);
  });

  test("the easing curve is the same cubic-bezier", () => {
    expect(root["--ease"]).toBe(`cubic-bezier(${dsEase.join(", ")})`);
  });
});
