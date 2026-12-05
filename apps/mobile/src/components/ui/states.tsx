import { type ReactNode } from "react";
import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import WifiOff from "lucide-react-native/icons/wifi-off";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import { PlanBuilding, PlanExamHall, PlanLectureHall, PlanLibrary } from "@/brand/plan";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp } from "@/design/tokens";
import { T } from "./text";
import { Button } from "./pressables";
import { Boot, InlineBusy, usePulseStyle } from "./boot";
import { useReduceMotion } from "@/hooks/useReduceMotion";

/** Skeleton — drafting pulse block (paper rhythm, reduced-motion safe). */
export function Skeleton({ w = "100%", h = 16, style }: { w?: number | string; h?: number; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  const reduced = useReduceMotion();
  const pulse = usePulseStyle(reduced);
  /* r396 — a skeleton is decoration, not content: it must never be read
   * out as a stack of empty boxes by VoiceOver/TalkBack. The parent's
   * busy state (LoadingState's progressbar, or the screen's own label)
   * is the announcement; the placeholder blocks stay out of the tree. */
  const hidden = {
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants" as const,
  };
  if (reduced) {
    return (
      <View
        {...hidden}
        style={[{ width: w, height: h, backgroundColor: p.border, opacity: 0.7 }, style]}
      />
    );
  }
  return (
    <Animated.View
      {...hidden}
      style={[
        {
          width: w,
          height: h,
          backgroundColor: p.border,
        },
        pulse,
        style,
      ]}
    />
  );
}

/** SkeletonList — page-shaped placeholder. */
export function SkeletonList({ rows = 5, rowHeight = 64 }: { rows?: number; rowHeight?: number }) {
  const p = usePalette();
  return (
    <View style={{ gap: sp[12], paddingTop: sp[8] }}>
      {Array.from({ length: rows }).map((_, i) => (
        <View
          key={i}
          style={{
            height: rowHeight,
            borderWidth: StyleSheet.hairlineWidth,
            // p.border — the frame must survive the dark theme (an 8%-black
            // literal was invisible on the dark paper; the pulse fill two
            // lines above was always palette-driven).
            borderColor: p.border,
            padding: sp[12],
            gap: sp[8],
            justifyContent: "center",
          }}
        >
          <Skeleton w="55%" h={14} />
          <Skeleton w="30%" h={11} />
        </View>
      ))}
    </View>
  );
}

/**
 * LoadingScreen — R327 B2: the ONE boot state (mark at splash position,
 * converging squares, honest 6s «الخادم يستيقظ…» slow label). Every
 * transient full-screen wait routes here — no generic spinner survives.
 */
export function LoadingScreen({ label = "جارٍ التحميل…", onRetry }: { label?: string; onRetry?: () => void }) {
  return <Boot label={label} onRetry={onRetry} />;
}

/**
 * LoadingState — R334 B8: the COMPACT loading seat for in-page waits
 * (a section refreshing under an already-rendered screen). One hairline
 * row: three stepping squares + an honest Arabic label. Full-screen waits
 * keep routing to LoadingScreen; this never replaces it.
 */
export function LoadingState({ label = "جارٍ التحميل…" }: { label?: string }) {
  const p = usePalette();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: sp[12],
        paddingVertical: sp[24],
        minHeight: 56,
      }}
    >
      <InlineBusy size={10} color={p.textSecondary} />
      <T variant="sm" color="muted">
        {label}
      </T>
    </View>
  );
}

/* ── R334 B8: blueprint-room empty states ─────────────────────────────── */

/** The four signature rooms an empty screen can stage itself as. */
export type EmptyRoom = "exam-hall" | "library" | "lecture-hall" | "building";

/**
 * A11-02 (002-app-world-class) — the room inference law: an EmptyState
 * WITHOUT an explicit `room` / `art` / `icon` still stages a room, read
 * from its own copy — exam words → exam-hall, file words → library,
 * lecture words → lecture-hall, everything else → building (the general
 * «لا يوجد محتوى» room). Coverage by construction: every empty screen
 * gets ORIGINAL plan art (never a mascot — none exists in this codebase,
 * and the law net keeps it that way), zero per-site churn.
 */
