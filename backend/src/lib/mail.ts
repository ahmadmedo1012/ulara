/**
 * r323 B3.2 — the transactional mail layer. One API (`sendMail`), two
 * HTTPS providers (Resend, Brevo — both plain JSON POSTs, no SMTP dep,
 * house style: global fetch only), and an honest OFF by default.
 *
 * Provider selection (env): MAIL_PROVIDER = none|resend|brevo.
 *   · none (default): sendMail no-ops with a logged line — the caller
 *     decides what "not configured" means for ITS surface (the forgot
 *     route keeps its generic 200; the registrar keeps the manual
 *     one-time link). NO silent pretending anywhere.
 *   · resend/brevo: MAIL_API_KEY + MAIL_FROM are REQUIRED — a
 *     half-configured provider fails boot in env.ts (same ruling as
 *     STORAGE_DRIVER=s3).
 *
 * Templates render the platform's paper/ink/crimson identity as
 * email-safe tables: dir="rtl", inline styles only (Gmail strips
 * <style>), hairline borders, no images (they break in locked-down
 * inboxes), no gradients. Pure functions — pinned by unit tests.
 */
import { logger } from '../logger.js';
import { env } from '../env.js';
import { emailLogRef } from './privacy.js';

/** The process-wide mail config, resolved once from env (tests inject
 *  their own MailConfig into sendMail directly). */
export const mailConfig: MailConfig = resolveMailConfig({
  MAIL_PROVIDER: env.MAIL_PROVIDER,
  MAIL_API_KEY: env.MAIL_API_KEY,
  MAIL_FROM: env.MAIL_FROM,
  APP_ORIGIN: env.APP_ORIGIN,
});

export type MailProviderName = 'none' | 'resend' | 'brevo';

export interface MailConfig {
  provider: MailProviderName;
  apiKey?: string;
  from: string; // «أُلارا <no-reply@domain>» or a bare address
  baseUrl?: string; // the app origin for footer links (optional)
}

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** The config from env (built once in index.ts / injected in tests). */
export function resolveMailConfig(source: {
  MAIL_PROVIDER?: string;
  MAIL_API_KEY?: string;
  MAIL_FROM?: string;
  APP_ORIGIN?: string;
}): MailConfig {
  const provider = (source.MAIL_PROVIDER ?? 'none') as MailProviderName;
  const valid: MailProviderName[] = ['none', 'resend', 'brevo'];
  return {
    provider: valid.includes(provider) ? provider : 'none',
    apiKey: source.MAIL_API_KEY,
    from: source.MAIL_FROM ?? 'أُلارا <no-reply@ulara.example>',
    baseUrl: source.APP_ORIGIN,
  };
}

/**
 * Send one message through the configured provider. Returns true when
 * the provider accepted it (2xx), false when it refused — the CALLER
 * owns the honesty of what it tells the user (the forgot route treats
 * a provider refusal exactly like none-mode: the generic 200 + a
 * server-side warn, never a leaky error).
 */
export async function sendMail(cfg: MailConfig, message: MailMessage, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  if (cfg.provider === 'none' || !cfg.apiKey) {
    // r388 — no raw recipient in the log stream; the digest keeps
    // correlation with the auth/webhook lines without storing PII.
    logger.warn(
      { emailRef: emailLogRef(message.to), subject: message.subject, provider: cfg.provider },
      'mail: provider not configured — message dropped (honest off)',
    );
    return false;
  }
  try {
    const res =
      cfg.provider === 'resend'
        ? await fetchImpl('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: cfg.from, to: [message.to], subject: message.subject, html: message.html, text: message.text }),
            signal: AbortSignal.timeout(15_000),
          })
        : await fetchImpl('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: { 'api-key': cfg.apiKey, 'Content-Type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              sender: brevoSender(cfg.from),
              to: [{ email: message.to }],
              subject: message.subject,
              htmlContent: message.html,
              textContent: message.text,
            }),
            signal: AbortSignal.timeout(15_000),
          });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 300);
      logger.error({ provider: cfg.provider, status: res.status, detail }, 'mail: provider refused the message');
      return false;
    }
    return true;
  } catch (err) {
    logger.error({ err, provider: cfg.provider }, 'mail: transport failure');
    return false;
  }
}

