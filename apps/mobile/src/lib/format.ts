/**
 * Formatting utilities — Arabic-first, Africa/Tripoli display behavior,
 * Western (latn) digit glyphs for metrics and dates, per the platform
 * convention (web: Intl with ar-LY-u-nu-latn).
 *
 * R326 crash fix (cause a): NO module-scope `Intl.DateTimeFormat`. Hermes on
 * some iOS/Android builds throws `RangeError` for unsupported locale/option
 * combos (ar-LY-u-nu-latn + timeZone) at *import time*, which white-screens
 * the app the moment the student tree loads after login. Every formatter is
 * now a lazily-built, cached, try/catch-guarded factory with an explicit
 * fallback chain: `ar-LY-u-nu-latn` → `ar` → `en-US`.
 *
 * R334 2-f — NUMERALS POLICY. The app-wide default stays LATIN (Western
 * digits 0-9): that is what `latn()`/`num()` have always forced and what
 * the web renders via ar-LY-u-nu-latn — no behavior change for existing
 * callers. New code that wants to honor the user's persisted preference
 * uses `formatNumber(value, { numerals })` + the `useNumerals()` hook:
 *
 *   const { formatNumber } = useNumerals();
 *   <T>{formatNumber(kpi.courseCount)}</T>            // ٠١٢٣ or 0123
 *
 * The preference persists via zustand + AsyncStorage (the exact pattern of
 * the theme store in src/design/theme.tsx — key "ula-mobile-numerals",
 * with the retired identity's key read as fallback per §1.1).
 * No Intl.NumberFormat on purpose: Hermes Intl support is engine-dependent
 * (the R326 crash), so digit mapping is a pure string transform.
 */

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const TZ = "Africa/Tripoli";

type DateTimeFormatOptions = Intl.DateTimeFormatOptions;

/**
 * Build a formatter once per (locale-chain, options) key, guarded so an
 * unsupported locale never throws. Falls back ar-LY-u-nu-latn → ar → en-US.
 */
const cache = new Map<string, Intl.DateTimeFormat>();

function safeFormatter(key: string, build: (locale: string) => Intl.DateTimeFormat): Intl.DateTimeFormat {
  const hit = cache.get(key);
  if (hit) return hit;
  const locales = ["ar-LY-u-nu-latn", "ar", "en-US"];
  let fmt: Intl.DateTimeFormat | null = null;
  for (const locale of locales) {
    try {
      fmt = build(locale);
      break;
    } catch {
      // Unsupported locale/option combo on this engine — try the next rung.
    }
  }
  if (!fmt) {
    // Last resort: no options, default locale. Never throw from formatting.
    try {
      fmt = new Intl.DateTimeFormat();
    } catch {
      fmt = {
        format: (d: Date) =>
          `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`,
      } as unknown as Intl.DateTimeFormat;
    }
  }
  cache.set(key, fmt);
  return fmt;
}

function fmtDate(opts: DateTimeFormatOptions): Intl.DateTimeFormat {
  return safeFormatter(`date:${JSON.stringify(opts)}`, (loc) =>
    new Intl.DateTimeFormat(loc, { timeZone: TZ, ...opts }),
  );
}

// ── R334 2-f — numerals policy ────────────────────────────────────────────

/** The two digit-script options the user may prefer. */
export type NumeralsPreference = "latin" | "arabic-indic";

const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** ٠١٢٣٤٥٦٧٨٩ → 0123 (digit-script normalization; no-op for numbers). */
const toLatinDigits = (s: string): string =>
  s.replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)));

/** Force Western digit glyphs regardless of device locale. */
export function latn(n: number): string {
  return toLatinDigits(String(n));
}

/** Force Arabic-Indic digit glyphs (٠١٢٣٤٥٦٧٨٩). Pure string transform. */
export function arabicIndic(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => ARABIC_INDIC_DIGITS[Number(d)]);
}

export interface FormatNumberOptions {
  /**
   * Digit script. Default "latin" — the app-wide convention today
   * (latn() + web ar-LY-u-nu-latn parity); the persisted user
   * preference only flows through `useNumerals()`.
   */
  numerals?: NumeralsPreference;
}

/**
 * The canonical number formatter: `formatNumber(42)` → "42" (today's
 * behavior, byte-for-byte) · `formatNumber(42, { numerals: "arabic-indic" })`
 * → "٤٢". Null/undefined/NaN render the "—" fallback like num(). Never
 * rounds, never groups, never throws — same contract as the rest of this
 * module. Accepts strings ("42%" fragments) so callers can convert
 * already-built fragments; latin mode also normalizes stray ٠-٩ back to
 * 0-9 (symmetric with arabic-indic mode).
 */
