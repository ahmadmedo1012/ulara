import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, Check, Eye, EyeOff, FlaskConical, X,
} from 'lucide-react';
import { Icon } from '../components/Icon';
import { PublicShell } from '../components/landing/r369/pages/PublicShell';
import { useLogin, useSelectInstitution } from '../hooks/useAuth';
import { listPublicInstitutions, restoreAuthSession } from '../lib/api';
import { apiErrorCode } from '../lib/format';
import { useThemeSync } from '../components/layout/ThemeToggle';
import { useLegalMeta } from './legal/LegalSheet';
import { ROLE_HOME, ROLE_LABELS } from '../lib/nav';
import { countAr } from '../lib/format';
import { authErrorView } from '../lib/authErrors';
// R320 §C — the test-account table (one easy account per job,
// @test.ly / 12345678). Single source of truth: the repo-root
// shared/testAccounts.ts re-export (physically
// backend/src/modules/auth/test-accounts.data.ts). The alias is wired
// identically in vite.config.ts, vitest.config.ts and tsconfig paths.
import {
  TEST_ACCOUNTS,
  TEST_ACCOUNT_GROUPS,
  type TestAccount,
} from '@shared/testAccounts';
// R320 §D (c2-LEGAL): the login footer's consent line — Terms +
// Privacy links only (the auth-pages' micro-module; no legal-kit
// import). NOTE (fleet): the forgot-link region above is FLOW's
// surface — this import + the footer line below are this branch's
// ONLY AuthPage edits.
import { ConsentLine } from '../components/ConsentLine';
/* r420 P5 · cinematic kinetic display titles on the auth sheets. */
import { KineticHeading } from '../components/kinetic/KineticHeading';
import { needsInstitutionChoice, useAuthStore, type AppRole, type MembershipInfo } from '../stores/auth.store';
import { isInstitutionChoiceResume, readFromPath } from '../lib/authReturnPath';
import type { ApiError } from '../lib/api';
import AuthSidePanel from '../components/landing/world/AuthSidePanel';
import { AuthCampusAtlas } from '../components/illustrations/AuthCampusAtlas';
import '../styles/auth/r397-app.css';
import '../styles/auth/world-auth.css';
import '../styles/auth/stage2-auth.css';
/* r424-a · A1: focus choreography, reserved validation seats, the
   success check-draw moment (see the sheet's header). */
import '../styles/auth/r424-auth.css';
import '../styles/auth/terminal-entry.css';

/** Login-error envelope the backend rejects with (lib/errors.ts):
 *  `{ error: { code, message } }` — the message is authored Arabic. */
type LoginErrorBody = { error?: { code?: string; message?: string } };

/** A13 P2-1: a 429 lockout is NOT a credentials problem. The generic
 *  «تحقَّق من البريد وكلمة المرور» banner actively misled students
 *  during the 10/15-min rate-limit window (they kept "fixing" a
 *  password that was fine). Detect the lockout — by status OR by the
 *  backend's TOO_MANY_REQUESTS code — and surface the honest Arabic
 *  message the backend already sends («محاولات دخول كثيرة — انتظر
 *  قليلاً ثم أعد المحاولة»). Ordered FIRST: the lockout branch wins
 *  before the generic authErrorView path (r157 F5 finding 3). */
function isRateLimitError(error: unknown): boolean {
  const ax = error as ApiError<LoginErrorBody> | null;
  return ax?.response?.status === 429 || ax?.response?.data?.error?.code === 'TOO_MANY_REQUESTS';
}

function rateLimitMessage(error: unknown): string {
  const ax = error as ApiError<LoginErrorBody> | null;
  const serverMessage = ax?.response?.data?.error?.message;
  /* r405: the backend's verbatim lockout line (D17-3) — the string and its
     em-dash are backend-owned, mirrored by api-fixtures; not mine to reword. */
  return serverMessage ?? 'محاولات دخول كثيرة — انتظر قليلاً ثم أعد المحاولة.';
}

/** Generic refusal ONLY for failures the server never answered (network)
 *  — or Latin transport prose the Arabic guard rejected. When the backend
 *  DID answer, its own Arabic message shows verbatim (authErrorView,
 *  r157 F5 / D17-3). */
const GENERIC_LOGIN_ERROR =
  'تعذَّر تسجيل الدخول. تحقَّق من البريد وكلمة المرور وتأكَّد من اتصالك بالشبكة، ثم أعد المحاولة.';

