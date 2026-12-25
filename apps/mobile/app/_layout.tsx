import "@/global.css";
import { I18nManager } from "react-native";

import { useEffect, useRef, useState } from "react";
import { Stack } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
// R334 3-a — RNGH v3 wants its root view at the TRUE root (audit P0): every
// gesture under it (sheets, pans, edge swipes) rides the installed runtime.
// The bottom-sheet engine keeps its own lazy-loaded copy (the render-net
// regression fix in ui/sheet.tsx is untouched); this static import only
// executes in the app shell — jest never imports _layout files.
import { GestureHandlerRootView } from "react-native-gesture-handler";
// R331 A-App-Motion — the keyboard now rides react-native-keyboard-controller:
// per-pixel tracking driven on the UI thread (reanimated worklets), RTL-safe,
// both platforms. The two legacy RN KeyboardAvoidingView seats (FormScreen,
// the messages composer) swap to the controller's drop-in view; the provider
// must sit above every screen, so the root layout mounts it.
import { KeyboardProvider } from "react-native-keyboard-controller";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { queryClient } from "@/lib/queryClient";
import { ThemeProvider, useTheme, useThemeHydrated } from "@/design/theme";
import { ds } from "@/design/tokens";
import { bootFontSources } from "@/design/fontSources";
// R334 2-f — the status bar derives its style from the EFFECTIVE app theme
// (a user preference), never the device scheme (`auto` was wrong).
import { AppStatusBar } from "@/design/statusbar";
// R340 T-M5 (LR-001) — the bottom-side sibling: theme-derived Android
// navigation bar (gesture-handle contrast under enforced edge-to-edge).
// Android-only no-op elsewhere; see src/design/navbar.tsx.
import { AppNavigationBar } from "@/design/navbar";
// R334 B8 (resilience) — the offline layer the root mounts:
//   · NetworkBanner — self-subscribing connectivity banner (it also wires
//     NetInfo → TanStack onlineManager, so queries pause/resume honestly)
//   · persistQueryClient — one-time query-cache restore + session save
import { NetworkBanner } from "@/lib/resilience/network";
import { persistQueryClient } from "@/lib/resilience/persistence";
// R334 3-a (audit round 2) — BottomSheetModalProvider available at the root
// for direct consumers, via the same lazy-require pattern as ui/sheet.tsx
// (the render-net fix stays intact; jest never imports _layout files).
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
// R334 2-b — hydrate the persisted haptics preference once at boot.
import { haptics } from "@/haptics";
import { sound } from "@/sound";
import { ToastHost, toast } from "@/components/ui/toast";
import { useSession } from "@/auth/session";
// R362 P1 — the kept-but-unverified session's two second chances
// (foreground + connectivity regain). A no-op unless a TRANSIENT
// refresh failure actually left the session unverified.
import { useSessionRecovery } from "@/hooks/useSessionRecovery";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { installGlobalErrorHandlers, crumb } from "@/lib/telemetry";
import { ensureRTL } from "@/lib/rtl";
// r431 slice 12 (G4) — the boot-gate predicate + splash watchdog,
// extracted pure to src/lib/bootGate.ts (the render nets skip every
// _layout file, so the gate contract is pinned there, not here).
import { isBootGateOpen, scheduleSplashWatchdog, type BootGateInputs } from "@/lib/bootGate";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { stackAnimation } from "@/motion";
import { BlockingUpdateGate, useAppUpdates, useVersionGate } from "@/lib/updates";
import { PushRegistrar } from "@/lib/push";
import { BiometricGate } from "@/lib/biometric";
// Arabic-first: the app is authored RTL. Applied at module scope; Android
// bakes the direction at startup (first-ever launch applies on next start).
I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

// R327 C4 — the boot timeline (ms since first app-JS evaluation). The
// cold-start budget (<2.5s) is a DEVICE measurement («غير مُثبَت» without
// hardware); these crumbs seat the real milestones in every telemetry
// breadcrumb ring, so the owner's device — or a future simulator run —
// reads the timeline straight out of any crash report.
const BOOT_T0 = Date.now();
const bootMs = (mark: string) => `boot: ${mark} +${Date.now() - BOOT_T0}ms`;

