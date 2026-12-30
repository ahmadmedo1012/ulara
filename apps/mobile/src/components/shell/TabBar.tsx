import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { springs, useReduceMotion, pressFeedback } from "@/motion";
import { haptics } from "@/haptics";
import { usePalette, useTheme } from "@/design/theme";
import { T } from "@/components/ui/text";
import { CONTENT_MAX_WIDTH } from "@/design/layout";
import { sp } from "@/design/tokens";
import { useUnreadCount } from "@/hooks/useNotifications";
import { latn } from "@/lib/format";
import { ROLE_TABS } from "./roleTabs";
import {
  slotDeltaFromRects,
  withMeasuredRect,
  type MeasuredRect,
} from "@/components/ui/measured-anchor";
import type { AppRole } from "@/api/types";
import type { RoleTab } from "./roleTabs";

/**
 * The minimal slice of expo-router's BottomTabBarProps the bar consumes —
 * kept structural (no vendored-nav type imports) so the component stays
 * unit-testable under jest with the router mocked away.
 */
export interface RoleTabBarProps {
  /** Focused tab index + the tab routes in bar order. */
  state: { index: number; routes: readonly { key: string; name: string }[] };
  /** Switch to the tab owning this route key. */
  navigateToTab: (routeKey: string) => void;
  /** Safe-area insets (bottom = home indicator / gesture bar). */
  insets?: { top?: number; bottom?: number; left?: number; right?: number };
  /** Which role's ROLE_TABS row to render. */
  role: AppRole;
  /**
   * R334 3-a — immersive mode: the bar ANIMATES off-screen (translateY,
   * UI thread — never unmounts) for fullscreen surfaces (lecture player,
   * exam runner) and while the chat composer's keyboard is open. Wired
   * ONLY from the (tabs) layouts via `useImmersiveTabBar()` — screens
   * never touch shell chrome (see ./immersive.tsx).
   */
  hidden?: boolean;
  /** Overrides the role's destinations (see useRoleTabs). */
  tabs?: RoleTab[];
}

/** The active-tab marker: ONE royal dot, 6dp, on the bar's bottom edge. */
const DOT_SIZE = 6;

/** Fallback slide distance before first layout measures the real height. */
const BAR_HEIGHT_FALLBACK = 84;

/**
 * The dot geometry for a slot, from Yoga-measured rects (pure —
 * unit-tested).
 *
 * r424-r3 B7 — measured, NOT direction-flagged. The retired
 * `indicatorOffset(barWidth, slot, count, isRTL)` keyed the
 * translate sign on the JS RTL flag, but on the capture
 * emulator (Pixel_7_API_36) the JS flag disagrees with Yoga's
 * layout direction — the same mismatch that broke Segmented
 * (B4) and SwipeRow (B5). Audit on device, all five student tabs
 * tapped in turn: the row lays out RTL (الرئيسية rightmost) while
 * the flag reads false, so every slot translated the
 * start-anchored dot rightward off the bar — zero dot pixels on
 * any slot. The dot now reuses the shared measured-anchor
 * grammar (see @/components/ui/measured-anchor): anchored at
 * logical `start` measured from slot 0's centre, so translateX 0
 * centres it under the FIRST tab in either direction, and the
 * spring target is the physical delta to the selected slot's
 * rect. `startInset` is that anchor; `offset` the spring target.
 * Returns null until both rects are measured (no guessed dot).
 */
export function indicatorGeometry(
  rects: ReadonlyArray<{ x: number; width: number } | undefined>,
  slot: number,
  dotSize: number = DOT_SIZE,
): { offset: number; startInset: number } | null {
  const delta = slotDeltaFromRects(rects, slot);
  if (!delta) return null;
  return { offset: delta.offset, startInset: delta.firstWidth / 2 - dotSize / 2 };
}

/* ── r420 P6 — the glass backdrop: iOS 26 Liquid Glass where the OS
   offers it, expo-blur everywhere else native, solid surface on web /
   reduce-transparency. The native modules load LAZILY (the sheet.tsx
   pattern): a missing/unlinked Blur or Glass module (jest, web, a
   dev-client predating the install) degrades to the solid surface
   instead of crashing the shell — the bar must NEVER take the app down.
   ─────────────────────────────────────────────────────────────────── */

/** Which material the bar's backdrop paints. Pure — unit-tested. */
export type TabBarBackdropKind = "glass" | "blur" | "solid";

/**
 * Platform split (pure): Liquid Glass ONLY on iOS where the runtime
 * reports the API (iOS 26+; the non-iOS build of the check always
 * returns false, so Android can never enter the glass branch);
 * expo-blur on both native platforms; solid on web and everything else.
 */
