import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Platform-honest token storage:
 * - Native: expo-secure-store (Keychain / Keystore) — secrets never touch
 *   plain storage.
 * - Web: localStorage via AsyncStorage — mirroring the web app's own
 *   security model (the browser frontend keeps its access token in
 *   localStorage; there is no platform keychain on static web builds).
 */
/** AFTER_FIRST_UNLOCK: the default (WHEN_UNLOCKED) makes the Keychain
 * refuse reads while the phone is locked (push-woken or background
 * launch), which the session layer used to read as "no credential" and
 * end the session. Items stay device-bound and encrypted at rest. */
const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

export async function setToken(key: string, value: string | null): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (value) await AsyncStorage.setItem(key, value);
      else await AsyncStorage.removeItem(key);
      return;
    }
    if (value) await SecureStore.setItemAsync(key, value, SECURE_OPTS);
    else await SecureStore.deleteItemAsync(key);
  } catch {
    // Storage failures must never break the session flow.
  }
}

export async function getToken(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      return (await AsyncStorage.getItem(key)) ?? null;
    }
    return (await SecureStore.getItemAsync(key)) ?? null;
  } catch {
    return null;
  }
}

/** A secure-store read that returns null can be transient (Keystore
 * warming up after the app returns from background). Retry a bounded
 * number of times before treating the credential as absent. */
export async function getTokenPatient(key: string, tries = 3, gapMs = 250): Promise<string | null> {
  for (let i = 0; i < tries; i += 1) {
    const v = await getToken(key);
    if (v) return v;
    if (i < tries - 1) await new Promise((r) => setTimeout(r, gapMs));
  }
  return null;
}
