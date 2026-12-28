import { describe, expect, it } from 'vitest';
import { useAuthStore, withSessionRole, type AuthUser } from '../stores/auth.store';

const admin: AuthUser = { id: 'u', email: 'u@test.ly', firstName: 'أ', lastName: 'ب', role: 'ADMIN' };
const inst = { id: 'b', name: 'ب', slug: 'b' };
const rows = [
  { institutionId: 'a', name: 'أ', slug: 'a', role: 'ADMIN' as const, isActive: true },
  { institutionId: 'b', name: 'ب', slug: 'b', role: 'STUDENT' as const, isActive: true },
];

describe('session role', () => {
  it('follows the selected membership and keeps the account role', () => {
    useAuthStore.getState().setSession(admin, 't', { memberships: rows, currentInstitution: inst, membershipRole: 'STUDENT' });
    expect(useAuthStore.getState().user).toMatchObject({ role: 'STUDENT', accountRole: 'ADMIN' });
    useAuthStore.getState().applySessionExtras({ memberships: rows, currentInstitution: { ...inst, id: 'a' }, membershipRole: 'ADMIN' });
    expect(useAuthStore.getState().user).toMatchObject({ role: 'ADMIN', accountRole: 'ADMIN' });
    useAuthStore.getState().clear();
  });
  it('gives least privilege with no context and disagreeing memberships', () => {
    expect(withSessionRole(admin, { memberships: rows }).role).toBe('STUDENT');
    expect(withSessionRole(admin, { memberships: [] }).role).toBe('ADMIN');
  });
  it('never raises an account from a membership (matches the server rule)', () => {
    const at = (role: AuthUser['role'], membershipRole: AuthUser['role']) =>
      withSessionRole({ ...admin, role }, { currentInstitution: inst, membershipRole }).role;
    expect(at('STUDENT', 'ADMIN')).toBe('STUDENT');
    expect(at('TEACHER', 'ADMIN')).toBe('STUDENT');
    expect(at('ADMIN', 'OWNER')).toBe('STUDENT');
    expect(at('ADMIN', 'TEACHER')).toBe('TEACHER');
  });
  it('never takes OWNER from, or gives it up to, a membership', () => {
    expect(withSessionRole({ ...admin, role: 'OWNER' }, { memberships: rows, currentInstitution: inst, membershipRole: 'STUDENT' }).role).toBe('OWNER');
  });
});
