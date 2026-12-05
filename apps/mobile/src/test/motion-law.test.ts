/**
 * motion-law.test.ts — the A10 law net (002-app-world-class, US6).
 *
 *   · A10-01 — ONE easing family: no screen/component hand-rolls a
 *     reanimated curve; `Easing` lives only in src/motion/presets.ts.
 *     Raw duration/easing literals ride the presets.
 *   · A10-02 — the shared-element hand-off: the three flagship pairs'
 *     destinations (lecture, exam template, thread pane) mount Handoff
 *     (the reading-END entrance, reduce-motion gated).
 *   · A10-03 — sheet feel: pan-down-to-close + the spring config +
 *     detents preset; the destructive-separation law (cancel first in
 *     reading order, destructive confirm last; the warning haptic at
 *     the TRIGGER, not the confirm).
 *   · A10-04 — swipe actions: real endpoints only (no delete exists —
 *     the danger tone stays reserved); every swipe row keeps its
 *     long-press twin.
 *   · A10-05 — haptics: every call site rides the 7-voice door (the
 *     HAPTICS-AUDIT document is the generated ledger).
 *   · A10-06 — exam silence: the exam runner carries ZERO haptics and
 *     ZERO sound references.
 *   · A10-07 — PTR honesty: the RefreshControl note lives where the
 *     RefreshControl lives (no "armed" event exists — none is faked).
 *   · A10-09 — reduce motion: every `entering=` rides the gated kit
 *     (useEntrance / useStaggerEntrance / motion/handoff).
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

/* __dirname = apps/mobile/src/test → the mobile root is two levels up. */
const MOBILE = join(__dirname, "..", "..");
const read = (rel: string) => readFileSync(join(MOBILE, rel), "utf8");

/* Every tracked .tsx/.ts under app/ + src/ (tests and the door itself
   excluded), for the source-scan nets. */
function walk(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== "node_modules" && e.name !== "__tests__") walk(p, acc);
      continue;
    }
    if (!/\.(tsx|ts)$/.test(e.name) || /\.test\./.test(e.name)) continue;
    if (p.replace(MOBILE + "/", "").startsWith("src/haptics.ts")) continue;
    acc.push(p.replace(MOBILE + "/", ""));
  }
  return acc;
}

