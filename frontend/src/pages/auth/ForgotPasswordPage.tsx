import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation } from 'react-router-dom';
import { readFromPath } from '../../lib/authReturnPath';
import {
  AlertCircle, ArrowLeft, ArrowRight, Check,
} from 'lucide-react';
import { Icon } from '../../components/Icon';
/* r420 P5 · cinematic kinetic display title. */
import { KineticHeading } from '../../components/kinetic/KineticHeading';
import { useRequestPasswordReset } from '../../hooks/useAuth';
import { useThemeSync } from '../../components/layout/ThemeToggle';
import { authErrorView } from '../../lib/authErrors';
import type { ForgotPasswordResponse } from '../../lib/api';
import { PublicShell } from '../../components/landing/r369/pages/PublicShell';
/* r424-a · A7 — the login sheet's own language, whole: split-screen
   side panel + the r424 cinematic layer (focus choreography,
   reserved validation seat, drawn success check). */
import AuthSidePanel from '../../components/landing/world/AuthSidePanel';
import { AuthCampusAtlas } from '../../components/illustrations/AuthCampusAtlas';
import { useLegalMeta } from '../legal/LegalSheet';
import '../../styles/auth/stage2-auth.css';
import '../../styles/auth/r424-auth.css';

/**
 * R320 §D (PAGES-GAP §5) — خطوة 1 من استعادة كلمة المرور:
 * /auth/forgot-password.
 *
 * قواعد الصفحة (ملزمة):
 *  - لا تمييز بين بريد مسجّل وغير مسجّل: الخلفية تجيب دائمًا بالرسالة
 *    العامة نفسها، والصفحة تعرض رسالة موحّدة لا تكشف حالة الحساب.
 *  - لا تعد الصفحة بالتسليم؛ إتاحة البريد تعتمد على إعداد البيئة.
 *  - رابط وضع الاختبار يُعرض فقط إذا أعادته الخلفية خارج الإنتاج.
 *
 * The sheet grammar is AuthPage's own (frame + grain + the short-code AUTH mono
 * line + hairline numbered cells + the fill-wipe submit) — no new
 * visual language for a secondary flow.
 */

/** Client-side gate: required + email shape (the backend's
 * forgotPasswordSchema mirrors it; catching it here saves the round
 * trip and keeps the cell's error grammar consistent with AuthPage). */
const forgotSchema = z.object({
  email: z.string().trim().min(1, 'مطلوب').max(120, 'الحقل طويل جداً').email('بريد إلكتروني غير صالح'),
});
type ForgotInputs = z.infer<typeof forgotSchema>;

/* Mail transport varies by deployment; no delivery guarantee or account hint. */
const MAIL_DELIVERY_NOTE =
  'إذا لم تصلك الرسالة، فتحقّق من مجلد البريد غير المرغوب فيه أو راجع';

/** Generic refusal ONLY for failures the server never answered (network). */
const GENERIC_REQUEST_ERROR =
  'تعذّر إرسال الطلب؛ تحقّق من اتصالك بالشبكة ثم أعد المحاولة.';

