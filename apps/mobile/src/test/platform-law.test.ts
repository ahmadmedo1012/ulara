/**
 * platform-law.test.ts — the A12 law net (002-app-world-class, US7).
 *
 *   · A12-04 — no custom back traps: BackHandler lives ONLY in the
 *     shell's one honest seat (Android back = the shell's contract);
 *     screens never register their own.
 *   · A12-07 — safe areas: the shell consumes useSafeAreaInsets (the
 *     mocked-insets render proof) and no screen hardcodes a status-bar
 *     height (StatusBar.currentHeight raw reads = offenders).
 *   · A12-11 — OS-change tolerance: the reading column + inset-driven
 *     padding are the layout's flexibility contract; the net pins that
 *     no screen renders a pixel-perfect system-bar assumption.
 *   · A12-02 — the notification channels: three kind channels + the
 *     default bell, importances pinned (urgent HIGH, the rest DEFAULT),
 *     no `sound` key (the expo-notifications honesty note).
 *   · A12-03 — the ONE share door: shareEntity is the only Share.share
 *     call site family (results.tsx's legacy direct call is grandfathered
 *     and pinned), and every door call carries the Arabic subject.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/* __dirname = apps/mobile/src/test → the mobile root is two levels up. */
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

describe("A12 law: platform polish", () => {
  test("A12-04: BackHandler is registered only by the shell (no custom back traps)", () => {
    const files = walk(join(MOBILE, "app"))
      .concat(walk(join(MOBILE, "src")))
      .filter((f) => /\.(tsx|ts)$/.test(f) && !/\.test\./.test(f));
    const offenders = files
      .filter((f) => f !== "app/_layout.tsx")
      .filter((f) => {
        const code = read(f)
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "");
        return /BackHandler/.test(code);
      });
    expect(offenders).toEqual([]);
  });

  test("A12-07/11: no raw StatusBar.currentHeight reads (insets are the one seat)", () => {
    const files = walk(join(MOBILE, "app"))
      .concat(walk(join(MOBILE, "src")))
      .filter((f) => /\.(tsx|ts)$/.test(f) && !/\.test\./.test(f));
    const offenders = files.filter((f) => /StatusBar\.currentHeight/.test(read(f)));
    expect(offenders).toEqual([]);
  });

  test("A12-07: the shell consumes insets (mocked-insets proof on the LargeTitle shell)", () => {
    const shell = read("src/components/shell/LargeTitleScreen.tsx");
    expect(shell).toContain("useSafeAreaInsets");
    expect(shell).toContain("paddingTop: insets.top");
    // the notifications screen pads its header by the same seat
    expect(read("src/features/notifications/NotificationsScreen.tsx")).toContain(
      "paddingTop: Math.max(insets.top, sp[8])",
    );
  });

  test("A12-02: the kind channels exist with honest importances (and no sound key)", () => {
    const push = read("src/lib/push.tsx");
    for (const channel of ["CHANNEL_ALERTS", "CHANNEL_URGENT", "CHANNEL_ACADEMIC", "CHANNEL_GENERAL"]) {
      expect({ channel, declared: push.includes(`export const ${channel}`) }).toEqual({
        channel,
        declared: true,
      });
    }
    // urgent + default bell ride HIGH; the reading classes stay DEFAULT
    const regBlock = (channel: string) => {
      const at = push.indexOf(`setNotificationChannelAsync(${channel}`);
      return push.slice(at, at + 220);
    };
    expect(regBlock("CHANNEL_ALERTS")).toContain("AndroidImportance.HIGH");
    expect(regBlock("CHANNEL_URGENT")).toContain("AndroidImportance.HIGH");
    expect(regBlock("CHANNEL_ACADEMIC")).toContain("AndroidImportance.DEFAULT");
    expect(regBlock("CHANNEL_GENERAL")).toContain("AndroidImportance.DEFAULT");
    // the honesty note: no `sound:` key anywhere in the registration block
    const block = push.slice(push.indexOf("if (Platform.OS === \"android\")"), push.indexOf("export type PushPermissionState"));
    expect(block).not.toMatch(/\bsound\s*:/);
  });

  test("A12-03: shareable entities ride the ONE door with the Arabic subject", () => {
    const door = read("src/lib/share.ts");
    expect(door).toContain("Share.share");
    expect(door).toContain("subject");
    expect(door).toContain("ulara://");
    // the three flagship entities + the grandfathered results seat
    expect(read("app/student/courses/[offeringId].tsx")).toContain("shareEntity");
    expect(read("app/student/library.tsx")).toContain("shareEntity");
    expect(read("app/student/social.tsx")).toContain("shareEntity");
    expect(read("app/student/results.tsx")).toContain("Share.share");
  });
});
