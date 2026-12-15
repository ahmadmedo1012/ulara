/**
 * r431 slice 12 (G4) — theme rehydrate is bounded against
 * NON-SETTLEMENT.
 *
 * `useThemeHydrated()` gates the splash handoff, and zustand-persist
 * only flips it from `onRehydrateStorage` — which fires after
 * `AsyncStorage.getItem` settles. A hung read therefore froze the
 * boot screen forever (the error path already flipped the flag; only
 * the hang had no bound). The storage handed to `createJSONStorage`
 * now races every `getItem` against `BOOT_INPUT_TIMEOUT_MS` (the
 * session.ts bounded-hydrate pattern): a hang resolves as "no stored
 * preference" → flag flips with the `system` default; a stored
 * preference read in time still wins untouched.
 *
 * Drive seam: the exported store's persist API (`useThemeStore.persist
 * .rehydrate()`) against the setup.ts AsyncStorage mock, spied per
 * test (the session.test.ts spyOn pattern).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useThemeStore } from "./theme";
import { BOOT_INPUT_TIMEOUT_MS } from "@/lib/bootGate";

const never = () => new Promise<never>(() => undefined);

function resetThemeStore() {
  useThemeStore.setState({ preference: "system", hasHydrated: false });
}

describe("r431 G4 — theme rehydrate boot bound", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    useThemeStore.setState({ preference: "system", hasHydrated: true });
  });

  test("a never-settling getItem flips hasHydrated at the bound with the system default", async () => {
    jest.useFakeTimers();
    jest.spyOn(AsyncStorage, "getItem").mockImplementation(never);
    resetThemeStore();

    const rehydrated = useThemeStore.persist.rehydrate();
    jest.advanceTimersByTime(BOOT_INPUT_TIMEOUT_MS - 1);
    expect(useThemeStore.getState().hasHydrated).toBe(false);
    jest.advanceTimersByTime(1);
    await rehydrated;

    expect(useThemeStore.getState().hasHydrated).toBe(true);
    // Ready-with-defaults: the hung stored preference is NOT applied.
    expect(useThemeStore.getState().preference).toBe("system");
  });

  test("a stored preference read inside the bound still wins, and clears the hang timer", async () => {
    jest.useFakeTimers();
    jest.spyOn(AsyncStorage, "getItem").mockImplementation(async () =>
      JSON.stringify({ state: { preference: "dark", hasHydrated: false }, version: 0 }),
    );
    resetThemeStore();

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState().preference).toBe("dark");
    expect(useThemeStore.getState().hasHydrated).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  });

  test("a rejecting getItem still flips hasHydrated (the pre-existing error degrade)", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValue(new Error("storage boom"));
    resetThemeStore();

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState().hasHydrated).toBe(true);
    expect(warn).toHaveBeenCalled();
  });
});
