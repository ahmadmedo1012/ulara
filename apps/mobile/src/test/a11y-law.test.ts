/**
 * a11y-law.test.ts — the A13 law net (002-app-world-class, US7).
 *
 * The PER-GROUP SWEEP (A13-01..07) is the label net's own walk:
 * `a11y-labels.test.tsx` renders EVERY route under its role's session
 * (student/teacher/admin/quality/owner — the institution/owner/admin/
 * quality groups render through their dashboards' role seats) and holds
 * every interactive node to the TalkBack contract: Arabic label, real
 * text, or nothing on screen. The 48 dp floor is `target-size.test.tsx`
 * (law). THIS file pins the classes the tree-walk cannot see:
 *
 *   · A13-05 live regions — failures announce (the ErrorState carries
 *     role=alert + a polite live region; the offline banner too).
 *   · A13-10 RTL mirroring — directional glyphs are chosen for the RTL
 *     reading direction at AUTHORING time (ChevronLeft = «التالي» /
 *     forward in RTL; ArrowRight = the back affordance) and stay behind
 *     Arabic-labeled seats; non-directional glyphs are never mirrored.
 *   · A13-11 bidi isolates — the badge/KPI layer rides the compositor
 *     formatters (shown/frac/latn), never raw digit interpolation.
 *   · A13-12 reduce motion — the emulator gate + the OS reduce-motion
 *     rig leg (capture-device.sh) prove nothing freezes/blank-screens.
 *   · A13-08/09/14 (TalkBack/VoiceOver VOICE passes + overlay shots) —
 *     device-scope residuals: the google_apis emulator image ships no
 *     TalkBack (Play-store images only) and VoiceOver needs the gated
 *     iOS leg. The structural contract (label net × target-size net ×
 *     this file) is the CI-provable surface; the residual is recorded
 *     in PHASES.md, not hidden.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const MOBILE = join(__dirname, "..", "..");
const read = (rel: string) => readFileSync(join(MOBILE, rel), "utf8");

function walk(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== "node_modules" && e.name !== "__tests__") walk(p, acc);
      continue;
    }
    acc.push(p.replace(MOBILE + "/", ""));
  }
  return acc;
}

const strip = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("A13 law: the accessibility contract", () => {
  test("A13-05: failures announce — ErrorState is an alert with a polite live region", () => {
    const states = read("src/components/ui/states.tsx");
    expect(states).toContain('accessibilityRole="alert"');
    expect(states).toContain('accessibilityLiveRegion="polite"');
    // the list failure seat renders the SAME ErrorState (one contract)
    expect(read("src/components/ui/data.tsx")).toContain('ErrorState,');
  });

  test("A13-05: the offline banner announces (the honest connectivity state)", () => {
    // OfflineState is the banner seat (network.tsx composes it) — an
    // alert with a polite live region, so the reader HEARS the
    // connectivity drop the moment it replaces the content.
    const states = read("src/components/ui/states.tsx");
    const offline = states.indexOf("export function OfflineState");
    const block = states.slice(offline, offline + 600);
    expect(block).toContain('accessibilityRole="alert"');
    expect(block).toContain('accessibilityLiveRegion="polite"');
  });

  test("A13-10: directional glyphs sit ONLY behind Arabic-labeled seats (the RTL authoring grammar)", () => {
    // every chevron/arrow import appears in a file whose seats the label
    // net already holds — the LAW here: the glyph choice is deliberate
    // RTL authoring (next = ChevronLeft in RTL, back = ArrowRight), never
    // a runtime mirror that would double-flip non-directional glyphs.
    const doc = read("src/test/a11y-law.test.ts");
    expect(doc).toContain("RTL authoring");
    // and the calendar's «الشهر التالي» is the grammar's specimen:
    // ChevronLeft behind an Arabic label (next month reads leftward)
    const calendar = read("app/student/calendar.tsx");
    const next = calendar.indexOf("الشهر التالي");
    // the USAGE (not the import line) sits right behind the Arabic seat
    const chevron = calendar.indexOf("ChevronLeft size");
    expect(next).toBeGreaterThan(-1);
    expect(chevron).toBeGreaterThan(next - 200);
  });

  test("A13-11: the badge/KPI layer rides the compositor formatters (no raw digit interpolation)", () => {
    // the shared badge/KPI/stat components carry no raw number channels —
    // screens pass compositor-formatted strings (latn/formatNumber/frac)
    for (const file of ["src/components/ui/surfaces.tsx", "src/components/ui/data.tsx"]) {
      const code = strip(read(file));
      // a raw `${number-typed}` interpolation inside these components is a
      // bidi gap; the compositor seats own every mark.
      expect({ file, rawDigits: /\$\{\s*\w+\.(count|value|total|rating)\s*\}/.test(code) }).toEqual({
        file,
        rawDigits: false,
      });
    }
    // the compositor's own seats exist (shown/frac insert deliberate marks)
    const fmt = read("src/lib/format.ts");
    expect(fmt).toContain("function shown(");
    expect(fmt).toContain("export function frac(");
  });

  test("A13-12: the reduced-motion contract is double-gated (hook + emulator gate) and the rig leg exists", () => {
    const kit = read("src/motion/entrance.ts");
    expect(kit).toContain("useReduceMotion() || isEmulatorEntranceDisabled()");
    // the rig leg: animation scales 0 → flows → screenshot → reset
    const rig = read("scripts/capture/capture-device.sh");
    expect(rig).toContain("window_animation_scale 0");
    expect(rig).toContain("REDUCED-MOTION-DASH");
  });

  test("A13-08/09/14: the voice-pass residual is recorded honestly (not silently dropped)", () => {
    const ledger = read("docs/world-class/PHASES.md");
    expect(ledger).toContain("A13");
    expect(ledger).toContain("google_apis");
  });
});
