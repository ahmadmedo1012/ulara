// numbers.ts

/**
 * The audience calendar for every user-visible date and time — Libya is
 * UTC+2 year-round (no DST), and the backend (`backend/src/lib/dates.ts`
 * AUDIENCE_TZ), the mobile app and `lib/calendar.ts` all pin it. The web
 * formatters used to pin `Asia/Amman` (UTC+3), which printed every
 * timestamp one hour ahead and shifted the civil DAY for instants between
 * 21:00 and 21:59 UTC (a 21:30Z lecture showed «غداً»). One token now: a
 * date is a Libyan date in this product, everywhere.
 */
export const AUDIENCE_TZ = 'Africa/Tripoli';

export function toWestern(str: string | number): string {
  if (str === undefined || str === null) return '';
  return String(str).replace(/[٠-٩]/g, (d) =>
    String.fromCharCode(d.charCodeAt(0) - 1632 + 48)
  );
}

/**
 * formatNum — the unified numeral surface (15-h P1-3 / D16-2; r197 §7).
 *
 * ONE number convention platform-wide: Latin (Western) digits 0-9 with
 * Western-convention punctuation — comma thousands grouping, dot decimal
 * — «2,340» / «3.4» / «61.8». r197 re-keys the OUTPUT convention: ar-LY's
 * CLDR pattern (dot grouping «2.340», comma decimal «3,40») read as
 * 2.34 and 340 to the Libyan audience — the walkthrough's measured
 * defects (BLUEPRINT §11) were separator ambiguity, so the formatter now
 * swaps the separators to the Western convention while keeping the
 * ar-LY locale chain (same digits, same rounding, same CLDR plumbing —
 * and a single home if an RTL-aware format like Arabic currency lands).
 *
 * The locale chain stays `ar-LY-u-nu-latn` on purpose: numberingSystem
 * latn is pinned, and any future locale-aware format inherits the
 * platform's Arabic context. The separator swap is deterministic for
 * every ICU the app can meet (group/decimal separators are the only
 * punctuation a plain number pattern emits; the swap handles the Latin
 * and Arabic-script spellings alike).
 *
 * r197 adds explicit fraction-digit control (BLUEPRINT §7): callers
 * rendering floats pass { maximumFractionDigits } (or the formatInt /
 * formatPct1 helpers) — the un-optioned default renders the value's
 * natural digits with ≤3 fraction places, never the old CLDR-default
 * spray («61.81818181818181»).
 *
 * tests/unit/numbers.test.ts pins the convention (shapes, grouping,
 * rounding, negative pattern, input sanitization) so the surfaces can
 * never drift apart again.
 */
const NF_CACHE = new Map<string, Intl.NumberFormat>();

/** Cached NumberFormat — shared by formatNum and CountUp's per-frame path. */
function getCachedNumberFormat(options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const key = JSON.stringify(options);
  let fmt = NF_CACHE.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat('ar-LY-u-nu-latn', options);
    NF_CACHE.set(key, fmt);
  }
  return fmt;
}

/** ar-LY emits European punctuation (dot group / comma decimal) — swap
 *  to the Western convention. Placeholder round-trip keeps the two
 *  swaps order-safe for values that contain both separators.
 *  (eslint-disable: the \u0001/\u0002 sentinels are intentional private
 *  placeholders — they never escape this function and are not user
 *  input, so the no-control-regex heuristic does not apply.) */
/* eslint-disable no-control-regex */
function westernSeparators(s: string): string {
  if (!/[.,٬٫]/.test(s)) return s;
  return s
    .replace(/[.,٬٫]/g, (m) => (m === ',' || m === '٫' ? '\u0001' : '\u0002'))
    .replace(/\u0001/g, '.')
    .replace(/\u0002/g, ',');
}
/* eslint-enable no-control-regex */

export function formatNum(
  val: number | string,
  options?: Intl.NumberFormatOptions
): string {
  const clean = typeof val === 'string' ? parseFloat(toWestern(val)) : val;
  if (isNaN(clean)) return '';
  return westernSeparators(
    getCachedNumberFormat({
      maximumFractionDigits: 3,
      ...options,
    }).format(clean)
  );
}

/** Integers only — counts, XP, pagination, ratio seeds. Grouping stays on
 *  («2,340»); the old min-fraction artifacts («1,0») cannot occur. */
export function formatInt(val: number | string): string {
  return formatNum(val, { maximumFractionDigits: 0 });
}

/** Percent VALUES (0-100 scale) for UI text — one decimal max, float
 *  noise stripped («61.8», never «61.81818181818181»). The '%' glyph is
 *  added by the caller so chips keep their own spacing/bidi handling. */
export function formatPct1(val: number | string | null | undefined): string {
  if (val == null) return '';
  const clean = typeof val === 'string' ? parseFloat(toWestern(val)) : val;
  if (isNaN(clean)) return '';
  return formatNum(clean, { maximumFractionDigits: 1 });
}