export function tabBarBackdropKind(
  os: string,
  glassAvailable: boolean,
): TabBarBackdropKind {
  if (os === "ios" && glassAvailable) return "glass";
  if (os === "ios" || os === "android") return "blur";
  return "solid";
}

type GlassModule = typeof import("expo-glass-effect");
type BlurModule = typeof import("expo-blur");

function loadGlass(): GlassModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load: a missing native module degrades to blur/solid (see header)
    return require("expo-glass-effect") as GlassModule;
  } catch {
    return null;
  }
}

function loadBlur(): BlurModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load: a missing native module degrades to solid (see header)
    return require("expo-blur") as BlurModule;
  } catch {
    return null;
  }
}

/** True only when the iOS 26+ Liquid Glass API exists on this device. */
function glassApiAvailable(): boolean {
  try {
    return loadGlass()?.isGlassEffectAPIAvailable() ?? false;
  } catch {
    return false;
  }
}

/**
 * The bar's material backdrop (r420): an absolute-fill layer BEHIND the
 * tab row. GlassView (iOS 26+) / BlurView (native) carry a translucent
 * wash of the theme surface so the Arabic labels keep their AA contrast
 * over any content scrolling beneath; every failure path lands on the
 * solid surface — pixel-identical to the pre-glass bar. Decorative:
 * untouchable and hidden from assistive tech (the tabs carry the
 * semantics).
 */
function TabBarBackdrop({
  kind,
  themeName,
  surface,
}: {
  kind: TabBarBackdropKind;
  themeName: "light" | "dark";
  surface: string;
}) {
  const fill = StyleSheet.absoluteFill;
  const hiddenProps = {
    pointerEvents: "none" as const,
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants" as const,
  };
  // A translucent wash of the surface over the material — AA insurance
  // for the labels. Palette surfaces are 6-digit hex (#RRGGBB), so an
  // alpha suffix is safe; anything else falls back to the solid color.
  const wash = (alphaHex: string) =>
    /^#[0-9a-fA-F]{6}$/.test(surface) ? `${surface}${alphaHex}` : surface;

  if (kind === "glass") {
    const GlassView = loadGlass()?.GlassView;
    if (GlassView) {
      return (
        <View testID="tab-bar-backdrop-glass" style={fill} {...hiddenProps}>
          <GlassView
            glassEffectStyle="regular"
            colorScheme={themeName}
            style={fill}
          />
          <View style={[fill, { backgroundColor: wash("4D") }]} />
        </View>
      );
    }
    // module went missing between check and render — blur/solid below
  }

  if (kind !== "solid") {
    const BlurView = loadBlur()?.BlurView;
    if (BlurView) {
      return (
        <View testID="tab-bar-backdrop-blur" style={fill} {...hiddenProps}>
          <BlurView
            intensity={themeName === "dark" ? 32 : 36}
            tint={themeName === "dark" ? "dark" : "light"}
            // Android's real blur (SDK 31+; the module falls back to a
            // translucent scrim below) — iOS ignores the prop.
            blurMethod={Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined}
            style={fill}
          />
          <View style={[fill, { backgroundColor: wash("9E") }]} />
        </View>
      );
    }
  }

  return (
    <View
      testID="tab-bar-backdrop-solid"
      style={[fill, { backgroundColor: surface }]}
      {...hiddenProps}
    />
  );
}

/**
 * RoleTabBar — THE shell's bottom bar (R331 A-App-Shell). Rendered ONCE
 * per role by the `(tabs)` layout via the `tabBar` prop of expo-router's
 * `Tabs`, OUTSIDE every screen — it never re-mounts or slides with screen
 * transitions (pinned by src/test/navigation-stability.test.tsx).
 *
 * R334 3-a upgrades (motion + haptics foundations adopted):
 *  · selection indicator — a single royal dot that springs to the active
 *    tab on the UI THREAD (reanimated, transform-only; reduced-motion =
 *    instant). It retires the old per-tab underline, whose border-bottom
 *    width toggled with the active flag (a layout-property mutation that
 *    re-laid-out the whole row on every switch).
 *  · icon morph outline → filled — the active icon fills with the accent
 *    (lucide's `fill` prop) and pops with a scale spring; inactive icons
 *    stay ink outlines.
 *  · badge pop — the unread badge springs in (scale/opacity) instead of
 *    popping in bare.
 *  · haptics — tab switch fires `haptics.selection()` (the gated, throttled
 *    module) instead of a raw `Haptics.impactAsync` call.
 *  · immersive hide — `hidden` slides the whole bar off-screen with a
 *    spring; the bar leaves layout flow only while hidden (the same
 *    position-flip the stock UIKit bar uses), and NEVER unmounts.
 *
 * The row mirrors automatically under forced RTL; the dot
 * follows the shared measured-anchor grammar (Yoga rects + logical
 * `start` anchor under the first tab — see indicatorGeometry), so
 * it seats correctly in RTL/LTR regardless of the JS direction flag.
 */