describe("A10 law: motion system", () => {
  test("A10-01: `Easing` is imported ONLY by src/motion/presets.ts (one curve family)", () => {
    const offenders = walk(join(MOBILE, "app"))
      .concat(walk(join(MOBILE, "src")))
      .filter((f) => f !== "src/motion/presets.ts")
      .filter((f) => /from "react-native-reanimated"/.test(read(f)) && /Easing[,}\s]/.test(read(f).split("from \"react-native-reanimated\"")[0]));
    expect(offenders).toEqual([]);
  });

  test("A10-02: the three flagship pairs mount the Handoff", () => {
    expect(read("app/student/lectures/[lectureId].tsx")).toContain('testID="handoff-lecture"');
    expect(read("app/student/online-exams/[templateId].tsx")).toContain('testID="handoff-exam"');
    expect(read("src/features/messages/MessagesUI.tsx")).toContain('testID="handoff-thread"');
    // the hand-off rides the gated kit (reduce-motion + emulator law)
    const kit = read("src/motion/handoff.tsx");
    expect(kit).toContain("useEntrance");
    expect(kit).toContain("slideInFromEnd");
  });

  test("A10-03: the sheet rides a spring + pan-down-to-close + the detent preset", () => {
    const sheet = read("src/components/ui/sheet.tsx");
    expect(sheet).toContain("enablePanDownToClose");
    expect(sheet).toContain("SHEET_ANIMATION.spring");
    expect(sheet).toContain("SNAP_FRACTIONS");
    // ONE easing family: the sheet imports the presets' curve, never its own
    expect(sheet).toContain("easings.ds");
    expect(sheet).not.toMatch(/Easing\.bezier/);
  });

  test("A10-03: destructive separation — cancel first, destructive confirm last, warn AT THE TRIGGER", () => {
    const sheet = read("src/components/ui/sheet.tsx");
    const cancelIdx = sheet.indexOf("<Button label={cancelLabel}");
    const confirmIdx = sheet.indexOf("kind={destructive ? \"danger\" : \"primary\"}");
    expect(cancelIdx).toBeGreaterThan(-1);
    expect(confirmIdx).toBeGreaterThan(cancelIdx);
    // the trigger pattern (profile + settings): notify("warning") precedes the confirm sheet state
    for (const file of ["app/student/(tabs)/profile.tsx", "app/settings.tsx"]) {
      const src = read(file);
      const warn = src.indexOf('haptics.notify("warning")');
      const open = src.indexOf("setConfirmLogout(true)");
      expect({ file, warnBeforeOpen: warn > -1 && warn < open }).toEqual({
        file,
        warnBeforeOpen: true,
      });
    }
  });

  test("A10-04: swipe actions ride REAL endpoints only — no delete, no danger tone, long-press twins kept", () => {
    const kit = read("src/components/ui/SwipeActions.tsx");
    // the danger tone stays reserved until a real delete endpoint exists
    expect(kit).toContain('tone?: "accent"');
    for (const file of ["src/features/notifications/NotificationsScreen.tsx", "src/features/messages/MessagesUI.tsx"]) {
      const src = read(file);
      expect({ file, swipe: src.includes("<SwipeActions") }).toEqual({ file, swipe: true });
      // no invented delete: the word «حذف» never rides a swipe label
      expect({ file, fakeDelete: /label: "[^"]*حذف/.test(src) }).toEqual({ file, fakeDelete: false });
      // the a11y twin: the same row carries onLongPress
      expect({ file, twin: src.includes("onLongPress") }).toEqual({ file, twin: true });
    }
    // the messages action rides the schema-confirmed route
    expect(read("src/api/student.ts")).toContain("readMessage: (id: string) => patch<Message>(`/messages/${id}/read`)");
  });

  test("A10-05: every haptics call site rides the 7-voice door (audit regenerated + green)", () => {
    // the generated ledger exists and reports zero foreign kinds
    const auditPath = join(MOBILE, "docs", "world-class", "HAPTICS-AUDIT.md");
    expect(existsSync(auditPath)).toBe(true);
    const audit = readFileSync(auditPath, "utf8");
    expect(audit).toContain("Foreign kinds: none");
    // and the sources agree with the ledger's sweep
    const sources = walk(join(MOBILE, "app")).concat(walk(join(MOBILE, "src")));
    const foreign = sources
      .map((f) => ({ f, src: read(f) }))
      .filter(({ src }) => {
        const re = /haptics\.(selection|impact|notify)\(\s*([^)]*)/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(src))) {
          const arg = m[2].replace(/\/\/.*$/gm, "").trim();
          if (m[1] === "selection" && arg === "") continue;
          const lit = arg.match(/^["'](\w+)["']$/);
          if (lit) {
            if (!["light", "medium", "heavy", "success", "warning", "error"].includes(lit[1])) return true;
            continue;
          }
          const tern = arg.match(/^(.+)\?\s*["'](\w+)["']\s*:\s*["'](\w+)["']$/);
          if (tern) {
            const ok = ["light", "medium", "heavy", "success", "warning", "error"];
            if (!ok.includes(tern[2]) || !ok.includes(tern[3])) return true;
            continue;
          }
          return true; // any other shape is a new kind — forbidden
        }
        return false;
      })
      .map(({ f }) => f);
    expect(foreign).toEqual([]);
  });

  test("A10-06: exam silence — the runner carries ZERO haptics and ZERO sound references", () => {
    const runner = read("app/student/online-exams/[templateId].tsx");
    expect(runner).not.toContain("haptics");
    expect(runner).not.toContain("@/sound");
    expect(runner).not.toContain("sound.");
    // the net extends the runner's own suite contract: silent by source
  });

  test("A10-07: the PTR honesty note lives where the RefreshControl lives", () => {
    const data = read("src/components/ui/data.tsx");
    expect(data).toContain("A10-07");
    expect(data).toContain("NO \"armed\" event");
  });

  test("A10-09: every `entering=` rides the gated kit (reduce-motion + emulator law)", () => {
    const files = walk(join(MOBILE, "app")).concat(walk(join(MOBILE, "src")));
    const offenders = files
      .filter((f) => {
        // strip comments first — a docblock that MENTIONS the API is not
        // a use of it (src/lib/rtl.ts's contract note).
        const code = read(f)
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "");
        return /entering=\{/.test(code);
      })
      .filter((f) => {
        const src = read(f);
        return !(
          src.includes("useEntrance") ||
          src.includes("useStaggerEntrance") ||
          src.includes("motion/handoff")
        );
      });
    expect(offenders).toEqual([]);
  });
});
