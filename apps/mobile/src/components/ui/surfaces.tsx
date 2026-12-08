import { Children, useEffect, type ReactNode } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
// The controller's KeyboardAvoidingView (per-pixel UI-thread tracking — the
// KeyboardProvider mounted at the app root drives it). The legacy Modal Sheet
// family seats text inputs too; without it the keyboard covers the lower
// fields/footer of short (non-scrolling) forms on iOS.
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { life as lifeContract, springConfig as lifeSpring } from "@/brand/life";
import { usePalette, useTheme, useStatusTones } from "@/design/theme";
import { radius, sp, type StatusToneName } from "@/design/tokens";
import { durations, easings, pressFeedback, springs, useReduceMotion } from "@/motion";
import { T } from "./text";
import { Button } from "./pressables";

/**
 * LIFE — the card press dip (ds recipe): scale 0.98 + fade 0.92 settles in
 * with the press beat and springs back on release, UI thread, reduced-motion
 * no-op. Cards/rows share ONE physical answer across the app.
 */
function usePressDip(disabled: boolean) {
  const reduced = useReduceMotion();
  const t = useSharedValue(0);
  const animates = !disabled && !reduced;
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - pressFeedback.scale) * t.value }],
    opacity: 1 - (1 - pressFeedback.opacity) * t.value,
  }));
  const onPressIn = () => {
    if (animates) t.value = withTiming(1, { duration: durations.press, easing: easings.outCubic });
  };
  const onPressOut = () => {
    if (animates) t.value = withSpring(0, springs.snappy);
  };
  return { style, onPressIn, onPressOut };
}

/** Hairline divider — the ds separator. */
export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: p.border }, style]} />;
}

/**
 * HairlineRows — R330 signature surface: ONE hairline-bordered
 * container whose direct children are separated by shared hairline
 * dividers — a drafted table, not a stack of boxed cards. Rows carry
 * no borders, shadows, or radius of their own; the container is the
 * single drawing. Pass plain <View> rows (fragments/arrays flatten).
 */
export function HairlineRows({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  const rows = Children.toArray(children).filter((child) => child !== null && child !== undefined);
  return (
    <View style={[{ borderWidth: StyleSheet.hairlineWidth, borderColor: p.border }, style]}>
      {rows.map((row, i) => (
        <View key={i}>
          {i > 0 ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: p.border }} /> : null}
          {row}
        </View>
      ))}
    </View>
  );
}

/** Card — the world contract's card: warm surface, hairline frame,
 * radius lg (22dp), the licensed world shadow-1 tier. LIFE: a pressable
 * card answers with the ds press dip (scale + fade, spring release). */
export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const p = usePalette();
  const { name } = useTheme();
  const dip = usePressDip(false);
  const box: StyleProp<ViewStyle> = [
    {
      backgroundColor: p.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: p.border,
      borderRadius: radius.lg,
      borderCurve: "continuous", // expo-native-ui: Apple-squircle corners (inert off iOS)
      padding: sp[16],
      // The world elevation tier 1 (worldShadows): the ink-tinted soft
      // drop, deeper on night — the single licensed shadow family.
      shadowColor: name === "light" ? "#1E1A3C" : "#000000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: name === "light" ? 0.16 : 0.55,
      shadowRadius: 18,
      elevation: name === "light" ? 3 : 5,
    },
    style,
  ];
  if (!onPress) return <View style={box}>{children}</View>;
  /* A reanimated component cannot take a function style — the frame keeps
   * the pressed render-prop for the colour swap while the dip lives on the
   * inner Animated.View (the same split the tactile Button uses). */
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={dip.onPressIn}
      onPressOut={dip.onPressOut}
    >
      {({ pressed }: { pressed: boolean }) => (
        <Animated.View style={[box, dip.style, { backgroundColor: pressed ? p.surfaceHover : p.surface }]}>
          {children}
        </Animated.View>
      )}
    </Pressable>
  );
}

