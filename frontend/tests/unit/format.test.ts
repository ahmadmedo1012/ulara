/**
 * 13-15 — lib/format.ts pins (audit 11-f P2-1 / D13).
 *
 * The helpers folded in wave 13-15 were moved VERBATIM from the pages
 * that owned them; these tests pin the exact contracts so a future edit
 * can't silently change rendered copy:
 *  - arUnit: the 3-form counted-noun contract (0 → counted plural,
 *    11+ → singular again) — deliberately NOT countAr's 4-form one.
 *  - timeAgoAr: the sub-minute "الآن" window (a full 60 s, vs
 *    formatRelativeAr's 30 s rounding) + short-date fallback past the
 *    week mark.
 *  - formatDateAr / formatDateWithYearAr / formatDateTimeAr: the ar-LY
 *    locale + option pins, "—" for missing values.
 *  - formatMmSs: the m:ss media clock ("61:01" past the hour — NOT
 *    curriculumValidation.formatSec's h:mm:ss promotion).
 *  - WEEKDAY_NAMES_AR: the Sunday-first Date#getDay() order.
 *
 * 16-E10 re-pins (guardrail 7 — intentional copy changes, same wave):
 *  - formatRelativeArShort now renders counted plurals (15-j P1-1 /
 *    15-h P2-1: "منذ 3 دقيقة" was wrong Arabic for 3–10).
 *  - the Arabic-first API-error guard (15-j P0-1): apiErrorDetail /
 *    apiErrorMessage never surface a Latin-only API message.
 *
 * Date fixtures are pinned at noon UTC so the calendar day is stable
 * for any |UTC offset| ≤ 12 h (the suite runs with TZ=UTC).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiErrorCode,
  apiErrorDetail,
  apiErrorDetailRaw,
  apiErrorMessage,
  arUnit,
  countAr,
  dayGroupLabelAr,
  formatDateAr,
  formatDateWithYearAr,
  formatDateTimeAr,
  formatDinarAr,
  formatMmSs,
  formatRelativeAr,
  formatRelativeArShort,
  isArabicText,
  timeAgoAr,
  WEEKDAY_NAMES_AR,
} from '../../src/lib/format';

const NOW = new Date('2026-03-15T12:00:00Z'); // a Sunday, noon UTC
const ago = (sec: number) => new Date(NOW.getTime() - sec * 1000).toISOString();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('countAr (wave 9-a, 4-form contract)', () => {
  const forms: [string, string, string, string] = ['كتاب', 'كتابان', 'كتب', 'كتاباً'];

  it('renders singular for 1 and dual for 2', () => {
    expect(countAr(1, forms)).toBe('كتاب');
    expect(countAr(2, forms)).toBe('كتابان');
  });

  it('renders the counted plural for 3–10', () => {
    expect(countAr(3, forms)).toBe('3 كتب');
    expect(countAr(10, forms)).toBe('10 كتب');
  });

  it('renders the many form for 11+ AND for 0 (the arUnit difference)', () => {
    expect(countAr(11, forms)).toBe('11 كتاباً');
    expect(countAr(0, forms)).toBe('0 كتاباً');
  });
});

describe('arUnit (3-form contract, folded from MorePages + CommunityPages)', () => {
  const forms: [string, string, string] = ['مشترك', 'مشتركان', 'مشتركين'];

  it('renders singular for 1, dual for 2, counted plural for 3–10', () => {
    expect(arUnit(1, ...forms)).toBe('مشترك');
    expect(arUnit(2, ...forms)).toBe('مشتركان');
    expect(arUnit(3, ...forms)).toBe('3 مشتركين');
    expect(arUnit(10, ...forms)).toBe('10 مشتركين');
  });

  it('reuses the singular for 11+ (Arabic number grammar)', () => {
    expect(arUnit(11, ...forms)).toBe('11 مشترك');
    expect(arUnit(27, ...forms)).toBe('27 مشترك');
  });

  it('renders the counted plural for 0 — NOT countAr’s many form', () => {
    expect(arUnit(0, ...forms)).toBe('0 مشتركين');
  });
});

describe('timeAgoAr (folded from MorePages)', () => {
  it('treats the whole first minute as "الآن" (60 s window)', () => {
    expect(timeAgoAr(ago(5))).toBe('الآن');
    expect(timeAgoAr(ago(59))).toBe('الآن');
  });

  it('uses counted plurals: dual, plural, then singular again for 11+', () => {
    expect(timeAgoAr(ago(90))).toBe('منذ دقيقتين');
    expect(timeAgoAr(ago(5 * 60))).toBe('منذ 5 دقائق');
    expect(timeAgoAr(ago(11 * 60))).toBe('منذ 11 دقيقة');
    expect(timeAgoAr(ago(2 * 3600))).toBe('منذ ساعتين');
    expect(timeAgoAr(ago(5 * 3600))).toBe('منذ 5 ساعات');
    expect(timeAgoAr(ago(26 * 3600))).toBe('منذ يوم');
    expect(timeAgoAr(ago(3 * 86_400))).toBe('منذ 3 أيام');
  });

  it('falls back to a short ar-LY date past the week mark', () => {
    const iso = ago(8 * 86_400);
    expect(timeAgoAr(iso)).toBe(
      new Date(iso).toLocaleDateString('ar-LY', { day: 'numeric', month: 'short' }),
    );
  });
});

describe('formatRelativeAr / formatRelativeArShort (wave 9-a; counted nouns unified 16-E10)', () => {
  it('formatRelativeAr switches to "منذ دقيقة" at 30 s — the window timeAgoAr does not have', () => {
    expect(formatRelativeAr(ago(20))).toBe('الآن');
    expect(formatRelativeAr(ago(45))).toBe('منذ دقيقة');
  });

  it('formatRelativeArShort renders counted plurals — the 15-j P1-1 fix (was "منذ 3 دقيقة")', () => {
    expect(formatRelativeArShort(ago(90))).toBe('منذ دقيقتين');
    expect(formatRelativeArShort(ago(3 * 60))).toBe('منذ 3 دقائق');
    expect(formatRelativeArShort(ago(11 * 60))).toBe('منذ 11 دقيقة');
    expect(formatRelativeArShort(ago(3 * 3600))).toBe('منذ 3 ساعات');
    expect(formatRelativeArShort(ago(3 * 86_400))).toBe('منذ 3 أيام');
    expect(formatRelativeArShort(ago(12 * 86_400))).toBe('منذ 12 يوماً');
  });

  it('formatRelativeArShort never falls back to a calendar date — days keep counting', () => {
    // The KPI contract that separates it from formatRelativeAr (sync
    // "last success", audit tables) — however old the instant is.
    expect(formatRelativeArShort(ago(30 * 86_400))).toBe('منذ 30 يوماً');
  });
});

describe('formatDateAr (folded from CourseDetailPage + ResearchReviewPage)', () => {
  it('renders "—" for missing values', () => {
    expect(formatDateAr(null)).toBe('—');
    expect(formatDateAr(undefined)).toBe('—');
    expect(formatDateAr('')).toBe('—');
  });

  it('renders the short ar-LY date (day + month)', () => {
    expect(formatDateAr('2026-03-12T12:00:00Z')).toBe('12 مارس');
  });
});

describe('formatDateWithYearAr (folded from ResearchPage)', () => {
  it('renders "—" for missing values', () => {
    expect(formatDateWithYearAr(null)).toBe('—');
    expect(formatDateWithYearAr(undefined)).toBe('—');
  });

  it('renders the short ar-LY date with the year', () => {
    expect(formatDateWithYearAr('2026-03-12T12:00:00Z')).toBe('12 مارس 2026');
  });
});

describe('formatDateTimeAr (folded from CollegePages, twin of OwnerSystemPage’s copy)', () => {
  it('renders ar-LY medium date + short time with the exact option set', () => {
    const iso = '2026-03-12T19:30:00Z';
    expect(formatDateTimeAr(iso)).toBe(
      new Date(iso).toLocaleString('ar-LY-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Tripoli' }),
    );
  });
});

describe('the audience calendar (r431-F4 — Africa/Tripoli, not Asia/Amman)', () => {
  /* The web formatters pinned Asia/Amman (UTC+3) while the backend, the
     mobile app and lib/calendar.ts all pin Africa/Tripoli (UTC+2). Every
     timestamp rendered one hour late, and the civil DAY moved for instants
     between 21:00 and 21:59 UTC: a 21:30Z event was «غداً» in the web UI. */

  it('renders the Libyan day for an instant Amman would push to tomorrow', () => {
    // 21:30 UTC → 23:30 Tripoli (same day), 00:30 Amman (next day).
    expect(formatDateAr('2026-03-12T21:30:00Z')).toBe('12 مارس');
  });

  it('renders the Libyan wall clock, one hour behind Amman', () => {
    // 21:30 UTC → 23:30 Tripoli, 00:30 Amman.
    expect(formatDateTimeAr('2026-03-12T21:30:00Z')).toContain('11:30 م');
  });
});

