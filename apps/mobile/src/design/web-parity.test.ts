/**
 * Web <-> mobile token parity — TWO layers after the world rebuild:
 *
 * 1. THE GENERATED BASELINE (shared/design-tokens.json): both sides are
 *    generated from the shared JSON; this test reads the two GENERATED
 *    outputs and proves they still say the same thing after var()
 *    resolution. The generated sheet is the RETIRED r397 crimson — it no
 *    longer paints the app (the runtime palette is the world contract via
 *    @/brand/world) but the generation pipeline must stay drift-free until
 *    the integrator re-keys the shared JSON at merge time.
 *
 * 2. THE WORLD CONTRACT (the NEW shared truth): once lanes 1–3 land
 *    `frontend/src/styles/tokens/world-contract.css`, every --w-* value in
 *    it must equal its mobile twin in @/brand/world (the byte-for-byte
 *    mirror law). Until the file lands, this layer skips with a visible
 *    notice — the integrator un-skips it for free when the CSS appears.
 */
import { describe, expect, test } from "@jest/globals";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { dsEase, ds, motion, radius, sp } from "./tokens.generated";
import {
  worldAmber,
  worldDanger,
  worldDark,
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
    expect(scope["--r-md"]).toBe("14px");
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

// ── layer 2: the world contract mirror ──────────────────────────────────────

const worldCssPath = resolve(__dirname, "../../../../frontend/src/styles/tokens/world-contract.css");
const worldCssExists = existsSync(worldCssPath);

/** The mobile mirror — built from @/brand/world itself (one source of truth):
 *  whatever the CSS says when it lands must equal THIS module's values. */
const mirror: Record<string, string> = {
  "--w-paper": worldLight.paper,
  "--w-paper-2": worldLight.paper2,
  "--w-paper-3": worldLight.paper3,
  "--w-surface": worldLight.surface,
  "--w-surface-2": worldLight.surface2,
  "--w-ink": worldLight.ink,
  "--w-ink-2": worldLight.ink2,
  "--w-ink-3": worldLight.ink3,
  "--w-amber": worldAmber.light,
  "--w-amber-deep": worldAmber.deep,
  "--w-amber-soft": worldAmber.soft,
  "--w-amber-text": worldAmber.textLight,
  "--w-amber-hover": worldAmber.hoverLight,
  "--w-royal": worldRoyal.light,
  "--w-royal-soft": worldRoyal.soft,
  "--w-ok": worldOk.light,
  "--w-ok-soft": worldOk.soft,
  "--w-danger": worldDanger.light,
  "--w-danger-soft": worldDanger.soft,
  "--w-shape-peach": worldShapes.peach,
  "--w-shape-mint": worldShapes.mint,
  "--w-shape-lilac": worldShapes.lilac,
  "--w-shape-sky": worldShapes.sky,
  "--w-shape-sun": worldShapes.sun,
  "--w-shape-ink": worldShapes.ink,
};

const worldDarkMirror: Record<string, string> = {
  "--w-paper": worldDark.paper,
  "--w-paper-2": worldDark.paper2,
  "--w-paper-3": worldDark.paper3,
  "--w-surface": worldDark.surface,
  "--w-surface-2": worldDark.surface2,
  "--w-ink": worldDark.ink,
  "--w-ink-2": worldDark.ink2,
  "--w-ink-3": worldDark.ink3,
  "--w-amber": worldAmber.dark,
  "--w-amber-deep": worldAmber.deepDark,
  "--w-amber-soft": worldAmber.softDark,
  "--w-amber-text": worldAmber.textDark,
  "--w-amber-hover": worldAmber.hoverDark,
  "--w-royal": worldRoyal.dark,
  "--w-royal-soft": worldRoyal.softDark,
  "--w-ok": worldOk.dark,
  "--w-ok-soft": worldOk.softDark,
  "--w-danger": worldDanger.dark,
  "--w-danger-soft": worldDanger.softDark,
};

const worldSuite = worldCssExists ? describe : describe.skip;
worldSuite("the world contract CSS matches the mobile mirror (un-skips when lanes 1-3 land it)", () => {
  // Read lazily inside the tests: describe.skip still walks this callback
  // to register the skipped tests, so a top-level read would crash on the
  // not-yet-landed file — the exact state this guard exists for.
  function readWorldCss(): string {
    return readFileSync(worldCssPath, "utf8");
  }

  function cssVar(name: string, scopeText: string): string | undefined {
    const re = new RegExp(`${name}:\\s*([^;]+);`, "i");
    return re.exec(scopeText)?.[1]?.trim();
  }

  test("every --w-* seat in :root equals the mobile twin", () => {
    const worldCss = readWorldCss();
    const rootBlock = worldCss.slice(worldCss.indexOf(":root"), worldCss.indexOf(':root[data-theme="dark"]'));
    const mismatches: string[] = [];
    for (const [name, value] of Object.entries(mirror)) {
      const css = cssVar(name, rootBlock);
      if (css === undefined) mismatches.push(`${name}: missing in CSS`);
      else if (css.toUpperCase() !== value.toUpperCase()) mismatches.push(`${name}: css ${css} vs mobile ${value}`);
    }
    expect(mismatches).toEqual([]);
  });

  test("every dark --w-* seat equals the mobile twin", () => {
    const worldCss = readWorldCss();
    /* anchor on the real selector — the file's header comment contains
       the bare string [data-theme="dark"], which the old indexOf landed on */
    const darkAt = worldCss.indexOf(':root[data-theme="dark"]');
    const darkBlock = worldCss.slice(darkAt === -1 ? worldCss.indexOf('[data-theme="dark"]') : darkAt);
    const mismatches: string[] = [];
    for (const [name, value] of Object.entries(worldDarkMirror)) {
      const css = cssVar(name, darkBlock);
      if (css === undefined) mismatches.push(`${name}: missing in CSS`);
      else if (css.toUpperCase() !== value.toUpperCase()) mismatches.push(`${name}: css ${css} vs mobile ${value}`);
    }
    expect(mismatches).toEqual([]);
  });
});
