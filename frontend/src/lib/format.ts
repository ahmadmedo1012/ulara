import { formatDate, formatTime, formatNum, AUDIENCE_TZ } from '../utils/numbers';

/**
 * Shared Arabic formatting helpers (wave 9-a; extended in 13-15 per
 * audit 11-f P2-1 / D13; error-language guard in 16-E10 per 15-j P0-1).
 *
 * Single source for the helpers that were previously copied verbatim
 * across ~10 page files (countAr ×6, formatRelative ×9 — flags from
 * waves 5-a/6-a/6-b). Every signature and output string is identical
 * to the copies it replaces; pages keep their exact rendered copy.
 *
 * The 13-15 extension folds the remaining page-local datetime/format
 * helpers (arUnit, timeAgoAr, the fmtDate family, formatDateTime,
 * the mm:ss media clock and the Arabic weekday names) — all moved
 * verbatim from the pages that owned them.
 *
 * 16-E10 adds the Arabic-first API-error guard (15-j P0-1: the backend
 * still ships English defaults, and the RTL UI must never render them
 * raw) and counted-noun correctness for formatRelativeArShort
 * (15-j P1-1 / 15-h P2-1: "منذ 3 دقيقة" was wrong Arabic for 3–10).
 */

/** Proper Arabic counted nouns: [one, two, few (3–10), many (11+)]. */
export function countAr(n: number, forms: [string, string, string, string]): string {
  if (n === 1) return forms[0];
  if (n === 2) return forms[1];
  if (n >= 3 && n <= 10) return `${n.toLocaleString('en-US')} ${forms[2]}`;
  return `${n.toLocaleString('en-US')} ${forms[3]}`;
}

/**
 * Relative past time with counted Arabic plurals and a calendar-date
 * fallback past the week mark ("الآن" → "منذ دقيقتين" → "منذ 3 ساعات"
 * → "منذ 5 أيام" → ar-LY medium date).
 */
export function formatRelativeAr(iso: string): string {
  const d = new Date(iso);
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `منذ ${countAr(diffMin, ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'])}`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `منذ ${countAr(diffHr, ['ساعة', 'ساعتين', 'ساعات', 'ساعة'])}`;
  const diffD = Math.round(diffHr / 24);
  if (diffD < 7) return `منذ ${countAr(diffD, ['يوم', 'يومين', 'أيام', 'يوماً'])}`;
  return formatDate(d, { dateStyle: 'medium' });
}

/**
 * Compact relative past time with counted Arabic plurals
 * ("الآن" → "منذ دقيقتين" → "منذ 3 ساعات" → "منذ 5 أيام" →
 * "منذ 12 يوماً"). Unlike formatRelativeAr it never falls back to a
 * calendar date — KPI-style surfaces (sync "last success", audit
 * tables) want the day count to keep counting however old the instant
 * is. Counted nouns shared with formatRelativeAr since 16-E10
 * (audits 15-j P1-1 / 15-h P2-1: the shipped "منذ 3 دقيقة" / "منذ 3
 * ساعة" were wrong Arabic for the 3–10 range; consumers' rendered
 * copy changed intentionally that wave and is re-pinned in
 * format.test.ts).
 */