/**
 * r374 S3 — percent from a 0..1 FRACTION.
 *
 * The platform's percentage bugs were not formatting bugs, they were UNIT
 * bugs: half the surfaces hold a fraction (0.62) and half hold a value
 * (62), so `formatPct1` on a fraction renders «0.6٪» and on a value renders
 * «62». This helper makes the fraction path explicit — it multiplies once,
 * rounds once, strips float noise, and appends the Arabic percent sign
 * (the house spelling: the sign FOLLOWS the number, «62٪»).
 *
 * Out-of-range input is clamped rather than printed: a NaN/undefined/∞ from
 * an API must never reach the screen, and 1.02 (a rounding artifact from a
 * progress bar) must read «100٪», not «102٪».
 *
 * r379 D10 — this + `formatPctValue` below are the ONE percent formatter
 * family (one rounding/clamping core, `pctText`): «62٪» — Latin digits, no
 * space, the sign tight after the number. Every visible percent in the
 * product renders through this family (ProgressBar included); aria speech
 * keeps the Latin "%" token (screen readers speak it). The bare-number
 * `formatPct1` stays only for callers that still need the numeral alone
 * (tests + a few internal comparisons) — it never renders a percent
 * on its own anymore.
 */
function pctText(pct: number, digits: number): string {
  const clean = Math.min(100, Math.max(0, pct));
  return `${formatNum(clean, { maximumFractionDigits: digits, minimumFractionDigits: 0 })}٪`;
}

export function formatPercent(fraction: number | null | undefined, digits = 0): string {
  if (fraction == null || !Number.isFinite(fraction)) return '';
  return pctText(fraction * 100, digits);
}

/**
 * r379 D10 — the value-scale twin of `formatPercent` (the data is already
 * 0–100, no multiplication). Same house spelling, same clamps, same
 * no-space Latin-digit contract: 78.4 → «78.4٪», 1.02 → «100٪».
 * `digits` defaults to 1 (the `formatPct1` precision); pass 0 where the
 * surface always showed whole percents (meter readouts).
 */
export function formatPctValue(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '';
  return pctText(value, digits);
}

/**
 * bidi isolation for a number inside an Arabic sentence.
 *
 * Latin digits inside RTL prose can reorder around punctuation («62٪ من
 * الطلّاب» is fine, «-3» or «1.5 / 5» is not). Wrapping the numeral — never
 * the sentence — in U+2068 FSI … U+2069 PDI lets the bidi algorithm treat it
 * as one unit. Callers render `{bidi(n)}`; tests assert the markers.
 */
export function bidi(value: string): string {
  return `\u2068${value}\u2069`;
}

/**
 * r395 round-0c (#42 cross-family) — bidi protection for ARBITRARY prose
 * that arrives from the API (notice/alert descriptions, annotations).
 *
 * The caller cannot wrap what it does not compose: a notice card renders
 * a server string like «معدّل الحضور نزل إلى 68٪ خلال أسبوعين», and the
 * digit+percent unit reorders mid-sentence (the round-0c P1: the percent
 * glyph detaches to the wrong side of the digits). This walks the text
 * and FSI…PDI-isolates every numeric run — with its attached percent/
 * decimal/operator tail so «68٪», «61%», «1.5 / 5» ride as ONE unit —
 * while the Arabic words around them keep the paragraph's RTL flow.
 * Already-isolated runs (inside FSI…PDI) are left alone; the function is
 * idempotent on its own output.
 */
export function bidiProse(text: string): string {
  if (!text) return text;
  /* Depth-aware: never touch text already riding inside an FSI…PDI
     isolate (own output stays stable — the idempotence the callers'
     re-renders rely on). */
  /* A digit run glued to a Latin letter is part of a code (CS101, A2):
     isolating it would split the token, so it is left as written. */
  const NUM = /(?<![A-Za-z0-9])\d+(?:[.,]\d+)?(?:\s*(?:[\u066A%+\-/]|\u2264|\u2265|>|<))*(?:\s*\d+(?:[.,]\d+)?)*/g;
  let depth = 0;
  return text
    .split(/([\u2068\u2069])/)
    .map((part) => {
      if (part === '\u2068') { depth += 1; return part; }
      if (part === '\u2069') { depth = Math.max(0, depth - 1); return part; }
      if (depth > 0) return part;
      return part.replace(NUM, (run) => `\u2068${run}\u2069`);
    })
    .join('');
}

function toDate(date: Date | string | number): Date | null {
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  if (!d || isNaN(d.getTime())) return null;
  return d;
}

export function formatDate(
  date: Date | string | number,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = toDate(date);
  if (!d) return '';
  // ar-LY renders the same Arabic month names + Latin digits the direct
  // toLocaleString('ar-LY') surfaces use (15-j P1-5: the former ar-EG-u-nu-latn
  // spelling was byte-identical output — pure locale drift, now closed).
  // Dates keep the ar-LY pattern: no separator ambiguity exists in
  // «12 مارس 2025», and the Arabic month names are the point.
  // r410: -u-nu-latn is now PINNED (formatTime always did) — CLDR's default
  // numbering system for ar-LY is latn today, but the pin makes the Latin
  // digits law load-bearing at the ICU level, not an ICU-version accident.
  return new Intl.DateTimeFormat('ar-LY-u-nu-latn', { timeZone: AUDIENCE_TZ, ...options }).format(d);
}

export function formatTime(
  date: Date | string | number,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = toDate(date);
  if (!d) return '';
  return new Intl.DateTimeFormat('ar-LY-u-nu-latn', { timeZone: AUDIENCE_TZ, ...options }).format(d);
}
