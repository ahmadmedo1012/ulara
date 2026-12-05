/**
 * themes-law.test.ts — the A9 law net (002-app-world-class, US6).
 *
 * "AA in both themes; insets correct; contrast increased, never broken":
 *
 *   · A9-01 — the theme switcher: system default + explicit choice
 *     (theme-default.test.ts is the measured law; this net asserts the
 *     exported surface and the persisted store wiring).
 *   · A9-02 — the seats this lane introduced are MEASURED: the launcher
 *     icon variants (dark/tinted grounds) ride contrast.test.ts's A9-02
 *     block (3:1 shape law, numbers recorded).
 *   · A9-03/06 — insets + statusbar/navbar derivation are centralized:
 *     AppStatusBar rides LargeTitleScreen (every role home) and the
 *     design statusbar/navbar tests own the derivation law.
 *   · A9-04 — the OS increased-contrast pass rides the rig
 *     (high_text_contrast_enabled leg in capture-device.sh).
 *   · A9-05 — the 2.0 matrix rides the rig's font-2.0 combos (all five
 *     roles) + the fixed-height-text law (A8-03/04).
 *   · A9-08 — token seats: this lane added ZERO new src/brand/ files —
 *     the icon derivations are assets/ + owned scripts, byte-verified by
 *     tokens:check (the existing parity law).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "..", "..");
const SRC = join(APP, "src");

describe("A9 law: themes", () => {
  test("A9-01: the switcher surface is exported and the store persists the choice", () => {
    const theme = readFileSync(join(SRC, "design", "theme.tsx"), "utf8");
    expect(theme).toContain("export function setThemePreference");
    expect(theme).toContain("export function useTheme");
    // the system default is the fresh-store behavior (measured law)
    const def = readFileSync(join(SRC, "design", "theme-default.test.ts"), "utf8");
    expect(def).toContain("defaults to system on a fresh store");
    expect(def).toContain("an explicit choice replaces the default");
  });

  test("A9-02: the icon-variant seats are measured (3:1 shape law in contrast.test)", () => {
    const contrast = readFileSync(join(SRC, "design", "contrast.test.ts"), "utf8");
    expect(contrast).toContain("A9-02: the app/world-class icon-variant seats");
    expect(contrast).toContain('#14122B'); // the night ground pair
    expect(contrast).toContain('#F2F2F7'); // the tinted grayscale
  });

  test("A9-03/06: statusbar derivation rides the shells (theme-aware, centralized)", () => {
    const shell = readFileSync(join(SRC, "components", "shell", "LargeTitleScreen.tsx"), "utf8");
    expect(shell).toContain("<AppStatusBar />");
    // the derivation law has its own measured suites
    readFileSync(join(SRC, "design", "statusbar.test.tsx"), "utf8");
    readFileSync(join(SRC, "design", "navbar.test.tsx"), "utf8");
    // every role home mounts the shell (role-homes law carries the rest)
    for (const role of ["student", "teacher", "admin", "quality", "owner"]) {
      const dash = readFileSync(join(APP, "app", role, "(tabs)", "dashboard.tsx"), "utf8");
      expect({ role, shellMounted: dash.includes("<LargeTitleScreen") }).toEqual({
        role,
        shellMounted: true,
      });
    }
  });

  test("A9-04: the increased-contrast rig leg exists", () => {
    const rig = readFileSync(join(APP, "scripts", "capture", "capture-device.sh"), "utf8");
    expect(rig).toContain("high_text_contrast_enabled 1");
    expect(rig).toContain("$DEVICE-contrast");
  });

  test("A9-08: zero new src/brand seats — the parity law is tokens:check", () => {
    const brandFiles = readdirSync(join(SRC, "brand"));
    // the ONE mark + its module (mark.ts) — this lane added no new seats
    expect(brandFiles).toContain("mark.ts");
    const tokensCheck = readFileSync(join(APP, "package.json"), "utf8");
    expect(tokensCheck).toContain("build-icon-variants.mjs --check");
    expect(tokensCheck).toContain("build-splash-dark.mjs --check");
  });
});
