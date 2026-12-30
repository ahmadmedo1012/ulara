import { useEffect, useMemo, useRef, type ComponentProps, type ReactNode } from "react";
import { BackHandler, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Check from "lucide-react-native/icons/check";
import X from "lucide-react-native/icons/x";
import type { BottomSheetFooterProps } from "@gorhom/bottom-sheet";
import { springs as lifeSprings } from "@/brand/life";
import { haptics } from "@/haptics";
import { dsLayout, useStaggerEntrance } from "@/motion";
import { usePalette } from "@/design/theme";
import { radius, dsEase, motion, sp, touchFloor, type, terminalNativeRadius } from "@/design/tokens";
import { contentColumn } from "@/design/layout";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { T } from "./text";
import { Button } from "./pressables";
import { Hairline } from "./surfaces";

/* The heavy native graph (@gorhom/bottom-sheet + react-native-gesture-handler)
   loads on first sheet render — see the module header for the WHY. Metro and
   jest both cache require() after the first call, so this is a one-time load. */

/** The @gorhom/bottom-sheet module, loaded on first sheet render. */
function bs(): typeof import("@gorhom/bottom-sheet") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load keeps the heavy sheet engine out of every screen's module graph (R334 render-net fix)
  return require("@gorhom/bottom-sheet");
}

/** react-native-gesture-handler — the R334 render-net lazy load was for
 *  the per-sheet GestureHandlerRootView, RETIRED in R341 (the sheet binds
 *  to the app-root root view now); kept only for the jest fixture helpers
 *  in sheet.test.tsx via direct import there. */

/* Type-only aliases into the (lazily loaded) package — erased at compile. */
type BottomSheetBackdropComp = (typeof import("@gorhom/bottom-sheet"))["BottomSheetBackdrop"];
type BottomSheetTextInputComp = (typeof import("@gorhom/bottom-sheet"))["BottomSheetTextInput"];

/**
 * R334 2-c — AppSheet: the ds bottom sheet, on @gorhom/bottom-sheet v5.
 * R341 lead revision — the per-sheet LOCAL providers are RETIRED.
 *
 * Provider contract (the R341 emulator forensics, run 43455712122):
 *   · BottomSheetModal REQUIRES a BottomSheetModalProvider ancestor — the
 *     APP ROOT provides it (RootSheetModalProvider, shell/SheetModalHost.tsx,
 *     mounted in app/_layout.tsx since R334 3-a). The modal PORTALS into the
 *     root provider's hosting container (absolute-fill, pointer-events
 *     box-none, above the navigator) — full-screen coordinates, correct
 *     z-order, presented above every screen.
 *   · react-native-gesture-handler 3 THROWS in __DEV__ when a GestureDetector
 *     (the sheet handle/backdrop/drag views) has no GestureHandlerRootView
 *     ancestor — the APP ROOT provides it (app/_layout.tsx). Under jest,
 *     tests wrap renders in the same two providers (see sheet.test.tsx).
 *   · WHY LOCAL PROVIDERS ARE GONE: a per-sheet provider hosting container
 *     mounted INSIDE a ScrollView (the pre-R341 state) portals the sheet
 *     into scroll-content coordinates — the sheet never presents (the
 *     android-smoke logout failure). Hoisting the LOCAL host to the screen
 *     level (the r341 t01 first cut) instead broke the sibling ScrollView's
 *     gestures on Android (swipes never scrolled — run 43455712122
 *     forensics). ONE provider at the root fixes both ends: the sheet
 *     hosts in root coordinates AND the screen level carries no overlay
 *     views at all. (This is the hoist sheet.tsx's own R334 docblock
 *     recommended: "hoisting BOTH providers to app/_layout.tsx is the
 *     recommended follow-up for the lead" — R341 is that call.)
 *
 * Placement note: with the root-provider binding, the <BottomSheetModal>
 * component itself renders through a portal and carries no native view at
 * its mount site — keep it a sibling of the screen's scroller anyway (the
 * r341 t01 seats) so the JSX structure documents intent and the mounting
 * contract test keeps its teeth.
 *
 * WHY THE NATIVE GRAPH IS LOADED LAZILY (R334 follow-up): ui/index.ts
 * re-exports this module, so a static import would put @gorhom/bottom-sheet
 * → react-native-gesture-handler v3 into EVERY screen's module graph (every
 * screen imports the barrel). RNGH v3 schedules a native
 * `installUIRuntimeBindings` task at import time — harmless on device,
 * fatal under jest (no native runtime: it killed src/test/render-net.test.tsx
 * via the barrel). The requires below execute on the FIRST AppSheet render
 * instead: the barrel stays cheap, the render net stays green, and on device
 * the sheet engine loads the moment the first sheet mounts.
 */

