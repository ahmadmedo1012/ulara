/**
 * R326 M1.1 — root + per-role error boundary.
 *
 * A render crash must never white-screen the app: this boundary shows a
 * branded Arabic fallback with retry and requests diagnostic reporting to /client-errors.
 */
import { Component, useContext, type ErrorInfo, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { initialWindowMetrics, SafeAreaInsetsContext } from "react-native-safe-area-context";
import { usePalette } from "@/design/theme";
import { fonts } from "@/design/fonts";
import { contentColumn } from "@/design/layout";
import { radius, sp, touchFloor, type } from "@/design/tokens";
import { crumb, reportClientError, getTelemetryRoute } from "@/lib/telemetry";

interface Props {
  children: ReactNode;
  /** Logical surface label, e.g. "root", "student", "teacher". */
  scope: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    crumb(`boundary ${this.props.scope}: ${error.message}`);
    void reportClientError({
      kind: "render",
      message: `[${this.props.scope}] ${error.message}`,
      stack: error.stack ?? info.componentStack ?? null,
      route: getTelemetryRoute(),
    });
  }

  private reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return <CrashFallback error={error} onRetry={this.reset} />;
  }
}

function CrashFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const p = usePalette();
  // The root boundary must work even when the SafeAreaProvider itself failed.
  const insets = useContext(SafeAreaInsetsContext) ?? initialWindowMetrics?.insets;

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          contentColumn,
          styles.content,
          {
            paddingTop: sp[24] + (insets?.top ?? 0),
            paddingBottom: sp[24] + (insets?.bottom ?? 0),
            paddingHorizontal: sp[24] + Math.max(insets?.left ?? 0, insets?.right ?? 0),
          },
        ]}
      >
        <Text accessibilityRole="header" aria-live="polite" style={[styles.title, { color: p.text }]}>
          تعذّر عرض هذه الصفحة
        </Text>
        <Text style={[styles.body, { color: p.textSecondary }]}>
          أعد فتح الصفحة. إذا استمرت المشكلة، أغلق التطبيق وافتحه من جديد.
        </Text>
        {__DEV__ && error.message ? (
          <Text style={[styles.stack, { color: p.textMuted }]} selectable>
            {error.message}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="إعادة المحاولة"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: pressed ? p.accentHover : p.accent },
          ]}
        >
          {({ pressed }) => (
            <Text style={[styles.buttonText, { color: pressed ? p.accentHoverFg : p.accentFg }]}>
              إعادة المحاولة
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", gap: sp[12] },
  title: { fontFamily: fonts.bodySemiBold, fontSize: type.h4, writingDirection: "rtl", textAlign: "right" },
  body: { fontFamily: fonts.body, fontSize: type.body, writingDirection: "rtl", textAlign: "right" },
  stack: { fontFamily: fonts.mono, fontSize: type.xs },
  button: {
    alignSelf: "flex-start",
    paddingHorizontal: sp[20],
    paddingVertical: sp[12],
    minWidth: touchFloor,
    minHeight: touchFloor,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontFamily: fonts.bodySemiBold, fontSize: type.body },
});