export function formatNumber(
  value: number | string | null | undefined,
  { numerals = "latin" }: FormatNumberOptions = {},
): string {
  if (value === null || value === undefined) return "—";
  const raw = typeof value === "number" ? (Number.isNaN(value) ? null : String(value)) : value;
  if (raw === null) return "—";
  return numerals === "arabic-indic" ? arabicIndic(raw) : toLatinDigits(raw);
}

/** Settings-UI options (Arabic labels that SHOW the glyphs they choose). */
export const NUMERALS_OPTIONS: { id: NumeralsPreference; label: string }[] = [
  { id: "latin", label: "0123 لاتينية" },
  { id: "arabic-indic", label: "٠١٢٣ عربية-هندية" },
];

interface NumeralsState {
  preference: NumeralsPreference;
  setPreference: (p: NumeralsPreference) => void;
}

const useNumeralsStore = create(
  persist<NumeralsState>(
    (set) => ({
      preference: "latin",
      setPreference: (preference) => set({ preference }),
    }),
    {
      // The ula-mobile-numerals key is the ONLY spelling (the retired
      // pre-ULARA fallback was removed — dev-phase installs re-choose once).
      name: "ula-mobile-numerals",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export function useNumeralsPreference(): NumeralsPreference {
  return useNumeralsStore((s) => s.preference);
}

export function setNumeralsPreference(p: NumeralsPreference) {
  useNumeralsStore.getState().setPreference(p);
}

export interface NumeralsApi {
  /** The persisted preference ("latin" until the user changes it). */
  numerals: NumeralsPreference;
  /** formatNumber bound to the preference. */
  formatNumber: (value: number | string | null | undefined) => string;
  /** Set + persist the preference. */
  setNumerals: (p: NumeralsPreference) => void;
}

/**
 * The numerals hook for screens: reads the persisted preference and hands
 * back a bound formatter. Existing pure helpers (num/pct/fromNow/…) keep
 * latin digits — they predate the policy and their screens are owned by
 * other branches; new UI adopts this hook.
 */
export function useNumerals(): NumeralsApi {
  const numerals = useNumeralsPreference();
  return {
    numerals,
    formatNumber: (value) => formatNumber(value, { numerals }),
    setNumerals: setNumeralsPreference,
  };
}

/**
 * Display-only: honours the persisted numerals preference without a hook, so
 * the shared helpers follow the Settings choice on EVERY screen (not only the
 * five that adopted useNumerals). Latin unless the user opted in. Never used
 * for keys, ids or API params: those keep latn().
 */
function shown(s: string): string {
  return useNumeralsStore.getState().preference === "arabic-indic" ? arabicIndic(s) : s;
}

export function num(n: number | null | undefined, fallback = "—"): string {
  if (n === null || n === undefined || Number.isNaN(n)) return fallback;
  return shown(latn(n));
}

export function pct(n: number | null | undefined, fallback = "—"): string {
  if (n === null || n === undefined || Number.isNaN(n)) return fallback;
  return shown(`${latn(Math.round(n))}%`);
}

/**
 * R386 — a spaced numeric pair («88 / 100») is TWO number runs; inside an
 * RTL paragraph the bidi algorithm swaps their visual order (device
 * evidence on Android + Chromium: score 88/100 rendered «100 / 88», the
 * skill chip 3/5 rendered «5 / 3»). `frac()` pins the pair with LRM
 * (U+200E) boundary marks — the mobile analogue of the web's <bdi>
 * wrappers — without touching the surrounding Arabic run. Honors the
 * numerals preference exactly like num().
 */
export function frac(
  a: number | string | null | undefined,
  b: number | string | null | undefined,
): string {
  const left = a === null || a === undefined || a === "" ? "—" : toLatinDigits(String(a));
  const right = b === null || b === undefined || b === "" ? "—" : toLatinDigits(String(b));
  return shown(`\u200E${left} / ${right}\u200E`);
}

const AR_DATE_OPTS: DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };
const AR_DATE_SHORT_OPTS: DateTimeFormatOptions = { day: "numeric", month: "short" };
const AR_TIME_OPTS: DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", hour12: true };
const AR_WEEKDAY_OPTS: DateTimeFormatOptions = { weekday: "long" };

export function fullDate(d: string | Date | null | undefined): string {
  if (!d) return "—";
  try {
    return fmtDate(AR_DATE_OPTS).format(new Date(d));
  } catch {
    return "—";
  }
}

export function shortDate(d: string | Date | null | undefined): string {
  if (!d) return "—";
  try {
    return fmtDate(AR_DATE_SHORT_OPTS).format(new Date(d));
  } catch {
    return "—";
  }
}

export function timeOf(d: string | Date | null | undefined): string {
  if (!d) return "—";
  try {
    return fmtDate(AR_TIME_OPTS).format(new Date(d));
  } catch {
    return "—";
  }
}

export function weekdayOf(d: string | Date | null | undefined): string {
  if (!d) return "—";
  try {
    return fmtDate(AR_WEEKDAY_OPTS).format(new Date(d));
  } catch {
    return "—";
  }
}

export function dateTime(d: string | Date | null | undefined): string {
  if (!d) return "—";
  return `${shortDate(d)} · ${timeOf(d)}`;
}

/** «قبل ٥ دقائق» style relative stamp (Western digits). */
export function fromNow(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const diffMs = Date.now() - new Date(d).getTime();
  const min = Math.round(diffMs / 60000);
  if (min < 1) return "الآن";
  if (min < 60) return shown(`قبل ${latn(min)} دقيقة`);
  const hours = Math.round(min / 60);
  if (hours < 24) return shown(`قبل ${latn(hours)} ساعة`);
  const days = Math.round(hours / 24);
  if (days < 30) return shown(`قبل ${latn(days)} يومًا`);
  return fullDate(d);
}

/** Due/overdue-aware due formatting (from the web dashboard agenda). */
export function dueLabel(dueAt: string | Date | null | undefined): { text: string; overdue: boolean } {
  if (!dueAt) return { text: "بلا موعد", overdue: false };
  const due = new Date(dueAt).getTime();
  const now = Date.now();
  const overdue = due < now;
  const absDays = Math.abs(Math.round((due - now) / 86400000));
  if (absDays === 0) return { text: `اليوم · ${timeOf(dueAt)}`, overdue };
  if (absDays === 1) return { text: overdue ? "أمس" : "غدًا", overdue };
  if (absDays <= 7) {
    const day = weekdayOf(dueAt);
    return { text: overdue ? `فات ${day}` : day, overdue };
  }
  return { text: shortDate(dueAt), overdue };
}

/** Libya's offset, used only if the engine cannot resolve the zone. */
const TRIPOLI_FALLBACK_MS = 2 * 3_600_000;

/** An instant as a Tripoli «YYYY-MM-DD» + «HH:MM» form value — never throws. */
export function tripoliWallTime(instant: Date): { date: string; time: string } {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(instant);
    const get = (type: string) => toLatinDigits(parts.find((x) => x.type === type)!.value);
    return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
  } catch {
    const iso = new Date(instant.getTime() + TRIPOLI_FALLBACK_MS).toISOString();
    return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
  }
}

/** A typed Tripoli wall time as an instant, independent of the device zone.
 *  Undefined for a malformed value or a calendar day that does not exist. */
export function tripoliWallTimeInstant(date: string, time: string): Date | undefined {
  const wanted = `${date}T${time}`;
  if (!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(wanted)) return undefined;
  const guess = new Date(`${wanted}:00Z`);
  if (Number.isNaN(guess.getTime()) || guess.toISOString().slice(0, 16) !== wanted) return undefined;
  const asUtc = (d: Date) => {
    const wall = tripoliWallTime(d);
    return Date.parse(`${wall.date}T${wall.time}:00Z`);
  };
  const instant = new Date(guess.getTime() - (asUtc(guess) - guess.getTime()));
  return asUtc(instant) === guess.getTime() ? instant : undefined;
}

/** Tripoli wall-clock hour 0–23 (fallback: device clock) — never throws. */
function tripoliHour(now: Date): number {
  try {
    return Number(
      new Intl.DateTimeFormat("en-u-nu-latn", { timeZone: TZ, hour: "numeric", hour12: false }).format(now),
    );
  } catch {
    return now.getHours();
  }
}

export function greeting(now = new Date()): string {
  const h = tripoliHour(now);
  if (h < 6) return "ليلة سعيدة";
  if (h < 12) return "صباح الخير";
  if (h < 18) return "مساء النور";
  return "مساء الخير";
}

/** week index 0=Sunday..6=Saturday (platform ScheduleSlot.dayOfWeek). */
export const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export function dayName(dayOfWeek: number): string {
  return AR_DAYS[dayOfWeek] ?? "—";
}

export function initials(first?: string | null, last?: string | null): string {
  const f = (first ?? "").trim();
  const l = (last ?? "").trim();
  if (!f && !l) return "؟";
  if (!l) return f.slice(0, 2);
  return (f[0] ?? "") + (l[0] ?? "");
}

/** Clamp helper for progress ratios. */
export function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

/** File size label (MiB). */
export function sizeLabel(sizeBytes: number | string | null | undefined): string {
  const n = typeof sizeBytes === "string" ? Number(sizeBytes) : sizeBytes;
  if (!n || Number.isNaN(n)) return "—";
  if (n < 1024) return `${latn(n)} بايت`;
  if (n < 1024 * 1024) return `${latn(Math.round(n / 1024))} ك.ب`;
  return `${latn(Math.max(1, Math.round((n / (1024 * 1024)) * 10) / 10))} م.ب`;
}
