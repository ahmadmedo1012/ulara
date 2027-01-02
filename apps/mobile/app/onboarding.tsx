import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Screen } from "@/components/ui/screen";
import { Button } from "@/components/ui/pressables";
import { Hairline } from "@/components/ui/surfaces";
import { HeroWash } from "@/components/ui/hero-wash";
import { T, MonoLabel } from "@/components/ui/text";
import { OnboardingArt } from "@/features/onboarding/OnboardingArt";
import { onboardingScreens, ONBOARDING_SCREEN_COUNT } from "@/features/onboarding/onboardingContent";
import { useSession } from "@/auth/session";
import { post } from "@/api/client";
import { haptics } from "@/haptics";
import { requestAndRegisterPush, type PushPermissionState } from "@/lib/push";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { slideInFromEnd, useEntrance } from "@/motion/entrance";
import { durations, fadeOut } from "@/motion";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { useTheme } from "@/design/theme";
import { touchFloor } from "@/design/tokens";
import { latn } from "@/lib/format";
import { pressFeedback } from "@/motion";

/**
 * /onboarding — r359 A4 (M2): the FIRST-RUN tour, four screens,
 * ROLE-AWARE (it runs AFTER login — the boot rule sends any user with
 * `onboardingCompletedAt == null` here before their role home), with
 * notification-permission PRIMING on screen 3 (the value-shown ask:
 * the user is looking at the category primer when the system dialog
 * fires — never a cold prompt at first open).
 *
 * Grammar: the flat drafting language — hairline progress rule, mono
 * `[02/04]` counter, paper ground, ONE royal action per screen, art in
 * A2's hairline-frame contract (components/art). A «تخطي» escape is
 * always reachable (a tour is an offer, never a wall). Screen changes
 * arrive directionally (from the reading-end edge, RTL-aware) and the
 * old page leaves on the ds exit — no pager, no teleport (a tap-driven
 * tour is deterministic on every device, emulator and RTL included).
 *
 * r422 B — atmosphere: the header carries the Welcome's living
 * gradient wash (HeroWash reused — the one sanctioned gradient seat,
 * no second LinearGradient and no Skia re-add without a shader seat
 * that justifies it), and two hairline rings behind the art plate
 * parallax against the scroll seat (far ring lags at 0.22×, near at
 * 0.45×, both dissolving as the copy scrolls up; static under
 * reduced motion). Decorative by contract — the copy keeps the
 * semantics.
 *
 * Completion: POST /me/onboarding/complete (idempotent server-side) →
 * the session user is stamped locally → router.replace("/") re-runs
 * the boot rule, which now resolves to the role home.
 */
/** Body leading at 100% text size (1.9 x the 16 dp rung: roomy Arabic). Scaled with the OS font scale so 200% never clips. */
const BODY_LEADING = 32; // world lead rung: 19px at 1.7 leading (Math.ceil) — scales with the OS font size

/**
 * LIFE ambient #1 — the art plate BREATHES: a slow (9s half-swing) ±5dp
 * vertical drift + a hair of scale, desynchronised from any other loop
 * by its odd duration. Transform-only, ONE ambient group per page (the
 * budget is ≤ 2), cancelled on unmount (each page mounts its own), and
 * a no-op under reduced motion — the plate rests.
 */
function useBreath(): { style: ReturnType<typeof useAnimatedStyle> } {
  const reduced = useReduceMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 9000, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(t);
  }, [reduced, t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -5 * t.value }, { scale: 1 + 0.006 * t.value }],
  }));
  return { style };
}