export function RoleTabBar({ state, navigateToTab, insets, role, hidden = false, tabs: given }: RoleTabBarProps) {
  const p = usePalette();
  const { name: themeName } = useTheme();
  const reduced = useReduceMotion();

  /* r420 P6 — glass backdrop: Liquid Glass on iOS 26+ where available,
     blur on other native, solid on web / reduce-transparency (the OS
     accessibility switch wins over the material — glass-effect's own
     guidance). Checked once; the bar never re-materials mid-session. */
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    // React Native Web does not implement this iOS preference API. Its
    // backdrop is already solid, so there is nothing to query on web.
    if (Platform.OS === "web" || typeof AccessibilityInfo.isReduceTransparencyEnabled !== "function") return;
    let live = true;
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then((v) => {
        if (live) setReduceTransparency(v);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  const backdropKind: TabBarBackdropKind = reduceTransparency
    ? "solid"
    : tabBarBackdropKind(Platform.OS, glassApiAvailable());
  const { data: unread = 0 } = useUnreadCount();
  const tabs = given ?? ROLE_TABS[role];
  const routes = state.routes;
  const paddingBottom = Math.max(insets?.bottom ?? 0, 6);

  // Only routes that map to a ROLE_TABS entry render — the indicator's slot
  // math must use the RENDERED count, not routes.length.
  const entries = useMemo(
    () =>
      routes
        .map((route, index) => ({ route, index, tab: tabs.find((t) => t.name === route.name) }))
        .filter((e): e is { route: { key: string; name: string }; index: number; tab: RoleTab } =>
          Boolean(e.tab),
        ),
    [routes, tabs],
  );
  const activeSlot = entries.findIndex((e) => e.index === state.index);

  /* ── the sliding selection dot (UI thread, transform only) ────────── */

  const [rects, setRects] = useState<ReadonlyArray<MeasuredRect | undefined>>([]);
  const dotGeom = activeSlot >= 0 ? indicatorGeometry(rects, activeSlot) : null;
  const dotX = useSharedValue(0);
  const dotPlaced = useRef(false);

  useEffect(() => {
    if (!dotGeom) return;
    const target = dotGeom.offset;
    /* First measured frame: place instantly — springing from x=0 would
     * sweep the dot across the bar on every mount (Segmented grammar). */
    if (!dotPlaced.current) {
      dotPlaced.current = true;
      dotX.value = target;
      return;
    }
    dotX.value = reduced ? target : withSpring(target, springs.snappy);
  }, [dotGeom, reduced, dotX]);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dotX.value }],
  }));

  /* ── the immersive hide: animated translateY, NEVER an unmount ────── */

  const [barHeight, setBarHeight] = useState(0);
  const slideY = useSharedValue(0);

  useEffect(() => {
    const target = hidden ? barHeight || BAR_HEIGHT_FALLBACK : 0;
    slideY.value = reduced ? target : withSpring(target, springs.default);
  }, [hidden, barHeight, reduced, slideY]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));

  return (
    <Animated.View
      testID="role-tab-bar"
      accessibilityRole="tablist"
      onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
      style={[
        {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: p.rule,
          // r420: the surface now lives in TabBarBackdrop (glass/blur/
          // solid) — the bar's own background stays transparent so the
          // material shows through; the solid fallback paints the same
          // surface, so the pre-glass look is preserved exactly. */
          paddingBottom,
        },
        // While hidden the bar leaves layout flow (the position-flip the
        // stock UIKit bar uses) so immersive screens reclaim the height;
        // the slide itself is the animated translateY above.
        hidden ? { position: "absolute" as const, bottom: 0, start: 0, end: 0 } : null,
        slideStyle,
      ]}
    >
      <TabBarBackdrop kind={backdropKind} themeName={themeName} surface={p.surface} />
      {/* r383 tablet: cap the tab row at the same 640 content column the
          screens use, centered — a full-bleed row on a 768+ tablet spreads
          the slots thumb-hostile wide. Inert on phones (100% < cap). The
          dot measures THIS row's slot rects, so its math stays exact. */}
      <View
        style={{
          flexDirection: "row",
          /* r383 — tablet parity with the screens: the tab content caps to the
             same 640 column the dashboard/screen bodies cap to, centered on
             wide screens. On phones (width < 640) the cap never engages and
             the row is pixel-identical to before. The outer bar (top hairline
             + surface + bottom inset) stays full-width by design — shell
             chrome, not content. */
          maxWidth: CONTENT_MAX_WIDTH,
          alignSelf: "center",
          width: "100%",
          /* r424-r3 B7 — the dot's own band: 8dp below the tabs so the
             centred dot (bottom:3) sits CLEAR of the Arabic label
             descenders instead of hanging off the glyphs (pre-B7 the
             dot was off-bar entirely, so the collision never showed).
             Pressable minHeight 54dp is untouched — this grows the
             bar, never shrinks a touch target. */
          paddingBottom: sp[8],
        }}
      >
        {entries.map(({ route, tab, index }, slotIdx) => (
          <TabButton
            key={route.key}
            tab={tab}
            active={index === state.index}
            badge={tab.inbox ? unread : 0}
            onLayoutRect={(rect) =>
              setRects((prev) => withMeasuredRect(prev, slotIdx, rect))
            }
            onPress={() => {
              if (index === state.index) return; // already here — no-op, no haptic
              haptics.selection(); // gated + throttled (src/haptics)
              navigateToTab(route.key);
            }}
          />
        ))}
        {/* The single amber signal dot — logical-start anchored under
            the FIRST tab's centre (startInset from its measured
            width), springs between slots (r424-r3 B7 measured-anchor
            grammar). Renders only once rects are measured — exactly
            ONE instance when measured (test-pinned); a11y-hidden +
            untouchable. */}
        {dotGeom ? (
          <Animated.View
            testID="tab-indicator-dot"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                bottom: 3,
                // RN Web localizes `start` with its locale context, which
                // can disagree with the browser's inherited RTL direction.
                // Browser layout supplies a physical x; native stays on
                // Yoga's logical anchor. The spring is still transform-only.
                ...(Platform.OS === "web"
                  ? { left: (rects[0]?.x ?? 0) + dotGeom.startInset }
                  : { start: dotGeom.startInset }),
                width: DOT_SIZE,
                height: DOT_SIZE,
                borderRadius: DOT_SIZE / 2,
                backgroundColor: p.accentStrong,
              },
              dotStyle,
            ]}
          />
        ) : null}
      </View>
    </Animated.View>
  );
}

