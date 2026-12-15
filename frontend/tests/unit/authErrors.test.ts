/**
 * Unit test — `authErrorView` (frontend/src/lib/authErrors.ts), the single
 * display energy for the auth forms (login + register). L3 i18n + L6 security:
 * the contract (D17-3) is that the BACKEND's Arabic message is shown verbatim
 * and a pure-Latin transport string never reaches the RTL UI; the Arabic guard
 * (apiErrorDetail / 15-j P0-1) is the defence line. This pins that contract so
 * a future edit cannot leak a Latin string or hide the real cause.
 * Skills: test-driven-development, verification-before-completion.
 */
import { describe, expect, it } from 'vitest';
import { authErrorView } from '../../src/lib/authErrors';

function httpError(status: number, message: string) {
  return { response: { status, data: { error: { message } } } };
}

describe('authErrorView', () => {
  it('shows the backend Arabic message verbatim on a 401', () => {
    const msg = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
    const view = authErrorView(httpError(401, msg));
    expect(view.serverMessage).toBe(msg);
    expect(view.isConflict).toBe(false);
  });

  it('never surfaces a pure-Latin transport string (Arabic guard)', () => {
    const view = authErrorView(httpError(401, 'Invalid credentials'));
    expect(view.serverMessage).toBeUndefined();
  });

  it('a network failure (no response) yields no server message', () => {
    const view = authErrorView(new Error('Network error'));
    expect(view.serverMessage).toBeUndefined();
    expect(view.isConflict).toBe(false);
  });

  it('flags a 409 CONFLICT so the register form can pivot to login', () => {
    const view = authErrorView(httpError(409, 'البريد الإلكتروني مسجّل مسبقاً'));
    expect(view.isConflict).toBe(true);
    expect(view.serverMessage).toBe('البريد الإلكتروني مسجّل مسبقاً');
  });

  it('a 403 disabled-account message is shown verbatim, not a conflict', () => {
    const msg = 'هذا الحساب معطّل — تواصل مع إدارة الجامعة';
    const view = authErrorView(httpError(403, msg));
    expect(view.serverMessage).toBe(msg);
    expect(view.isConflict).toBe(false);
  });

  it('an over-long message (>240 chars) is dropped by the raw guard', () => {
    const long = 'كلمة المرور غير صحيحة '.repeat(30); // > 240 chars
    const view = authErrorView(httpError(401, long));
    expect(view.serverMessage).toBeUndefined();
  });

  it('an empty message is dropped', () => {
    const view = authErrorView(httpError(401, ''));
    expect(view.serverMessage).toBeUndefined();
  });
});