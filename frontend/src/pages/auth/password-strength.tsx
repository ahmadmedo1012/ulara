/**
 * password-strength — the live advisory under a password input
 * (r170-e contract, extracted r405 · W3 so the RESET page shares the
 * same honest feedback the register forms always had).
 *
 * Tier rules (dependency-free, documented):
 *   - blocklist hit (lib/commonPasswords.ts mirror) → ALWAYS ضعيفة;
 *   - length < 8 → ضعيفة; 8–11 → متوسطة; ≥ 12 → قوية.
 * ADVISORY ONLY — never blocks submit: the zod schema still enforces
 * the real rules; this hint gives the visitor feedback while typing,
 * before the first failed submit. role="status" = polite live region
 * (announced on change, never interrupts).
 */
import { isCommonPassword } from '../../lib/commonPasswords';

type PasswordTier = 'weak' | 'medium' | 'strong';

export function passwordStrengthTier(password: string): PasswordTier | null {
  if (password.length === 0) return null; // empty → no announcement
  if (isCommonPassword(password)) return 'weak';
  if (password.length < 8) return 'weak';
  if (password.length < 12) return 'medium';
  return 'strong';
}

const TIER_TEXT: Record<PasswordTier, string> = {
  weak: 'قوة كلمة المرور: ضعيفة',
  medium: 'قوة كلمة المرور: متوسطة',
  strong: 'قوة كلمة المرور: قوية',
};

export function PasswordStrengthHint({ password }: { password: string }) {
  const tier = passwordStrengthTier(password);
  /* r424-a · A6/A7: the seat ALWAYS mounts (empty = reserved height
     via .auth-strength-seat in r424-auth.css) — the tier line rising
     into place never shifts the cells below it. An empty polite
     live region announces nothing, same as the old null. */
  return (
    <p className="auth-form-summary auth-strength-seat" role="status" aria-live="polite">
      {tier === null ? '' : TIER_TEXT[tier]}
    </p>
  );
}
