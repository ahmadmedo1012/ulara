/**
 * Student Learning shared kit — local components/helpers owned by the
 * Student Learning Core agent (dashboard / courses / lecture player /
 * matrix / catalog / schedule / calendar / results / materials /
 * assignments / university / map / profile).
 *
 * Mirrors the web vocabulary exactly (frontend/src/pages/student/*):
 * «سدّ الفجوة», «أكمل من حيث توقفت», «الخطوة التالية», checkpoint marks
 * أ ب ج د هـ و, the WebVTT cue parser (lib/vtt.ts), and the honest
 * submission sheet (SubmitAssignmentModal). Anything generic that already
 * lives in the sibling More module (countAr / SectionNote / letters) is
 * imported, never duplicated.
 */
import { isCancelled } from "@/features/sessions/dated";
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { Glyph } from "@/components/ui/Glyph";
import { useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { API_BASE } from "@/api/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { teacherApi } from "@/api/teacher";
import { humanizeError } from "@/lib/errors";
import type { KnowledgeGap, ResumeCard, Submission } from "@/api/types";
import type { MaterialRow, ResultCourse, StudentDashboard } from "@/api/student";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp, type StatusToneName, terminalNativeRadius } from "@/design/tokens";
import { Screen, SectionBar } from "@/components/ui/screen";
import { T, wrapLineLimit } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { Sheet } from "@/components/ui/surfaces";
import { Field } from "@/components/ui/fields";
import { toast } from "@/components/ui/toast";
import { LedgerRow, ProgressBar, RowList } from "@/components/ui/data";
import { dateTime, dueLabel, latn, pct } from "@/lib/format";
import { StackHeader } from "@/components/shell/AppTopBar";
import { countAr } from "@/features/student/more";

/* ══ Time formatting (web formatMmSs — mm:ss, Western glyphs) ══════ */

/** m:ss media clock (padded minutes, latn digits — web formatMmSs). */
export function mmss(sec: number | null | undefined): string {
  const total = Math.max(0, Math.floor(sec ?? 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(latn(m)).padStart(2, "0")}:${String(latn(s)).padStart(2, "0")}`;
}

/* ══ WebVTT cues (the web player's transcript parser, ported) ════ */

export interface VttCue {
  /** Seconds (float). */
  start: number;
  end: number;
  text: string;
}

function clockToSeconds(raw: string): number | null {
  const m = raw.trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/);
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const s = Number(m[3]);
  const msGroup = m[4] ?? "0";
  const ms = Number(msGroup.padEnd(3, "0"));
  if (Number.isNaN(h) || Number.isNaN(min) || Number.isNaN(s)) return null;
  return h * 3600 + min * 60 + s + ms / 1000;
}

/** Parse a WebVTT (forgivingly SRT) document into cues — lib/vtt.ts parity. */
export function parseVttCues(source: string): VttCue[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const cues: VttCue[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const arrow = line.indexOf("-->");
    if (arrow < 0) {
      i += 1;
      continue;
    }
    const startRaw = line.slice(0, arrow).trim().split(/\s+/).pop() ?? "";
    const rest = line.slice(arrow + 3);
    const endRaw = rest.trim().split(/\s+/)[0] ?? "";
    const start = clockToSeconds(startRaw);
    const end = clockToSeconds(endRaw);
    if (start === null || end === null || end < start) {
      i += 1;
      continue;
    }
    const body: string[] = [];
    i += 1;
    while (i < lines.length && (lines[i] ?? "").trim() !== "") {
      body.push(lines[i] ?? "");
      i += 1;
    }
    const text = body.join("\n").trim();
    if (text) cues.push({ start, end: Math.max(end, start), text });
  }
  return cues;
}

/** Cue timestamp cell: mm:ss under an hour, h:mm:ss beyond (formatCueClock). */
export function cueClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(latn(n)).padStart(2, "0");
  return h > 0 ? `${latn(h)}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

/* ══ Frames ═════════════════════════════════════════════════════════ */

/** Standard scrollable body for tab/pushed screens (paper, padded, gap). */
export function ScrollBody({
  children,
  refreshing,
  onRefresh,
  style,
  padTop,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Space under a header that ends in a divider. */
  padTop?: boolean;
}) {
  const p = usePalette();
  return (
    <ScrollView
      style={style}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={p.accentStrong} colors={[p.accentStrong]} progressBackgroundColor={p.surface} />
        ) : undefined
      }
      contentContainerStyle={{ flexGrow: 1, gap: sp[16], paddingHorizontal: sp[20], paddingTop: padTop ? sp[12] : 0, paddingBottom: sp[24] }}
    >
      {children}
    </ScrollView>
  );
}