describe('formatMmSs (folded from LecturePlayerPage)', () => {
  it('zero-pads both segments', () => {
    expect(formatMmSs(0)).toBe('00:00');
    expect(formatMmSs(9)).toBe('00:09');
    expect(formatMmSs(59)).toBe('00:59');
    expect(formatMmSs(60)).toBe('01:00');
    expect(formatMmSs(754)).toBe('12:34');
    expect(formatMmSs(3599)).toBe('59:59');
  });

  it('keeps rolling minutes past the hour — NOT h:mm:ss (formatSec’s contract)', () => {
    expect(formatMmSs(3661)).toBe('61:01');
  });

  it('floors fractional seconds like the former local fmtTime', () => {
    expect(formatMmSs(754.9)).toBe('12:34');
  });
});

describe('dayGroupLabelAr (r424-F7 — the inbox day groups)', () => {
  const nowIso = NOW.toISOString();
  it('labels the same calendar day «اليوم» and yesterday «أمس»', () => {
    expect(dayGroupLabelAr(ago(2 * 3600), nowIso)).toBe('اليوم');
    expect(dayGroupLabelAr('2026-03-15T01:00:00Z', nowIso)).toBe('اليوم');
    expect(dayGroupLabelAr('2026-03-14T20:00:00Z', nowIso)).toBe('أمس');
    expect(dayGroupLabelAr('2026-03-14T12:00:00Z', nowIso)).toBe('أمس');
  });

  it('groups by the Libyan civil day, not the device clock (r431-F4)', () => {
    // 23:59:59Z on the 14th is 01:59:59 on the 15th in Tripoli — today
    // for the audience, even though a UTC device calls it yesterday.
    expect(dayGroupLabelAr('2026-03-14T23:59:59Z', nowIso)).toBe('اليوم');
    // 21:30Z on the 14th is 23:30 on the 14th in Tripoli — yesterday.
    // (Under the retired Asia/Amman pin it read 00:30 on the 15th: today.)
    expect(dayGroupLabelAr('2026-03-14T21:30:00Z', nowIso)).toBe('أمس');
  });

  it('falls back to the short date for anything older', () => {
    expect(dayGroupLabelAr('2026-03-13T12:00:00Z', nowIso)).toBe('13 مارس');
    expect(dayGroupLabelAr('2026-02-01T12:00:00Z', nowIso)).toBe('1 فبراير');
  });

  it('defaults to the real clock when nowIso is omitted', () => {
    expect(dayGroupLabelAr(new Date().toISOString())).toBe('اليوم');
  });
});

