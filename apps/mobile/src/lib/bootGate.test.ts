/**
 * r431 slice 12 (G4) — THE SPLASH BOOT-GATE CONTRACT.
 *
 * The root layout held `preventAutoHideAsync` and rendered null until
 * fonts + RTL + theme were ready — with no bound against a storage
 * read that never settles, a hung AsyncStorage froze the splash
 * forever. The predicate + watchdog scheduler behind that gate live
 * pure in `./bootGate` (the render nets skip every `_layout.tsx` —
 * route-harness filters them, render-net/authed-net SKIP them — so
 * this contract is pinned here and the `_layout` wiring is source-
 * pinned below rather than imported).
 *
 * Contract:
 *  (a) truth table: the gate opens ONLY when all three inputs are
 *      ready; each input independently flipping true (its degrade
 *      path) is what carries the handoff when the others are ready.
 *  (b) `boundBootInput` mirrors session.ts's bounded hydrate: a
 *      fast settlement wins (timer cleared, nothing leaked), a hang
 *      resolves the fallback at exactly `BOOT_INPUT_TIMEOUT_MS`, a
 *      rejection propagates (callers degrade on their own catch).
 *  (c) the watchdog fires ONCE at `SPLASH_WATCHDOG_MS` iff the gate
 *      is still closed at the deadline — the release path `_layout`
 *      wires (crumb + hideAsync + force-open) runs from `onFire`.
 *  (d) disarming (what `_layout`'s effect cleanup does when the gate
 *      opens normally, or on unmount) clears the timer: advancing
 *      far past the deadline afterwards fires nothing.
 */
import { readFileSync } from "fs";
import { join } from "path";
import {
  BOOT_INPUT_TIMEOUT_MS,
  SPLASH_WATCHDOG_MS,
  boundBootInput,
  isBootGateOpen,
  scheduleSplashWatchdog,
  type BootGateInputs,
} from "./bootGate";

const CLOSED: BootGateInputs = { fontsReady: false, rtlReady: false, themeHydrated: false };
const OPEN: BootGateInputs = { fontsReady: true, rtlReady: true, themeHydrated: true };

describe("r431 G4 — boot gate predicate truth table", () => {
  test.each([
    [{ fontsReady: false, rtlReady: false, themeHydrated: false }],
    [{ fontsReady: true, rtlReady: false, themeHydrated: false }],
    [{ fontsReady: false, rtlReady: true, themeHydrated: false }],
    [{ fontsReady: false, rtlReady: false, themeHydrated: true }],
    [{ fontsReady: true, rtlReady: true, themeHydrated: false }],
    [{ fontsReady: true, rtlReady: false, themeHydrated: true }],
    [{ fontsReady: false, rtlReady: true, themeHydrated: true }],
  ])("closed unless ALL inputs ready: %o", (inputs) => {
    expect(isBootGateOpen(inputs)).toBe(false);
  });

  test("open when fonts + rtl + theme are all ready", () => {
    expect(isBootGateOpen(OPEN)).toBe(true);
  });

  test("each input degrades independently: its own flip to ready opens the gate", () => {
    // One input still pending while the other two are ready — the
    // pending one's degrade flip (font error / RTL hang-bound /
    // theme hang-bound each set their ready flag true) opens it.
    expect(isBootGateOpen({ ...OPEN, fontsReady: false })).toBe(false);
    expect(isBootGateOpen({ ...OPEN, fontsReady: true })).toBe(true);
    expect(isBootGateOpen({ ...OPEN, rtlReady: false })).toBe(false);
    expect(isBootGateOpen({ ...OPEN, rtlReady: true })).toBe(true);
    expect(isBootGateOpen({ ...OPEN, themeHydrated: false })).toBe(false);
    expect(isBootGateOpen({ ...OPEN, themeHydrated: true })).toBe(true);
  });
});

