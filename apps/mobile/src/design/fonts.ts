// Expo's per-weight imports keep unused font assets out of Metro. Keep the
// registered family keys stable for every existing Arabic text role.
import { IBMPlexSansArabic_400Regular } from "@expo-google-fonts/ibm-plex-sans-arabic/400Regular";
import { IBMPlexSansArabic_500Medium } from "@expo-google-fonts/ibm-plex-sans-arabic/500Medium";
import { IBMPlexSansArabic_600SemiBold } from "@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold";
import { IBMPlexSansArabic_700Bold } from "@expo-google-fonts/ibm-plex-sans-arabic/700Bold";
import { GeistMono_400Regular } from "@expo-google-fonts/geist-mono/400Regular";
import { GeistMono_500Medium } from "@expo-google-fonts/geist-mono/500Medium";

/** IBM Plex Arabic matches the web reading face; Geist is for Latin metadata. */
export const fontMap = {
  "Body-Regular": IBMPlexSansArabic_400Regular,
  "Body-Medium": IBMPlexSansArabic_500Medium,
  "Body-SemiBold": IBMPlexSansArabic_600SemiBold,
  "Body-Bold": IBMPlexSansArabic_700Bold,
  "Display-Medium": IBMPlexSansArabic_500Medium,
  "Display-SemiBold": IBMPlexSansArabic_600SemiBold,
  "Display-Bold": IBMPlexSansArabic_700Bold,
  "Mono-Regular": GeistMono_400Regular,
  "Mono-Medium": GeistMono_500Medium,
} as const;

export type FontFamily = keyof typeof fontMap;

export const fonts = {
  body: "Body-Regular",
  bodyMedium: "Body-Medium",
  bodySemiBold: "Body-SemiBold",
  bodyBold: "Body-Bold",
  display: "Display-SemiBold",
  displayMedium: "Display-Medium",
  displayBold: "Display-Bold",
  mono: "Mono-Regular",
  monoMedium: "Mono-Medium",
} as const;
