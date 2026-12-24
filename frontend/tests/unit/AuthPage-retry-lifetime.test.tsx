import { StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_ACCOUNTS } from '@shared/testAccounts';

const login = vi.hoisted(() => ({
  mutateAsync: vi.fn<(credentials: { email: string; password: string }) => Promise<unknown>>(),
  reset: vi.fn(),
  isPending: false,
  isError: false,
  error: null,
}));

vi.mock('../../src/hooks/useAuth', () => ({
  useLogin: () => login,
  useSelectInstitution: () => ({ isPending: false, isError: false }),
}));

import AuthPage from '../../src/pages/AuthPage';

const cold = { response: { status: 503, data: { error: { code: 'DB_UNAVAILABLE' } } } };
const refused = { response: { status: 401, data: { error: { code: 'INVALID_CREDENTIALS' } } } };
const fabricated = { email: 'lifecycle@example.invalid', password: 'fabricated-only-pass' };

function renderRoutes() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/auth']}>
          <Link to="/out">Leave AuthPage</Link>
          <Link to="/auth">Return to AuthPage</Link>
          <Routes>
            <Route path="/auth" element={<AuthPage />} />
            <Route path="*" element={<h1>Off AuthPage</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
}

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

async function submit(kind: 'manual' | 'quick', credentials = fabricated) {
  if (kind === 'quick') {
    fireEvent.click(screen.getByRole('button', { name: `دخول سريع بحساب ${TEST_ACCOUNTS[0]!.job}` }));
    await advance(20);
  } else {
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني أو رقم القيد'), { target: { value: credentials.email } });
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: credentials.password } });
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));
    await advance(0);
  }
}

function leave() {
  fireEvent.click(screen.getByRole('link', { name: 'Leave AuthPage' }));
  expect(screen.getByRole('heading', { name: 'Off AuthPage' })).toBeInTheDocument();
  expect(screen.queryByLabelText('كلمة المرور')).not.toBeInTheDocument();
}

beforeEach(() => {
  vi.useFakeTimers();
  login.mutateAsync.mockReset().mockRejectedValue(cold);
  login.reset.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each(['manual', 'quick'] as const)('%s sign-in retry lifetime', (kind) => {
  it.each([1, 2])('does not dispatch after leaving during backoff %i', async (backoff) => {
    renderRoutes();
    await submit(kind);
    expect(login.mutateAsync).toHaveBeenCalledTimes(1);
    if (backoff === 2) {
      await advance(2500);
      expect(login.mutateAsync).toHaveBeenCalledTimes(2);
    }
    leave();
    await advance(10000);
    expect(login.mutateAsync).toHaveBeenCalledTimes(backoff);
  });

  it('leaves the already-dispatched request alone and never retries its late 503', async () => {
    let reject!: (error: unknown) => void;
    login.mutateAsync.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
    renderRoutes();
    await submit(kind);
    expect(login.mutateAsync).toHaveBeenCalledTimes(1);
    expect(login.mutateAsync.mock.calls[0]).toHaveLength(1);
    leave();
    await act(async () => { reject(cold); });
    await advance(10000);
    expect(login.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it('keeps the 2500ms/5000ms delays and finite budget while still mounted', async () => {
    let first: number | undefined;
    login.mutateAsync.mockImplementation(() => {
      first ??= Date.now();
      return Promise.reject(cold);
    });
    renderRoutes();
    await submit(kind);
    expect(login.mutateAsync).toHaveBeenCalledTimes(1);
    await advance(2499 - (Date.now() - first!));
    expect(login.mutateAsync).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(login.mutateAsync).toHaveBeenCalledTimes(2);
    await advance(4999);
    expect(login.mutateAsync).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(login.mutateAsync).toHaveBeenCalledTimes(3);
    await advance(10000);
    expect(login.mutateAsync).toHaveBeenCalledTimes(3);
    expect(login.reset).toHaveBeenCalledTimes(2);
  });

  it('does not retry a refusal', async () => {
    login.mutateAsync.mockRejectedValue(refused);
    renderRoutes();
    await submit(kind);
    await advance(10000);
    expect(login.mutateAsync).toHaveBeenCalledTimes(1);
    expect(login.reset).not.toHaveBeenCalled();
  });
});

it('only the new page visit owns a fresh retry after remount', async () => {
  renderRoutes();
  await submit('manual');
  leave();
  fireEvent.click(screen.getByRole('link', { name: 'Return to AuthPage' }));
  const fresh = { ...fabricated, email: 'fresh-visit@example.invalid' };
  await submit('manual', fresh);
  await advance(7500);
  expect(login.mutateAsync.mock.calls.map(([payload]) => payload.email)).toEqual([
    fabricated.email, fresh.email, fresh.email, fresh.email,
  ]);
});