/** Badge — status chip on a tone (bg/ink pair). */
export function Badge({
  label,
  tone = "grey",
  mono,
  style,
}: {
  label: string;
  tone?: StatusToneName;
  mono?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const tones = useStatusTones();
  const { name } = useTheme();
  const t = tones[tone];
  // The semantic contract (design/semantic.ts statusSeat): chip TEXT rides
  // the AA rung — light = the family `deep`, dark = the luminous `ink`.
  // (The saturated `ink` rung is for borders/icons/fills, not 12px text:
  // light-mode rose-on-tint was 2.8:1, mint 3.25:1 — sub-AA.)
  const textInk = name === "light" ? t.deep : t.ink;
  return (
    <View
      style={[
        {
          backgroundColor: t.bg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: t.ink,
          borderRadius: radius.full, // world law: chips are pills
          paddingHorizontal: sp[8],
          paddingVertical: sp[4],
          alignSelf: "flex-start",
        },
        style,
      ]}
    >
      <T variant={mono ? "monoSm" : "sm"} weight="bold" style={{ color: textInk }}>
        {label}
      </T>
    </View>
  );
}

/** «محاكاة» honesty tag — contractual disclosure for simulated features. */
export function SimulatedBadge({ note }: { note?: string }) {
  return (
    <Badge label={note ? `محاكاة · ${note}` : "محاكاة"} tone="yellow" />
  );
}

/** Bottom Sheet — native modal surface with hairline frame. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      {/* The controller's KAV (root KeyboardProvider drives it): on iOS the
          keyboard no longer covers the lower fields/footer of short forms —
          the ScrollView can't save them when the content fits the sheet. */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="إغلاق" />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: p.surface,
              borderColor: p.rule,
              borderTopWidth: StyleSheet.hairlineWidth,
              // Home-indicator zone: the footer button stays clear of it.
              paddingBottom: Math.max(sp[8], insets.bottom),
            },
          ]}
        >
          <View style={[styles.grab, { backgroundColor: p.rule }]} />
          <T variant="h4" weight="bold" style={{ paddingBottom: sp[12] }}>
            {title}
          </T>
          <ScrollView contentContainerStyle={{ paddingBottom: sp[16] }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? (
            <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.border, paddingTop: sp[12] }}>
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Confirm dialog for destructive actions. LIFE: the panel ARRIVES — it
 *  scales 0.96 → 1 on the contract's snappy spring (from its own centre,
 *  nothing teleports); the backdrop keeps the plain fade. Reduced motion:
 *  the panel appears at rest, colour still says "you must decide". */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "تأكيد",
  onConfirm,
  onCancel,
  danger,
  loading,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
  loading?: boolean;
}) {
  const p = usePalette();
  const reduced = useReduceMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!open) return;
    if (reduced) {
      scale.value = 1;
      return;
    }
    scale.value = lifeContract.scaleFrom;
    scale.value = withSpring(1, lifeSpring("snappy"));
  }, [open, reduced, scale]);
  const arriveStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.dialog, arriveStyle, { backgroundColor: p.surface, borderColor: p.rule }]}>
          <T variant="h4" weight="bold">{title}</T>
          {message ? (
            <T variant="body" color="secondary" style={{ marginTop: sp[8] }}>
              {message}
            </T>
          ) : null}
          <View style={{ flexDirection: "row", gap: sp[8], marginTop: sp[16] }}>
            <View style={{ flex: 1 }}>
              <Button label="إلغاء" kind="ghost" onPress={onCancel} small />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={confirmLabel}
                kind={danger ? "danger" : "primary"}
                onPress={onConfirm}
                loading={loading}
                small
              />
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Bottom-sheet picker for enumerated choices (institutions, faculties…). */
export function OptionSheet({
  open,
  onClose,
  title,
  options,
  onSelect,
  selectedId,
  loading,
  emptyLabel = "لا توجد خيارات",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  options: { id: string; label: string; sub?: string | null }[];
  onSelect: (id: string) => void;
  selectedId?: string | null;
  loading?: boolean;
  emptyLabel?: string;
}) {
  const p = usePalette();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {loading ? (
        <T variant="body" color="muted">جارٍ التحميل…</T>
      ) : options.length === 0 ? (
        <T variant="body" color="muted">{emptyLabel}</T>
      ) : (
        options.map((o) => (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            onPress={() => {
              onSelect(o.id);
              onClose();
            }}
            style={({ pressed }) => ({
              minHeight: 48,
              justifyContent: "center",
              backgroundColor: pressed ? p.surfaceHover : "transparent",
              paddingHorizontal: sp[8],
            })}
          >
            <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.border, paddingVertical: sp[8] }}>
              <T variant="body" weight={o.id === selectedId ? "bold" : "medium"}>
                {o.label}
              </T>
              {o.sub ? (
                <T variant="sm" color="muted">
                  {o.sub}
                </T>
              ) : null}
            </View>
          </Pressable>
        ))
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // AppSheet SheetBackdrop parity — the ds scrim is black at 0.45 in BOTH
  // themes (ui/sheet.tsx renders its backdrop the same way); the retired
  // rgba(40,40,40,…) literal was the one untokenized color in this family.
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    maxHeight: "82%",
    marginTop: "auto",
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: sp[20],
    paddingTop: sp[8],
  },
  grab: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, marginBottom: sp[8] },
  dialog: {
    marginHorizontal: sp[24],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: sp[20],
  },
});
