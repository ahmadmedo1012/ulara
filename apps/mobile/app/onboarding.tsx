import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Screen } from "@/components/ui/screen";
import { Button } from "@/components/ui/pressables";
import { Hairline } from "@/components/ui/surfaces";
import { T, MonoLabel } from "@/components/ui/text";
import { OnboardingArt } from "@/features/onboarding/OnboardingArt";
import { onboardingScreens, ONBOARDING_SCREEN_COUNT } from "@/features/onboarding/onboardingContent";
import { useSession } from "@/auth/session";
import { post } from "@/api/client";
import { haptics } from "@/haptics";
import { requestAndRegisterPush, type PushPermissionState } from "@/lib/push";
import Animated from "react-native-reanimated";
import { fadeIn, useEntrance } from "@/motion/entrance";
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
 * cross-fade with the ds entrance (no pager — a tap-driven tour is
 * deterministic on every device, emulator and RTL included).
 *
 * Completion: POST /me/onboarding/complete (idempotent server-side) →
 * the session user is stamped locally → router.replace("/") re-runs
 * the boot rule, which now resolves to the role home.
 */
/** Body leading at 100% text size (1.9 x the 16 dp rung: roomy Arabic). Scaled with the OS font scale so 200% never clips. */
const BODY_LEADING = 32; // world lead rung: 19px at 1.7 leading (Math.ceil) — scales with the OS font size

export default function OnboardingScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { palette: p } = useTheme();
  const user = useSession((s) => s.user);
  // r383: wide/landscape seats (tablet) lay art + copy side by side and
  // cap the art at half the viewport height, so the copy never draws
  // over the plate. Phones in portrait stay a stacked column; the cap
  // does not bind there, so phone output is unchanged.
  const { width: winW, height: winH, fontScale } = useWindowDimensions();
  const wide = winW > winH || winW >= 900;
  const artMaxHeight = Math.round(winH * 0.5);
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
  const pageEntrance = useEntrance(() => fadeIn({ duration: 260 }));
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
      useSession.setState({ user: { ...user, onboardingCompletedAt: new Date().toISOString() } });
    }
    void qc.invalidateQueries({ queryKey: ["session", "me"] });
    router.replace("/");
  }, [completing, qc, router, user]);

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
      <Animated.View testID="onboarding-page" accessibilityLiveRegion="polite" entering={pageEntrance} style={[styles.page, wide && styles.pageWide]} key={page}>
        {wide ? null : (
          <View testID="onboarding-art-seat" style={styles.artSeat}>
            <OnboardingArt index={screen.art} maxHeight={artMaxHeight} />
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
            <OnboardingArt index={screen.art} maxHeight={artMaxHeight} />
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
  seatWide: { flex: 1, minHeight: 0 },
  copySeatWide: { flex: 1, justifyContent: "center" },
  artSeat: { flex: 1.05, justifyContent: "center", minHeight: 120 },
  copySeat: { flex: 1, gap: 12, justifyContent: "flex-start" },
  pushSeat: { paddingHorizontal: 24, paddingVertical: 12, alignItems: "flex-start" },
  footer: { flexDirection: "row", padding: 20, paddingBottom: 28 },
  cta: { flex: 1 },
});