export function inferEmptyRoom(title?: string, message?: string): EmptyRoom {
  const hay = `${title ?? ""} ${message ?? ""}`;
  if (/امتحان|اختبار|إشراف/.test(hay)) return "exam-hall";
  if (/ملف|مكتبة|مستند|بحث|موارد/.test(hay)) return "library";
  if (/محاضرة|درس|مقرر|فصل دراسي/.test(hay)) return "lecture-hall";
  return "building";
}

interface RoomSheet {
  Art: (props: { width?: number | string; accessibilityLabel?: string }) => ReactNode;
  title: string;
  message: string;
  a11y: string;
}

/**
 * Room → sheet + copy. The plan sheets render with NO progress/autoplay
 * (fully drawn, static — verified against usePlanDraw: «neither → fully
 * drawn, static»), so empty states cost zero animation and honour
 * reduced-motion by construction.
 */
const ROOMS: Record<EmptyRoom, RoomSheet> = {
  "exam-hall": {
    Art: PlanExamHall,
    title: "لا توجد امتحانات بعد",
    message: "عند نشر الامتحانات ستظهر هنا.",
    a11y: "مخطط قاعة اختبار فارغة",
  },
  library: {
    Art: PlanLibrary,
    title: "لا توجد ملفات",
    message: "الملفات المشتركة معك ستظهر هنا.",
    a11y: "مخطط مكتبة فارغة",
  },
  "lecture-hall": {
    Art: PlanLectureHall,
    title: "لا توجد محاضرات",
    message: "ستظهر المحاضرات هنا بمجرد إضافتها.",
    a11y: "مخطط قاعة محاضرات فارغة",
  },
  building: {
    Art: PlanBuilding,
    title: "لا يوجد محتوى",
    message: "سيظهر المحتوى هنا بمجرد إضافته.",
    a11y: "مخطط مبنى فارغ",
  },
};

/** EmptyState — honest emptiness with an optional action.
 *
 * R334 B8: `room` stages the state as one of the four blueprint rooms
 * (exam hall «لا توجد امتحانات بعد», library «لا توجد ملفات», lecture
 * hall «لا توجد محاضرات», building «لا يوجد محتوى») — the R330 plan art
 * drawn statically above the copy, with room-default title/message that
 * explicit props override. Pre-R334 call sites (title + message + icon)
 * render exactly as before.
 */
export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  icon,
  art,
  room,
  fill,
}: {
  /** Optional when `room` carries its default; overrides the room copy. */
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
  /**
   * R330: optional illustration slot (e.g. a brand/plan sheet) — seats
   * above the title; screens that want signature art pass it here.
   */
  art?: ReactNode;
  /** R334 B8: stage the state inside one of the four blueprint rooms. */
  room?: EmptyRoom;
  /**
   * T-50 (review-2 P1-4 / review-3 P0-2): grow + optically center in the
   * leftover viewport — the sparse-state fix for the 40–70% dead band
   * below top-stuck empties. Opt-in so inline section empties (small
   * variants inside populated screens) keep their scroll-flow seat.
   */
  fill?: boolean;
}) {
  const p = usePalette();
  /* A11-02 coverage-by-construction: an explicit room wins; an explicit
   * icon frame means the site staged its own seat (no room art);
   * everything else reads the room from its own copy. */
  const sheet = room
    ? ROOMS[room]
    : !icon && !art
      ? ROOMS[inferEmptyRoom(title, message)]
      : undefined;
  const resolvedTitle = title ?? sheet?.title ?? "لا يوجد محتوى بعد";
  /* r351 N4: an EXPLICIT empty message (message="") suppresses the room
   * default — the one-line law (title + action) needs a way to opt out
   * of the room's «ستظهر هنا…» filler without dropping the room art. */
  const resolvedMessage = message !== undefined ? message : sheet?.message;
  const resolvedArt = art ?? (sheet ? <sheet.Art width={216} accessibilityLabel={sheet.a11y} /> : null);
  return (
    <View
      style={[
        { alignItems: "center", paddingVertical: sp[40], gap: sp[8], paddingHorizontal: sp[24] },
        fill ? { flexGrow: 1, justifyContent: "center" } : null,
      ]}
    >
      {resolvedArt}
      {/* B4 re-review (R2+R3, three panels): the icon frame rendered even
          with NO icon — a blank 56×56 bordered square that every reviewer
          read as «a broken/unloaded component». The frame exists to seat
          an icon; no icon, no frame — the title + message carry the empty
          state cleanly. */}
      {icon ? (
        <View
          style={{
            width: 56,
            height: 56,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.rule,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </View>
      ) : null}
      <T variant="h4" weight="bold" align="center">
        {resolvedTitle}
      </T>
      {resolvedMessage ? (
        <T variant="body" color="muted" align="center">
          {resolvedMessage}
        </T>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: sp[8], minWidth: 200 }}>
          <Button label={actionLabel} kind="ghost" onPress={onAction} small />
        </View>
      ) : null}
    </View>
  );
}