/**
 * PushFrame — every pushed screen's shell: safe areas, the drafting back
 * header (content, not native nav bars), then the scrollable sheet body.
 */
export function PushFrame({
  title,
  kicker,
  right,
  refreshing,
  onRefresh,
  children,
}: {
  title: string;
  kicker?: string;
  right?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}) {
  return (
    <Screen scroll={false} padded={false}>
      <StackHeader title={title} kicker={kicker} right={right} />
      <ScrollBody padTop refreshing={refreshing} onRefresh={onRefresh}>
        {children}
      </ScrollBody>
    </Screen>
  );
}

/* ══ Course identity well (thumb-tile grammar, API-tinted) ════════ */

/** Tinted tile: the course's own emoji (API data), else the app's book glyph.
 * No built-in emoji fallback: it drew an empty box where no emoji font loaded. */
export function CourseWell({
  emoji,
  color,
  size = 40,
}: {
  emoji?: string | null;
  color?: string | null;
  size?: number;
}) {
  const p = usePalette();
  const tint = color && /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(color) ? color.slice(0, 7) : null;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tint ? `${tint}24` : p.surfaceHover,
        borderRadius: terminalNativeRadius.control,
        borderWidth: 1,
        borderColor: tint ? `${tint}55` : p.border,
      }}
    >
      {emoji && emoji.trim().length > 0 ? (
        <T variant="bodyLg" weight="bold" style={{ fontSize: size * 0.45 }}>
          {emoji}
        </T>
      ) : (
        <Glyph name="book" size={Math.round(size * 0.55)} color={p.text} />
      )}
    </View>
  );
}

/* ══ Priority gaps (dashboard + matrix share the exact row contract) ══ */

/** Priority gaps — ONE shared-border ledger (R334 R2: the n repeated copper
 * «سدّ الفجوة» chips read as a wall of red buttons and spent the screen's
 * accent budget n times). The row is quiet ink now: concept + course + a
 * hairline mastery bar; the concept with a recommendation is a whole-row
 * link (a11y label keeps the «سدّ الفجوة» verb), without one it stays an
 * honest non-link (or falls back to the matrix on the dashboard).
 */
export function GapList({
  gaps,
  max,
  fallbackToMatrix,
  emptyNote,
}: {
  gaps: KnowledgeGap[];
  max?: number;
  fallbackToMatrix?: boolean;
  emptyNote?: string;
}) {
  /* r383 — at OS text ≥ 150 % the concept name and its course line wrap
   * to two lines instead of ellipsizing (identity information, not
   * decoration): the seat grows, the glyphs never shrink. */
  const { fontScale } = useWindowDimensions();
  const rows = gaps.slice(0, max ?? gaps.length);
  if (rows.length === 0) {
    return (
      <T variant="sm" color="muted">
        {emptyNote ?? "لا فجوات مكتشفة بعد — أجب عن نقاط التفاعل في محاضراتك لترسم خريطة إتقانك."}
      </T>
    );
  }
  return (
    <RowList>
      {rows.map((g, i) => {
        const meta = `${g.courseName} · ${pct(g.level * 100)} الآن`;
        return (
          <LedgerRow
            key={g.conceptId}
            last={i === rows.length - 1}
            accessibilityLabel={
              g.recommendedLectureId
                ? `سدّ الفجوة: ${g.conceptName}`
                : fallbackToMatrix
                  ? `عرض المصفوفة: ${g.conceptName}`
                  : `${g.conceptName} — لا توصية بعد`
            }
            onPress={
              g.recommendedLectureId
                ? () => router.push(`/student/lectures/${g.recommendedLectureId}` as never)
                : fallbackToMatrix
                  ? () => router.push("/student/matrix" as never)
                  : undefined
            }
          >
            <T variant="body" weight="bold" numberOfLines={wrapLineLimit(fontScale, 1)}>
              {g.conceptName}
            </T>
            <T variant="sm" color="muted" numberOfLines={wrapLineLimit(fontScale, 1)}>
              {meta}
            </T>
            <ProgressBar ratio={g.level} label={`مستوى الإتقان ${pct(g.level * 100)}`} />
          </LedgerRow>
        );
      })}
    </RowList>
  );
}

