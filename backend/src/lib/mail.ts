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

// ─── Templates ──────────────────────────────────────────────────────
/* r405 · W5 (ember-public): the template PRESENTATION moved to
 * src/modules/email/templates.ts (the email module); re-exported here
 * so every importer (auth routes, scheduler, tests) stays green. */
export {
  renderEmailShell,
  renderResetEmail,
  renderInviteEmail,
  renderVerificationEmail,
  renderDigestEmail,
} from '../modules/email/templates.js';