/**
 * A11-03 (002-app-world-class) — the error-state scene: a NEUTRAL system
 * drawing (a hairline service bus with three stages, the middle one
 * interrupted) — no mascot, no face, nothing that personifies a
 * failure; the honesty law keeps an error honest (a system state, not a
 * character). Theme-aware ink (rule/accent), zero animation (a failure
 * never performs), and it rides the same hairline world as the plan
 * rooms.
 */
function ErrorScene() {
  const p = usePalette();
  const W = 216;
  const H = 84;
  const ink = p.rule;
  const accent = p.accent;
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} accessibilityLabel="مشهد نظام متقطع — محايد">
      <Rect x={1} y={1} width={W - 2} height={H - 2} fill="none" stroke={ink} strokeWidth={1} />
      {/* the bus — three stage boxes on one line */}
      <Line x1={16} y1={H / 2} x2={W - 16} y2={H / 2} stroke={ink} strokeWidth={1} />
      <Rect x={28} y={H / 2 - 14} width={44} height={28} fill="none" stroke={ink} strokeWidth={1} />
      <Rect x={W - 72} y={H / 2 - 14} width={44} height={28} fill="none" stroke={ink} strokeWidth={1} />
      {/* the interrupted middle stage — the accent gap reads the break */}
      <Rect x={W / 2 - 22} y={H / 2 - 14} width={44} height={28} fill="none" stroke={accent} strokeWidth={1} strokeDasharray="4 3" />
      <Line x1={72} y1={H / 2} x2={W / 2 - 22} y2={H / 2} stroke={ink} strokeWidth={1} strokeDasharray="3 4" />
      <Line x1={W / 2 + 22} y1={H / 2} x2={W - 72} y2={H / 2} stroke={ink} strokeWidth={1} strokeDasharray="3 4" />
      <Circle cx={W / 2} cy={H / 2 - 22} r={3} fill={accent} />
    </Svg>
  );
}

/** ErrorState — normalized failures with a retry affordance.
 *
 * R334 B8: optional `onReport` adds «إبلاغ عن مشكلة» (a second ghost
 * action under the retry). Pre-R334 call sites render exactly as before.
 */