describe('WEEKDAY_NAMES_AR (folded from DAYS / DAY_NAMES / WEEKDAYS)', () => {
  it('is the Sunday-first Arabic week in Date#getDay() order', () => {
    expect(WEEKDAY_NAMES_AR).toEqual([
      'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت',
    ]);
    expect(WEEKDAY_NAMES_AR[NOW.getDay()]).toBe('الأحد'); // NOW is a Sunday
  });
});

describe('apiError* — Arabic-first guard (15-j P0-1, 16-E10)', () => {
  const apiError = (message: string, code = 'VALIDATION_ERROR') => ({
    response: { status: 400, data: { error: { code, message } } },
  });

  it('isArabicText detects Arabic script anywhere in the string', () => {
    expect(isArabicText('الصفحة خارج النطاق')).toBe(true);
    expect(isArabicText('endSec يجب أن يكون بعد startSec')).toBe(true);
    expect(isArabicText('Exam not open yet')).toBe(false);
    expect(isArabicText('12345')).toBe(false);
    expect(isArabicText('')).toBe(false);
  });

  it('passes an Arabic API message through to the user', () => {
    expect(apiErrorDetail(apiError('الصفحة خارج نطاق المستند'))).toBe('الصفحة خارج نطاق المستند');
    expect(apiErrorMessage(apiError('الصفحة خارج نطاق المستند'), 'بديل عربي')).toBe(
      'الصفحة خارج نطاق المستند',
    );
  });

  it('never surfaces a Latin-only API message — the caller Arabic fallback wins', () => {
    // The backend still ships English defaults ('Validation failed',
    // 'Duplicate value', 'Exam not open yet'…); before 16-E10 these
    // overrode every Arabic fallback and rendered raw in the RTL UI.
    expect(apiErrorDetail(apiError('Exam not open yet'))).toBeNull();
    expect(apiErrorMessage(apiError('Validation failed'), 'تعذَّر إتمام الطلب')).toBe(
      'تعذَّر إتمام الطلب',
    );
  });

  it('treats a mostly-Arabic message (Latin identifiers inside) as Arabic', () => {
    const mixed = 'endSec يجب أن يكون بعد startSec';
    expect(apiErrorDetail(apiError(mixed))).toBe(mixed);
  });

  it('keeps the sanity bounds: empty and ≥240-char messages are ignored', () => {
    expect(apiErrorDetail(apiError(''))).toBeNull();
    expect(apiErrorDetail({ response: { data: { error: { message: 'أ'.repeat(240) } } } })).toBeNull();
  });

  it('apiErrorDetailRaw still exposes the verbatim message for known-string mapping', () => {
    // OnlineExamsPages' exam-window mapper matches the backend's exact
    // English strings — the guard would hide them before the mapping.
    expect(apiErrorDetailRaw(apiError('Exam closed'))).toBe('Exam closed');
    expect(apiErrorDetailRaw(apiError('أغلق باب التسليم'))).toBe('أغلق باب التسليم');
    expect(apiErrorDetailRaw(new Error('Network Error'))).toBeNull();
  });

  it('apiErrorCode extracts the machine code for support surfaces', () => {
    expect(apiErrorCode(apiError('Validation failed'))).toBe('VALIDATION_ERROR');
    expect(apiErrorCode(apiError('Too many requests', 'TOO_MANY_REQUESTS'))).toBe('TOO_MANY_REQUESTS');
    expect(apiErrorCode(new Error('Network Error'))).toBeNull();
  });

  it('formatDinarAr renders Libyan dinar the one sanctioned way', () => {
    /* F4: ONE currency formatter — three decimals (1000 dirhams), Latin
       digits, Western separators, the «د.ل» suffix after the amount. */
    const s = formatDinarAr(1234.5);
    expect(s.endsWith(' د.ل')).toBe(true);
    expect(/[\u0660-\u0669]/.test(s)).toBe(false);
    expect(s).toMatch(/1[,٬]?234\.500/);
    expect(formatDinarAr('12.5')).toContain('.500');
    expect(formatDinarAr(null)).toBe('');
    expect(formatDinarAr(undefined)).toBe('');
    expect(formatDinarAr('not a number')).toBe('');
    expect(formatDinarAr(0)).toContain('0.000');
  });

  it('apiErrorCode never returns an axios transport code', () => {
    /* lib/api.ts tags every 4xx ApiError with axios's 'ERR_BAD_REQUEST'.
       That is the transport, not the refusal: the support chip would show
       it (measured in 7 of 48 pixel cells). */
    expect(apiErrorCode({ code: 'ERR_BAD_REQUEST', response: { data: {} } })).toBeNull();
    expect(apiErrorCode({ code: 'ERR_NETWORK' })).toBeNull();
    expect(apiErrorCode({ code: 'ERR_CANCELED' })).toBeNull();
    /* the envelope's own code still wins over a transport tag */
    expect(apiErrorCode({ code: 'ERR_BAD_REQUEST', response: { data: { error: { code: 'INSTITUTION_CONTEXT_REQUIRED' } } } }))
      .toBe('INSTITUTION_CONTEXT_REQUIRED');
  });
});
