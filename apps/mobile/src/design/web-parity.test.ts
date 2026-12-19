/** Generated CSS/TS parity and native runtime world parity. The world sheet
 * can alias generated roles; compare the resolved seats, not their spelling. */
import { describe, expect, test } from "@jest/globals";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { dsEase, ds, motion, operationalColors, radius, sp } from "./tokens.generated";
import { ds as runtimePalette } from "./tokens";
import { semanticColorsFor } from "./semantic";
import {
  worldAmber,
  worldDanger,
  worldDark,
  worldFocusRing,
  worldLight,
  worldOk,
  worldRoyal,
  worldShapes,
} from "@/brand/world";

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
    expect(scope["--r-md"]).toBe("0px");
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

// ── layer 2: generated operational roles and runtime world aliases ──

const worldCss = readFileSync(resolve(__dirname, "../../../../frontend/src/styles/tokens/world-contract.css"), "utf8");
const worldLightVars = vars(worldCss.match(/^:root\s*\{([^}]+)\}/m)?.[1] ?? "");
const worldDarkVars = vars(worldCss.match(/^:root\[data-theme="dark"\]\s*\{([^}]+)\}/m)?.[1] ?? "");

/** Resolve the complete alias chain, including generated vars; a missing
 * reference or cycle must fail instead of dropping a seat from comparison. */
function resolveWorldVar(name: string, scope: Record<string, string>, seen = new Set<string>()): string {
  const raw = scope[name];
  if (raw === undefined || seen.has(name)) throw new Error(`Missing or cyclic CSS color: ${[...seen, name].join(" -> ")}`);
  seen.add(name);
  const ref = /^var\((--[a-z0-9-]+)\)$/i.exec(raw);
  return ref ? resolveWorldVar(ref[1], scope, seen) : raw;
}

function normalizeColor(value: string): string {
  const legacy = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(value);
  const modern = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(value);
  const rgba = legacy ?? modern;
  return rgba ? rgba.slice(1).map(Number).join(",") : value.toUpperCase();
}

describe.each(["light", "dark"] as const)("%s operational and world palette parity", (theme) => {
  const dark = theme === "dark";
  const generated = vars(block(`[data-theme="${theme}"]`));
  const scope = { ...generated, ...worldLightVars, ...(dark ? worldDarkVars : {}) };
  const world = dark ? worldDark : worldLight;
  const expectedWorld = {
    "--w-paper": world.paper,
    "--w-paper-2": world.paper2,
    "--w-paper-3": world.paper3,
    "--w-surface": world.surface,
    "--w-surface-2": world.surface2,
    "--w-ink": world.ink,
    "--w-ink-2": world.ink2,
    "--w-ink-3": world.ink3,
    "--w-line": world.line,
    "--w-line-strong": world.lineStrong,
    "--w-amber": dark ? worldAmber.dark : worldAmber.light,
    "--w-amber-deep": dark ? worldAmber.deepDark : worldAmber.deep,
    "--w-amber-soft": dark ? worldAmber.softDark : worldAmber.soft,
    "--w-amber-text": dark ? worldAmber.textDark : worldAmber.textLight,
    "--w-amber-hover": dark ? worldAmber.hoverDark : worldAmber.hoverLight,
    "--w-ink-on-amber": worldAmber.onFill,
    "--w-royal": dark ? worldRoyal.dark : worldRoyal.light,
    "--w-royal-deep": dark ? worldRoyal.deepDark : worldRoyal.deep,
    "--w-royal-soft": dark ? worldRoyal.softDark : worldRoyal.soft,
    "--w-ink-on-royal": dark ? worldRoyal.onFillDark : worldRoyal.onFill,
    "--w-ok": dark ? worldOk.dark : worldOk.light,
    "--w-ok-soft": dark ? worldOk.softDark : worldOk.soft,
    "--w-danger": dark ? worldDanger.dark : worldDanger.light,
    "--w-danger-soft": dark ? worldDanger.softDark : worldDanger.soft,
    ...Object.fromEntries(Object.entries(worldShapes).map(([key, value]) => [`--w-shape-${key}`, value])),
  };

  test("generated TS carries every generated --op-* color", () => {
    const ops = Object.fromEntries(Object.entries(operationalColors[theme]).map(([key, value]) => [kebab(key), value.toUpperCase()]));
    const webKeys = Object.keys(generated).filter((key) => key.startsWith("--op-"));
    expect(webKeys.length).toBeGreaterThanOrEqual(14);
    expect(Object.fromEntries(webKeys.map((key) => [key, resolveVar(key, generated)]))).toEqual(ops);
  });

  test("resolved world colors match the mobile mirror, including inherited dark aliases", () => {
    const mismatches = Object.entries(expectedWorld).flatMap(([key, native]) => {
      const web = resolveWorldVar(key, scope);
      return normalizeColor(web) === normalizeColor(native) ? [] : [`${key}: CSS ${web} vs native ${native}`];
    });
    expect(mismatches).toEqual([]);
  });

  test("runtime theme exposes the shared seats on the actual consumer paths", () => {
    const p = runtimePalette[theme];
    const c = semanticColorsFor(theme);
    const actual = {
      "--op-canvas": p.bg,
      "--op-recess": p.surfaceHover,
      "--op-panel": p.surface,
      "--op-raised": p.overlay,
      "--op-ink": p.text,
      "--op-secondary": p.textSecondary,
      "--op-muted": p.textMuted,
      "--op-action": c.action.fill,
      "--op-action-hover": c.action.hover,
      "--op-on-action": c.action.onFill,
      "--op-selected": c.selected,
      "--op-warning-ink": c.warning.ink,
      "--op-warning-fill": c.warning.soft,
    };
    const expected = Object.fromEntries(Object.keys(actual).map((key) => [key, resolveWorldVar(key, scope)]));
    expect(actual).toEqual(expected);
    expect(p.royal).toBe(expected["--op-action"]);
    expect(dark ? worldFocusRing.royalDark : worldFocusRing.royal).toBe(expected["--op-action"]);
  });
});
