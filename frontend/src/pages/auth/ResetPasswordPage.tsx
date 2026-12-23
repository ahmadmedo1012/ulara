import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../lib/routes';
import {
  AlertCircle, ArrowLeft, ArrowRight, Check, Eye, EyeOff,
} from 'lucide-react';
import { Icon } from '../../components/Icon';
/* r420 P5 · cinematic kinetic display titles. */
import { KineticHeading } from '../../components/kinetic/KineticHeading';
import { useResetPassword } from '../../hooks/useAuth';
import { useThemeSync } from '../../components/layout/ThemeToggle';
import { authErrorView } from '../../lib/authErrors';
import { isCommonPassword } from '../../lib/commonPasswords';
import { PasswordStrengthHint } from './password-strength';
import { PublicShell } from '../../components/landing/r369/pages/PublicShell';
/* r424-a · A7 — the login sheet's own language, whole: split-screen
   side panel + the r424 cinematic layer (focus choreography,
   reserved validation seats, drawn success check). */
import AuthSidePanel from '../../components/landing/world/AuthSidePanel';
import { AuthCampusAtlas } from '../../components/illustrations/AuthCampusAtlas';
import { useLegalMeta } from '../legal/LegalSheet';
import '../../styles/auth/stage2-auth.css';
import '../../styles/auth/r424-auth.css';

/**
 * R320 §D (PAGES-GAP §5) — خطوة 2: /auth/reset-password?token=…
 *
 * قواعد الصفحة (ملزمة):
 *  - التحقق من الصلاحية معروضًا بأمانة: رابط مجهول/منتهي/مُستهلك كلها
 *    حالة واحدة نهائية «الرابط غير صالح أو انتهت صلاحيته» مع باب طلب
 *    رابط جديد — لا تُميّز الصفحة بين الأسباب الثلاثة (لا وحي الروابط).
 *  - سياسة كلمة المرور الحقيقية مرآةً عن الخلفية (12–72 + قائمة
 *    الشائعة — نفس عقد useChangePassword/RegisterPage)، والنسخ
 *    مكتوبة من سلوك الكود الفعلي.
 *  - النجاح يُخفي الاستمارة ويعرض تأكيدًا هادئًا ثم يعيد الزائر إلى
 *    /auth بعد 2.4 ثانية — الجلسات القديمة (إن وُجدت) أُبطلت جميعًا
 *    من الخلفية (tokenVersion bump) فتسجيل الدخول من جديد هو الخطوة
 *    التالية الصادقة الوحيدة.
 *
 * Sheet grammar: AuthPage's own (same as ForgotPasswordPage — the two
 * pages share the flow, so they share the sheet).
 */

/** The REAL policy mirror (backend passwordSchema: 12–72 + blocklist) —
 * the reset flow NEVER accepts a demo bypass: the new password is a
 * real credential. Same Arabic messages the backend's 400 carries. */
const newPasswordSchema = z
  .string()
  .min(12, '12 حرفًا على الأقل')
  .max(72, '72 حرفًا كحدّ أقصى')
  .refine((pw) => !isCommonPassword(pw), {
    message: 'كلمة المرور شائعة جدًا؛ اختر واحدة أقل توقّعًا',
  });

const resetFormSchema = z
  .object({
    password: newPasswordSchema,
    confirm: z.string().min(1, 'مطلوب'),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: 'التأكيد لا يطابق كلمة المرور',
  });
type ResetInputs = z.infer<typeof resetFormSchema>;

/** ONE terminal state for every dead link — unknown, expired or used
 * are indistinguishable by design (PAGES-GAP §5: no token-oracle). */
const INVALID_TOKEN_TITLE = 'الرابط غير صالح أو انتهت صلاحيته';
const INVALID_TOKEN_BODY =
  'روابط الاستعادة تُستخدم مرة واحدة وتنتهي صلاحيتها بعد 30 دقيقة. اطلب رابطًا جديدًا وأعد المحاولة.';

/** Generic refusal ONLY for failures the server never answered (network). */
const GENERIC_RESET_ERROR =
  'تعذّر تحديث كلمة المرور؛ تحقّق من اتصالك بالشبكة ثم أعد المحاولة.';

/** Success → back to the login sheet: fast enough to feel guided, slow
 * enough to read the confirmation (2.4s). */