/** Brevo wants { name, email } — split «اسم <addr>» once, safely. */
export function brevoSender(from: string): { name?: string; email: string } {
  const m = /^([^<]+)<([^>]+)>$/.exec(from.trim());
  if (m === null) return { email: from.trim() };
  return { name: m[1]!.trim(), email: m[2]!.trim() };
}

// ─── Templates (email-safe: tables + inline styles, RTL) ───────────

const SHELL_BORDER = '2px solid #121212';
const GOLD_RULE = '4px solid #AE9C74';

/**
 * القرمزي والحبر والورق RTL email shell: warm paper #F3F1E9, card #EAE6DA,
 * deep ink #121212, imperial crimson primary CTA #C82924 (>= 44px touch target),
 * engraved gold hairline rule #AE9C74. 600px table layout, inline styles only.
 */
export function renderEmailShell(opts: { title: string; bodyHtml: string; ctaLabel?: string; ctaUrl?: string; footerNote?: string; baseUrl?: string }): string {
  const cta =
    opts.ctaLabel && opts.ctaUrl
      ? `<tr><td style="padding:8px 32px 24px;"><a href="${opts.ctaUrl}" style="display:inline-block;min-height:44px;line-height:44px;background:#C82924;color:#F3F1E9;text-decoration:none;font-weight:600;font-size:15px;padding:0 28px;border-radius:999px;">${opts.ctaLabel}</a></td></tr>`
      : '';
  const footer = `<tr><td style="padding:16px 32px 28px;border-top:1px solid #D8D1C2;font-size:12px;color:#6A6157;line-height:1.8;">${
    opts.footerNote ?? 'إذا لم تكن من طلب هذه الرسالة فتجاهلها — لن يتغير شيء في حسابك.'
  }${opts.baseUrl ? `<br>أُلارا — <a href="${opts.baseUrl}" style="color:#121212;text-decoration:underline;">${opts.baseUrl.replace(/^https?:\/\//, '')}</a>` : ''}</td></tr>`;

  const header = opts.baseUrl
    ? `<img src="${opts.baseUrl.replace(/\/$/, '')}/brand/email-lockup.png" width="150" alt="أُلارا" style="display:block;border:0;height:auto;">`
    : 'أُلارا';

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${opts.title}</title></head>
<body style="margin:0;padding:0;background:#F3F1E9;color:#121212;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F1E9;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#EAE6DA;border:${SHELL_BORDER};border-top:${GOLD_RULE};border-radius:14px;">
<tr><td style="padding:28px 32px 4px;font-weight:700;font-size:18px;color:#121212;">${header}</td></tr>
<tr><td style="padding:4px 32px 8px;font-size:20px;font-weight:600;color:#121212;">${opts.title}</td></tr>
<tr><td style="padding:0 32px 20px;font-size:14px;color:#463F35;line-height:1.9;">${opts.bodyHtml}</td></tr>
${cta}
${footer}
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** The reset email: one calm paragraph, ONE button, the plain link as fallback. */
export function renderResetEmail(resetUrl: string, minutes = 30): { subject: string; html: string; text: string } {
  const title = 'إعادة تعيين كلمة المرور';
  const body = `وصلك هذا الطلب لأن أحدهم طلب رابطًا جديدًا لكلمة مرور حسابه في أُلارا. الرابط يعمل مرة واحدة ولمدة ${minutes} دقيقة فقط.`;
  return {
    subject: 'أُلارا — رابط إعادة تعيين كلمة المرور',
    html: renderEmailShell({
      title,
      bodyHtml: `<p style="margin:0;">${body}</p><p style="margin:12px 0 0;">إن لم تطلب الرابط فتجاهل هذه الرسالة وكلمة مرورك الحالية كما هي.</p>`,
      ctaLabel: 'تعيين كلمة مرور جديدة',
      ctaUrl: resetUrl,
    }),
    text: `${body}\n\nالرابط (يعمل مرة واحدة، ${minutes} دقيقة):\n${resetUrl}\n`,
  };
}

/** The bulk-import invite: the account exists, this is how you get in. */
export function renderInviteEmail(name: string, loginUrl: string, tempPassword: string): { subject: string; html: string; text: string } {
  const title = `مرحبًا ${name} — حسابك في أُلارا جاهز`;
  const body = `أنشأ فريق جامعتك حسابًا لك في منصة أُلارا. سجّل الدخول بكلمة المرور المؤقتة أدناه، ثم غيّرها من إعداداتك عند أول دخول.`;
  return {
    subject: 'أُلارا — حسابك الجاهز وكلمة المرور المؤقتة',
    html: renderEmailShell({
      title,
      bodyHtml: `<p style="margin:0;">${body}</p><table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;border:${SHELL_BORDER};"><tr><td style="padding:10px 16px;font-size:13px;color:#5E5649;">كلمة المرور المؤقتة: <strong style="font-family:monospace;font-size:15px;letter-spacing:1px;">${tempPassword}</strong></td></tr></table>`,
      ctaLabel: 'الدخول إلى أُلارا',
      ctaUrl: loginUrl,
      footerNote: 'احتفظ بكلمة المرور في مكان آمن ولا تشاركها مع أحد.',
    }),
    text: `${body}\n\nكلمة المرور المؤقتة: ${tempPassword}\n\nرابط الدخول:\n${loginUrl}\n`,
  };
}

/** r359 A4 — the email verification mail: one button, 48h expiry,
 * a plain fallback link. Same RTL shell, same discipline. */
export function renderVerificationEmail(name: string, verifyUrl: string, hours = 48): { subject: string; html: string; text: string } {
  const title = `مرحبًا ${name} — أكّد بريدك الإلكتروني`;
  const body = `أكّد ملكية هذا البريد لتوثيق حسابك في أُلارا. رابط التأكيد يعمل مرة واحدة ولمدة ${hours} ساعة.`;
  return {
    subject: 'أُلارا — تأكيد البريد الإلكتروني',
    html: renderEmailShell({
      title,
      bodyHtml: `<p style="margin:0;">${body}</p>`,
      ctaLabel: 'تأكيد البريد',
      ctaUrl: verifyUrl,
      footerNote: 'إذا لم تُنشئ حسابًا في أُلارا فتجاهل هذه الرسالة ولن يُفعَّل أي شيء.',
    }),
    text: `${body}\n\nرابط التأكيد (مرة واحدة، ${hours} ساعة):\n${verifyUrl}\n`,
  };
}

/** r359 A4 — the weekly unread digest (opt-in only). Bounded list of
 * the week's unread inbox items; the CTA goes to the app inbox. */
export function renderDigestEmail(
  name: string,
  items: Array<{ title: string; body?: string | null }>,
  inboxUrl: string,
  weekLabel: string,
): { subject: string; html: string; text: string } {
  const title = `ملخّص أسبوعك في أُلارا — ${weekLabel}`;
  const rows = items
    .map(
      (it) =>
        `<tr><td style="padding:10px 0;border-bottom:${SHELL_BORDER};font-size:14px;color:#121212;font-weight:600;">${it.title}${it.body ? `<div style="font-weight:400;color:#5E5649;font-size:13px;line-height:1.9;margin-top:4px;">${it.body}</div>` : ''}</td></tr>`,
    )
    .join('');
  const body = `مرحبًا ${name} — هذه أهم إشعاراتك غير المقروءة خلال الأسبوع الماضي (${items.length}):`;
  return {
    subject: 'أُلارا — ملخّص الإشعارات الأسبوعي',
    html: renderEmailShell({
      title,
      bodyHtml: `<p style="margin:0 0 8px;">${body}</p><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">${rows}</table>`,
      ctaLabel: 'فتح صندوق الإشعارات',
      ctaUrl: inboxUrl,
      footerNote: 'وصلتك هذه الرسالة لأنك فعّلت الملخّص الأسبوعي من إعدادات الإشعارات — يمكنك إيقافه في أي وقت.',
    }),
    text: `${body}\n\n${items.map((it) => `• ${it.title}${it.body ? ` — ${it.body}` : ''}`).join('\n')}\n\n${inboxUrl}\n`,
  };
}
