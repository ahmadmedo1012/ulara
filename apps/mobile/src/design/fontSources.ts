/**
 * The boot font map with ONE download per font file.
 *
 * Several family names share a file (Body-Medium and Display-Medium). Without
 * expo-updates, `Asset.fromModule` returns a new Asset on every call, so
 * loading the plain map wrote such a file twice at once. expo-asset truncates
 * and rewrites the cache file in place while expo-font and Android keep it
 * memory-mapped, which kills the app with SIGBUS. Sharing one Asset instance
 * lets expo-asset queue the second request behind the first.
 *
 * Web has no cache file, so it keeps the plain map.
 */
import { Asset } from "expo-asset";
import type { FontSource } from "expo-font";
import { Platform } from "react-native";
import { fontMap, type FontFamily } from "./fonts";

export function bootFontSources(): Record<FontFamily, FontSource> {
  if (Platform.OS === "web") return fontMap;
  const assets = new Map<unknown, Asset>();
  return Object.fromEntries(
    Object.entries(fontMap).map(([family, module]) => {
      let asset = assets.get(module);
      if (!asset) {
        asset = Asset.fromModule(module);
        assets.set(module, asset);
      }
      return [family, asset];
    }),
  ) as Record<FontFamily, FontSource>;
}
