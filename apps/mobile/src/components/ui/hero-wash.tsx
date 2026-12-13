/**
 * hero-wash.tsx — r420 B2: the living wash behind the Welcome hero.
 *
 * The boot handoff lands guests on /auth («البوابة» — the signature
 * sheet: the facade drawing on paper under the drafting grid). Until
 * now that paper was perfectly flat — the one premium first
 * impression the app makes had no atmosphere. HeroWash lays ONE
 * vertical expo-linear-gradient (the amber-soft signal tint) across
 * the top of the sheet, dissolving to nothing before the title
 * stack, so the hero drawing glows over warm paper while every
 * Arabic label keeps its paper contrast unchanged (the ink wordmark
 * sits on the pale tint at well over AA; the fade completes above
 * the display title).
 *
 * The wash «lives» the way the onboarding art plate breathes: a
 * slow opacity swing on the native driver (transform-free, paint
 * only), desynchronised by its odd 7s half-period. It is the ONLY
 * expo-linear-gradient seat in the tree — design-law licenses this
 * file by name (the skeleton shimmer + ring arc keep their seats).
 *
 * Degradation ladder (TabBar precedent):
 *   · reduced motion → the loop never starts; the wash rests at its
 *     mid opacity, pixel-stable.
 *   · the native module missing (an old binary without
 *     expo-linear-gradient) → the lazy require throws, caught, and
 *     the seat renders EMPTY — paper exactly as before this slice.
 *   · web → expo-linear-gradient paints a CSS gradient; the same
 *     stops, the same fade.
 *
 * Decorative by contract: untouchable, hidden from assistive tech —
 * the Welcome's own title/CTAs carry the semantics.
 */
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { usePalette } from "@/design/theme";
import { useReduceMotion } from "@/hooks/useReduceMotion";

type GradientModule = typeof import("expo-linear-gradient");

/** Cached after the first load attempt (success or failure) — Metro
 *  caches require() anyway; the cache only spares the try/catch. */
let cachedGradient: GradientModule | null | undefined;

function loadGradient(): GradientModule | null {
  if (cachedGradient !== undefined) return cachedGradient;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load: a missing native module degrades to the plain paper (see header)
    cachedGradient = require("expo-linear-gradient") as GradientModule;
  } catch {
    cachedGradient = null;
  }
  return cachedGradient;
}

/**
 * The three stops of the wash for a palette soft tint: full tint at
 * the sheet's top edge, a half-strength middle, and the same hue
 * fully dissolved at the seat's foot — so the fade never passes
 * through black/grey on either theme. A non-hex tint (defensive:
 * the palette seats are hex today) falls back to a hard
 * tint→transparent pair with the tint held to the middle stop.
 */
export function washStops(soft: string): readonly [string, string, string] {
  if (/^#[0-9a-fA-F]{6}$/.test(soft)) {
    return [soft, `${soft}8C`, `${soft}00`];
  }
  return [soft, soft, "transparent"];
}

/** One half-swing of the breathing loop (the onboarding breath's odd
 *  9s cousin — deliberately off-rhythm from the art plate). */
const HALF_SWING_MS = 7000;
/** Opacity floor/ceiling of the swing; the static (reduced-motion)
 *  seat rests at the midpoint, so both presentations agree. */
const OPACITY_MIN = 0.55;
const OPACITY_SPAN = 0.3;

export function HeroWash() {
  const p = usePalette();
  const reduced = useReduceMotion();
  const LinearGradient = loadGradient()?.LinearGradient ?? null;

  const [t] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    if (reduced) {
      t.setValue(0.5);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: HALF_SWING_MS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(t, {
          toValue: 0,
          duration: HALF_SWING_MS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, t]);

  const opacity = t.interpolate({
    inputRange: [0, 1],
    outputRange: [OPACITY_MIN, OPACITY_MIN + OPACITY_SPAN],
  });

  return (
    <View
      testID="welcome-hero-wash"
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={styles.seat}
    >
      {LinearGradient ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
          <LinearGradient
            colors={washStops(p.accentSoft)}
            locations={[0, 0.55, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seat: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "58%",
  },
});
