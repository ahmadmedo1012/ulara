/**
 * r431 slice 12 (G4) — the splash boot gate, extracted pure.
 *
 * The root layout holds `SplashScreen.preventAutoHideAsync()` and renders
 * null until fonts + RTL + theme are ready. Fonts degrade on error and
 * RTL degraded on rejection, but NEITHER theme rehydrate nor RTL was
 * bounded against NON-SETTLEMENT: a hung AsyncStorage read froze the
 * splash forever. The house pattern already existed in
 * `src/auth/session.ts` (`HYDRATE_TIMEOUT_MS = 5_000`, a `Promise.race`
 * against a timeout that resolves the degrade value, `clearTimeout`
 * when the real read wins) — this module mirrors it for the boot inputs
 * and adds the last-resort splash watchdog.
 *
 * Seat choice: this module imports NOTHING. The render nets skip every
 * `_layout.tsx` (route-harness filters them out; render-net/authed-net
 * SKIP lists name them), so a predicate exported from `_layout` could
 * never be unit-tested without importing the whole app graph. The gate
 * predicate and the watchdog scheduler live here pure; `_layout` wires
 * them to `setState` / `SplashScreen.hideAsync` / `crumb`.
 */

/** Per-input boot bound (ms). Same value as session.ts's
 *  `HYDRATE_TIMEOUT_MS` — one house bound for storage reads at boot:
 *  storage normally settles in single-digit ms, so 5s is pure slack
 *  for a hung read, after which the input degrades to ready-with-
 *  defaults instead of wedging the splash. */
export const BOOT_INPUT_TIMEOUT_MS = 5_000;

/** Last-resort splash watchdog (ms), adopted from the round-8 audit.
 *  Deliberately LONGER than `BOOT_INPUT_TIMEOUT_MS` (+3s slack) so the
 *  per-input degrades always win first; the watchdog only fires for a
 *  hang OUTSIDE the bounded inputs (e.g. the font loader itself never
 *  settling, or a future unbounded boot input). */
export const SPLASH_WATCHDOG_MS = 8_000;

export interface BootGateInputs {
  fontsReady: boolean;
  rtlReady: boolean;
  themeHydrated: boolean;
}

/** The gate predicate: open only when every input reports ready. Each
 *  input degrades to `true` independently on its own failure path
 *  (font error, RTL rejection/hang bound, theme rehydrate/hang bound),
 *  so any single degrade lets the others' real readiness carry the
 *  handoff — and the watchdog covers the case where one never flips. */
export function isBootGateOpen(inputs: BootGateInputs): boolean {
  return inputs.fontsReady && inputs.rtlReady && inputs.themeHydrated;
}

/**
 * Race `promise` against the boot-input bound, resolving `fallback` if
 * the promise never settles in time — the exact shape session.ts uses
 * for its bounded hydrate (`Promise.race` + a named hang timer cleared
 * when the real read wins). A rejection from `promise` propagates
 * (callers that treat rejection as a degrade keep their own catch, as
 * the RTL/theme paths do); the timer is cleared in `finally` either
 * way, so no timer ever leaks past settlement. If the timeout wins,
 * the late settlement is ignored — ready-with-defaults, never a wedge.
 */
export async function boundBootInput<T>(
  promise: Promise<T>,
  fallback: T,
  timeoutMs: number = BOOT_INPUT_TIMEOUT_MS,
): Promise<T> {
  let hangTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        hangTimer = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } finally {
    if (hangTimer !== undefined) clearTimeout(hangTimer);
  }
}

export interface SplashWatchdogOptions {
  /** Latest boot inputs, read at fire time — never a stale snapshot. */
  getInputs: () => BootGateInputs;
  /** Called ONCE, only if the gate is still closed at the deadline:
   *  the caller force-releases (crumb + hideAsync + open the gate). */
  onFire: () => void;
  timeoutMs?: number;
}

/**
 * Arm the single splash watchdog. Returns the disarm function: call it
 * when the gate opens normally (or on unmount) so the timer is cleared
 * and can never fire post-handoff. Even if a caller forgets, the
 * fire-time `isBootGateOpen` re-check means an already-open gate is a
 * no-op — belt and braces, not a substitute for the cleanup.
 */
export function scheduleSplashWatchdog(options: SplashWatchdogOptions): () => void {
  let fired = false;
  const timer = setTimeout(() => {
    if (fired) return;
    fired = true;
    if (!isBootGateOpen(options.getInputs())) {
      options.onFire();
    }
  }, options.timeoutMs ?? SPLASH_WATCHDOG_MS);
  return () => clearTimeout(timer);
}