/** One tab: icon (outline→filled morph + scale spring), label, badge pop. */
function TabButton({
  tab,
  active,
  badge,
  onPress,
  onLayoutRect,
}: {
  tab: RoleTab;
  active: boolean;
  badge: number;
  onPress: () => void;
  /** Reports this tab's Yoga-measured rect (the dot's slot geometry). */
  onLayoutRect?: (rect: MeasuredRect) => void;
}) {
  const p = usePalette();
  const reduced = useReduceMotion();
  const Icon = tab.icon;

  // Icon morph: a scale spring rides the ink→accent color + fill swap.
  const iconScale = useSharedValue(1);
  useEffect(() => {
    iconScale.value = active && !reduced ? withSpring(1.12, springs.snappy) : 1;
  }, [active, reduced, iconScale]);
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));

  // Badge pop: springs in when the count arrives, collapses when it clears.
  const badgeScale = useSharedValue(0);
  useEffect(() => {
    const target = badge > 0 ? 1 : 0;
    badgeScale.value = reduced ? target : withSpring(target, springs.snappy);
  }, [badge, reduced, badgeScale]);
  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
    opacity: badgeScale.value,
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      aria-selected={active}
      onPress={onPress}
      onLayout={(e) => {
        onLayoutRect?.({ x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width });
      }}
      style={({ pressed }) => [{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        minHeight: 54,
        paddingTop: 8,
      }, pressed && { opacity: pressFeedback.linkOpacity }]}
    >
      <Animated.View style={iconStyle}>
        <View>
          {/* Outline → filled morph: lucide fills the glyph body on the
              active tab (accent), inactive icons stay ink outlines. */}
          <Icon
            size={22}
            color={active ? p.accentStrong : p.text}
            fill={active ? p.accentStrong : "transparent"}
          />
          {badge > 0 ? (
            <Animated.View
              accessibilityLabel={`${latn(badge > 99 ? 99 : badge)} إشعارات غير مقروءة`}
              style={[
                {
                  position: "absolute",
                  top: -6,
                  start: 12,
                  minWidth: 18,
                  minHeight: 18,
                  backgroundColor: p.accent,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 4,
                },
                badgeStyle,
              ]}
            >
              <T variant="xs" style={{ color: p.accentFg }}>
                {badge > 99 ? "99+" : latn(badge)}
              </T>
            </Animated.View>
          ) : null}
        </View>
      </Animated.View>
      <T
        variant="xs"
        weight={active ? "bold" : "medium"}
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
        style={{
          color: active ? p.accentInk : p.textMuted,
          marginTop: 2,
          // R334 review fix — Arabic labels clipped mid-word at 360–430dp
          // (VLM-verified on RN-web captures): 11/14 fits every role's
          // longest label («الإشعارات») inside a 5-slot row.
          fontSize: 11,
          lineHeight: 14,
          paddingHorizontal: 1,
          textAlign: "center",
        }}
      >
        {tab.label}
      </T>
    </Pressable>
  );
}