export function ErrorState({
  message,
  onRetry,
  onReport,
  compact,
}: {
  message?: string;
  onRetry?: () => void;
  /** R334 B8: optional «إبلاغ عن مشكلة» action (client-errors intake). */
  onReport?: () => void;
  compact?: boolean;
}) {
  const p = usePalette();
  return (
    <View
      /* r396 — a failure is announced, not merely painted: role=alert +
       * a polite live region makes the screen reader speak the error the
       * moment it replaces the skeleton, instead of leaving a silent swap
       * (the WCAG 4.1.3 status-messages rung). */
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        {
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.rule,
          backgroundColor: p.surface,
          padding: sp[16],
          gap: sp[8],
          alignItems: compact ? "flex-start" : "center",
        },
        !compact && { paddingVertical: sp[32] },
      ]}
    >
      {/* A11-03 — the neutral system scene seats above the copy on the
          full-size variant (compact failures keep the terse frame). */}
      {!compact ? <ErrorScene /> : null}
      <T variant="h4" weight="bold" color="danger" align={compact ? "right" : "center"}>
        تعذّر تحميل البيانات
      </T>
      <T variant="body" color="muted" align={compact ? "right" : "center"}>
        {message ?? "حدث خطأ أثناء الاتصال بالخادم."}
      </T>
      {onRetry || onReport ? (
        <View
          style={{
            alignSelf: compact ? "flex-start" : "center",
            marginTop: sp[4],
            flexDirection: "row",
            gap: sp[8],
            flexWrap: "wrap",
          }}
        >
          {onRetry ? <Button label="إعادة المحاولة" kind="ghost" onPress={onRetry} small /> : null}
          {onReport ? <Button label="إبلاغ عن مشكلة" kind="ghost" onPress={onReport} small /> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * OfflineState — R334 B8: the honest «this screen has nothing offline»
 * seat, for when the query cache holds NOTHING to show (no stale data,
 * no placeholder). Screens with cached data keep showing it (persistence
 * layer); this is the empty-handed branch.
 */
export function OfflineState({
  title = "أنت غير متصل بالإنترنت",
  message = "لا توجد نسخة محفوظة من هذه الصفحة — سيتم تحميلها عند عودة الاتصال.",
  onRetry,
}: {
  title?: string;
  message?: string;
  /** Optional «إعادة المحاولة» — screens refetch after reconnect. */
  onRetry?: () => void;
}) {
  const warn = useStatusTones().yellow;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={title}
      style={{
        alignItems: "center",
        paddingVertical: sp[40],
        gap: sp[8],
        paddingHorizontal: sp[24],
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: warn.ink,
          backgroundColor: warn.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <WifiOff size={22} color={warn.deep} />
      </View>
      <T variant="h4" weight="bold" align="center">
        {title}
      </T>
      <T variant="body" color="muted" align="center">
        {message}
      </T>
      {onRetry ? (
        <View style={{ marginTop: sp[8], minWidth: 200 }}>
          <Button label="إعادة المحاولة" kind="ghost" onPress={onRetry} small />
        </View>
      ) : null}
    </View>
  );
}

/** Offline banner — real connectivity state via NetInfo. */
export function OfflineBanner({ visible }: { visible: boolean }) {
  const warn = useStatusTones().yellow;
  if (!visible) return null;
  return (
    <View
      /* r396 — connectivity is a status message: it announces itself when
       * it appears (polite, never assertive — it must not interrupt a
       * form field the reader is typing into). */
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel="لا يوجد اتصال بالإنترنت"
      style={{
        backgroundColor: warn.bg,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: warn.ink,
        paddingVertical: 6,
        paddingHorizontal: sp[16],
        flexDirection: "row",
        alignItems: "center",
        gap: sp[8],
      }}
    >
      <WifiOff size={16} color={warn.deep} />
      <T variant="sm" style={{ color: warn.deep }}>
        لا يوجد اتصال — تُعرض بيانات محفوظة قد تكون قديمة، ولن تُرسَل أي عمليات كتابة.
      </T>
    </View>
  );
}

/** Pull-to-refresh wrapper for scroll pages. */
export function Refreshable({
  refreshing,
  onRefresh,
  children,
}: {
  refreshing: boolean;
  onRefresh: () => void;
  children: ReactNode;
}) {
  const p = usePalette();
  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={p.accent} colors={[p.accent]} />
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}