export type SheetSnap = "sm" | "md" | "lg" | "full";

/**
 * The imperative handle we drive. Structurally mirrors the package's
 * (unexported) BottomSheetModalMethods — we only ever call present/dismiss,
 * but the ref prop is typed against the full interface.
 */
type SheetModalHandle = {
  present: () => void;
  dismiss: () => void;
  snapToIndex: (index: number) => void;
  snapToPosition: (position: string | number) => void;
  expand: () => void;
  collapse: () => void;
  close: () => void;
  forceClose: () => void;
};

/** Snap preset → fraction of the window height. */
const SNAP_FRACTIONS: Record<SheetSnap, number> = {
  sm: 0.4,
  md: 0.6,
  lg: 0.85,
  full: 0.96,
};

/**
 * r424-b — the rubber band: gorhom's over-drag resistance past the top
 * snap point. The engine default (2.5) reads as a hard stop; 1.6 lets the
 * sheet stretch visibly past its snap and spring back — the detent you
 * FEEL at the end of a fling. Velocity snap itself is the engine's: a
 * fling's velocity carries the sheet to the nearest snap (the snappy
 * spring configs below keep that velocity through the settle), and
 * `onChange` ticks a selection haptic once per settle. Exported so the
 * contract is pinned in sheet.test.tsx, not buried in JSX.
 */
export const SHEET_OVERDRAG_RESISTANCE = 1.6;

/** Tunable sheet motion (exported — screens may override via AppSheet props). */
export const SHEET_ANIMATION = {
  /** ds nav cadence (tokens.motion.durationNav). */
  durationMs: motion.durationNav,
  /** Reduced-motion fast path — near-instant, still not a teleport. */
  reducedDurationMs: 90,
  /** The ds ease (tokens.dsEase as a reanimated bezier). */
  easing: Easing.bezier(...dsEase),
} as const;

export interface AppSheetProps {
  /** Controlled: true → present, false → dismiss. */
  open: boolean;
  onClose: () => void;
  /** Announced (accessibilityLabel) and rendered as the sheet header. */
  title?: string;
  /** Preset fraction of the window, or raw bottom-sheet snap points. */
  snap?: SheetSnap | (string | number)[];
  /**
   * Content-sized sheet capped at `snap` (enableDynamicSizing +
   * maxDynamicContentSize). Default true — the ds default is "as tall as
   * the content, never taller than the cap". Pass false for a fixed-height
   * sheet (e.g. a scrollable filter body).
   */
  dynamic?: boolean;
  /** BottomSheetScrollView body — coordinated scroll-to-expand. */
  scrollable?: boolean;
  /** Footer pinned under the body (the sheet's footerComponent when scrollable). */
  footer?: ReactNode;
  /** Show the drag handle (default true). */
  showHandle?: boolean;
  /** Backdrop tap dismisses (default true). */
  closeOnBackdrop?: boolean;
  /** Show the «إغلاق» header button (default true). */
  closable?: boolean;
  /** Overrides the default (240ms / reduced 90ms) animation duration. */
  durationMs?: number;
  children: ReactNode;
}

