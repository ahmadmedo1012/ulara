import { Children, isValidElement, type ReactNode } from "react";
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
  Platform,
} from "react-native";
// R331 A-App-Motion — the controller's KeyboardAvoidingView replaces RN's:
// same behavior prop, but the offset is tracked per-pixel on the UI thread
// (KeyboardProvider at the root drives it) — no layout-thrash frame lag.
import { KeyboardAvoidingView, KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { contentColumn } from "@/design/layout";
import { T, MonoLabel } from "./text";

/** Breathing room kept between a focused field and the keyboard top. */
export const SCREEN_KEYBOARD_OFFSET = sp[24];

export interface ScreenProps {
  children: ReactNode;
  /** Scrollable page body. */
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: "always" | "never" | "handled";
}

/**
 * PageFrame — paper ground, safe areas, optional scroll.
 * The ds drafting sheet: background = paper, no decorative chrome.
 */
export function Screen({ children, scroll = true, padded = true, style, contentContainerStyle }: ScreenProps) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const base: StyleProp<ViewStyle> = [
    { flex: 1, backgroundColor: p.bg },
    { paddingTop: insets.top, paddingBottom: insets.bottom },
    style,
  ];
  // r396 — the shared tablet reading column (inert on phones).
  const inner: StyleProp<ViewStyle> = [{ flexGrow: 1, gap: sp[16] }, contentColumn, contentContainerStyle];
  if (scroll) {
    return (
      <View style={base}>
        {/* A plain ScrollView let the keyboard cover inline fields below the fold
            (settings password, community, attendance…). The aware variant scrolls
            the focused input above the keyboard; it is a drop-in ScrollView. */}
        <KeyboardAwareScrollView
          bottomOffset={SCREEN_KEYBOARD_OFFSET}
          contentContainerStyle={[inner, padded && styles.pad]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </KeyboardAwareScrollView>
      </View>
    );
  }
  return (
    <View style={base}>
      {padded ? (
        <View style={[styles.pad, contentColumn]}>{children}</View>
      ) : (
        children
      )}
    </View>
  );
}

/** Non-scrolling page for forms/centered layouts. */
export function FormScreen({ children, style }: ScreenProps) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={[{ flex: 1, backgroundColor: p.bg }, style]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SafeAreaView style={{ flex: 1, paddingTop: Math.max(0, insets.top - sp[8]) }} edges={["top"]}>
        {children}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: sp[20] },
});

/** PageHeader — drafting title bar with kicker + hairline rule. */
export function PageHeader({
  title,
  kicker,
  mono,
  right,
  compact,
}: {
  title: string;
  kicker?: string;
  mono?: string;
  right?: ReactNode;
  compact?: boolean;
}) {
  const p = usePalette();
  /* Phone web parity: under 600 the sentence is for screen readers only. */
  const phone = useWindowDimensions().width < 600;
  return (
    <View
      style={{
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: p.rule,
        paddingBottom: compact ? sp[4] : sp[8],
        marginBottom: compact ? sp[4] : sp[2],
        justifyContent: "center",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: sp[12] }}>
        <View style={{ flex: 1 }}>
          {/* The hidden sentence rides the label: Android turns a hint into
              tooltip text, which TalkBack may skip. */}
          <T variant="h4" weight="bold" accessibilityLabel={phone && kicker ? `${title}، ${kicker}` : undefined}>{title}</T>
          {kicker && !phone ? <T variant="xs" color="muted">{kicker}</T> : null}
        </View>
        {mono ? <MonoLabel>{mono}</MonoLabel> : null}
        {right}
      </View>
    </View>
  );
}

/** Row actions on an even two-column grid; an odd last one takes the row.
 *  The phone web's `.pf-page-actions` rule. */
export function ActionGrid({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", gap: sp[8] }, style]}>
      {Children.toArray(children).map((child, i) => (
        <View key={isValidElement(child) && child.key != null ? child.key : i} style={{ flexBasis: "40%", flexGrow: 1 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** SectionBar — mono-indexed section title: [01] العنوان. */
export function SectionBar({ index, title, action }: { index: number | string; title: string; action?: ReactNode }) {
  const p = usePalette();
  const { fontScale } = useWindowDimensions();
  /* r383 big text: at ≥150% the one-row [NN] + title + action squeezes the
     title into a word-per-line column between the index and the action.
     Stack instead: the index (+ action at the far end) rides a first line,
     the title takes the FULL width on its own line — the seat grows, the
     glyphs never shrink («الحل ليس التصغير أبدًا»). At fontScale < 1.5 the
     row layout is byte-identical to before. */
  const stacked = fontScale >= 1.5;
  const rule = {
    paddingBottom: sp[6],
    /* rounded cards and lists sit under the rule, not on it */
    marginBottom: sp[8],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: p.border,
  };
  if (stacked) {
    return (
      <View style={[{ gap: 2 }, rule]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
          <MonoLabel>{`[${String(index).padStart(2, "0")}]`}</MonoLabel>
          {action ? <View style={{ marginStart: "auto" }}>{action}</View> : null}
        </View>
        <T variant="h4" weight="bold">
          {title}
        </T>
      </View>
    );
  }
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: sp[8],
        },
        rule,
      ]}
    >
      <MonoLabel>{`[${String(index).padStart(2, "0")}]`}</MonoLabel>
      <T variant="h4" weight="bold" style={{ flex: 1 }}>
        {title}
      </T>
      {action}
    </View>
  );
}
