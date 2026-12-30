import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { router } from "expo-router";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Bell from "lucide-react-native/icons/bell";
import Search from "lucide-react-native/icons/search";
import { usePalette } from "@/design/theme";
import { sp, touchFloor } from "@/design/tokens";
import { scaleLineHeight, T, typeRungs } from "@/components/ui/text";
import { Logo } from "@/brand";
import { latn } from "@/lib/format";
import { useUnreadCount } from "@/hooks/useNotifications";
import { COLLAPSE } from "./collapse";
import { pressFeedback } from "@/motion";

/**
 * AppTopBar — the compact role-shell header (R334 3-a policy):
 * brand · title · search · bell.
 *
 * The identity block (user name + institution chip + avatar → /settings)
 * lived here since R331 and crowded every tab screen; identity/institution
 * now live in Profile (حسابي — the identity card is that tab's hero) and
 * /settings stays reachable from the Profile menu + the report card. The
 * prop contract is unchanged (`alertsPath`) — all ~30 tab screens compile
 * untouched.
 *
 * "back/menu" seat: there is no drawer in this app (the shell is
 * tab-based); pushed screens get their back affordance from StackHeader.
 *
 * r351 N2 — the COLLAPSING SEAT (optional, backward-compatible): when a
 * LargeTitleScreen drives this bar (collapsedTitle + collapseProgress),
 * the brand-word seat crossfades «أُلارا» → the screen title as the
 * large title collapses (opacity-only; geometry from shell/collapse.ts).
 * The ~30 screens that mount AppTopBar bare compile and render unchanged
 * (no collapsedTitle → the plain brand word, exactly as before). The two
 * stacked seat labels are BOTH exposed to screen readers at rest — an
 * honest breadcrumb (app name, then screen name), not hidden chrome; the
 * in-scroll driven opacity flip cannot be mirrored into a11y traits
 * without JS-thread work inside the gesture, which the motion contract
 * forbids.
 */