export function formatRelativeArShort(iso: string): string {
  const d = new Date(iso);
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${countAr(m, ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'])}`;
  const h = Math.round(m / 60);
  if (h < 24) return `منذ ${countAr(h, ['ساعة', 'ساعتين', 'ساعات', 'ساعة'])}`;
  return `منذ ${countAr(Math.round(h / 24), ['يوم', 'يومين', 'أيام', 'يوماً'])}`;
}

/**
 * Arabic weekday names, Sunday-first — the index contract of
 * Date#getDay() and the API's schedule `dayOfWeek` field. Was copied
 * as DAYS / DAY_NAMES / WEEKDAYS across four page files.
 */
export const WEEKDAY_NAMES_AR: string[] = [
  'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت',
];
/* r397 (W9): the narrow-cell forms (week strip cells ≈48px at 390px —
 * the full names clipped «الثلاثاء»; the short forms are the house
 * convention for narrow day cells, never clipped, never abbreviated
 * mid-word) */
export const WEEKDAY_NAMES_AR_SHORT: string[] = [
  'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت',
];

/**
 * Proper Arabic counted nouns in the 3-form contract the pages use
 * (1 → singular, 2 → dual, 3–10 → plural, 11+ → singular again).
 *
 * Kept as its own export next to countAr, NOT folded into it: countAr
 * takes a 4-form tuple and renders `many` for 11+ / `many` for 0,
 * while this variant reuses the singular for 11+ and the plural for 0
 * ("0 إشعارات غير مقروءة"). The two contracts are not interchangeable.
 */
export function arUnit(n: number, one: string, two: string, few: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n <= 10) return `${n} ${few}`;
  return `${n} ${one}`;
}

/**
 * Relative past time with counted Arabic plurals and a short calendar
 * fallback past the week mark ("الآن" → "منذ دقيقتين" → "منذ 3 ساعات"
 * → "منذ 5 أيام" → day+month ar-LY date).
 *
 * Kept separate from formatRelativeAr (wave 9-a), which it predates on
 * the posts/notifications surfaces: this variant treats anything under
 * a full minute of elapsed seconds as "الآن" (vs formatRelativeAr's
 * 30-second rounding window) and falls back to a short date instead of
 * a medium one. Outputs must stay exactly as shipped.
 */
export function timeAgoAr(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'الآن';
  const m = Math.round(s / 60);
  if (m < 60) return `منذ ${arUnit(m, 'دقيقة', 'دقيقتين', 'دقائق')}`;
  const h = Math.round(m / 60);
  if (h < 24) return `منذ ${arUnit(h, 'ساعة', 'ساعتين', 'ساعات')}`;
  const d = Math.round(h / 24);
  if (d < 7) return `منذ ${arUnit(d, 'يوم', 'يومين', 'أيام')}`;
  return new Date(iso).toLocaleDateString('ar-LY-u-nu-latn', { day: 'numeric', month: 'short', timeZone: AUDIENCE_TZ });  // r410: pin the Latin digits law; r431-F4: one audience zone (Africa/Tripoli)
}

/**
 * Short ar-LY date (day + month, e.g. "12 مارس"); "—" for missing
 * values. The null convention comes from the research pages.
 */
export function formatDateAr(iso?: string | null): string {
  if (!iso) return '—';
  return formatDate(new Date(iso), { day: 'numeric', month: 'short', timeZone: AUDIENCE_TZ });
}

/* r431-F4 — the 'YYYY-MM-DD' civil-day key of an instant in the audience
   zone (Africa/Tripoli), via the en-CA formatting trick so the key is a
   plain lexicographic/sortable day with no offset arithmetic. */
const civilDayKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: AUDIENCE_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function civilDayNumber(d: Date): number {
  const [y, m, day] = civilDayKeyFormatter.format(d).split('-').map(Number);
  return Date.UTC(y!, m! - 1, day!);
}

/* r424-F7 — the day-group label for inbox-style lists (the
   notifications drawer): same calendar day → «اليوم»; yesterday →
   «أمس»; everything older → the short date. Pure and clock-free:
   `nowIso` is explicit so tests pin the boundaries exactly.

   r431-F4 — grouping follows the AUDIENCE civil day (Africa/Tripoli),
   not the device clock: a notification at 23:59Z is 01:59 the same
   morning in Tripoli, and a student on a laptop set to another zone
   must still see «اليوم» for today's Libyan mail. */
export function dayGroupLabelAr(iso: string, nowIso?: string): string {
  const d = new Date(iso);
  const now = nowIso ? new Date(nowIso) : new Date();
  if (isNaN(d.getTime())) return '—';
  const diffDays = Math.round((civilDayNumber(now) - civilDayNumber(d)) / 86_400_000);
  if (diffDays === 0) return 'اليوم';
  if (diffDays === 1) return 'أمس';
  return formatDateAr(iso);
}

/**
 * Short ar-LY date with the year (day + month + year); "—" for
 * missing values — the research-upload wording on ResearchPage.
 */
export function formatDateWithYearAr(iso?: string | null): string {
  if (!iso) return '—';
  return formatDate(new Date(iso), { day: 'numeric', month: 'short', year: 'numeric', timeZone: AUDIENCE_TZ });
}

/**
 * ar-LY medium date + short time, for timestamps where the clock
 * matters (events, live sessions). Verbatim of the former local
 * helpers in CollegePages + OwnerSystemPage.
 */
export function formatDateTimeAr(iso: string): string {
  const d = new Date(iso);
  // r197: composed from the ONE formatter path (utils/numbers) — the
  // combined Intl call rendered the same medium date + short time.
  return `${formatDate(d, { dateStyle: 'medium', timeZone: AUDIENCE_TZ })}، ${formatTime(d, { hour: 'numeric', minute: '2-digit', timeZone: AUDIENCE_TZ })}`;
}

/**
 * Zero-padded m:ss clock for media positions and countdowns
 * (754 → "12:34"). Deliberately NOT curriculumValidation.formatSec,
 * which promotes to h:mm:ss past the hour (3661 → "1:01:01" vs
 * "61:01" here) — the two surfaces render different clocks by design.
 */
export function formatMmSs(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * r379 D10 — the percent contract lives in `utils/numbers`
 * (`formatPercent` / `formatPctValue`, the ONE formatter family). This
 * module keeps no percent formatter of its own: the old bare-number
 * `formatPct` returned digits and let every caller append its own glyph,
 * which is how the spaced «78.4 ٪» drift shipped. Removed; callers use
 * `formatPctValue` (house spelling, no space, Latin digits).
 */

/**
 * Arabic-script detection — the 15-j P0-1 guard. An API/JS message is
 * user-presentable in the RTL UI only when it carries Arabic script
 * anywhere in the string; Latin-only messages are language leaks and
 * must fall back to Arabic copy at the rendering boundary. Since 17-b
 * (D17-3) the backend's user-facing envelope is Arabic-first, so the
 * Latin-only strings this still catches are transport- and client-
 * level prose — axios's 'Network Error', JS exception messages,
 * dev-internal fallbacks — defense in depth rather than the hot path.
 */
export function isArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/**
 * The API error envelope's machine code ('VALIDATION_ERROR',
 * 'CONFLICT', …) when present — support telemetry, never prose.
 * Rendered only next to a generic Arabic refusal (e.g. States'
 * ErrorState) so a user reporting a problem gives support something
 * concrete to grep for.
 */
export function apiErrorCode(error: unknown): string | null {
  const e = error as {
    code?: unknown;
    response?: { data?: { error?: { code?: unknown } } };
  };
  const code = e?.response?.data?.error?.code ?? e?.code;
  if (typeof code !== 'string' || code.length === 0 || code.length >= 64) return null;
  /* r431 — an axios TRANSPORT code is not a contract code. lib/api.ts tags
     every 4xx ApiError with axios's own 'ERR_BAD_REQUEST', so r430's
     `?? e.code` fallback fed that straight to the support chip: measured
     `(ERR_BAD_REQUEST)` under five error cards and in 7 of 48 pixel cells.
     The chip exists so support can grep the backend's envelope code; it
     must never show the transport. */
  if (/^ERR_[A-Z_]+$/.test(code)) return null;
  return code;
}

/**
 * Extract the API's own error message verbatim when present and sane.
 *
 * The RAW contract, for callers that map known backend strings to
 * Arabic copy (e.g. OnlineExamsPages' exam-window guards) — NOT for
 * direct rendering: an English message returned here would leak Latin
 * prose into the RTL UI. Rendering callers use apiErrorDetail /
 * apiErrorMessage instead.
 */
export function apiErrorDetailRaw(error: unknown): string | null {
  const e = error as {
    response?: { data?: { error?: { message?: string } } };
  };
  const apiMsg = e?.response?.data?.error?.message;
  if (typeof apiMsg === 'string' && apiMsg.length > 0 && apiMsg.length < 240) return apiMsg;
  return null;
}

/**
 * Extract the API's own error message when present, sane AND Arabic.
 * Latin-only messages return null so every consumer falls back to its
 * Arabic copy (15-j P0-1: English API errors never render raw in the
 * RTL UI). Mostly-Arabic messages (a Latin field identifier inside an
 * Arabic sentence) pass — translating those is the backend's job.
 */
export function apiErrorDetail(error: unknown): string | null {
  const apiMsg = apiErrorDetailRaw(error);
  return apiMsg !== null && isArabicText(apiMsg) ? apiMsg : null;
}

/**
 * Best-effort Arabic error message for inline mutation failures.
 * Prefers the API's own error message WHEN it is Arabic; otherwise the
 * caller-provided Arabic fallback wins (15-j P0-1 — semantics inverted
 * in 16-E10: the backend's English defaults used to override every
 * fallback and leak into the RTL UI).
 * (Canonical home since wave 9-a; `hooks/useResources` re-exports it.)
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  return apiErrorDetail(error) ?? fallback;
}

/**
 * r442 — is this failure a DATA-SOURCE outage rather than an answer?
 *
 * Public content sheets (the /colleges family) render a designed
 * «unavailable» state with retry when the API cannot be reached at all:
 * no HTTP response (network drop, CORS, timeout) or a gateway/server
 * fault (5xx, 408, 429). A 4xx is the server's own answer about the
 * request (404 gone, 403 denied, 400 bad id) and keeps the ErrorState /
 * not-found branches so the copy stays truthful. Pure so it is testable
 * without React.
 */
export function isDataUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return true;
  const status = (error as { response?: { status?: unknown } }).response?.status;
  if (typeof status !== 'number') return true; // never answered
  return status >= 500 || status === 408 || status === 429;
}

/**
 * F1: Libyan-dinar formatter (ONE currency utility).
 *
 * Libyan dinar has 3 decimal places (1000 dirhams). Latin digits, Western
 * separators via formatNum; the dinar symbol rides after the amount (RTL).
 * Use this everywhere money is rendered so the product never drifts.
 */
export function formatDinarAr(amount: number | string | null | undefined): string {
  if (amount == null) return '';
  const clean = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(clean)) return '';
  return `${formatNum(clean, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} د.ل`;
}
