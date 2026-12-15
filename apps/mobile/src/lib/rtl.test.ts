/**
 * r431 slice 12 (G4) — ensureRTL is bounded against NON-SETTLEMENT.
 *
 * The pre-fix body caught every rejection (`.catch(() => …)` per call,
 * plus the outer try/catch), so a REJECTING AsyncStorage degraded
 * cleanly — but a HUNG read never settled, `ensureRTL()` never
 * resolved, and `_layout` held the splash (and rendered null) forever.
 * The exported `ensureRTL` now races the body against
 * `BOOT_INPUT_TIMEOUT_MS` (the session.ts bounded-hydrate pattern):
 * a hang degrades to `false` — the exact ready-state the rejection
 * path returns — and the race loser settling later is inert.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ensureRTL } from "./rtl";
import { BOOT_INPUT_TIMEOUT_MS } from "./bootGate";

const never = () => new Promise<never>(() => undefined);

describe("r431 G4 — ensureRTL boot bound", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("settles promptly on the normal storage path (no hang, no timer leaked)", async () => {
    jest.useFakeTimers();
    await expect(ensureRTL()).resolves.toBe(false);
    expect(jest.getTimerCount()).toBe(0);
  });

  test("a never-settling getItem degrades to ready at the bound instead of wedging the splash", async () => {
    jest.useFakeTimers();
    // Both reads AND writes hang, so either ensureRTL branch
    // (`isRTL` → setItem, else getItem → setItem) hits the bound.
    jest.spyOn(AsyncStorage, "getItem").mockImplementation(never);
    jest.spyOn(AsyncStorage, "setItem").mockImplementation(never);

    let settled: boolean | undefined;
    const pending = ensureRTL().then((v) => {
      settled = v;
    });
    jest.advanceTimersByTime(BOOT_INPUT_TIMEOUT_MS - 1);
    await Promise.resolve();
    expect(settled).toBeUndefined();
    jest.advanceTimersByTime(1);
    await pending;
    expect(settled).toBe(false);
  });

  test("a rejecting storage still degrades through the original catch paths", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValue(new Error("storage boom"));
    jest.spyOn(AsyncStorage, "setItem").mockRejectedValue(new Error("storage boom"));
    await expect(ensureRTL()).resolves.toBe(false);
  });
});
