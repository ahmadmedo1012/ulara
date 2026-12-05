/**
 * auth-forms.test.tsx — the A3 law net (002-app-world-class, US3).
 *
 * Presentation-only phase: auth/session LOGIC stays byte-frozen (A3-12
 * hashes the frozen modules — any change fails here before CI books the
 * emulator). Everything else is law the screens must keep carrying:
 *
 *   · autofill audit (A3-01..06): every credential field rides the
 *     purpose→textContentType/autoComplete map (fields.tsx PURPOSE_MAP);
 *     every NON-credential text input states autoComplete="off"
 *     explicitly — the OS never guesses on a field the app didn't map.
 *   · OTP (A3-07): the oneTimeCode purpose maps oneTimeCode/sms-otp on
 *     both platforms, so the day an OTP screen lands it is correct by
 *     construction (the SMS byte-contract note lives in
 *     docs/world-class/API-REQUESTS.md).
 *   · validation timing (A3-08): useFormValidation gates live re-validation
 *     on touched/submitted — 0 errors while typing; Arabic copy comes from
 *     the zod schema messages (humanizeError for API failures), never raw
 *     exceptions.
 *   · return-key chain (A3-09) + keyboard avoidance (A3-10): the auth
 *     family renders inside FormScreen (KeyboardAware + «التالي/تم»
 *     chaining provider).
 *   · busy states (A3-11): every auth submit button carries
 *     submitLoading={busy} with an Arabic busy label — no dead ends.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const APP = join(__dirname, "..", "..");
const read = (rel: string) => readFileSync(join(APP, rel), "utf8");

const sha16 = (rel: string) =>
  createHash("sha256").update(readFileSync(join(APP, rel))).digest("hex").slice(0, 16);

/* ── A3-12: the frozen auth surface (byte-frozen for this lane) ─────── */
/* 002-app-world-class constitution A4: auth/session/offline behaviour is
   untouchable. These hashes were recorded at the phase start
   (54f1a1cf, 2026-12-06); a diff in ANY of them fails the net — if main
   legitimately evolves them, the lane rebases and re-records the hashes
   deliberately, with the new baseline SHA in the evidence column. */
const FROZEN_AUTH: Record<string, string> = {
  "src/auth/session.ts": "79e1acd227291b1b",
  "src/hooks/useSessionRecovery.ts": "4dd83032c3b17f74",
  "src/lib/tokenStorage.ts": "ba2c805903b0207f",
  "src/lib/biometric.tsx": "cd77f0c1f299115b",
};

describe("A3 law: the frozen auth surface (A3-12)", () => {
  test("session/recovery/token/biometric modules are byte-frozen", () => {
    for (const [file, hash] of Object.entries(FROZEN_AUTH)) {
      expect({ file, sha16: sha16(file) }).toEqual({ file, sha16: hash });
    }
  });
});

/* ── the autofill audit (A3-01..06) ─────────────────────────────────── */

describe("A3 law: autofill audit", () => {
  const login = read("app/auth/login.tsx");
  const register = read("app/auth/register.tsx");
  const forgot = read("app/auth/forgot-password.tsx");
  const reset = read("app/auth/reset-password.tsx");
  const onboarding = read("app/onboarding.tsx");
  const selectInst = read("app/select-institution.tsx");

  test("A3-01 login: username + password ride the purpose map", () => {
    expect(login).toContain('purpose="username"');
    expect(login).toContain('purpose="password"');
  });

  test("A3-02 register: name/email/newPassword mapped; non-credential fields opt out explicitly", () => {
    expect(register).toContain('purpose="name"');
    expect(register).toContain('purpose="email"');
    expect(register).toContain('purpose="newPassword"');
    // the three non-credential inputs NEVER let the OS guess:
    for (const label of ["رقم التسجيل الجامعي", "التخصّص", "رمز دعوة"]) {
      expect(register).toContain(label);
    }
    expect(register.match(/autoComplete="off"/g)?.length).toBeGreaterThanOrEqual(3);
  });

  test("A3-03 forgot-password: the only field is the mapped email", () => {
    expect(forgot).toContain('purpose="email"');
    expect(forgot.match(/<Field|<SecretField/g)?.length).toBe(1);
  });

  test("A3-04 reset-password: both secret fields are newPassword (strong-suggestion pairing)", () => {
    expect(reset.match(/purpose="newPassword"/g)?.length).toBe(2);
  });

  test("A3-05 onboarding: pickers and panels only — zero credential text inputs", () => {
    expect(onboarding).not.toMatch(/<Field\b|<SecretField\b|TextInput/);
  });

  test("A3-06 select-institution: the search field opts out of autofill explicitly", () => {
    expect(selectInst).toContain('autoComplete="off"');
  });

  test("A3-07 OTP: the oneTimeCode purpose maps sms-otp on Android + oneTimeCode on iOS", () => {
    const fields = read("src/components/ui/fields.tsx");
    expect(fields).toContain('oneTimeCode: { textContentType: "oneTimeCode", autoComplete: "sms-otp"');
  });
});

