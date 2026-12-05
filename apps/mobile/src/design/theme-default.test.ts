/**
 * The theme default: a fresh install follows the device scheme, and an
 * explicit choice is kept. (Stored choices are read back by the persist
 * layer; this pins the in-memory default only.)
 */
import { describe, expect, test } from "@jest/globals";
import { setThemePreference, useThemePreference } from "./theme";
import { renderHook, act } from "@testing-library/react-native";

describe("theme preference", () => {
  test("defaults to system on a fresh store", async () => {
    const { result } = await renderHook(() => useThemePreference());
    expect(result.current).toBe("system");
  });

  test("an explicit choice replaces the default", async () => {
    const { result } = await renderHook(() => useThemePreference());
    await act(async () => setThemePreference("dark"));
    expect(result.current).toBe("dark");
    await act(async () => setThemePreference("system"));
  });
});