/* ══ Assignment submission sheet (course detail + assignments list) ══ */

export interface SubmitTarget {
  id: string;
  title: string;
  dueAt?: string | null;
  type?: string | null;
  courseName?: string | null;
}

/** Same two URL prefixes accepted by the submission route's wire schema. */
export function isAssignmentAttachmentUrl(url: string): boolean {
  return url.startsWith("https://") || url.startsWith("/api/v1/files/papers/");
}

/** «تسليم الواجب» — text answer + optional file URL, web validation copy. */
export function AssignSubmitSheet({
  open,
  onClose,
  offeringId,
  assignment,
}: {
  open: boolean;
  onClose: () => void;
  offeringId: string;
  assignment: SubmitTarget;
}) {
  const provider = useIsTrainingProvider();
  const qc = useQueryClient();
  const scope = useInstitutionScope();
  const tones = useStatusTones();
  const [textAnswer, setTextAnswer] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [done, setDone] = useState<Submission | null>(null);

  // A fresh sheet per assignment — the caller keys this component by
  // assignment.id, so every target starts from initial state (the old
  // reset-effect was the set-state-in-effect cascading class).

  const submit = useMutation({
    mutationFn: () =>
      teacherApi.submitAssignment(offeringId, assignment.id, {
        textAnswer: textAnswer.trim() || undefined,
        fileUrl: fileUrl.trim() || undefined,
      }),
    onSuccess: (s) => {
      setDone(s);
      qc.invalidateQueries({ queryKey: ["me", "dashboard", scope] });
      qc.invalidateQueries({ queryKey: ["offerings", offeringId] });
    },
    onError: (e) => {
      setValidationError(humanizeError(e));
    },
  });

  const onSubmit = () => {
    if (submit.isPending) return;
    const text = textAnswer.trim();
    const file = fileUrl.trim();
    if (!text && !file) {
      setValidationError("أدخل إجابة نصية أو رابط ملف على الأقل قبل التسليم.");
      return;
    }
    if (file && !isAssignmentAttachmentUrl(file)) {
      setValidationError("رابط الملف يجب أن يبدأ بـ https:// — وإجابتك النصيّة وحدها تكفي للتسليم.");
      return;
    }
    setValidationError(null);
    submit.mutate();
  };

  const late = done?.status === "LATE";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="تسليم الواجب"
      footer={
        <View style={{ flexDirection: "row", gap: sp[8] }}>
          <View style={{ flex: 1 }}>
            <Button label={done ? "إغلاق" : "إلغاء"} kind="ghost" onPress={onClose} small />
          </View>
          {!done ? (
            <View style={{ flex: 1 }}>
              <Button label="تسليم الواجب" kind="primary" onPress={onSubmit} loading={submit.isPending} small />
            </View>
          ) : null}
        </View>
      }
    >
      <View style={{ gap: sp[12] }}>
        <View style={{ gap: 2 }}>
          <T variant="body" weight="bold">
            {assignment.title}
          </T>
          <T variant="xs" color="muted">
            {assignment.courseName ? `${assignment.courseName} · ` : ""}
            {assignment.dueAt ? `آخر موعد ${dueLabel(assignment.dueAt).text}` : "بلا موعد"}
          </T>
        </View>

        {done ? (
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={{
              gap: sp[6],
              borderWidth: 1,
              borderColor: late ? tones.yellow.ink : tones.mint.ink,
              backgroundColor: late ? tones.yellow.bg : tones.mint.bg,
              padding: sp[12],
            }}
          >
            <T variant="body" weight="bold" style={{ color: late ? tones.yellow.deep : tones.mint.deep }}>
              {late ? "تمّ التسليم — بعد الموعد النهائي" : "تمّ التسليم بنجاح"}
            </T>
            <T variant="sm" style={{ color: late ? tones.yellow.deep : tones.mint.deep }}>
              {late
                ? (provider ? "استُلمت إجابتك وسيُعلَّم تسليمك كمتأخر؛ الحسم النهائي يعود إلى مدرّب الدورة." : "استُلمت إجابتك وسيُعلَّم تسليمك كمتأخر؛ الحسم النهائي يعود إلى أستاذ المقرّر.")
                : (provider ? "استُلمت إجابتك وستظهر للمدرّب بانتظار التقييم." : "استُلمت إجابتك وستظهر للأستاذ بانتظار التقييم.")}
            </T>
          </View>
        ) : (
          <>
            <Field
              label="إجابتك النصيّة"
              value={textAnswer}
              onChangeText={(value) => { setTextAnswer(value); setValidationError(null); }}
              editable={!submit.isPending}
              multiline
              placeholder="اكتب إجابتك هنا…"
              maxLength={8000}
            />
            <Field
              label="رابط ملف (اختياري)"
              value={fileUrl}
              onChangeText={(value) => { setFileUrl(value); setValidationError(null); }}
              editable={!submit.isPending}
              hint="رابط خارجي اختياري يبدأ بـ https:// (مثل ملف على Drive) — إجابتك النصيّة وحدها تكفي للتسليم."
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="https://…"
              maxLength={500}
            />
            {validationError ? (
              <T variant="sm" color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
                {validationError}
              </T>
            ) : null}
          </>
        )}
      </View>
    </Sheet>
  );
}

