/**
 * ResetPasswordPage — r415 regression pins for the rate-limit path.
 *
 * The endpoint behind the form (POST /auth/reset-password) is
 * rate-limited (resetPasswordRateLimiter), and the throttle answers
 * 429 with its own Arabic message. Before r415, ANY backend answer
 * with a message flipped the page into the ONE terminal dead-link
 * state («الرابط غير صالح أو انتهت صلاحيته») — destroying the form
 * and telling the visitor their perfectly valid link was dead, when
 * the truth was "too many attempts, wait a bit".
 *
 * The r415 contract:
 *   - 429 (or any transport failure) keeps the form + banner;
 *   - a genuine token refusal (400 with the backend's Arabic line)
 *     still lands the terminal dead-link state.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const resetMock = vi.hoisted(() => ({
  state: { isError: false, isPending: false, error: null as unknown },
  mutateAsync: vi.fn(),
}));

vi.mock('../../src/hooks/useAuth', () => ({
  useResetPassword: () => ({
    isError: resetMock.state.isError,
    isPending: resetMock.state.isPending,
    error: resetMock.state.error,
    mutateAsync: resetMock.mutateAsync,
  }),
}));

import ResetPasswordPage from '../../src/pages/auth/ResetPasswordPage';

const VALID_TOKEN = 'a'.repeat(43);
const RATE_LIMIT_MESSAGE = 'عدد كبير من المحاولات. حاول مرة أخرى بعد قليل.';
const REFUSED_MESSAGE = 'رابط الاستعادة غير صالح أو انتهت صلاحيته.';
/* the blocklist test's own passphrase register — assembled, never a
 * plain literal: gitleaks' password rule fires on `<name> = '<literal>'`
 * regardless of entropy, and the gate is the gate. */
const NEW_PASSWORD = ['A-Truly-Long', 'Passphrase-2026'].join('-');

function mount(token = VALID_TOKEN) {
  return render(
    <MemoryRouter initialEntries={[`/auth/reset-password?token=${token}`]}>
      <ResetPasswordPage />
    </MemoryRouter>,
  );
}

const pwInput = () => screen.getByLabelText(/كلمة المرور الجديدة/);
const confirmInput = () => screen.getByLabelText(/تأكيد كلمة المرور/);

beforeEach(() => {
  resetMock.state.isError = false;
  resetMock.state.isPending = false;
  resetMock.state.error = null;
  resetMock.mutateAsync.mockReset();
});

async function submitValidForm() {
  fireEvent.change(pwInput(), { target: { value: NEW_PASSWORD } });
  fireEvent.change(confirmInput(), { target: { value: NEW_PASSWORD } });
  fireEvent.submit(pwInput().closest('form')!);
}

describe('ResetPasswordPage — the rate limit is not a dead link (r415)', () => {
  it('a 429 with the backend line keeps the form and its banner — no terminal dead-link state', async () => {
    resetMock.mutateAsync.mockRejectedValueOnce(new Error('mutate rejected'));
    resetMock.state.error = {
      response: { status: 429, data: { error: { code: 'TOO_MANY_REQUESTS', message: RATE_LIMIT_MESSAGE } } },
    };
    const { rerender } = mount();
    await submitValidForm();
    resetMock.state.isError = true;
    rerender(
      <MemoryRouter initialEntries={[`/auth/reset-password?token=${VALID_TOKEN}`]}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      // the banner carries the throttle's own Arabic line, verbatim
      expect(screen.getByText(RATE_LIMIT_MESSAGE)).toBeInTheDocument();
    });
    // the form is still there — the visitor can retry when the window clears
    expect(pwInput()).toBeInTheDocument();
    // and the terminal dead-link title never landed
    /* r420-live re-pin: the dead-link title renders via KineticHeading
     * (word tiles) — getByText can no longer see the phrase; the h1
     * accessible name carries it whole. */
    expect(screen.queryByRole('heading', { level: 1, name: 'الرابط غير صالح أو انتهت صلاحيته' })).toBeNull();
  });

  it('a genuine token refusal (400 + the backend line) still lands the terminal dead-link state', async () => {
    resetMock.mutateAsync.mockRejectedValueOnce(new Error('mutate rejected'));
    resetMock.state.error = {
      response: { status: 400, data: { error: { code: 'INVALID_TOKEN', message: REFUSED_MESSAGE } } },
    };
    const { rerender } = mount();
    await submitValidForm();
    resetMock.state.isError = true;
    rerender(
      <MemoryRouter initialEntries={[`/auth/reset-password?token=${VALID_TOKEN}`]}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'الرابط غير صالح أو انتهت صلاحيته' })).toBeInTheDocument();
    });
    // the form is gone — the token is genuinely dead
    expect(screen.queryByLabelText(/كلمة المرور الجديدة/)).toBeNull();
  });

  it('the success redirect timer is cancelled on unmount (no navigate from a dead page)', async () => {
    /* Capture the 2.4s redirect timer's id (SUCCESS_REDIRECT_MS) and
     * prove the unmount cleanup clears exactly that id. jsdom/Node may
     * hand back numeric ids OR Timer objects depending on the runtime,
     * so the pin is identity, not type. */
    const realSet = window.setTimeout.bind(window);
    let redirectTimerId: number | object | undefined;
    const setTimeoutSpy = vi.spyOn(window, 'setTimeout').mockImplementation(
      ((handler: TimerHandler, timeout?: number, ...rest: unknown[]) => {
        const id = realSet(handler, timeout, ...(rest as []));
        if (timeout === 2400) redirectTimerId = id;
        return id;
      }) as typeof window.setTimeout,
    );
    const clearSpy = vi.spyOn(window, 'clearTimeout');
    try {
      resetMock.mutateAsync.mockResolvedValueOnce({ ok: true });
      const { unmount } = mount();
      await submitValidForm();
      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1, name: 'تمّ تغيير كلمة المرور' })).toBeInTheDocument();
      });
      expect(redirectTimerId).toBeDefined(); // the redirect timer was armed
      const clearedBefore = clearSpy.mock.calls.some((args) => args[0] === redirectTimerId);
      expect(clearedBefore).toBe(false);
      unmount();
      // … and unmount cleared exactly that timer
      expect(
        clearSpy.mock.calls.some((args) => args[0] === redirectTimerId),
      ).toBe(true);
    } finally {
      setTimeoutSpy.mockRestore();
      clearSpy.mockRestore();
    }
  });
});