export function AppTopBar({
  alertsPath,
  collapsedTitle,
  collapseProgress,
}: {
  alertsPath: string;
  /** r351 N2 — what the seat crossfades to when the large title collapses. */
  collapsedTitle?: string;
  /** r351 N2 — the scroll-driven collapse progress (from LargeTitleScreen). */
  collapseProgress?: SharedValue<number>;
}) {
  const p = usePalette();
  const { data: unread = 0 } = useUnreadCount();
  /* The crossfade seat stacks absolute labels, so it has no height of its own:
     give it the scaled line box or large text is cut at the bottom. */
  const { fontScale } = useWindowDimensions();
  const seatMinHeight = scaleLineHeight(typeRungs.h4, fontScale).lineHeight;

  /* r351 N2 — the seat crossfade. Plain Math.* over captured CONSTANTS
   * (worklet-safe; no captured functions — the CountUp R336 rule). At
   * rest (progress 0) the brand word is fully visible and the collapsed
   * title fully transparent; the windows come from shell/collapse.ts. */
  const brandSeatStyle = useAnimatedStyle(() => {
    const t = (collapseProgress?.value ?? 0) / COLLAPSE.threshold;
    const opacity = Math.max(
      0,
      Math.min(1, (COLLAPSE.seatOut[1] - t) / (COLLAPSE.seatOut[1] - COLLAPSE.seatOut[0])),
    );
    return { opacity };
  });
  const titleSeatStyle = useAnimatedStyle(() => {
    const t = (collapseProgress?.value ?? 0) / COLLAPSE.threshold;
    const opacity = Math.max(
      0,
      Math.min(1, (t - COLLAPSE.seatIn[0]) / (COLLAPSE.seatIn[1] - COLLAPSE.seatIn[0])),
    );
    return { opacity };
  });

  return (
    <View
      style={{
        paddingHorizontal: sp[16],
        paddingTop: sp[8],
        paddingBottom: sp[8],
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: p.rule,
        backgroundColor: p.surface,
        flexDirection: "row",
        alignItems: "center",
        gap: sp[8],
        minHeight: 52,
      }}
    >
      <Logo variant="mark" size={26} />
      {collapsedTitle ? (
        /* r351 N2 — the crossfade seat: one slot, two stacked labels. */
        <View testID="brand-seat" style={{ flex: 1, alignSelf: "stretch", minHeight: seatMinHeight }}>
          <Animated.View style={[styles.seatFill, brandSeatStyle]} pointerEvents="none">
            <T variant="h4" weight="bold" numberOfLines={1}>
              أُلارا
            </T>
          </Animated.View>
          <Animated.View style={[styles.seatFill, titleSeatStyle]} pointerEvents="none">
            {/* two lines: «لوحة إدارة المؤسسة» was cut at 320 */}
            <T variant="body" weight="bold" numberOfLines={2}>
              {collapsedTitle}
            </T>
          </Animated.View>
        </View>
      ) : (
        <T variant="h4" weight="bold" numberOfLines={1} style={{ flex: 1 }}>
          أُلارا
        </T>
      )}
      {/* r383 R2 touch targets: the 44 box is 4dp under the 48dp Android
          guide in BOTH dims — hitSlop 4 lifts the effective area to 52dp
          without redesigning the chrome (the Button seat uses hitSlop 6). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="البحث"
        onPress={() => router.push("/search")}
        hitSlop={4}
        style={({ pressed }) => [{ width: touchFloor, height: touchFloor, alignItems: "center", justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
      >
        <Search size={20} color={p.text} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread > 0 ? `الإشعارات — ${latn(unread)} غير مقروءة` : "الإشعارات"}
        onPress={() => router.push(alertsPath as never)}
        hitSlop={4}
        style={({ pressed }) => [{ width: touchFloor, height: touchFloor, alignItems: "center", justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
      >
        <View>
          <Bell size={20} color={p.text} />
          {unread > 0 ? (
            <View
              accessibilityElementsHidden
              style={{
                position: "absolute",
                top: -2,
                start: 12,
                minWidth: 16,
                minHeight: 16,
                // Square — the ds radius ruling (the tab-bar badge and the
                // Badge chip are square; this pill was the lone round badge).
                backgroundColor: p.accent,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: sp[4],
              }}
            >
              <T variant="xs" style={{ color: p.accentFg }}>
                {unread > 99 ? "99+" : latn(unread)}
              </T>
            </View>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

/**
 * StackHeader — back arrow (RTL: points right) + drafting title.
 * The pushed-screen header (compact policy: back · title · right action).
 * The large-title collapse lives in LargeTitleScreen (r351 N2) — the
 * in-screen header over a scroll body; pushed screens keep this compact
 * chrome; see docs/mobile/screens/shell.md.
 */
export function StackHeader({
  title,
  kicker,
  right,
  onBack,
}: {
  title: string;
  kicker?: string;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  const p = usePalette();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: sp[8],
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: p.rule,
        backgroundColor: p.surface,
        paddingHorizontal: sp[8],
        paddingTop: sp[4],
        paddingBottom: sp[8],
        minHeight: 52,
      }}
    >
      {/* r383 R2 touch targets: hitSlop 4 → 52dp effective (see above). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="رجوع"
        onPress={() => (onBack ? onBack() : router.back())}
        hitSlop={4}
        style={({ pressed }) => [{ width: touchFloor, height: touchFloor, alignItems: "center", justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
      >
        <ArrowRight size={22} color={p.text} />
      </Pressable>
      <View style={{ flex: 1, gap: 0 }}>
        {kicker ? (
          <T variant="xs" color="muted" numberOfLines={2}>
            {kicker}
          </T>
        ) : null}
        {/* Two lines: record names (an exam's course, a council) are often
            shown nowhere else on the pushed screen. */}
        <T variant="h4" weight="bold" numberOfLines={2}>
          {title}
        </T>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  /* r351 N2 — the crossfade seat's two stacked fills (see AppTopBar). */
  seatFill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    justifyContent: "center",
  },
});