/** ULARA 1-A (2026-11-12) — the cold-boot shape: the serverless platform
 *  sleeps when idle (Neon scale-to-zero + a cold function instance), so
 *  the FIRST login after idle can fail as network silence, a 5xx, or the
 *  health surface's DB_UNAVAILABLE. These get SILENT auto-retries before
 *  any error is shown (the owner's rule: waking is not a user problem). */
function isWakingError(error: unknown): boolean {
  const ax = error as ApiError<LoginErrorBody> | null;
  if (!ax?.response) {
    /* r415: network silence is ONLY a cold boot when the client itself
     * is online — an offline visitor was auto-retried twice and then
     * shown «الخادم يستيقظ من السبات», blaming a sleeping server for
     * the visitor's own dead connection. Offline falls through to the
     * honest generic error, which already names the network
     * («تأكَّد من اتصالك بالشبكة»). navigator.onLine is best-effort;
     * a false "online" degrades to the old waking path. */
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return true; // network silence while online — cold boot / wake
  }
  const status = ax.response.status;
  return (status ?? 0) >= 500 || ax.response.data?.error?.code === 'DB_UNAVAILABLE';
}

const WAKING_MESSAGE =
  'الخادم يستيقظ من السبات: أول طلب بعد فترة خمول قد يستغرق لحظات. أعد المحاولة بعد قليل.';

const COLD_RETRIES = 2;
const COLD_RETRY_DELAYS_MS = [2500, 5000] as const;

const loginSchema = z.object({
  // Validation-first «مطلوب» (r157 F5): empty / whitespace-only input is
  // answered with the ONE word that names the problem, before any shape
  // check — same grammar as the register schema (D17-4). The value is
  // trimmed before length (the identifier is sent trimmed, matching the
  // backend's loginSchema), and email SHAPE is only checked when the
  // field contains '@' (it also accepts university reg numbers).
  email: z
    .string()
    .trim()
    .min(1, 'مطلوب')
    .max(120, 'الحقل طويل جداً')
    .refine(
      (v) => v.includes('@') ? z.string().email().safeParse(v).success : true,
      { message: 'بريد إلكتروني غير صالح' },
    ),
  password: z.string().min(1, 'مطلوب'),
});
type LoginInputs = z.infer<typeof loginSchema>;

/** Test accounts (R320 §C) — the demo panel's data lives in the SHARED
 *  table (one easy account per job, `@test.ly` / `12345678`); the old
 *  per-role DEMO_EMAIL/DEMO_PASSWORD constants are retired.
 *
 *  Visibility gate — `VITE_SHOW_TEST_ACCOUNTS`: DEFAULT ON while the
 *  project is in development (absent env var = SHOW); the panel can be
 *  hidden everywhere by building with `VITE_SHOW_TEST_ACCOUNTS=0`
 *  (Vite replaces the expression statically, so the `'0'` build folds
 *  the gate to a constant and dead-code-eliminates the panel). The
 *  read lives INSIDE the component so the test belt can stub the env
 *  per-render.
 *
 *  R322 → OWNER RULE (2026-11-12) — the panel starts OPEN in EVERY
 *  build (development AND production): the panel is the documented
 *  entry for the platform's development phase, and hiding it behind a
 *  chip cost the owner a working login while a rotated password
 *  looked like a broken login. Only the explicit
 *  `VITE_SHOW_TEST_ACCOUNTS=0` removes the panel entirely. */
const showTestAccounts = () => import.meta.env.VITE_SHOW_TEST_ACCOUNTS !== '0';

/** The demo panel's initial state: OPEN in every build (the owner's
 *  2026-11-12 rule — see showTestAccounts above). */
/** r403 A2 — the demo panel opens by default only where it has room.
 *  At ≤920 (the phone/portrait sheet) it starts CLOSED behind the
 *  «حسابات للتجربة» button directly under the submit: the panel is
 *  388px tall, so an open one was always sliced mid-row by the 844px
 *  fold, with a credentials line cut in half. Closed, the first screen
 *  ends with the form's own end; opened, the panel renders whole. */
const demoOpenByDefault = () =>
  typeof window === 'undefined' ? true : !window.matchMedia('(max-width: 920px)').matches;