/* ══ Materials → document viewer route ═════════════════════════════ */

export type MaterialDestination =
  | { kind: "document"; filename: string; path: string }
  | { kind: "browser"; url: string };

/** Only a file on our own gated endpoint belongs in the authenticated viewer. */
export function materialRoute(url: string, name: string, apiBase: string = API_BASE): MaterialDestination | null {
  if (typeof url !== "string" || !url.trim()) return null;
  const input = url.trim();
  const relative = /^\/[A-Za-z0-9][A-Za-z0-9\-._~/]*$/.test(input) && !input.includes("..");
  if (!relative && !/^https:\/\//i.test(input)) return null;
  try {
    const api = new URL(apiBase);
    const target = new URL(input, api.origin);
    if (target.username || target.password) return null;
    if (target.origin === api.origin) {
      const protectedPrefix = `${api.pathname.replace(/\/+$/, "")}/files/`;
      if (target.pathname.startsWith(protectedPrefix)) {
        const match = /^(materials|papers)\/([a-z0-9._~-]+\.pdf)$/i.exec(target.pathname.slice(protectedPrefix.length));
        if (!match || match[2].includes("..")) return null;
        const [, ns, filename] = match;
        return { kind: "document", filename, path: `/document/${filename}?ns=${ns.toLowerCase()}&title=${encodeURIComponent(name)}` };
      }
    }
    if (target.protocol === "https:" || (relative && target.origin === api.origin)) {
      return { kind: "browser", url: target.href };
    }
  } catch {
    // Malformed server URL: no navigation and no request.
  }
  return null;
}

/** Use normal browser navigation for external materials without adding API credentials. */
export function openMaterial(url: string, name: string): void {
  const target = materialRoute(url, name);
  if (!target) {
    toast.error("الرابط غير صالح أو غير متاح.", "تعذّر فتح المادة");
    return;
  }
  if (target.kind === "document") {
    router.push(target.path as never);
    return;
  }
  void WebBrowser.openBrowserAsync(target.url).catch(() => toast.error("تعذّر فتح المادة"));
}

/** Course attribution for /me/materials rows (backend nests course, mobile type flattens). */
export function materialCourseName(row: MaterialRow): string {
  const nested = (row as MaterialRow & { course?: { name?: string } | null }).course;
  return row.courseName ?? nested?.name ?? "—";
}

/* ══ /me/results normalizer (typed bare array, served as {courses, headline}) ══ */

export interface ResultsHeadline {
  avgGradePct: number | null;
  highest: { courseName: string; gradePct: number } | null;
  lowest: { courseName: string; gradePct: number } | null;
  courseCount: number;
}

export interface ResultsPayload {
  headline: ResultsHeadline | null;
  courses: ResultCourse[];
}

/**
 * The typed client declares ResultCourse[] while the deployed route serves
 * { headline, courses, … } — normalize BOTH shapes honestly (older deploys
 * and the type both stay valid).
 */
export function normalizeResults(raw: unknown): ResultsPayload {
  if (Array.isArray(raw)) return { headline: null, courses: raw as ResultCourse[] };
  const obj = raw as { courses?: unknown; headline?: unknown } | null | undefined;
  if (obj && Array.isArray(obj.courses)) {
    return { headline: (obj.headline as ResultsHeadline | null) ?? null, courses: obj.courses as ResultCourse[] };
  }
  return { headline: null, courses: [] };
}

/* ══ Grade kinds (web GRADE_KIND_LABEL — TeacherPages.tsx) ═════════ */

const GRADE_KIND_LABEL: Record<string, string> = {
  HOMEWORK: "واجب",
  QUIZ_1: "اختبار قصير 1",
  QUIZ_2: "اختبار قصير 2",
  MIDTERM: "نصفي",
  PROJECT: "مشروع",
  FINAL: "نهائي",
};

export function gradeKindLabel(kind: string): string {
  // Unknown kinds must never leak the raw enum to a reader (R334
  // technical-string guard) — fall back to the generic Arabic noun.
  return GRADE_KIND_LABEL[kind] ?? "تقييم";
}

/* ══ Mastery language (matrix 5-level, spec tone mapping) ══════════ */

export function masteryMeta(level: number, attempts: number): { label: string; tone: StatusToneName } {
  if (attempts === 0) return { label: "لم يُختبر", tone: "grey" };
  if (level >= 0.8) return { label: "إتقان", tone: "mint" };
  if (level >= 0.6) return { label: "جيد", tone: "sky" };
  if (level >= 0.4) return { label: "يحتاج مراجعة", tone: "yellow" };
  return { label: "ضعف", tone: "rose" };
}

/* ══ Africa/Tripoli civil-calendar helpers (calendar + schedule) ════ */

const TZ = "Africa/Tripoli";

export interface CivilDate {
  y: number;
  /** 1-based month. */
  m: number;
  d: number;
}

// R326 crash fix (cause a): lazily built, guarded formatters — never at
// module scope. An unsupported locale/option combo on Hermes must not throw
// while the student tree is importing after login.
function buildCivilFmt(): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat("en-u-nu-latn", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }
}
let civilFmt: Intl.DateTimeFormat | null = null;
function civilFormatter(): Intl.DateTimeFormat {
  if (!civilFmt) civilFmt = buildCivilFmt();
  return civilFmt;
}

