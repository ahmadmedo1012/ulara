/**
 * Backend unit test — `backend/src/modules/institution/institution.dto.ts`
 * (qwen4 audit 2026-12: zero-direct-import module). Pure zod shapes —
 * the r178 institution API contract, pinned without any DB.
 */
import { describe, expect, it } from 'vitest';
import {
  createInstitutionSchema,
  provisionAdminSchema,
  updateInstitutionSchema,
} from '../../src/modules/institution/institution.dto';

describe('createInstitutionSchema — slug contract', () => {
  it('accepts the seed-shaped slugs and normalizes case/whitespace', () => {
    expect(createInstitutionSchema.parse({ name: 'جامعة أُلارا', slug: 'ulara-demo' }).slug).toBe('ulara-demo');
    // Uppercase + padding are normalized BEFORE the regex check.
    expect(createInstitutionSchema.parse({ name: 'جامعة', slug: '  UlarA-Demo  ' }).slug).toBe('ulara-demo');
    expect(createInstitutionSchema.parse({ name: 'جامعة' }).slug).toBeUndefined();
  });

  it('enforces the 2–63 length boundary (alphanumeric first)', () => {
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: 'ab' }).success).toBe(true); // min 2
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: 'a' }).success).toBe(false); // 1 char
    const ok63 = 'a' + 'b'.repeat(62); // exactly 63
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: ok63 }).success).toBe(true);
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: ok63 + 'c' }).success).toBe(false); // 64
  });

  it('rejects leading dashes, underscores, spaces and non-ASCII slugs', () => {
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: '-ulara' }).success).toBe(false);
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: 'ula_ra' }).success).toBe(false);
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: 'u larа' }).success).toBe(false);
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', slug: 'جامعة' }).success).toBe(false);
  });

  it('bounds the name (2–200) and rejects unknown keys (.strict)', () => {
    expect(createInstitutionSchema.safeParse({ name: 'ج' }).success).toBe(false); // min 2
    expect(createInstitutionSchema.safeParse({ name: 'ج'.repeat(200) }).success).toBe(true);
    expect(createInstitutionSchema.safeParse({ name: 'ج'.repeat(201) }).success).toBe(false);
    expect(createInstitutionSchema.safeParse({ name: 'جامعة', role: 'ADMIN' }).success).toBe(false);
  });
});

describe('updateInstitutionSchema', () => {
  it('allows a status flip — SUSPENDED is the kill-switch requireInstitution re-checks', () => {
    expect(updateInstitutionSchema.safeParse({ status: 'SUSPENDED' }).success).toBe(true);
    expect(updateInstitutionSchema.safeParse({ status: 'ACTIVE' }).success).toBe(true);
    // Anything else (e.g. DISSOLVED) is not an institution status.
    expect(updateInstitutionSchema.safeParse({ status: 'DISSOLVED' }).success).toBe(false);
  });

  it('is all-optional but strict (no unknown keys, no empty patch abuse)', () => {
    expect(updateInstitutionSchema.safeParse({}).success).toBe(true);
    expect(updateInstitutionSchema.safeParse({ slug: 'x' }).success).toBe(false); // slug is create-only
  });
});

describe('provisionAdminSchema — mode-dependent requirements', () => {
  it('mode=existing needs only the email (promotion path)', () => {
    expect(provisionAdminSchema.safeParse({ mode: 'existing', email: 'Admin@UlarA.ly' }).success).toBe(true);
    // email is trimmed + lowercased before the check.
    expect(provisionAdminSchema.parse({ mode: 'existing', email: '  admin@ulara.ly ' }).email).toBe('admin@ulara.ly');
  });

  it('mode=new demands a password and both names — Arabic copy names the field', () => {
    const bad = provisionAdminSchema.safeParse({ mode: 'new', email: 'a@b.ly' });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      const paths = bad.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('password'); // password required
      expect(paths).toContain('firstName'); // names required (single issue names firstName)
      const pwIssue = bad.error.issues.find((i) => i.path.join('.') === 'password');
      expect(pwIssue?.message).toContain('كلمة المرور مطلوبة');
      const nameIssue = bad.error.issues.find((i) => i.path.join('.') === 'firstName');
      expect(nameIssue?.message).toContain('الاسم الأول والأخير مطلوبان');
    }
  });

  it('mode=new with full fields passes (password floor = the shared 12-char policy)', () => {
    expect(
      provisionAdminSchema.safeParse({
        mode: 'new',
        email: 'new-admin@ulara.ly',
        firstName: 'أحمد',
        lastName: 'محمود',
        password: 'CorrectHorse-2026!',
      }).success,
    ).toBe(true);
  });

  it('rejects a too-common password even in mode=new (shared passwordSchema)', () => {
    expect(
      provisionAdminSchema.safeParse({
        mode: 'new',
        email: 'a@b.ly',
        firstName: 'أ',
        lastName: 'ب',
        password: 'password123',
      }).success,
    ).toBe(false);
  });
});