export function AppSheet({
  open,
  onClose,
  title,
  snap = "md",
  dynamic = true,
  scrollable = false,
  footer,
  showHandle = true,
  closeOnBackdrop = true,
  closable = true,
  durationMs,
  children,
}: AppSheetProps) {
  const {
    BottomSheetModal,
    BottomSheetScrollView,
    BottomSheetView,
  } = bs();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const { height: windowHeight } = useWindowDimensions();
  const sheetRef = useRef<SheetModalHandle>(null);
  // The last `open` we acted on — keeps present/dismiss idempotent.
  const wasOpen = useRef(false);
  // r424-b — the last settled snap index, so the velocity-snap settle
  // ticks exactly once per landing (index −1 = closed: no tick).
  const lastSnapIndex = useRef(-1);
  const handleSnapChange = (index: number) => {
    if (index < 0 || index === lastSnapIndex.current) return;
    lastSnapIndex.current = index;
    haptics.selection();
  };

  const fraction = typeof snap === "string" ? SNAP_FRACTIONS[snap] : null;
  const snapPoints = dynamic
    ? undefined
    : Array.isArray(snap)
      ? snap
      : [`${Math.round((fraction ?? SNAP_FRACTIONS.md) * 100)}%`];

  /* Tunable motion. LIFE: present/dismiss ride REAL spring physics (the
   * contract's snappy — sheets/menus) so the settle carries the drag's
   * velocity and never dies mid-air; reduced motion keeps the honest
   * near-instant timing; an explicit durationMs still wins. */
  const animationConfigs = useMemo(() => {
    if (durationMs) {
      return { duration: durationMs, easing: SHEET_ANIMATION.easing };
    }
    if (reduced) {
      return { duration: SHEET_ANIMATION.reducedDurationMs, easing: SHEET_ANIMATION.easing };
    }
    const s = lifeSprings.snappy;
    return {
      stiffness: s.stiffness,
      damping: s.damping,
      mass: s.mass,
      reduceMotion: ReduceMotion.System,
    };
  }, [durationMs, reduced]);

  // Controlled open ↔ present/dismiss.
  useEffect(() => {
    const ref = sheetRef.current;
    if (!ref) return;
    if (open && !wasOpen.current) {
      ref.present();
      wasOpen.current = true;
    } else if (!open && wasOpen.current) {
      // Cleared first: handleDismiss must see this close as ours.
      wasOpen.current = false;
      ref.dismiss();
    }
  }, [open]);

  // gorhom fires onDismiss after every dismissal. Only one it started itself
  // (pan, backdrop) is news to the caller: after a controlled close wasOpen is
  // already false.
  const handleDismiss = () => {
    if (!wasOpen.current) return;
    wasOpen.current = false;
    onClose();
  };

  // gorhom has no Android Back handling: without this, Back leaves the screen
  // and the sheet stays up. The newest subscriber runs first, so a stacked
  // sheet closes before the one under it.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onCloseRef.current();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  // Sticky footer for the scrollable variant — rides the sheet's own
  // footerComponent slot so it stays pinned above the scrolling body.
  const Footer = useMemo(() => {
    if (!footer) return undefined;
    const F = (_props: BottomSheetFooterProps) => (
      <View
        style={{
          backgroundColor: p.surface,
          borderTopLeftRadius: radius["2xl"], // r369: the 28px sheet corner
          borderTopRightRadius: radius["2xl"],
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: p.rule,
          paddingTop: sp[12],
          paddingHorizontal: sp[20],
          paddingBottom: Math.max(sp[12], insets.bottom),
        }}
      >
        {footer}
      </View>
    );
    return F;
  }, [footer, p.surface, p.rule, insets.bottom]);

  const header = title || closable ? (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: sp[8],
        paddingTop: sp[4],
        paddingBottom: sp[12],
      }}
    >
      <View style={{ flex: 1 }}>
        {title ? (
          <T variant="h4" weight="bold" accessibilityRole="header">
            {title}
          </T>
        ) : null}
      </View>
      {closable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="إغلاق"
          onPress={onClose}
          hitSlop={6}
          style={{ width: touchFloor, height: touchFloor, alignItems: "center", justifyContent: "center" }}
        >
          <X size={20} color={p.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  ) : null;

  /* R341 lead: the sheet binds to the ROOT providers — app/_layout.tsx's
   * GestureHandlerRootView + RootSheetModalProvider (both mounted since
   * R334 3-a). The per-sheet local host this component used to mount
   * (its own GestureHandlerRootView + BottomSheetModalProvider, an
   * absolute-fill overlay) is RETIRED: emulator forensics (android-smoke
   * run 43455712122) proved that hoisting that host out of the scroll
   * content to the screen level — the r341 t01 first cut — killed the
   * sibling ScrollView's gestures on Android (swipes from center never
   * scrolled), and inside the scroll content it had been the reason the
   * modal never presented (the portal hosted in scroll-content
   * coordinates). ONE provider at the root fixes both: the portal hosts
   * in root coordinates (absolute-fill, above the navigator) and the
   * screen level stays clean of overlay views. */
  return (
    <BottomSheetModal
      ref={sheetRef}
      onDismiss={handleDismiss}
      accessibilityLabel={title}
      snapPoints={snapPoints}
      enableDynamicSizing={dynamic}
      maxDynamicContentSize={
        dynamic && fraction ? Math.round(windowHeight * fraction) : undefined
      }
      bottomInset={insets.bottom}
      topInset={insets.top}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      enableBlurKeyboardOnGesture
      android_keyboardInputMode="adjustResize"
      enablePanDownToClose
      /* r424-b: explicit rubber band — over-drag past the top snap
         stretches at SHEET_OVERDRAG_RESISTANCE instead of the engine's
         hard 2.5 stop; fling velocity snaps (engine) + settle tick. */
      enableOverDrag
      overDragResistanceFactor={SHEET_OVERDRAG_RESISTANCE}
      onChange={handleSnapChange}
      animationConfigs={animationConfigs}
      handleComponent={showHandle ? undefined : null}
      handleIndicatorStyle={{ backgroundColor: p.rule, width: 36, height: 4, borderRadius: 2 }}
      handleStyle={{ paddingTop: sp[8], paddingBottom: sp[4] }}
      backgroundStyle={{
        backgroundColor: p.surface,
        borderTopLeftRadius: radius["2xl"], // r369: the 28px sheet corner
        borderTopRightRadius: radius["2xl"],
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: p.rule,
      }}
      backdropComponent={closeOnBackdrop ? SheetBackdrop : undefined}
      footerComponent={scrollable ? Footer : undefined}
    >
          {scrollable ? (
            <BottomSheetScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                { paddingHorizontal: sp[20], paddingBottom: sp[20] },
                /* r396 — on a tablet a sheet's prose keeps the app's reading
                   measure instead of running the full 1024dp panel. */
                contentColumn,
              ]}
            >
              {header}
              {children}
            </BottomSheetScrollView>
          ) : (
            <BottomSheetView style={[{ paddingHorizontal: sp[20], paddingBottom: sp[20] }, contentColumn]}>
              {header}
              {children}
              {footer ? (
                <View
                  style={{
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: p.rule,
                    marginTop: sp[12],
                    paddingTop: sp[12],
                  }}
                >
                  {footer}
                </View>
              ) : null}
            </BottomSheetView>
          )}
    </BottomSheetModal>
  );
}