export default function AuthPage() {
  useThemeSync();
  /* r424 L5 — per-route share card (was the landing's global card).
     r424-a · A7: the meta hook owns the tab title as its SINGLE
     usePageTitle call — a second standalone call here broke the
     restore-on-unmount chain (route-titles-coverage). */
  useLegalMeta({
    title: 'تسجيل الدخول',
    path: '/auth',
    ogImage: 'auth',
    description: 'سجّل دخولك إلى أُلارا بحسابك الجامعي: مقرراتك وجدولك واختباراتك ونتائجك في مكان واحد.',
  });
  const SHOW_TEST_ACCOUNTS = showTestAccounts();
  const navigate = useNavigate();
  const location = useLocation();
  const returnPath = readFromPath(location.state);
  const recoveryReturnState = returnPath ? { from: { pathname: returnPath } } : undefined;
  const login = useLogin();
  const selectInstitution = useSelectInstitution();
  const [showPassword, setShowPassword] = useState(false);
  /* r424-a · A1 — the success moment: on a granted login the submit
     morphs into a drawn check for one beat (550ms, the sheet's
     stroke animation) BEFORE the route changes — the success is
     SEEN, not just navigated past. Failure paths never set it. */
  const [succeeded, setSucceeded] = useState(false);
  const SUCCESS_BEAT_MS = 550;
  // Both credential sign-in and reload recovery use the same server-confirmed
  // chooser. Persisted display context cannot populate this list.
  const pendingSelection = useAuthStore((session) => needsInstitutionChoice(session) ? session.memberships : null);
  const [verifyingChoiceSession, setVerifyingChoiceSession] = useState(false);
  const choiceBusy = selectInstitution.isPending || verifyingChoiceSession;
  const institutionHeadingRef = useRef<HTMLHeadingElement>(null);
  const attemptedChoice = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (pendingSelection) institutionHeadingRef.current?.focus();
  }, [pendingSelection]);
  useEffect(() => {
    const control = attemptedChoice.current;
    // Native disabled can drop focus while the server checks membership.
    // Return to that choice on refusal, without stealing moved focus.
    if (selectInstitution.isError && !choiceBusy && control?.isConnected && document.activeElement === document.body) {
      control.focus();
    }
  }, [choiceBusy, selectInstitution.isError]);
  // R321 §A8 + R322 A8-prod — the demo panel starts OPEN while the
  // project is in development (the owner's one-tap-per-job rule: first
  // tap fills, second tap enters); a PRODUCTION build starts with the
  // collapsed chip (still one tap away) unless
  // VITE_SHOW_TEST_ACCOUNTS=1 pins it open. The gate is still
  // SHOW_TEST_ACCOUNTS: build with VITE_SHOW_TEST_ACCOUNTS=0 and the
  // panel (open state included) never mounts. The collapse affordance
  // stays for a quiet sheet.
  const [demoHintOpen, setDemoHintOpen] = useState(
    SHOW_TEST_ACCOUNTS && demoOpenByDefault(),
  );
  /* F-2 (ux-a11y 2026-12-11): the demo panel had no keyboard dismissal
   * and no landmark semantics — the only close affordances were the
   * small X and the reopen chip. Esc inside the panel (or the close
   * button) collapses it and returns focus to the reopen chip; the
   * pending-focus effect below runs AFTER the chip re-mounts (the
   * state flip unmounts the panel and mounts the chip in the same
   * commit). role="region" + aria-label make the block a named,
   * navigable landmark for SR users. No visual change. */
  const demoReopenRef = useRef<HTMLButtonElement | null>(null);
  const demoFocusChipRef = useRef(false);
  useEffect(() => {
    if (demoHintOpen || !demoFocusChipRef.current) return;
    demoFocusChipRef.current = false;
    demoReopenRef.current?.focus();
  }, [demoHintOpen]);
  const closeDemoHint = () => {
    demoFocusChipRef.current = true;
    setDemoHintOpen(false);
  };
  useEffect(() => {
    if (!demoHintOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      closeDemoHint();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [demoHintOpen]);
  // R320 §C — which test account's credentials currently fill the form
  // (that row's button flips from «تعبئة» to «دخول» — the second tap
  // submits). Null = nothing filled yet.
  const [filledEmail, setFilledEmail] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const loginForm = useForm<LoginInputs>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // After login, resume the deep link the visitor came for (e.g. a college
  // page from the landing popover) — fall back to the role home.
  const navigateAfterLogin = (role: AppRole) => {
    navigate(returnPath ?? ROLE_HOME[role], { replace: true });
  };

  // r180 (REG_NUMBER_AMBIGUOUS recovery): the same reg-number can be
  // registered in several institutions (the seed deliberately proves
  // it: UZ-2024-00001 lives in both demo institutions). The backend
  // login accepts an institutionSlug hint — when it answers 400
  // REG_NUMBER_AMBIGUOUS the form grows ONE institution select (the
  // public /institutions list) and the next submit carries the choice;
  // email login never hits this path.
  const [ambiguitySlug, setAmbiguitySlug] = useState('');
  const ambiguity = login.isError && apiErrorCode(login.error) === 'REG_NUMBER_AMBIGUOUS';
  const institutions = useQuery({
    queryKey: ['institutions'],
    queryFn: listPublicInstitutions,
    enabled: ambiguity,
    staleTime: 5 * 60_000,
  });

  // ULARA 1-A: wakingAttempt > 0 while a silent cold-start retry sleeps
  // (drives the button label + the polite status line — never an error).
  const [wakingAttempt, setWakingAttempt] = useState(0);
  const retryVisit = useRef<{ left: boolean } | null>(null);
  useLayoutEffect(() => {
    const visit = { left: false };
    retryVisit.current = visit;
    // End this visit at route commit, before a queued backoff can dispatch.
    return () => { visit.left = true; };
  }, []);

  const onLogin = loginForm.handleSubmit(async (values) => {
    const visit = retryVisit.current;
    const payload = {
      ...values,
      ...(ambiguitySlug ? { institutionSlug: ambiguitySlug } : {}),
    };
    for (let attempt = 0; attempt <= COLD_RETRIES; attempt++) {
      if (attempt > 0) {
        setWakingAttempt(attempt);
        await new Promise((r) => setTimeout(r, COLD_RETRY_DELAYS_MS[attempt - 1]));
        if (visit?.left) return;
      }
      try {
        const result = await login.mutateAsync(payload);
        setWakingAttempt(0);
        if (needsInstitutionChoice(useAuthStore.getState())) return;
        setSucceeded(true);
        await new Promise((r) => setTimeout(r, SUCCESS_BEAT_MS));
        navigateAfterLogin(useAuthStore.getState().user?.role ?? result.user.role);
        return;
      } catch (err) {
        // A real refusal (401/403/429) shows its banner immediately;
        // a waking failure retries silently. On the LAST attempt the
        // error stays in the mutation state — the banner shows it.
        if (!isWakingError(err) || attempt === COLD_RETRIES) {
          setWakingAttempt(0);
          return;
        }
        if (visit?.left) return; // a dispatched request may finish, but cannot start another
        login.reset(); // keep the retry SILENT — no error flash between attempts
      }
    }
  });

  /** r178: commit the visitor's institution choice — POST
   *  /auth/select-institution mints a context-bearing token; only then
   *  does the post-login navigation fire (same deep-link resume as a
   *  direct login). Failures keep the chooser mounted with the
   *  server's Arabic message (403 INSTITUTION_CONTEXT_INVALID et al). */
  const onChooseInstitution = async (membership: MembershipInfo, control: HTMLButtonElement) => {
    attemptedChoice.current = control;
    try {
      const res = await selectInstitution.mutateAsync({
        institutionId: membership.institutionId,
      });
      if (isInstitutionChoiceResume(location.state)) return;
      setSucceeded(true);
      await new Promise((r) => setTimeout(r, SUCCESS_BEAT_MS));
      navigateAfterLogin(useAuthStore.getState().user?.role ?? res.user.role);
    } catch (error) {
      if ((error as ApiError | null)?.response?.status !== 401) return;
      // The chooser can remain open past the access-token lifetime. Check the
      // existing session once; never replay a selection with a different token.
      setVerifyingChoiceSession(true);
      try {
        await restoreAuthSession();
        if (needsInstitutionChoice(useAuthStore.getState())) selectInstitution.reset();
      } finally {
        setVerifyingChoiceSession(false);
      }
    }
  };

  /** R320 §C → OWNER RULE (2026-11-12) — QUICK LOGIN: one tap fills the
   *  form AND submits it (the row keeps its filled highlight). Manual
   *  typing stays first-class; the button is the documented fast path. */
  const quickLoginTestAccount = (account: TestAccount) => {
    loginForm.setValue('email', account.email, { shouldValidate: false });
    loginForm.setValue('password', account.password, { shouldValidate: false });
    setFilledEmail(account.email);
    // setValue lands synchronously in RHF state; the frame boundary
    // guarantees requestSubmit reads the updated fields.
    requestAnimationFrame(() => formRef.current?.requestSubmit());
  };

  // r157 F5 (finding 5 — alert storm): field-level errors are
  // aria-describedby-ONLY now (announced on focus, never shouted); ONE
  // polite summary line below counts them with countAr.
  const errors = loginForm.formState.errors;
  const issueCount = [errors.email, errors.password].filter(Boolean).length;

  // D17-3 via authErrorView: when the backend answered, ITS Arabic
  // message wins verbatim (401 «البريد الإلكتروني أو كلمة المرور غير
  // صحيحة», 403 «هذا الحساب معطّل…»); the generic line is for network
  // silence only.
  const authFailure = authErrorView(login.error);

  /* r369 slice B · T5 — the auth sheets ride the warm world: PublicShell
     chrome (nav + skip-link + main#main + footer) replaces the retired
     drafting frame/marks/grain and the auth-top bar. Form logic, copy,
     the demo table and the consent line are UNTOUCHED. */
  return (
    <PublicShell>
      <div className="p369-t5 auth-terminal" data-auth-entry>
      <div className="auth-center">
        {/* world/2 (P4): the illustrated side panel rides the start side
            on desktop — hidden below 1024px by CSS. Form logic untouched. */}
        <AuthSidePanel art={<AuthCampusAtlas />} />
        {/* R315 (K-I): the centred CARD is dissolved — the sheet column
            sits directly on the framed paper; the ruled cell composition
            carries all the structure (auth.css §2/§4). */}
        <div className="auth-card">

          {/* the mono micro-label row — the drawing sheet's identity
              line (Latin/technical chrome, dir=ltr run, decorative). */}

          {pendingSelection ? (
            <>
              {/* r178 (multi-institution): institution selection step —
                  the login succeeded but the account holds MORE THAN ONE
                  active membership and no auto-selected context. The
                  visitor commits to one institution for this session
                  (same sheet, same chrome; the ruled role-row grammar the
                  register page's chooser owns — no new styles). */}
              <div className="auth-form-header">
                <span className="auth-meta">(اختيار المؤسسة)</span>
                <h1 className="auth-form-title" tabIndex={-1} ref={institutionHeadingRef}>
                  <KineticHeading className="kh-cine" text="اختر مؤسستك" />
                </h1>
                <p className="auth-form-sub">
                  حسابك عضو في أكثر من مؤسسة تعليمية. اختر المؤسسة التي ستعمل ضمنها في هذه الجلسة.
                </p>
              </div>

              <div className="role-card-grid auth-institution-choices" role="group" aria-label="اختيار المؤسسة">
                {pendingSelection.filter((membership) => membership.isActive).map((membership, i) => (
                  <button
                    key={membership.institutionId}
                    type="button"
                    className="role-card"
                    onClick={(event) => void onChooseInstitution(membership, event.currentTarget)}
                    disabled={choiceBusy}
                  >
                    <span className="role-card-index" dir="ltr" aria-hidden="true">
                      [{String(i + 1).padStart(2, '0')}]
                    </span>
                    <span className="role-card-body">
                      <span className="role-card-title">{membership.name}</span>
                      <span className="role-card-sub">
                        {ROLE_LABELS[membership.role] ?? <bdi>{membership.role}</bdi>}
                      </span>
                    </span>
                    <span className="role-card-arrow"><Icon icon={ArrowLeft} size={16} /></span>
                  </button>
                ))}
              </div>

              {selectInstitution.isError && !verifyingChoiceSession && (
                <div className="auth-error" role="alert">
                  <Icon icon={AlertCircle} size={16} />
                  <span>
                    {/* D17-3: the backend's own Arabic message verbatim
                        (403 INSTITUTION_CONTEXT_INVALID «عضوية المؤسسة
                        غير نشطة أو غير صالحة»…); the generic line only
                        when the server never answered. */}
                    {authErrorView(selectInstitution.error).serverMessage ?? GENERIC_LOGIN_ERROR}
                  </span>
                </div>
              )}

              {/* sr-only pending mirror (r157 F5 contract): the disabled
                  buttons are silent — this polite region announces the
                  verification while the selection request is in flight. */}
              {choiceBusy && (
                <span className="sr-only" role="status" aria-live="polite">
                  جارٍ التحقق من العضوية…
                </span>
              )}
            </>
          ) : (
            <>
          <div className="auth-form-header">
            {/* imm-5 journey alignment: the landing scenes' coded
                metadata voice as a quiet eyebrow over the title
                (.auth-meta, mono metric role). A real Arabic phrase —
                journey-meta precedent — so it stays in the accessibility
                tree, unlike the bento's purely decorative code badges. */}
            <span className="auth-meta">بوابة المنصّة</span>
            {/* R315 (K-I): the heavy tight display heading — NO tashkeel
                (the tanween on «مرحباً» is dropped per the owner sheet
                rule), lh ~1, two lines max, joins never tracked. */}
            <h1 className="auth-form-title"><KineticHeading className="kh-cine" text="مرحبا بعودتك" /></h1>
            <p className="auth-form-sub">
              {/* r183-B8 (A5 finding 2): journey-aware wall copy — a
                  visitor bounced here by a protected route (or a public
                  college CTA carrying state.from, r183-B3) is told the
                  login resumes THE page they asked for; a plain visit
                  keeps the platform pitch. readFromPath keeps the
                  condition honest: only a real in-app from-path (the
                  exact thing navigateAfterLogin will resume) counts. */}
              {returnPath
                ? 'سجّل الدخول للمتابعة إلى الصفحة التي طلبها.'
                : 'سجِّل دخولك للوصول إلى مقرَّراتك ومواردك الأكاديمية.'}
            </p>
          </div>

          {/* R315 (K-I): the ruled cell composition — every field a
              hairline-separated row: mono [NN] index + Arabic label +
              the control filling the row. Transparent inputs, no icons
              inside them; errors are mono red micro-labels beside
              their row (describedby-only, r157 F5). */}
          <form onSubmit={onLogin} noValidate className="auth-form" ref={formRef}>
            <div className="auth-cells">
              <div className="auth-cell">
                <span className="auth-cell-index" aria-hidden="true">[01]</span>
                <label htmlFor="auth-email" className="form-label">البريد الإلكتروني أو رقم القيد</label>
                <div className="auth-cell-control">
                  {/* dir="ltr": accepts university IDs like 2024-CS-1234 —
                      Latin/digit runs must not be bidi-scrambled by the RTL page. */}
                  <input
                    id="auth-email"
                    type="text"
                    dir="ltr"
                    className="input auth-input"
                    placeholder="البريد أو رقم القيد"
                    autoComplete="username"
                    inputMode="email"
                    enterKeyHint="next"
                    aria-invalid={!!loginForm.formState.errors.email}
                    aria-describedby={loginForm.formState.errors.email ? 'auth-email-error' : undefined}
                    {...loginForm.register('email')}
                  />
                  {/* r359 grammar #6 — the tiny mono caption under the
                      control (Latin run, dir=ltr, decorative). */}
                  <span className="auth-micro" dir="ltr" aria-hidden="true">TEXT · 48PX</span>
                  {/* describedby-only (r157 F5): the span keeps its id/contract
                      for aria-describedby wiring, but no longer role="alert" —
                      the ONE summary line below is the announcement. */}
                  {/* r424-a · A1: the seat is ALWAYS mounted (empty =
                      reserved min-height in r424-auth.css) so the
                      message rises into place with zero layout shift;
                      the id rides only via aria-describedby when an
                      error actually exists (unchanged wiring). */}
                  <span id="auth-email-error" className="auth-field-error">
                    {loginForm.formState.errors.email?.message}
                  </span>
                </div>
              </div>

              <div className="auth-cell">
                <span className="auth-cell-index" aria-hidden="true">[02]</span>
                <label htmlFor="auth-password" className="form-label">كلمة المرور</label>
                <div className="auth-cell-control">
                  <div className="auth-input-wrap has-toggle">
                    {/* dir="ltr": passwords are overwhelmingly Latin runs; the
                        caret and masked glyphs must not bidi-flip in RTL. */}
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      className="input auth-input"
                      placeholder="••••••••"
                      autoComplete="current-password"
                      enterKeyHint="go"
                      aria-invalid={!!loginForm.formState.errors.password}
                      aria-describedby={loginForm.formState.errors.password ? 'auth-password-error' : undefined}
                      {...loginForm.register('password')}
                    />
                    <button
                      type="button"
                      className="auth-input-toggle"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    >
                      <Icon icon={showPassword ? EyeOff : Eye} size={16} />
                    </button>
                  </div>
                  {/* r359 grammar #6 — the tiny mono caption under the
                      control (Latin run, dir=ltr, decorative). */}
                  <span className="auth-micro" dir="ltr" aria-hidden="true">PASS · 48PX</span>
                  <span id="auth-password-error" className="auth-field-error">
                    {loginForm.formState.errors.password?.message}
                  </span>
                  {/* the forgot-password action belongs to the password row
                      (R315 seat; the DOM order keeps the pinned
                      toggle → forgot keyboard sequence). R320 §D: the
                      T-6 «راجع مرشدك» notice is retired — the real
                      flow (/auth/forgot-password) owns the door now. */}
                  <div className="auth-forgot-row">
                    <Link to="/auth/forgot-password" state={recoveryReturnState} className="auth-forgot">
                      نسيت كلمة المرور؟
                    </Link>
                  </div>
                </div>
              </div>

              {/* r180: the ambiguity recovery select — mounted only while
                  the last submit answered REG_NUMBER_AMBIGUOUS; choosing an
                  institution and resubmitting sends the slug hint.
                  r305 (2-a): the lookup gets the SAME first-class load
                  contract as the register page's institution field
                  (audit 0-b P0-4 — never a silently empty select): the
                  failed query shows the honest Arabic alert with a retry
                  (the same .auth-error/.auth-retry-link grammar), while
                  the loading state stays the select's own placeholder
                  option. No API semantic changes — the choice still
                  rides the next submit as institutionSlug. */}
              {ambiguity && (
                <div className="auth-cell">
                  <span className="auth-cell-index" aria-hidden="true">[03]</span>
                  <label htmlFor="auth-ambiguity-institution" className="form-label">مؤسستك</label>
                  <div className="auth-cell-control">
                    {institutions.isError ? (
                      <div className="auth-error" role="alert">
                        <Icon icon={AlertCircle} size={16} />
                        <span>تعذّر تحميل المؤسسات؛ تحقّق من اتصالك بالشبكة.</span>
                        <button
                          type="button"
                          className="auth-retry-link"
                          onClick={() => void institutions.refetch()}
                        >
                          إعادة المحاولة
                        </button>
                      </div>
                    ) : (
                      <select
                        id="auth-ambiguity-institution"
                        className="auth-input"
                        value={ambiguitySlug}
                        onChange={(e) => setAmbiguitySlug(e.target.value)}
                        disabled={institutions.isLoading}
                      >
                        <option value="">{institutions.isLoading ? 'جارٍ تحميل المؤسسات…' : 'اختر المؤسسة…'}</option>
                        {(institutions.data ?? []).map((i) => (
                          <option key={i.id} value={i.slug}>{i.name}</option>
                        ))}
                      </select>
                    )}
                    <span className="auth-micro" dir="ltr" aria-hidden="true">SEL · 48PX</span>
                  </div>
                </div>
              )}
            </div>

            {login.isError && (
              <div className="auth-error" role="alert">
                <Icon icon={AlertCircle} size={16} />
                <span>
                  {/* A13 P2-1 first (the lockout copy must name the lockout);
                      then D17-3: the backend's own Arabic message verbatim;
                      the generic line only when the server never answered. */}
                  {isRateLimitError(login.error)
                    ? rateLimitMessage(login.error)
                    : isWakingError(login.error)
                      ? WAKING_MESSAGE
                      : (authFailure.serverMessage ?? GENERIC_LOGIN_ERROR)}
                  {isWakingError(login.error) && (
                    <button
                      type="button"
                      className="auth-retry-link"
                      onClick={() => formRef.current?.requestSubmit()}
                    >
                      إعادة المحاولة
                    </button>
                  )}
                </span>
              </div>
            )}

            {/* ONE polite summary (r157 F5 finding 5): a single status
                line counts the validation problems — instead of every
                field error firing its own role="alert" (a 7-alert storm
                on the register page). */}
            {issueCount > 0 && (
              <p className="auth-form-summary" role="status" aria-live="polite">
                {countAr(issueCount, ['مشكلة واحدة', 'مشكلتان', 'مشاكل', 'مشكلة'])} في النموذج؛ راجع الحقول المعلّمة ثم أعد المحاولة.
              </p>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={login.isPending || wakingAttempt > 0 || succeeded}
              aria-busy={login.isPending || wakingAttempt > 0}
              data-success={succeeded || undefined}
            >
              {succeeded ? (
                <>
                  <span className="auth-success-check" aria-hidden="true">
                    <Icon icon={Check} size={22} strokeWidth={2.6} />
                  </span>
                  <span>تم الدخول</span>
                </>
              ) : wakingAttempt > 0 ? (
                <>
                  <span className="spinner" aria-hidden />
                  <span>الخادم يستيقظ… إعادة محاولة تلقائية</span>
                </>
              ) : login.isPending ? (
                <>
                  <span className="spinner" aria-hidden />
                  <span>جارٍ الدخول…</span>
                </>
              ) : (
                <>
                  {/* r359 grammar #4 — the primary's label ROLLS one line
                      up on hover/focus (the .auth-roll stack; the
                      aria-hidden duplicate never enters the a11y tree). */}
                  <span className="auth-roll">
                    <span className="auth-roll-line">تسجيل الدخول</span>
                    <span className="auth-roll-line" aria-hidden="true">تسجيل الدخول</span>
                  </span>
                  <Icon icon={ArrowLeft} size={16} />
                </>
              )}
            </button>

            {/* sr-only pending mirror (r157 F5): aria-busy alone is silent;
                this polite region mounts with «جارٍ التحقق…» while the
                request is in flight, so the flip to busy is announced —
                without adding visible chrome. */}
            {login.isPending && (
              <span className="sr-only" role="status" aria-live="polite">
                جارٍ التحقق…
              </span>
            )}

            {SHOW_TEST_ACCOUNTS && !demoHintOpen && (
              <button
                ref={demoReopenRef}
                type="button"
                className="auth-demo-hint-reopen"
                onClick={() => setDemoHintOpen(true)}
              >
                <Icon icon={FlaskConical} size={16} />
                <span>حسابات للتجربة</span>
              </button>
            )}

            {SHOW_TEST_ACCOUNTS && demoHintOpen && (
              <div className="auth-demo-hint" role="region" aria-label="حسابات جاهزة للتجربة السريعة">
                <div className="auth-demo-hint-head">
                  <Icon icon={FlaskConical} size={16} />
                  <span>حسابات جاهزة للتجربة السريعة</span>
                  <button
                    type="button"
                    className="auth-demo-hint-close"
                    onClick={closeDemoHint}
                    aria-label="إخفاء لوحة الحسابات"
                  >
                    <Icon icon={X} size={16} />
                  </button>
                </div>
                <p className="auth-demo-hint-body">
                  حساب واحد لكل دور: اضغط «دخول سريع» لتدخل به فورًا، أو عبّئ الحقول يدويًا.
                </p>
                {/* R320 §C — the hairline-cell account table (ds sheet
                    grammar: 1px hairline rows, square cells, radius 0,
                    mono credentials), grouped التعليم / الحوكمة / النظام
                    (R321 §A7 — the governance bucket is «الحوكمة», never
                    the retired office label). Data is the shared
                    test-account table — never forked
                    here. The password is VISIBLE by design: these are
                    published test credentials. */}
                <div className="auth-demo-table">
                  {TEST_ACCOUNT_GROUPS.map((group) => (
                    <div className="auth-demo-group" key={group}>
                      <div className="auth-demo-group-head">
                        <span className="auth-demo-group-label">{group}</span>
                        <span className="auth-demo-group-rule" aria-hidden="true" />
                      </div>
                      {TEST_ACCOUNTS.filter((a) => a.group === group).map((account, i) => (
                        <div
                          className={filledEmail === account.email ? 'auth-demo-row is-filled' : 'auth-demo-row'}
                          key={account.email}
                        >
                          <span className="auth-demo-row-index" dir="ltr" aria-hidden="true">
                            [{String(i + 1).padStart(2, '0')}]
                          </span>
                          <span className="auth-demo-row-job">{account.job}</span>
                          <span className="auth-demo-row-creds">
                            <bdi dir="ltr" className="auth-demo-cred">{account.email}</bdi>
                            <bdi dir="ltr" className="auth-demo-cred auth-demo-cred-pw">{account.password}</bdi>
                          </span>
                          <button
                            type="button"
                            className="auth-demo-fill"
                            onClick={() => quickLoginTestAccount(account)}
                            disabled={login.isPending || wakingAttempt > 0}
                            aria-label={`دخول سريع بحساب ${account.job}`}
                          >
                            دخول سريع
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* r183-B3 (A5 P1-1): the register prompt forwards the LIVE
                location.state — a visitor who landed here from a public
                college CTA (state.from) keeps the deep link through the
                login→register hop, instead of silently dropping it at the
                door. */}
            <p className="auth-register-prompt">
              ليس لديك حساب؟ <Link to="/auth/register" state={location.state} className="auth-register-link">أنشئ حسابك الآن</Link>
            </p>
          </form>
            </>
          )}
        </div>
      </div>

      <footer className="auth-bottom">
        {/* r177 → r191: the platform's own identity; the operator-rejected
            provenance slogan is gone — the honest identity stays. */}
        <strong>منصّة تعليمية مستقلّة</strong>
        {/* R320 §D (c2-LEGAL): the login footer's consent line — the same
            two links the register flow acknowledges, at the door the
            returning visitor actually uses. */}
        <ConsentLine prefix="بتسجيل الدخول أنت توافق على" />
      </footer>
      </div>
    </PublicShell>
  );
}