export default function OnboardingScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { palette: p } = useTheme();
  const user = useSession((s) => s.user);
  const applyUser = useSession((s) => s.applyUser);
  // r383: wide/landscape seats (tablet) lay art + copy side by side and
  // cap the art at half the viewport height, so the copy never draws
  // over the plate. Phones in portrait stay a stacked column; the cap
  // does not bind there, so phone output is unchanged.
  const { width: winW, height: winH, fontScale } = useWindowDimensions();
  const wide = winW > winH || winW >= 900;
  // r420 B3 forensics (capture 49065706951, pixel_5 320x568 @200% text):
  // copy height grows ~quadratically with fontScale (glyphs double AND
  // lines double), so the art cap divides by fontScale² — at 100% the cap
  // is unchanged (half the viewport), at 200% the decorative plate gives
  // way to the words. The scroll seat below is the correctness floor;
  // this keeps the plate from eating the first screenful.
  // r422-B5 polish (local emulator Pixel_7 @320dp/f2.0 screenshot): the
  // uncapped division collapsed the plate to a 71dp postage stamp dwarfed
  // by the 132dp parallax rings. Floor the cap at 148dp — below that the
  // plate stops reading as the page's art at all; the overflow rides the
  // scroll seat (the words never shrink, B3's contract is untouched).
  const artMaxHeight = Math.max(148, Math.round((winH * 0.5) / Math.max(1, fontScale) ** 2));
  const [page, setPage] = useState(0);
  const [pushState, setPushState] = useState<PushPermissionState | null>(null);
  const [enabling, setEnabling] = useState(false);
  const [completing, setCompleting] = useState(false);

  // r383: the entrance goes through the GATE (reduce-motion + the
  // emulator entrance gate) — a raw entering={fadeIn(...)} strands the
  // whole page at opacity 0 for users with Android "Remove animations"
  // and on emulators (capture run 46626958461: the tour ran with a blank
  // first screen). Every other screen already routes through
  // useStaggerEntrance/useEntrance; this was the only bypass.
  // LIFE: the page now ARRIVES directionally — from the reading-END edge
  // (the physical left under RTL), so turning the page has causality —
  // and the OLD page LEAVES on the ds exit (nothing teleports out); the
  // gate keeps the reduced/emulator swap instant on both sides.
  const pageEntrance = useEntrance(() => slideInFromEnd({ duration: durations.entrance }));
  const pageExit = useEntrance(() => fadeOut({ duration: durations.exit }));
  const breath = useBreath();
  // r422 B parallax: the middle ScrollView's offset drives the two
  // decorative rings behind the art plate (see the header note).
  // Reduced motion parks both rings at travel 0 — the offset still
  // tracks, the shapes just never move.
  const reducedMotion = useReduceMotion();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });
  // primitives only inside the worklets below — a plain helper call
  // from a useAnimatedStyle body is a remote-function call on the UI
  // runtime and crashes the process on device (logcat 19:14, first
  // emulator run of this slice; jest's reanimated mock cannot see it).
  const ringFarFactor = reducedMotion ? 0 : -0.22;
  const ringNearFactor = reducedMotion ? 0 : -0.45;
  const ringFarStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scrollY.value * ringFarFactor }],
    opacity: reducedMotion ? 1 : 1 - Math.min(0.55, scrollY.value / 600),
  }));
  const ringNearStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scrollY.value * ringNearFactor }],
    opacity: reducedMotion ? 1 : 1 - Math.min(0.55, scrollY.value / 600),
  }));
  useEffect(() => {
    // every page's scroll seat starts at its top (the ScrollView is
    // keyed by page) — park the parallax with it.
    scrollY.value = 0;
  }, [page, scrollY]);
  const screens = useMemo(() => onboardingScreens(user?.role ?? "STUDENT"), [user?.role]);
  const screen = screens[page]!;
  const isLast = page === ONBOARDING_SCREEN_COUNT - 1;

  const complete = useCallback(async () => {
    if (completing) return;
    setCompleting(true);
    void haptics.notify?.("success");
    try {
      // Idempotent server-side; the local stamp lets the boot rule
      // resolve immediately even if the POST races a logout.
      await post("/me/onboarding/complete");
    } catch {
      /* best-effort: the tour completes regardless — the next login
       * re-offers it if the server never recorded the completion. */
    }
    if (user) {
      // applyUser also saves it: a reopened app must not tour this user again.
      applyUser({ ...user, onboardingCompletedAt: new Date().toISOString() });
    }
    void qc.invalidateQueries({ queryKey: ["session", "me"] });
    router.replace("/");
  }, [applyUser, completing, qc, router, user]);

  const goNext = useCallback(() => {
    if (isLast) {
      void complete();
      return;
    }
    void haptics.selection();
    setPage((n) => n + 1);
  }, [complete, isLast]);

  const enablePush = useCallback(async () => {
    if (enabling) return;
    setEnabling(true);
    try {
      const state = await requestAndRegisterPush();
      setPushState(state);
      void haptics.notify?.(state === "granted" ? "success" : "warning");
    } finally {
      setEnabling(false);
    }
  }, [enabling]);

  return (
    <Screen scroll={false} padded={false}>
      {/* r422 B gradient header: the living wash behind the top row +
       * art plate (HeroWash's own seat rides the first 58% — behind
       * every later sibling, untouchable, decorative). */}
      <View testID="onboarding-gradient-header" pointerEvents="none">
        <HeroWash />
      </View>
      {/* top row: the skip escape (a tour is an offer) + the mono counter */}
      <View style={styles.topRow}>
        {/* one spoken unit: «الخطوة 2 من 4», not the bracket glyphs */}
        <View
          accessible
          testID="onboarding-step"
          accessibilityLabel={`الخطوة ${latn(page + 1)} من ${latn(ONBOARDING_SCREEN_COUNT)}`}
        >
          <MonoLabel>{`[${String(page + 1).padStart(2, "0")}/${String(ONBOARDING_SCREEN_COUNT).padStart(2, "0")}]`}</MonoLabel>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="تخطي المقدمة"
          testID="onboarding-skip"
          onPress={() => void complete()}
          hitSlop={12}
          style={({ pressed }) => [styles.skip, pressed && { opacity: pressFeedback.linkOpacity }]}
        >
          <T variant="body" color="secondary">
            تخطي
          </T>
        </Pressable>
      </View>

      {/* the hairline progress rule: one segment per screen, the royal
       * signal marks the covered ground — numbers + rules, no dots. */}
      <View
        style={styles.progressRow}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {screens.map((s, i) => (
          <View
            key={s.index}
            testID={`onboarding-progress-${i + 1}`}
            style={[styles.progressSeg, { backgroundColor: i <= page ? p.primary : p.border }]}
          />
        ))}
      </View>
      <Hairline />

      {/* r383: wide seats put the copy at the READING START (physical
       * right on RTL runtimes) and the art after it — reading order in
       * the JSX, a plain row: Yoga's own direction does the placement
       * (the capture emulator's JS I18nManager.isRTL disagrees with its
       * Yoga direction, so keying on the flag misplaces the columns).
       * The copy carries NO explicit textAlign: "auto" follows the
       * Arabic glyphs to the start edge on every platform, where
       * Android resolves hard left/right against locale gravity
       * (capture 46695133046: title flipped left, kicker right). */}
      {/* r420 B3 (capture 49065706951): the middle rides a ScrollView —
       * the tour is scroll={false} with flex art/copy seats, so at
       * 320dp + 200% text the seats compressed past intrinsic height:
       * the copy seat collapsed to 18dp and the title/body left the
       * accessibility tree entirely (step-020 hierarchy), with the
       * glyphs drawing under the push/footer CTAs. Now the copy and
       * the priming seat keep natural height inside the scroll seat
       * (keyed by page: every screen starts at its top), the footer
       * stays pinned, and at ordinary sizes nothing scrolls. */}
      <Animated.ScrollView
        key={page}
        testID="onboarding-scroll"
        style={styles.scroller}
        contentContainerStyle={styles.scrollerContent}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
      <Animated.View testID="onboarding-page" accessibilityLiveRegion="polite" entering={pageEntrance} exiting={pageExit} style={[styles.page, wide && styles.pageWide]} key={page}>
        {wide ? null : (
          <View testID="onboarding-art-seat" style={styles.artSeat}>
            {/* r422 B parallax rings — hairline shapes lagging the scroll
             * behind the breathing plate (decorative, untouchable). */}
            <Animated.View
              testID="onboarding-parallax-ring-far"
              pointerEvents="none"
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={[styles.ring, styles.ringFar, { borderColor: p.border }, ringFarStyle]}
            />
            <Animated.View
              testID="onboarding-parallax-ring-near"
              pointerEvents="none"
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={[styles.ring, styles.ringNear, { borderColor: p.accentSoft }, ringNearStyle]}
            />
            {/* LIFE ambient #1 — the plate breathes (slow drift, transform-only). */}
            <Animated.View style={[styles.artBreath, breath.style]}>
              <OnboardingArt index={screen.art} maxHeight={artMaxHeight} />
            </Animated.View>
          </View>
        )}
        <View testID="onboarding-copy-seat" style={[styles.copySeat, wide && styles.copySeatWide]}>
          <MonoLabel style={styles.copyLine}>{screen.kicker}</MonoLabel>
          <T variant="h1" weight="semibold" accessibilityRole="header">
            {screen.title}
          </T>
          <T variant="bodyLg" color="secondary" style={{ lineHeight: Math.ceil(BODY_LEADING * Math.max(1, fontScale)) }}>
            {screen.body}
          </T>
        </View>
        {wide ? (
          <View testID="onboarding-art-seat" style={[styles.artSeat, styles.seatWide]}>
            {/* LIFE ambient #1 — the plate breathes (slow drift, transform-only). */}
            <Animated.View style={[styles.artBreath, breath.style]}>
              <OnboardingArt index={screen.art} maxHeight={artMaxHeight} />
            </Animated.View>
          </View>
        ) : null}
      </Animated.View>

      {/* screen 3 carries the notification priming — the value-shown
       * ask (the user is reading the category primer at this moment). */}
      {screen.index === 3 ? (
        <View style={styles.pushSeat}>
          {pushState === null || pushState === "undetermined" ? (
            <Button
              label={enabling ? "جارٍ الطلب…" : "تفعيل الإشعارات"}
              kind="accent"
              small
              onPress={() => void enablePush()}
              loading={enabling}
              accessibilityLabel="تفعيل الإشعارات"
            />
          ) : (
            <T variant="body" color={pushState === "granted" ? "text" : "secondary"}>
              {pushState === "granted"
                ? "تم التفعيل — ستصل إليك الإشعارات المهمة."
                : "لم تُفعَّل الإشعارات — يمكنك تفعيلها لاحقًا من الإعدادات."}
            </T>
          )}
        </View>
      ) : null}
      </Animated.ScrollView>

      <Hairline />
      <View style={styles.footer}>
        <Button
          label={isLast ? "ابدأ الآن" : "التالي"}
          kind="primary"
          onPress={isLast ? () => void complete() : goNext}
          loading={completing && isLast}
          accessibilityLabel={isLast ? "ابدأ استخدام أُلارا" : "الشاشة التالية"}
          style={styles.cta}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    minHeight: 56,
  },
  skip: { paddingHorizontal: 12, paddingVertical: 12, minHeight: touchFloor, justifyContent: "center" },
  progressRow: { flexDirection: "row", gap: 6, paddingHorizontal: 20, paddingBottom: 10 },
  progressSeg: { flex: 1, height: 2 },
  page: { flex: 1, paddingHorizontal: 24, paddingTop: 16 },
  pageWide: { flexDirection: "row", alignItems: "center", gap: 32 },
  copyLine: { textAlign: "auto", alignSelf: "stretch" },
  scroller: { flex: 1 },
  scrollerContent: { flexGrow: 1 },
  seatWide: { flex: 1, minHeight: 0 },
  copySeatWide: { flex: 1, flexShrink: 1, justifyContent: "center" },
  artSeat: { flex: 1.05, flexShrink: 1, justifyContent: "center", minHeight: 72 },
  artBreath: { alignItems: "center", justifyContent: "center", flex: 1 },
  // r422 B parallax rings (decorative hairlines behind the plate):
  // positions are physical corners — a shape, not content, has no
  // reading direction.
  ring: { position: "absolute", borderRadius: 999, borderWidth: 1 },
  ringFar: { width: 132, height: 132, top: 4, right: 8 },
  ringNear: { width: 76, height: 76, bottom: 10, left: 16 },
  copySeat: { flex: 1, flexShrink: 0, gap: 12, justifyContent: "flex-start" },
  pushSeat: { paddingHorizontal: 24, paddingVertical: 12, alignItems: "flex-start" },
  footer: { flexDirection: "row", padding: 20, paddingBottom: 28 },
  cta: { flex: 1 },
});