crumb(bootMs("app JS evaluated"));

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// R326 M1.1: global JS-exception + unhandled-rejection capture → /client-errors.
installGlobalErrorHandlers();

/**
 * R334 B8 — one-time query-cache restore + session save subscription.
 * Mounts INSIDE QueryClientProvider; the module guard survives React
 * remounts (StrictMode/dev) so the cache subscription is never doubled.
 */
function QueryCacheBoot() {
  useEffect(() => {
    if (queryCacheStarted) return;
    queryCacheStarted = true;
    const persisted = persistQueryClient({ queryClient });
    void persisted.persistQueryClientRestore().then(() => crumb(bootMs("query cache restored")));
    // the save subscription lives for the session — root never tears down
  }, []);
  return null;
}
let queryCacheStarted = false;

function RootNavigator() {
  const { name } = useTheme();
  const reducedMotion = useReduceMotion();
  // R326 M0.7 — silent OTA check (cold start + foreground, throttled).
  useAppUpdates();
  return (
    // R326 M1.3/M2.3: no global `slide_from_left` — the physical direction is
    // wrong/janky under forced RTL on Android. Platform-default stack
    // animations are RTL-aware on both iOS and Android, and the native
    // back gesture then works from the correct (right) edge in RTL.
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: ds[name].bg },
        gestureEnabled: true,
        // Reduce-motion users get a cross-fade instead of the slide.
        animation: stackAnimation(reducedMotion),
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="select-institution" options={{ gestureEnabled: false }} />
      <Stack.Screen name="student" />
      <Stack.Screen name="teacher" />
      <Stack.Screen name="admin" />
      <Stack.Screen name="quality" />
      <Stack.Screen name="owner" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontSources] = useState(bootFontSources);
  const [loaded, fontError] = useFonts(fontSources);
  // r430 B2: a font-load FAILURE must not wedge the splash forever —
  // `loaded` stays false on error, and the gate below returned null
  // with the splash held (preventAutoHide + never hideAsync). The
  // honest degrade is the platform font stack, not a frozen splash.
  const fontsReady = loaded || !!fontError;
  const hydrate = useSession((s) => s.hydrate);
  // R326 M1.3(e): one controlled reload if the native RTL direction hasn't
  // been applied yet (first-ever launch). While the check runs we keep the
  // splash up — no LTR flash, no mirrored screens.
  const [rtlReady, setRtlReady] = useState(false);
  // The persisted theme preference must land BEFORE the first JS frame —
  // a dark-preference user otherwise crosses from the dark native splash
  // into one or more light-paper Boot frames (a theme flash at the exact
  // moment the eye watches the handoff). The store flips the flag on
  // rehydrate success AND storage failure, so the gate can never wedge.
  const themeHydrated = useThemeHydrated();
  // r431 slice 12 (G4) — last-resort splash watchdog release: flipped
  // by the watchdog effect below if the gate is STILL closed after
  // SPLASH_WATCHDOG_MS, so a hang outside the bounded inputs (the
  // font loader itself, a future input) opens the gate with defaults
  // instead of freezing the splash forever.
  const [watchdogReleased, setWatchdogReleased] = useState(false);
  const gateOpen = watchdogReleased || isBootGateOpen({ fontsReady, rtlReady, themeHydrated });
  const gateInputsRef = useRef<BootGateInputs>({ fontsReady: false, rtlReady: false, themeHydrated: false });
  useEffect(() => {
    gateInputsRef.current = { fontsReady, rtlReady, themeHydrated };
  });
  // R326 M0.7 — the server-issued minimum-version floor: below it, the
  // blocking gate replaces the app (nothing runs under the floor).
  const gate = useVersionGate();
  useEffect(() => {
    crumb(bootMs("root layout mounted"));
    // R334 2-b — exact haptics gate state for this session (fire-and-forget;
    // the module already kicked its own cheap hydrate at import).
    void haptics.hydrate();
    // r367 D-P6 — the same exact read for the sound gate.
    void sound.hydrate();
    // LIFE — outcome haptics on toast show: the slot reserved in R334 is
    // finally wired. success/warning/error ride the semantic notification
    // haptics; an info toast gets the quiet selection tick. All of it goes
    // through the gated, throttled module (web no-op, kill-switch honoured).
    toast.onShow((t) => {
      if (t.kind === "success") haptics.notify("success");
      else if (t.kind === "error") haptics.notify("error");
      else if (t.kind === "warning") haptics.notify("warning");
      else haptics.selection();
    });
    return () => toast.onShow(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void ensureRTL().then(
      (reloading) => {
        if (!cancelled && !reloading) {
          crumb(bootMs("rtl ready"));
          setRtlReady(true);
        }
      },
      // Belt: ensureRTL never rejects by design, but a future edit must
      // not be able to re-wedge the splash gate with an unhandled
      // rejection — RTL-ready is the safe degrade.
      () => {
        if (!cancelled) setRtlReady(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void hydrate().then(() => crumb(bootMs("session hydrated")));
  }, [hydrate]);

  useSessionRecovery();

  useEffect(() => {
    if (isBootGateOpen({ fontsReady, rtlReady, themeHydrated })) {
      crumb(bootMs("fonts+rtl+theme ready — splash handoff (first frame)"));
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsReady, rtlReady, themeHydrated]);

  // r431 slice 12 (G4) — the splash watchdog: ONE timer armed while
  // the gate is closed (gateOpen flips false→true exactly once, so
  // input progress never re-arms it). Gate-open — or unmount — runs
  // the cleanup, which disarms it: it can never fire after a normal
  // handoff or setState on an unmounted root. If it fires, every
  // bounded input has already had its chance (8s > the 5s per-input
  // bound in bootGate.ts), so this is a hang OUTSIDE those bounds:
  // crumb it on the boot timeline, force-release the gate with
  // defaults, and take the same hideAsync path as the handoff.
  useEffect(() => {
    if (gateOpen) return undefined;
    return scheduleSplashWatchdog({
      getInputs: () => gateInputsRef.current,
      onFire: () => {
        crumb(bootMs("splash watchdog fired — gate still closed, force-releasing splash"));
        setWatchdogReleased(true);
        void SplashScreen.hideAsync().catch(() => undefined);
      },
    });
  }, [gateOpen]);

  if (!gateOpen) {
    return null;
  }

  if (gate.status === "blocked") {
    return (
      <ErrorBoundary scope="root">
        <BlockingUpdateGate updateUrl={gate.updateUrl} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary scope="root">
      {/* R334 3-a — the gesture runtime's true root (audit P0). */}
      <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        {/* R334 B8 — persisted query cache (24h, buster-gated). */}
        <QueryCacheBoot />
        {/* R331 A-App-Motion — the keyboard's animated root (see the import
            note): every KeyboardAvoidingView/KeyboardToolbar below rides it. */}
        <KeyboardProvider>
        <ThemeProvider>
          <SafeAreaProvider>
            {/* R334 3-a (audit round 2) — sheet modals hosted from the root:
                BottomSheetModalProvider for any DIRECT BottomSheetModal
                consumer (AppSheet keeps its local provider — 2-c's file). */}
            <RootSheetModalProvider>
            {/* R327 C3 — the optional cold-start biometric lock. Off by
                default; renders nothing until the SecureStore flag says
                otherwise. Web: hasHardware=false → permanent no-op. */}
            <BiometricGate>
              {/* R334 2-f — theme-derived status bar (was: style="auto"). */}
              <AppStatusBar />
              {/* R340 T-M5 (LR-001) — theme-derived Android navigation bar
                  (gesture-handle contrast; null on iOS/web). */}
              <AppNavigationBar />
              <ErrorBoundary scope="navigator">
                <RootNavigator />
              </ErrorBoundary>
              {/* R334 B8 — offline banner + TanStack onlineManager bridge. */}
              <NetworkBanner />
            </BiometricGate>
            {/* R327 C3 — channels + tap→deep-link + silent registration. */}
            <PushRegistrar />
            <ToastHost />
            {/* R331 A-App-Shell — no floating FeedbackSheetHost FAB here anymore:
                «الإبلاغ عن مشكلة» is a real route (/report) from the Profile
                menu and /settings; nothing overlays screen content now. */}
            </RootSheetModalProvider>
          </SafeAreaProvider>
        </ThemeProvider>
        </KeyboardProvider>
      </QueryClientProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