const SUCCESS_REDIRECT_MS = 2_400;

export default function ResetPasswordPage() {
  useThemeSync();
  /* r415: the success redirect timer is cancellable — an unmount (the
   * visitor clicked through manually, navigated away) must not fire a
   * redundant navigate() from a dead page. */
  const redirectTimer = useRef(0);
  const successHeading = useRef<HTMLHeadingElement>(null);
  /* r424-a · A7 (lead L5 follow-up) — per-route share card, family
     'auth'; the description is this page's own sub copy. The hook
     owns the tab title (single usePageTitle — restore chain). */
  useLegalMeta({
    title: 'تعيين كلمة مرور جديدة',
    path: '/auth/reset-password',
    ogImage: 'auth',
    description: 'اختر كلمة مرور قوية لحسابك: من 12 إلى 72 حرفًا، وليست من الكلمات الشائعة.',
  });
  const [params] = useSearchParams();
  const token = (params.get('token') ?? '').trim();
  const navigate = useNavigate();
  const resetPassword = useResetPassword();
  const [succeeded, setSucceeded] = useState(false);
  /* r405 · W3 — the same show/hide states the login/register sheets
   * carry; each password cell owns its own toggle. */
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const form = useForm<ResetInputs>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await resetPassword.mutateAsync({ token, password: values.password });
      setSucceeded(true);
      redirectTimer.current = window.setTimeout(
        () => navigate(ROUTES.auth, { replace: true }),
        SUCCESS_REDIRECT_MS,
      );
    } catch {
      /* banner below — the backend's ONE generic Arabic refusal for every
       * dead token (D17-3: verbatim), or the network line */
    }
  });

  useEffect(() => () => window.clearTimeout(redirectTimer.current), []);

  useEffect(() => {
    if (!succeeded) return;
    // The removed form can leave a phone scrolled below the confirmation.
    const heading = successHeading.current;
    heading?.focus({ preventScroll: true });
    if (typeof heading?.scrollIntoView === 'function') {
      heading.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }, [succeeded]);

  /* A structurally-absent token never reaches the form: our links carry
   * ?token=<43 chars>; an empty/garbage query is the terminal invalid
   * state directly (the backend would refuse it identically — one
   * message, no oracle — so the page saves the round trip).
   * A REFUSED submit (the backend's generic 400) flips the same terminal
   * state; a network failure (server never answered) keeps the form +
   * its banner — a dead transport is not a dead link.
   * r415: a 429 is also not a dead link — the endpoint is rate-limited
   * (resetPasswordRateLimiter), and the throttle's Arabic message must
   * reach the visitor ON the form («عدد كبير من المحاولات…»), not
   * destroy a page whose token is perfectly valid. */
  const refusedStatus =
    ((resetPassword.error as { response?: { status?: number } } | null)?.response?.status) ?? 0;
  const serverRefused =
    resetPassword.isError &&
    refusedStatus !== 429 &&
    authErrorView(resetPassword.error).serverMessage !== undefined;
  const linkIsDead = !token || (serverRefused && !succeeded);

  return (
    /* r369 slice B · T5 — PublicShell chrome replaces the retired
       drafting frame/marks/grain + auth-top bar; the back-to-login
       link moves into the in-column flow bar. Logic untouched. */
    <PublicShell>
      <div className="p369-t5" data-auth-entry>
      <div className="auth-flowbar">
        <Link to="/auth" className="auth-back-home">
          <Icon icon={ArrowRight} size={16} />
          العودة إلى تسجيل الدخول
        </Link>
      </div>
      <div className="auth-center auth-recovery-center">
        <AuthSidePanel art={<AuthCampusAtlas />} />
        <div className="auth-card">

          {succeeded ? (
            <>
              <div className="auth-form-header">
                <span className="auth-meta">(تمّ بنجاح)</span>
                {/* r424-a · A7: the success moment — a drawn check
                    seal as the confirmation lands (the A1 stroke,
                    at seal scale). The 2.4s redirect is unchanged. */}
                <span className="auth-success-seal" aria-hidden="true">
                  <span className="auth-success-check">
                    <Icon icon={Check} size={22} strokeWidth={2.6} />
                  </span>
                </span>
                <h1 className="auth-form-title" ref={successHeading} tabIndex={-1}><KineticHeading className="kh-cine" text="تمّ تغيير كلمة المرور" /></h1>
                <p className="auth-form-sub">
                  كلمة المرور الجديدة أصبحت سارية، وأُبطلت كل الجلسات المفتوحة على جميع الأجهزة. سجّل الدخول من جديد للمتابعة.
                </p>
              </div>
              {/* The redirect fires 2.4s after success (setTimeout above);
                  the link is the same door, immediate for the impatient. */}
              <p className="fp-sent-message" role="status">
                سيُعاد توجيهك إلى صفحة تسجيل الدخول بعد لحظات، أو{' '}
                <Link to="/auth" className="auth-register-link">سجّل الدخول الآن</Link>
              </p>
            </>
          ) : linkIsDead ? (
            <>
              {/* The ONE terminal state for every dead link — unknown,
                  expired and used read identically here on purpose. */}
              <div className="auth-form-header">
                <span className="auth-meta">(انتهت الصلاحية)</span>
                <h1 className="auth-form-title"><KineticHeading className="kh-cine" text={INVALID_TOKEN_TITLE} /></h1>
                <p className="auth-form-sub">{INVALID_TOKEN_BODY}</p>
              </div>
              <div className="fp-invalid" role="alert">
                {/* R341/D1 — the sheet's ruled-row numeral (the same
                    [01] mono index every auth cell carries — the
                    terminal panel is the sheet's single content row). */}
                <span className="auth-cell-index" aria-hidden="true">[01]</span>
                <Icon icon={AlertCircle} size={16} />
                <span>{INVALID_TOKEN_TITLE}: اطلب رابطًا جديدًا.</span>
              </div>
              {/* R341/D1: .auth-primary-link names the state's primary
                  door for the hover contract (the fill-wipe already
                  flips background + color on hover — r329: every
                  actionable seat answers the pointer). */}
              <Link to="/auth/forgot-password" className="auth-submit fp-new-link auth-primary-link">
                {/* r359 grammar #4 — the same label-roll contract as the
                    form submits (this IS the state's primary action). */}
                <span className="auth-roll">
                  <span className="auth-roll-line">اطلب رابطًا جديدًا</span>
                  <span className="auth-roll-line" aria-hidden="true">اطلب رابطًا جديدًا</span>
                </span>
                <Icon icon={ArrowLeft} size={16} />
              </Link>
              {/* the honest second door: the dead link never unlocks a
                  session — back to the login sheet is the other way
                  forward. */}
              <p className="auth-register-prompt">
                <Link to="/auth" className="auth-register-link">العودة إلى تسجيل الدخول</Link>
              </p>
            </>
          ) : (
            <>
              <div className="auth-form-header">
                <span className="auth-meta">(كلمة مرور جديدة)</span>
                <h1 className="auth-form-title"><KineticHeading className="kh-cine" text="عيّن كلمة مرور جديدة" /></h1>
                <p className="auth-form-sub">
                  اختر كلمة مرور قوية لحسابك: من 12 إلى 72 حرفًا، وليست من الكلمات الشائعة.
                </p>
              </div>

              <form onSubmit={onSubmit} noValidate className="auth-form">
                <div className="auth-cells">
                  <div className="auth-cell">
                    <span className="auth-cell-index" aria-hidden="true">[01]</span>
                    <label htmlFor="reset-password" className="form-label">كلمة المرور الجديدة</label>
                    <div className="auth-cell-control">
                      <div className="auth-input-wrap has-toggle">
                        <input
                          id="reset-password"
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          className="input auth-input"
                          placeholder="••••••••••••"
                          autoComplete="new-password"
                          aria-invalid={!!form.formState.errors.password}
                          aria-describedby={form.formState.errors.password ? 'reset-password-error' : undefined}
                          {...form.register('password')}
                        />
                        {/* r405 · W3 — the same show/hide contract the login
                            and register sheets carry, missing here until now:
                            44px floor, aria-pressed, label swap. */}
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
                      {/* r405 · W3 — the same live strength advisory the
                          register forms carry (pages/auth/password-strength). */}
                      <PasswordStrengthHint password={form.watch('password') ?? ''} />
                      {/* r424-a · A7: reserved seats (A1 law) —
                          messages rise into place, no layout shift. */}
                      <span id="reset-password-error" className="auth-field-error">
                        {form.formState.errors.password?.message}
                      </span>
                    </div>
                  </div>

                  <div className="auth-cell">
                    <span className="auth-cell-index" aria-hidden="true">[02]</span>
                    <label htmlFor="reset-confirm" className="form-label">تأكيد كلمة المرور</label>
                    <div className="auth-cell-control">
                      <div className="auth-input-wrap has-toggle">
                        <input
                          id="reset-confirm"
                          type={showConfirm ? 'text' : 'password'}
                          dir="ltr"
                          className="input auth-input"
                          placeholder="••••••••••••"
                          autoComplete="new-password"
                          aria-invalid={!!form.formState.errors.confirm}
                          aria-describedby={form.formState.errors.confirm ? 'reset-confirm-error' : undefined}
                          {...form.register('confirm')}
                        />
                        <button
                          type="button"
                          className="auth-input-toggle"
                          onClick={() => setShowConfirm((v) => !v)}
                          aria-pressed={showConfirm}
                          aria-label={showConfirm ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        >
                          <Icon icon={showConfirm ? EyeOff : Eye} size={16} />
                        </button>
                      </div>
                      {/* r359 grammar #6 — the tiny mono caption under the
                          control (Latin run, dir=ltr, decorative). */}
                      <span className="auth-micro" dir="ltr" aria-hidden="true">PASS · 48PX</span>
                      <span id="reset-confirm-error" className="auth-field-error">
                        {form.formState.errors.confirm?.message}
                      </span>
                    </div>
                  </div>
                </div>

                {/* The REAL policy, from the code (auth.dto.ts): length
                    12–72 + the common-password blocklist — nothing
                    invented, nothing hidden. */}
                <div className="fp-mail-note" role="note">
                  السياسة الفعلية: 12 حرفًا على الأقل و72 كحدّ أقصى، وألا تكون من الكلمات الشائعة (تُرفض مثل password123). تعمل القاعدة نفسها في التسجيل وتغيير كلمة المرور.
                </div>

                {resetPassword.isError && (
                  <div className="auth-error" role="alert">
                    <Icon icon={AlertCircle} size={16} />
                    <span>
                      {/* ONE generic refusal for every dead token — the
                          backend's Arabic message verbatim (D17-3); the
                          generic line only when the network never answered. */}
                      {authErrorView(resetPassword.error).serverMessage ?? GENERIC_RESET_ERROR}
                    </span>
                  </div>
                )}

                {(form.formState.errors.password || form.formState.errors.confirm) && (
                  <p className="auth-form-summary" role="status" aria-live="polite">
                    {(() => {
                      const n = [form.formState.errors.password, form.formState.errors.confirm].filter(Boolean).length;
                      return n === 1 ? 'مشكلة واحدة في النموذج؛ راجع الحقل المعلّم ثم أعد المحاولة.' : 'مشكلتان في النموذج؛ راجع الحقلين المعلّمين ثم أعد المحاولة.';
                    })()}
                  </p>
                )}

                <button
                  type="submit"
                  className="auth-submit"
                  disabled={resetPassword.isPending}
                  aria-busy={resetPassword.isPending}
                >
                  {resetPassword.isPending ? (
                    <>
                      <span className="spinner" aria-hidden />
                      <span>جارٍ الحفظ…</span>
                    </>
                  ) : (
                    <>
                      {/* r359 grammar #4 — the primary's label ROLLS one
                          line up on hover/focus (.auth-roll). */}
                      <span className="auth-roll">
                        <span className="auth-roll-line">حفظ كلمة المرور الجديدة</span>
                        <span className="auth-roll-line" aria-hidden="true">حفظ كلمة المرور الجديدة</span>
                      </span>
                      <Icon icon={ArrowLeft} size={16} />
                    </>
                  )}
                </button>

                {resetPassword.isPending && (
                  <span className="sr-only" role="status" aria-live="polite">
                    جارٍ تحديث كلمة المرور…
                  </span>
                )}
              </form>
            </>
          )}
        </div>
      </div>

      <footer className="auth-bottom">
        <strong>منصّة تعليمية مستقلّة</strong>
      </footer>
      </div>
    </PublicShell>
  );
}