describe("r431 G4 — boundBootInput (the session.ts race, shared)", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("BOOT_INPUT_TIMEOUT_MS mirrors session HYDRATE_TIMEOUT_MS (5s)", () => {
    expect(BOOT_INPUT_TIMEOUT_MS).toBe(5_000);
  });

  test("a promptly-settling input wins and clears its hang timer (no leak)", async () => {
    jest.useFakeTimers();
    await expect(boundBootInput(Promise.resolve("stored"), "fallback")).resolves.toBe("stored");
    expect(jest.getTimerCount()).toBe(0);
  });

  test("a never-settling input resolves the fallback at the bound, not before", async () => {
    jest.useFakeTimers();
    let settled: string | undefined;
    const bounded = boundBootInput(new Promise<string>(() => undefined), "fallback").then((v) => {
      settled = v;
    });
    jest.advanceTimersByTime(BOOT_INPUT_TIMEOUT_MS - 1);
    await Promise.resolve();
    expect(settled).toBeUndefined();
    jest.advanceTimersByTime(1);
    await bounded;
    expect(settled).toBe("fallback");
    expect(jest.getTimerCount()).toBe(0);
  });

  test("a rejection propagates (caller degrade) and still clears the timer", async () => {
    jest.useFakeTimers();
    await expect(
      boundBootInput(Promise.reject(new Error("storage boom")), "fallback"),
    ).rejects.toThrow("storage boom");
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe("r431 G4 — splash watchdog", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("SPLASH_WATCHDOG_MS is the round-8 8s, beyond the 5s input bound", () => {
    expect(SPLASH_WATCHDOG_MS).toBe(8_000);
    expect(SPLASH_WATCHDOG_MS).toBeGreaterThan(BOOT_INPUT_TIMEOUT_MS);
  });

  test("fires once at the deadline while the gate is still closed — release path runs crumb + hideAsync", () => {
    jest.useFakeTimers();
    // The exact release actions _layout wires into onFire (source-
    // pinned below): boot crumb, force-open, hideAsync.
    const crumb = jest.fn();
    const hideAsync = jest.fn().mockResolvedValue(undefined);
    let released = false;
    const onFire = jest.fn(() => {
      crumb("boot: splash watchdog fired — gate still closed, force-releasing splash");
      released = true;
      void hideAsync();
    });
    scheduleSplashWatchdog({ getInputs: () => CLOSED, onFire });

    jest.advanceTimersByTime(SPLASH_WATCHDOG_MS - 1);
    expect(onFire).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onFire).toHaveBeenCalledTimes(1);
    expect(crumb).toHaveBeenCalledWith(expect.stringContaining("splash watchdog fired"));
    expect(hideAsync).toHaveBeenCalledTimes(1);
    expect(released).toBe(true);

    // Once only — nothing re-fires later.
    jest.advanceTimersByTime(60_000);
    expect(onFire).toHaveBeenCalledTimes(1);
  });

  test("does not fire when the gate opened normally before the deadline", () => {
    jest.useFakeTimers();
    let inputs: BootGateInputs = CLOSED;
    const onFire = jest.fn();
    scheduleSplashWatchdog({ getInputs: () => inputs, onFire });
    inputs = OPEN; // normal handoff beat the watchdog
    jest.advanceTimersByTime(SPLASH_WATCHDOG_MS + 60_000);
    expect(onFire).not.toHaveBeenCalled();
  });

  test("disarm (the gate-open/unmount cleanup) clears the timer — nothing fires afterwards", () => {
    jest.useFakeTimers();
    const onFire = jest.fn();
    const disarm = scheduleSplashWatchdog({ getInputs: () => CLOSED, onFire });
    jest.advanceTimersByTime(1_000);
    disarm();
    expect(jest.getTimerCount()).toBe(0);
    jest.advanceTimersByTime(120_000);
    expect(onFire).not.toHaveBeenCalled();
  });

  test("_layout wires the watchdog to the boot crumb + hideAsync and renders null only while closed", () => {
    const src = readFileSync(join(__dirname, "../../app/_layout.tsx"), "utf8");
    // Armed through the pure scheduler, disarmed by effect cleanup.
    expect(src).toContain("scheduleSplashWatchdog({");
    expect(src).toContain("getInputs: () => gateInputsRef.current");
    // The fire path: boot-timeline crumb (the BOOT_T0 mechanism),
    // force-open, and the same hideAsync the handoff uses.
    expect(src).toContain('crumb(bootMs("splash watchdog fired');
    expect(src).toContain("setWatchdogReleased(true)");
    expect(src).toContain("SplashScreen.hideAsync()");
    // The gate itself now runs through the pure predicate.
    expect(src).toContain("isBootGateOpen({ fontsReady, rtlReady, themeHydrated })");
    expect(src).toContain("if (!gateOpen)");
  });
});