/** Themed backdrop — ink scrim, tap to close (ds hairline world: no blur). */
function SheetBackdrop(props: ComponentProps<BottomSheetBackdropComp>) {
  const { BottomSheetBackdrop } = bs();
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      pressBehavior="close"
      opacity={0.45}
    />
  );
}

/**
 * SheetTextInput — the keyboard-aware input for sheet bodies. Wraps
 * BottomSheetTextInput (a GestureHandler TextInput) so `keyboardBehavior`
 * tracks the focused field instead of covering it; ds hairline styling,
 * Arabic-first (RTL) text alignment. Use INSIDE AppSheet instead of a bare
 * TextInput — plain TextInputs ignore the sheet's keyboard tracking.
 */
export function SheetTextInput(props: ComponentProps<BottomSheetTextInputComp>) {
  const p = usePalette();
  const { BottomSheetTextInput } = bs();
  return (
    <BottomSheetTextInput
      placeholderTextColor={p.textFaint}
      {...props}
      style={[
        {
          backgroundColor: p.surface,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.rule,
          borderRadius: radius.control,
          paddingHorizontal: sp[12],
          minHeight: 48,
          color: p.text,
          fontSize: type.bodyLg,
          textAlign: "right",
        },
        props.style,
      ]}
    />
  );
}

/* ── Presets ─────────────────────────────────────────────────────────── */

export interface ConfirmSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  /** Holds the confirm button while the action runs. */
  loading?: boolean;
}

/** ConfirmSheet — action confirmation as a sheet («تأكيد» / «إلغاء»). */
export function ConfirmSheet({
  open,
  onClose,
  title,
  message,
  confirmLabel = "تأكيد",
  cancelLabel = "إلغاء",
  destructive = false,
  onConfirm,
  loading = false,
}: ConfirmSheetProps) {
  return (
    <AppSheet open={open} onClose={onClose} title={title} snap="sm" dynamic>
      {message ? (
        <T variant="body" color="secondary" style={{ paddingBottom: sp[16] }}>
          {message}
        </T>
      ) : null}
      <View style={{ flexDirection: "row", gap: sp[8] }}>
        <View style={{ flex: 1 }}>
          <Button label={cancelLabel} kind="ghost" onPress={onClose} small />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={confirmLabel}
            kind={destructive ? "danger" : "primary"}
            onPress={onConfirm}
            loading={loading}
            small
          />
        </View>
      </View>
    </AppSheet>
  );
}

export interface SheetAction {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  destructive?: boolean;
}

export interface ActionSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  actions: SheetAction[];
  cancelLabel?: string;
}

/** ActionSheet — icon+label rows over hairlines, «إلغاء» underneath.
 *  LIFE: the rows cascade in with the capped contract stagger and reflow
 *  with a spring when the action set changes; a pick answers with the
 *  quiet selection tick. */
