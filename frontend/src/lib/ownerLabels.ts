/**
 * Shared Arabic label maps for the operational-alert enums
 * (severity / category) the backend writes on OperationalAlert rows.
 *
 * Hoisted from OwnerAlertsPage (17-a2, audit 15-a P1-6) by wave 22-b
 * (audit 4-A7 P1-1): the System page renders the exact same enums in
 * its «التنبيهات التشغيلية المفتوحة» feed but was printing them raw
 * («warning · البنية التحتية» in Latin inside an Arabic RTL sentence).
 * One vocabulary for both surfaces — an operator reading the ops page
 * during an incident sees the same words the alerts page uses.
 *
 * Unknown enum values are the CALLER's concern: render them inside a
 * `<bdi>` so a raw Latin run never flows un-isolated through RTL copy
 * (the console's bdi discipline).
 */

/** severity enum → Arabic label (الحرج/الخطأ/التحذير/المعلومة). */
export const SEVERITY_LABELS: Record<string, string> = {
  critical: 'حرج',
  error: 'خطأ',
  warning: 'تحذير',
  info: 'معلومة',
};

/**
 * severity enum → Badge color. `info` maps to the neutral brand tone —
 * an informational alert is not a success state (green), it simply
 * carries no urgency.
 */
export const SEVERITY_COLORS: Record<string, 'red' | 'amber' | 'brand'> = {
  critical: 'red',
  error: 'red',
  warning: 'amber',
  info: 'brand',
};

/**
 * The critical pair, mirrored from the backend's own counting rule —
 * owner.routes.ts GET /system counts critical alerts with
 * `severity: { in: ['critical', 'error'] }`, and the owner's console
 * must never disagree with its own server about what counts as urgent
 * (audit 6A10-2): an 'error'-severity alert IS a critical alert on
 * every owner surface (the alerts-page critical KPI, the dashboard's
 * action-strip badge), the same way the system page's criticalCount
 * already includes it. Structural `{ severity }` argument so any alert
 * shape (OperationalAlert, the system feed's rows) filters point-free.
 */
export function isCriticalAlert(alert: { severity: string }): boolean {
  return alert.severity === 'critical' || alert.severity === 'error';
}

/** category enum → Arabic label (what the alert is about). */
export const CATEGORY_LABELS: Record<string, string> = {
  infrastructure: 'البنية التحتية',
  security: 'الأمان',
  performance: 'الأداء',
  system: 'النظام',
  storage: 'التخزين',
  database: 'قاعدة البيانات',
  api: 'واجهة البرمجة',
  // r151a (R5-A5 P3): these are the categories the production writers
  // ACTUALLY emit — raiseOperationalAlert derives the category from the
  // alert-code prefix (operational-alerts.ts), and the live callers
  // write APP_* (errorHandler 5xx paths) and HTTP_500 (errorHandler
  // unhandled). (r342 t13: the third writer — the zu-sync stale-run
  // reaper's SYNC_* — retired with the zu-sync system, dropped upstream;
  // the 'sync' label below stays so HISTORICAL SYNC_* alerts on the ops
  // board keep their Arabic badge instead of leaking a raw Latin run.)
  // Without these entries every real server-fault alert rendered a raw
  // Latin «http»/«app»/«sync» badge — the exact leak this map exists
  // to prevent. The seed writes no alerts, so demo data never showed it.
  app: 'التطبيق',
  http: 'الخادم',
  sync: 'المزامنة',
};

/**
 * Login-failure reason codes → Arabic label (owner governance
 * «أسباب تعذّر تسجيل الدخول» register).
 *
 * The backend's full writer set is the five `writeLoginEvent` reasons
 * in auth.service.ts (REG_NUMBER_AMBIGUOUS :470, USER_NOT_FOUND :485,
 * ACCOUNT_LOCKED :497, INVALID_PASSWORD :550, ACCOUNT_DISABLED :561);
 * GET /owner/login-analytics group-bys exactly that column
 * (owner.routes.ts:1012-1030), so these are the only codes the
 * frontend can receive. INVALID_CREDENTIALS is deliberately NOT
 * here: it is the API error code (lib/errors.ts), never written as a
 * LoginEvent.reason.
 *
 * Unlike the severity/category maps above, unknown codes are handled
 * HERE, not by the caller: the raw code is a machine diagnostic, so
 * it must never be visible copy (lead call, r431 slice 14 — the mono
 * register may govern numerals/dates presentation, never raw reason
 * codes). The caller renders this Arabic label and rides the raw
 * code as `data-support-code` (the slice-1/12/13 seat).
 */
export const LOGIN_FAILURE_REASON_LABELS: Record<string, string> = {
  INVALID_PASSWORD: 'كلمة مرور غير صحيحة',
  USER_NOT_FOUND: 'المستخدم غير موجود',
  ACCOUNT_LOCKED: 'الحساب مقفل مؤقتاً',
  ACCOUNT_DISABLED: 'الحساب معطّل',
  REG_NUMBER_AMBIGUOUS: 'الرقم الجامعي مسجّل في أكثر من مؤسسة',
};

/** Generic Arabic failure copy for any reason code this build does not map. */
export const LOGIN_FAILURE_REASON_FALLBACK = 'تعذّر تسجيل الدخول';

export function loginFailureReasonLabel(reason: string): string {
  return LOGIN_FAILURE_REASON_LABELS[reason] ?? LOGIN_FAILURE_REASON_FALLBACK;
}
