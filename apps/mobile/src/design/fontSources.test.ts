/**
 * Boot fonts must never have two writers on one cache file. expo-asset
 * streams a font straight into ExponentAsset-<md5>.ttf (truncate, then copy)
 * and expo-font memory-maps that file, so a second writer can cut the file
 * under the reader: SIGBUS. This drives the REAL expo-font and expo-asset
 * JavaScript; only their two native modules are faked.
 */
import { loadAsync } from "expo-font";
import { AssetRegistry } from "react-native";
import { fontMap } from "./fonts";
import { bootFontSources } from "./fontSources";

const mockWrites: { hash: string; live: number }[] = [];
const mockLive = new Map<string, number>();

jest.unmock("expo-font");
// The shipped app has neither expo-updates nor Expo Go, so expo-asset makes a
// new Asset on every `fromModule`. jest-expo otherwise pretends to be Expo Go,
// which shares them and would hide the defect.
jest.mock("../../node_modules/expo-asset/build/PlatformUtils", () => ({
  IS_ENV_WITH_LOCAL_ASSETS: false,
  getLocalAssets: () => ({}),
  getManifest2: () => null,
  manifestBaseUrl: null,
}));
jest.mock("../../node_modules/expo-asset/build/ExpoAsset", () => ({
  downloadAsync: async (_uri: string, hash: string) => {
    const live = (mockLive.get(hash) ?? 0) + 1;
    mockLive.set(hash, live);
    mockWrites.push({ hash, live });
    await new Promise((r) => setTimeout(r, 5));
    mockLive.set(hash, live - 1);
    return `file:///cache/ExponentAsset-${hash}.ttf`;
  },
}));
jest.mock("../../node_modules/expo-font/build/ExpoFontLoader", () => ({
  __esModule: true,
  default: {
    getLoadedFonts: () => [],
    loadAsync: jest.fn().mockResolvedValue(undefined),
  },
}));

// jest-expo's asset registry answers every module with one stub. Give each
// font its own metadata, as Metro does.
const mockIds: Record<string, number> = {
  plex400: 401,
  plex500: 402,
  plex600: 403,
  plex700: 404,
  mono400: 405,
  mono500: 406,
};
jest.mock("@expo-google-fonts/ibm-plex-sans-arabic/400Regular", () => ({
  IBMPlexSansArabic_400Regular: 401,
}));
jest.mock("@expo-google-fonts/ibm-plex-sans-arabic/500Medium", () => ({
  IBMPlexSansArabic_500Medium: 402,
}));
jest.mock("@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold", () => ({
  IBMPlexSansArabic_600SemiBold: 403,
}));
jest.mock("@expo-google-fonts/ibm-plex-sans-arabic/700Bold", () => ({
  IBMPlexSansArabic_700Bold: 404,
}));
jest.mock("@expo-google-fonts/geist-mono/400Regular", () => ({
  GeistMono_400Regular: 405,
}));
jest.mock("@expo-google-fonts/geist-mono/500Medium", () => ({
  GeistMono_500Medium: 406,
}));

beforeEach(() => {
  jest.spyOn(AssetRegistry, "getAssetByID").mockImplementation((id: number) => {
    const name = Object.keys(mockIds).find((k) => mockIds[k] === id)!;
    return {
      __packager_asset: true,
      httpServerLocation: "/assets",
      name,
      type: "ttf",
      hash: name,
      scales: [1],
    } as never;
  });
  mockWrites.length = 0;
  mockLive.clear();
});

it("keeps every registered family and writes each font file exactly once", async () => {
  const sources = bootFontSources();
  expect(Object.keys(sources).sort()).toEqual(Object.keys(fontMap).sort());
  await loadAsync(sources);
  const loader = jest.requireMock(
    "../../node_modules/expo-font/build/ExpoFontLoader",
  ).default;
  expect(loader.loadAsync).toHaveBeenCalledTimes(Object.keys(fontMap).length);
  expect(mockWrites.map((w) => w.hash).sort()).toEqual([
    "mono400",
    "mono500",
    "plex400",
    "plex500",
    "plex600",
    "plex700",
  ]);
  expect(Math.max(...mockWrites.map((w) => w.live))).toBe(1);
});

it("control: the plain map writes each shared file twice at once", async () => {
  // New family names: expo-font skips families the test above already loaded.
  await loadAsync(
    Object.fromEntries(
      Object.entries(fontMap).map(([k, v]) => [`plain-${k}`, v]),
    ),
  );
  expect(
    mockWrites
      .filter((w) => w.live === 2)
      .map((w) => w.hash)
      .sort(),
  ).toEqual(["plex500", "plex600", "plex700"]);
});