export function ActionSheet({
  open,
  onClose,
  title,
  actions,
  cancelLabel = "إلغاء",
}: ActionSheetProps) {
  const p = usePalette();
  const childEntering = useStaggerEntrance({ base: 60, count: actions.length });
  return (
    <AppSheet open={open} onClose={onClose} title={title} snap="md" dynamic>
      <View style={{ borderRadius: terminalNativeRadius.card, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: p.border }}>
        {actions.map((a, i) => (
          <Animated.View key={a.label} entering={childEntering(i)} layout={dsLayout()}>
            {i > 0 ? <Hairline /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={a.label}
              onPress={() => {
                haptics.selection();
                onClose();
                a.onPress();
              }}
              style={({ pressed }) => ({
                minHeight: touchFloor,
                justifyContent: "center",
                backgroundColor: pressed ? p.surfaceHover : "transparent",
                paddingHorizontal: sp[12],
              })}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: sp[12],
                  paddingVertical: sp[10],
                }}
              >
                {a.icon}
                <T variant="body" weight="medium" color={a.destructive ? "danger" : "text"}>
                  {a.label}
                </T>
              </View>
            </Pressable>
          </Animated.View>
        ))}
      </View>
      <View style={{ paddingTop: sp[12] }}>
        <Button label={cancelLabel} kind="ghost" onPress={onClose} />
      </View>
    </AppSheet>
  );
}

export interface FilterSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Scrollable filter body (checkboxes, segmented controls, …). */
  children: ReactNode;
  onApply: () => void;
  onReset: () => void;
  applyLabel?: string;
  resetLabel?: string;
  applyDisabled?: boolean;
}

/** FilterSheet — scrollable body + sticky «تطبيق» / «إعادة تعيين» footer. */
export function FilterSheet({
  open,
  onClose,
  title = "تصفية",
  children,
  onApply,
  onReset,
  applyLabel = "تطبيق",
  resetLabel = "إعادة تعيين",
  applyDisabled = false,
}: FilterSheetProps) {
  return (
    <AppSheet
      open={open}
      onClose={onClose}
      title={title}
      snap="lg"
      dynamic={false}
      scrollable
      footer={
        <View style={{ flexDirection: "row", gap: sp[8] }}>
          <View style={{ flex: 1 }}>
            <Button label={resetLabel} kind="ghost" onPress={onReset} small />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={applyLabel} kind="primary" onPress={onApply} disabled={applyDisabled} small />
          </View>
        </View>
      }
    >
      {children}
    </AppSheet>
  );
}

export interface PickerOption {
  id: string;
  label: string;
  sub?: string | null;
}

export interface PickerSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  options: PickerOption[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
  loading?: boolean;
  emptyLabel?: string;
}

/** PickerSheet — single-select rows with a check mark (RTL: العلامة تنتهي الصف).
 *  LIFE: rows cascade with the capped stagger, reflow on data change, and a
 *  pick answers with the selection tick. */
export function PickerSheet({
  open,
  onClose,
  title,
  options,
  selectedId,
  onSelect,
  loading = false,
  emptyLabel = "لا توجد خيارات",
}: PickerSheetProps) {
  const p = usePalette();
  const childEntering = useStaggerEntrance({ base: 60, count: options.length });
  return (
    <AppSheet open={open} onClose={onClose} title={title} snap="md" dynamic>
      {loading ? (
        <T variant="body" color="muted">
          جارٍ التحميل…
        </T>
      ) : options.length === 0 ? (
        <T variant="body" color="muted">
          {emptyLabel}
        </T>
      ) : (
        <View style={{ borderRadius: terminalNativeRadius.card, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: p.border }}>
          {options.map((o, i) => {
            const selected = o.id === selectedId;
            return (
              <Animated.View key={o.id} entering={childEntering(i)} layout={dsLayout()}>
                {i > 0 ? <Hairline /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={o.label}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    haptics.selection();
                    onSelect(o.id);
                    onClose();
                  }}
                  style={({ pressed }) => ({
                    minHeight: touchFloor,
                    justifyContent: "center",
                    backgroundColor: pressed ? p.surfaceHover : "transparent",
                    paddingHorizontal: sp[12],
                  })}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: sp[12],
                      paddingVertical: sp[10],
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <T variant="body" weight={selected ? "bold" : "medium"}>
                        {o.label}
                      </T>
                      {o.sub ? (
                        <T variant="sm" color="muted">
                          {o.sub}
                        </T>
                      ) : null}
                    </View>
                    {selected ? <Check size={20} color={p.accentInk} /> : null}
                  </View>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      )}
    </AppSheet>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
});