/* ── validation timing (A3-08) ──────────────────────────────────────── */

describe("A3 law: validation timing", () => {
  test("live re-validation is gated on touched/submitted — 0 errors while typing", () => {
    const form = read("src/components/ui/form.tsx");
    expect(form).toContain("if (touched[name] || submitted)");
  });

  test("the login schema carries Arabic copy (no raw exceptions reach the field)", () => {
    const login = read("app/auth/login.tsx");
    expect(login).toContain("أدخل البريد الإلكتروني أو رقم التسجيل.");
    expect(login).toContain("أدخل كلمة المرور.");
    expect(login).toContain("humanizeError(err)");
  });
});

/* ── return-key chain + keyboard avoidance (A3-09/10) ───────────────── */

describe("A3 law: keyboard + return-key chain", () => {
  const SCREENS = [
    "app/auth/login.tsx",
    "app/auth/register.tsx",
    "app/auth/forgot-password.tsx",
    "app/auth/reset-password.tsx",
  ];

  test("A3-09/10: the whole auth family rides FormScreen (KeyboardAware + chain provider)", () => {
    for (const f of SCREENS) {
      expect({ screen: f, hasFormScreen: read(f).includes("<FormScreen") }).toEqual({
        screen: f,
        hasFormScreen: true,
      });
    }
    const form = read("src/components/ui/form.tsx");
    expect(form).toContain("KeyboardAwareScrollView");
    expect(form).toContain("focusNext");
  });
});

/* ── onboarding polish + institution gate honesty (A3-13/14) ────────── */

describe("A3 law: onboarding polish + institution gate", () => {
  test("A3-13: exactly 4 panels, 1-tap skip, completion marks the session, boot gate fail-open", () => {
    const content = read("src/features/onboarding/onboardingContent.ts");
    expect(content).toContain("export const ONBOARDING_SCREEN_COUNT = 4");
    const onboarding = read("app/onboarding.tsx");
    // the skip escape is a real testID'd control (a tour is an offer)
    expect(onboarding).toContain('testID="onboarding-skip"');
    // completion stamps the session — the tour never re-presents
    expect(onboarding).toContain("onboardingCompletedAt: new Date().toISOString()");
    // the boot rule gates on the stamp; a missing field = treated completed
    // (fail-open: an existing user is never re-toured by a schema gap)
    const boot = read("src/components/ui/boot.tsx");
    expect(boot).toContain("onboardingCompletedAt");
    expect(boot).toContain("treated as COMPLETED");
  });

  test("A3-14: institution gate carries skeleton/error/empty states, ≥48dp rows, retry keeps input", () => {
    const sel = read("app/select-institution.tsx");
    // load: real-geometry skeleton, never a bare spinner
    expect(sel).toContain("SkeletonList");
    // pick failure: Arabic ErrorState (retry = the row stays tappable —
    // disabled only while busyId is set, never permanently)
    expect(sel).toContain("<ErrorState");
    expect(sel).toContain("disabled={busyId !== null}");
    // search miss + zero-membership empties, both honest Arabic
    expect(sel).toContain("لا مؤسّسة تطابق بحثك");
    expect(sel).toContain('room="building"');
    // row floor: minHeight 72 (≥ the 48dp touch law)
    expect(sel).toContain("minHeight: 72");
  });
});

describe("A3 law: busy/success/failure states", () => {
  test("every auth submit button carries submitLoading={busy} + an Arabic busy label", () => {
    const cases: Array<[string, string]> = [
      ["app/auth/login.tsx", "جارٍ الدخول…"],
      ["app/auth/register.tsx", "جارٍ الإنشاء…"],
      ["app/auth/forgot-password.tsx", "جارٍ الإرسال…"],
      ["app/auth/reset-password.tsx", "جارٍ الحفظ…"],
    ];
    for (const [f, busyLabel] of cases) {
      const src = read(f);
      expect({ screen: f, submitLoading: src.includes("submitLoading={busy}") }).toEqual({
        screen: f,
        submitLoading: true,
      });
      expect({ screen: f, busyLabel: src.includes(busyLabel) }).toEqual({ screen: f, busyLabel: true });
    }
  });
});