/** The audience-calendar date of an instant (Africa/Tripoli). */
export function civilOf(value: string | Date): CivilDate {
  const parts = civilFormatter().formatToParts(value instanceof Date ? value : new Date(value));
  const get = (t: string): number => Number(parts.find((x) => x.type === t)?.value ?? "0");
  return { y: get("year"), m: get("month"), d: get("day") };
}

export function tripoliToday(): CivilDate {
  return civilOf(new Date());
}

export function civilKey(c: CivilDate): string {
  return `${c.y}-${String(c.m).padStart(2, "0")}-${String(c.d).padStart(2, "0")}`;
}

/** Day-of-week (0=Sunday) of a civil date — computed on the UTC clock. */
export function civilDow(c: CivilDate): number {
  return new Date(Date.UTC(c.y, c.m - 1, c.d, 12)).getUTCDay();
}

/** 42-cell month grid (Sunday-first), mirroring the web monthGrid. */
export function monthGridCells(y: number, m: number): { key: string; day: number; dow: number; inMonth: boolean }[] {
  const firstDow = civilDow({ y, m, d: 1 });
  const startMs = Date.UTC(y, m - 1, 1 - firstDow, 12);
  const cells: { key: string; day: number; dow: number; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i += 1) {
    const dt = new Date(startMs + i * 86_400_000);
    const cell: CivilDate = { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
    cells.push({ key: civilKey(cell), day: cell.d, dow: dt.getUTCDay(), inMonth: cell.m === m });
  }
  return cells;
}

/** «يناير 2026» — Arabic month + latn year on the Tripoli clock. */
let monthTitleFmt: Intl.DateTimeFormat | null = null;
function monthTitleFormatter(): Intl.DateTimeFormat {
  if (!monthTitleFmt) {
    try {
      monthTitleFmt = new Intl.DateTimeFormat("ar-LY-u-nu-latn", {
        timeZone: TZ,
        month: "long",
        year: "numeric",
      });
    } catch {
      monthTitleFmt = new Intl.DateTimeFormat("ar", { month: "long", year: "numeric" });
    }
  }
  return monthTitleFmt;
}

export function monthTitle(y: number, m: number): string {
  try {
    return monthTitleFormatter().format(new Date(Date.UTC(y, m - 1, 15, 12)));
  } catch {
    return `${y}`;
  }
}

/** Today's Tripoli day-of-week (0=Sunday) for schedule anchoring. */
export function tripoliDow(): number {
  try {
    const name = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(new Date());
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
  } catch {
    // Fallback: the device clock's day-of-week (close enough to anchor the
    // schedule strip; the API dates remain authoritative).
    return new Date().getDay();
  }
}

/* ══ Dashboard agenda helpers ═══════════════════════════════════════ */

export type AgendaClass = StudentDashboard["agenda"]["classes"][number];

/** «اليوم» / «غدًا» for the agenda's when flag — unknown flags never leak
 *  the raw enum (technical-string guard). */
export function classWhenLabel(when: string): string {
  if (when === "today") return "اليوم";
  if (when === "tomorrow") return "غدًا";
  return "لاحقًا";
}

/* ══ «الخطوة التالية» — the hero card's single recommended action ═══ */

export interface NextStep {
  kind: "lecture" | "assignment" | "exam" | "class";
  /** Primary line (course / assignment / exam title). */
  title: string;
  /** Supporting line (lecture ordinal, due label, window, room…). */
  subline: string;
  /** CTA copy — «متابعة المحاضرة» / «فتح الواجب» / … */
  actionLabel: string;
  /** Route the CTA pushes. */
  href: string;
  /** 0..100 lecture progress when the step resumes a lecture (ring). */
  progressPct?: number | null;
  /** Screen-reader sentence (the visible lines don't carry the verb). */
  a11y: string;
}

/**
 * The dashboard's ONE next step, derived purely from the two queries
 * (web NextStep semantics, mobile-recomposed): resume the lecture in
 * progress → the soonest assignment (overdue first, then by dueAt) →
 * the next exam window → today's first class → null (nothing urgent).
 */
export function nextStep(
  dash: StudentDashboard | undefined,
  resume: ResumeCard | null | undefined,
  now = Date.now(),
): NextStep | null {
  /* Shape-guard before trusting the payload: a hostile/partial /me/resume
     (truthy but missing `lecture`/`course` — the poisoned-net contract and
     the owner's real-device crash class) must fall through to the next
     priority, never crash the dashboard render. */
  const lecture = resume?.lecture;
  if (lecture && lecture.course) {
    const pctDone = resume!.progressPct ?? 0;
    return {
      kind: "lecture",
      title: lecture.course.name,
      subline: `المحاضرة ${latn(lecture.ordinal)} · ${lecture.title}`,
      actionLabel: resume!.mode === "continue" ? "متابعة المحاضرة" : "ابدأ المحاضرة",
      href: `/student/lectures/${lecture.id}`,
      progressPct: pctDone,
      a11y: `${resume!.mode === "continue" ? "أكمل من حيث توقفت" : "الخطوة التالية"}: ${lecture.course.name}، المحاضرة ${latn(lecture.ordinal)}، ${pctDone > 0 ? `مكتملة بنسبة ${pct(pctDone)}` : "لم تبدأ بعد"}`,
    };
  }

  /* Hostile-shape hardening: the poison envelope can hand us `dash` = truthy
     junk ({}, null, missing agenda…) — every nested read stays optional and
     every collection re-checks Array.isArray before sort/filter. */
  const agenda = dash?.agenda;
  const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  type Assignment = StudentDashboard["agenda"]["assignments"][number];
  type Exam = StudentDashboard["agenda"]["exams"][number];
  type AgendaClass = StudentDashboard["agenda"]["classes"][number];

  const assignments = asArray<Assignment>(agenda?.assignments);
  const soonest = [...assignments].sort(
    (a, b) => (a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY) - (b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY),
  )[0];
  if (soonest) {
    const due = dueLabel(soonest.dueAt);
    return {
      kind: "assignment",
      title: soonest.courseCode ? `${soonest.title} (${soonest.courseCode})` : soonest.title,
      subline: `تسليم ${due.text}`,
      actionLabel: "فتح الواجب",
      href: "/student/assignments",
      a11y: `الواجب التالي: ${soonest.title}، تسليم ${due.text}`,
    };
  }

  const exams = asArray<Exam>(agenda?.exams);
  const nextExam = [...exams].sort(
    (a, b) => (a.openAt ? new Date(a.openAt).getTime() : Number.POSITIVE_INFINITY) - (b.openAt ? new Date(b.openAt).getTime() : Number.POSITIVE_INFINITY),
  )[0];
  if (nextExam) {
    const opensFuture = nextExam.openAt ? new Date(nextExam.openAt).getTime() > now : false;
    return {
      kind: "exam",
      title: nextExam.title,
      subline: opensFuture
        ? `يفتح باب الاختبار ${dateTime(nextExam.openAt)}`
        : nextExam.closeAt
          ? `آخر موعد للتسليم ${dateTime(nextExam.closeAt)}`
          : "نافذة الاختبار مفتوحة",
      actionLabel: "فتح الاختبار",
      href: "/student/online-exams",
      a11y: `الاختبار التالي: ${nextExam.title}`,
    };
  }

  const firstClass = asArray<AgendaClass>(agenda?.classes).find((c) => c.when === "today" && !isCancelled(c));
  if (firstClass) {
    return {
      kind: "class",
      title: firstClass.courseName,
      subline: `${firstClass.startTime}–${firstClass.endTime}${firstClass.room ? ` · قاعة ${firstClass.room}` : ""}`,
      actionLabel: "عرض الجدول",
      href: "/student/schedule",
      a11y: `حصة اليوم التالية: ${firstClass.courseName}`,
    };
  }

  return null;
}

/* ══ Reused section shell (title + optional count + body) ══════════ */

export function IndexedSection({
  index,
  title,
  note,
  action,
  children,
}: {
  index: number | string;
  title: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: sp[8] }}>
      <SectionBar index={index} title={title} action={action} />
      {note ? (
        <T variant="sm" color="muted">
          {note}
        </T>
      ) : null}
      {children}
    </View>
  );
}

/* ══ Small display helpers ══════════════════════════════════════════ */

/** Course progress readout: «تابع 45%» / «ابدأ» grammar from the web rows. */
export function courseProgressHint(progressPct: number): string {
  if (progressPct <= 0) return "ابدأ";
  if (progressPct >= 100) return "مكتملة";
  return `تابع ${latn(Math.round(progressPct))}%`;
}

/** Counted files line for materials sections. */
export function filesCount(n: number): string {
  return countAr(n, ["ملف واحد متاح", "ملفان متاحان", "ملفات متاحة", "ملفاً متاحاً"]);
}