export default function ForgotPasswordPage() {
  useThemeSync();
  /* r424-a · A7 (lead L5 follow-up) — per-route share card, family
     'auth'; the description is this page's own sub copy. The hook
     owns the tab title (single usePageTitle — restore chain). */
  useLegalMeta({
    title: 'استعادة كلمة المرور',
    path: '/auth/forgot-password',
    ogImage: 'auth',
    description: 'أدخل البريد الإلكتروني الذي تستخدمه للدخول لطلب رابط الاستعادة.',
  });
  const { state } = useLocation();
  const returnPath = readFromPath(state);
  const loginReturnState = returnPath ? { from: { pathname: returnPath } } : undefined;
  const requestReset = useRequestPasswordReset();
  /** Keep the response for the after-submit state and optional test link. */
  const [sent, setSent] = useState<ForgotPasswordResponse | null>(null);

  const form = useForm<ForgotInputs>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const res = await requestReset.mutateAsync(values.email);
      setSent(res);
    } catch {
      /* banner below — the backend's Arabic message verbatim, or the
       * generic line when the network never answered */
    }
  });

  return (
    /* r369 slice B · T5 — PublicShell chrome replaces the retired
       drafting frame/marks/grain + auth-top bar; the back-to-login
       link moves into the in-column flow bar. Logic untouched. */
    <PublicShell>
      <div className="p369-t5" data-auth-entry>
      <div className="auth-flowbar">
        <Link to="/auth" state={loginReturnState} className="auth-back-home">
          <Icon icon={ArrowRight} size={16} />
          العودة إلى تسجيل الدخول
        </Link>
      </div>
      <div className="auth-center auth-recovery-center">
        <AuthSidePanel art={<AuthCampusAtlas />} />
        <div className="auth-card">

          <div className="auth-form-header">
            <span className="auth-meta">(استعادة الحساب)</span>
            <h1 className="auth-form-title"><KineticHeading className="kh-cine" text="استعادة كلمة المرور" /></h1>
            <p className="auth-form-sub">
              أدخل البريد الإلكتروني الذي تستخدمه للدخول لطلب رابط الاستعادة.
            </p>
          </div>

          <form onSubmit={onSubmit} noValidate className="auth-form">
            <div className="auth-cells">
              <div className="auth-cell">
                <span className="auth-cell-index" aria-hidden="true">[01]</span>
                <label htmlFor="forgot-email" className="form-label">البريد الإلكتروني</label>
                <div className="auth-cell-control">
                  {/* dir="ltr": emails are Latin runs — the caret must not
                      bidi-flip inside the RTL sheet. */}
                  <input
                    id="forgot-email"
                    type="email"
                    dir="ltr"
                    className="input auth-input"
                    placeholder="بريدك الإلكتروني"
                    inputMode="email"
                    autoComplete="email"
                    aria-invalid={!!form.formState.errors.email}
                    aria-describedby={form.formState.errors.email ? 'forgot-email-error' : undefined}
                    {...form.register('email')}
                  />
                  {/* r359 grammar #6 — the tiny mono caption under the
                      control (Latin run, dir=ltr, decorative). */}
                  <span className="auth-micro" dir="ltr" aria-hidden="true">EMAIL · 48PX</span>
                  {/* r424-a · A7: the seat ALWAYS mounts (reserved
                      height, A1 law) — the message rises into place
                      instead of pushing the sheet down. */}
                  <span id="forgot-email-error" className="auth-field-error">
                    {form.formState.errors.email?.message}
                  </span>
                </div>
              </div>
            </div>

            {sent && (
              <div className="fp-sent" role="status" aria-live="polite">
                {/* Every successful request shows the same confirmation,
                    regardless of whether an account or mail transport exists. */}
                <p className="fp-sent-message">
                  {/* r424-a · A7: the success moment — the same drawn
                      check as the login/register submits, sealing the
                      confirmation as the panel rises in. */}
                  <span className="auth-success-check" aria-hidden="true">
                    <Icon icon={Check} size={22} strokeWidth={2.6} />
                  </span>
                  تم استلام طلب استعادة كلمة المرور.
                </p>
                <p className="fp-sent-note">
                  {MAIL_DELIVERY_NOTE}{' '}
                  <Link to="/contact" className="auth-register-link">صفحة التواصل</Link>
                </p>

                {/* Dev-inbox — ONLY when the API answered with a link
                    (@test.ly demo accounts): a clearly-marked test-mode
                    panel with the copyable reset link (dir=ltr mono run). */}
                {sent.devInbox && (
                  <div className="fp-dev-inbox" data-mode={sent.devInbox.mode}>
                    <p className="fp-dev-inbox-head">
                      وضع الاختبار: رابط الاستعادة <span dir="ltr">(test mode)</span>
                    </p>
                    <p className="fp-dev-inbox-note">الرابط معروض هنا لأن وضع الاختبار مفعّل والحساب حساب اختبار.</p>
                    <div className="fp-dev-inbox-link-row">
                      <a
                        className="fp-dev-inbox-link"
                        dir="ltr"
                        href={sent.devInbox.url}
                      >
                        {sent.devInbox.url}
                      </a>
                      <button
                        type="button"
                        className="fp-dev-inbox-copy"
                        onClick={() => {
                          void navigator.clipboard?.writeText(sent.devInbox?.url ?? '');
                        }}
                      >
                        نسخ
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {requestReset.isError && (
              <div className="auth-error" role="alert">
                <Icon icon={AlertCircle} size={16} />
                <span>
                  {/* D17-3: the backend's own Arabic message verbatim — the
                      429 limiter envelopes included; the generic line only
                      when the server never answered. */}
                  {authErrorView(requestReset.error).serverMessage ?? GENERIC_REQUEST_ERROR}
                </span>
              </div>
            )}

            {form.formState.errors.email && (
              <p className="auth-form-summary" role="status" aria-live="polite">
                مشكلة واحدة في النموذج؛ راجع الحقل المعلّم ثم أعد المحاولة.
              </p>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={requestReset.isPending}
              aria-busy={requestReset.isPending}
            >
              {requestReset.isPending ? (
                <>
                  <span className="spinner" aria-hidden />
                  <span>جارٍ الإرسال…</span>
                </>
              ) : (
                <>
                  {/* r359 grammar #4 — the primary's label ROLLS one
                      line up on hover/focus (.auth-roll). */}
                  <span className="auth-roll">
                    <span className="auth-roll-line">إرسال رابط الاستعادة</span>
                    <span className="auth-roll-line" aria-hidden="true">إرسال رابط الاستعادة</span>
                  </span>
                  <Icon icon={ArrowLeft} size={16} />
                </>
              )}
            </button>

            {requestReset.isPending && (
              <span className="sr-only" role="status" aria-live="polite">
                جارٍ إرسال الطلب…
              </span>
            )}

            <p className="auth-register-prompt">
              تذكّرت كلمة المرور؟ <Link to="/auth" state={loginReturnState} className="auth-register-link">عد إلى تسجيل الدخول</Link>
            </p>
          </form>
        </div>
      </div>

      <footer className="auth-bottom">
        <strong>منصّة تعليمية مستقلّة</strong>
      </footer>
      </div>
    </PublicShell>
  );
}
