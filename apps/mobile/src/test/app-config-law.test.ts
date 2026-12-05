/**
 * 002-app-world-class — THE FIRST-LAUNCH LAW (A2-03/09/11 nets).
 *
 * Phase A2 promised: the splash IS the first frame (paper token in both
 * themes), fonts/RTL/theme gate the hide, the launcher icons are the
 * adaptive+monochrome family, the bundle ids and display names are the
 * Arabic-first law, and predictive back is on. app.config.ts is the
 * single place these live — this net holds it there.
 */
import { describe, expect, test } from "@jest/globals";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "..", "..");
const config = readFileSync(join(APP, "app.config.ts"), "utf8");
const layout = readFileSync(join(APP, "app", "_layout.tsx"), "utf8");

describe("first-launch law: splash IS the first frame (both themes)", () => {
  // The tokens are the only paint source: read the JSON of truth and hold
  // the splash colors to it (never restate a second hex in a test).
  const tokens = JSON.parse(
    readFileSync(join(APP, "..", "..", "shared", "design-tokens.json"), "utf8"),
  ) as {
    color?: {
      brand?: { paper?: string };
      neutral?: { dark?: Record<string, string> };
    };
  };
  const paper = tokens.color?.brand?.paper?.toUpperCase();
  const night = tokens.color?.neutral?.dark?.["50"]?.toUpperCase();

  test("splash light background == the paper token", () => {
    expect(paper).toBe("#FBF6EC");
    expect(config).toContain(paper as string);
  });

  test("splash dark background == the night token (neutral.dark.50)", () => {
    expect(night).toBe("#14122B");
    expect(config).toContain(`backgroundColor: "${night}"`);
  });

  test("dark splash mark exists and is wired", () => {
    expect(config).toContain("splash-icon-dark.png");
    expect(existsSync(join(APP, "assets", "images", "splash-icon-dark.png"))).toBe(true);
  });

  test("light splash mark exists and is wired", () => {
    expect(config).toContain("splash-icon.png");
    expect(existsSync(join(APP, "assets", "images", "splash-icon.png"))).toBe(true);
  });
});

describe("first-launch law: splash hide sequencing", () => {
  test("root layout prevents auto-hide before fonts/RTL/theme resolve", () => {
    expect(layout).toContain("preventAutoHideAsync");
    expect(layout).toMatch(/if \((loaded && rtlReady && themeHydrated)\)/);
    expect(layout).toContain("SplashScreen.hideAsync()");
  });

  test("fonts ride useFonts (no FOUT window before the shell paints)", () => {
    expect(layout).toContain("useFonts(");
  });
});

describe("first-launch law: launcher icons", () => {
  test("Android adaptive icon: foreground + background + monochrome exist", () => {
    expect(config).toContain("adaptiveIcon");
    for (const f of ["adaptive-foreground.png", "adaptive-background.png", "adaptive-monochrome.png"]) {
      expect(existsSync(join(APP, "assets", "images", f))).toBe(true);
    }
  });

  test("app icon + notification icon exist", () => {
    for (const f of ["icon.png", "notification-icon.png"]) {
      expect(existsSync(join(APP, "assets", "images", f))).toBe(true);
    }
  });
});

describe("first-launch law: identity", () => {
  test("bundle id is ly.ulara.app on both platforms", () => {
    expect(config).toContain('bundleIdentifier: "ly.ulara.app"');
    expect(config).toContain('package: "ly.ulara.app"');
  });

  test("the display name and region are Arabic-first", () => {
    expect(config).toContain('CFBundleDisplayName: "أُلارا"');
    expect(config).toContain('CFBundleDevelopmentRegion: "ar"');
    expect(config).toContain("SupportsRTL: true");
  });
});

describe("first-launch law: platform flags", () => {
  test("predictive back is enabled (Android 14+ gesture)", () => {
    expect(config).toContain("predictiveBackGestureEnabled: true");
  });

  test("orientation default (tablet + landscape reach the side rail)", () => {
    expect(config).toContain('orientation: "default"');
  });
});
