/** Check generated web/mobile seats, live native bindings and web compatibility aliases. */
import { describe, expect, test } from "@jest/globals";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { dsEase, ds, motion, radius, sp } from "./tokens.generated";
import { ds as nativePalette, statusTones as nativeTones, terminalNativeRadius } from "./tokens";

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
] as const)("web/mobile palette parity (the generated baseline)", (theme, selector) => {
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

describe("web/mobile radius parity (the generated baseline)", () => {
  test("the --r-* ladder equals the mobile radius ladder", () => {
    const scope = vars(block(":root"));
    const mismatches: string[] = [];
    for (const [k, v] of Object.entries(radius)) {
      const web = scope[`--r-${k}`];
      if (web !== undefined && typeof v === "number" && web !== `${v}px`) mismatches.push(`${k}: ${v} vs ${web}`);
    }
    expect(mismatches).toEqual([]);
    expect(scope["--r-md"]).toBe("12px");
  });
});

describe("web/mobile spacing and motion parity (the generated baseline)", () => {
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
    const mismatches = Object.entries(twin)
      .filter(([k, varName]) => root[varName] !== `${motion[k as keyof typeof motion]}ms`)
      .map(([k, varName]) => `${k}: mobile ${motion[k as keyof typeof motion]} vs web ${root[varName]}`);
    expect(mismatches).toEqual([]);
  });

  test("the easing curve is the same cubic-bezier", () => {
    expect(root["--ease"]).toBe(`cubic-bezier(${dsEase.join(", ")})`);
  });
});

const terminalCss = readFileSync(resolve(__dirname, "../../../../frontend/src/styles/tokens/terminal.css"), "utf8");
const worldCss = readFileSync(resolve(__dirname, "../../../../frontend/src/styles/tokens/world-contract.css"), "utf8");
const split = worldCss.indexOf(':root[data-theme="dark"]');
const darkEnd = worldCss.indexOf('@media', split);
const aliasesLight = vars(worldCss.slice(worldCss.indexOf(":root"), split));
const aliasesDark = vars(worldCss.slice(split, darkEnd));

/** Names retained by the existing CSS still resolve to the correct Terminal role. */
const worldCompatibility = {
  "paper": "canvas", "paper-2": "inset", "paper-3": "raised", "surface": "panel", "surface-2": "raised",
  "ink": "ink", "ink-2": "secondary", "ink-3": "muted", "amber": "action", "amber-deep": "warning-ink",
  "amber-soft": "warning-fill", "amber-text": "warning-ink", "amber-hover": "warning-ink",
  "royal": "focus", "royal-soft": "selected", "ok": "focus", "ok-soft": "selected",
  "danger": "warning-ink", "danger-soft": "warning-fill", "shape-peach": "raised", "shape-mint": "selected",
  "shape-lilac": "raised", "shape-sky": "raised", "shape-sun": "selected", "shape-ink": "ink",
} as const;

const nativeToTerminal = {
  bg: "canvas", surface: "panel", surfaceHover: "inset", overlay: "raised",
  text: "ink", textSecondary: "secondary", textMuted: "muted", accent: "action",
  accentHover: "action-hover", accentHoverFg: "action-ink", accentFg: "action-ink",
  primary: "action", primaryFg: "action-ink", border: "control-border",
} as const;

describe.each([
  ["light", '[data-theme="light"]'],
  ["dark", '[data-theme="dark"]'],
] as const)("Terminal runtime parity (%s)", (theme, selector) => {
  const generated = { ...vars(block(":root")), ...vars(block(selector)) };
  const aliases = { ...aliasesLight, ...(theme === "dark" ? aliasesDark : {}) };
  const scope = { ...generated, ...aliases };

  test("the live app paints every generated base seat", () => {
    expect(nativePalette[theme]).toMatchObject(ds[theme]);
    for (const [name, terminalSeat] of Object.entries(nativeToTerminal)) {
      const expected = nativePalette[theme][name as keyof typeof nativeToTerminal];
      expect(resolveVar(`--terminal-${terminalSeat}`, scope)).toBe(expected.toUpperCase());
    }
    expect(nativeTones[theme].mint.bg).toBe(resolveVar("--terminal-selected", scope));
    expect(nativeTones[theme].rose.deep).toBe(resolveVar("--terminal-warning-ink", scope));
    expect(nativeTones[theme].yellow.bg).toBe(resolveVar("--terminal-warning-fill", scope));
  });

  test("every compatibility color maps to the intended live semantic role", () => {
    for (const [name, terminalSeat] of Object.entries(worldCompatibility)) {
      const canonical = resolveVar(`--terminal-${terminalSeat}`, scope);
      expect(canonical).toMatch(/^#[0-9A-F]{6}$/);
      expect(resolveVar(`--w-${name}`, scope)).toBe(canonical);
    }
    // Legacy name, current use: an action alias, never a warning color.
    const legacyAction = resolveVar("--w-amber", scope);
    expect(legacyAction).toBe(nativePalette[theme].accent.toUpperCase());
    expect(legacyAction).not.toBe(resolveVar("--terminal-warning-ink", scope));
    expect(legacyAction).not.toBe(resolveVar("--terminal-warning-fill", scope));
  });
});

test("native control, media and card radii match the webpage's Terminal seats", () => {
  const roles = vars(terminalCss);
  expect(roles["--terminal-radius-control"]).toBe(`${terminalNativeRadius.control}px`);
  expect(roles["--terminal-radius-media"]).toBe(`${terminalNativeRadius.media}px`);
  expect(roles["--terminal-radius-card"]).toBe(`${terminalNativeRadius.card}px`);
});
