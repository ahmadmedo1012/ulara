/** A reload whose session check got no answer offers a retry, not a sign-out. */
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SessionRestoreSurface } from '../../src/components/layout/ProtectedRoute';
import { loaderOrchestrator } from '../../src/lib/loaderOrchestrator';
import { api, ApiError, type ApiRequestConfig } from '../../src/lib/api';
import { queryClient } from '../../src/lib/queryClient';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';

const USER: AuthUser = { id: 'u1', email: 'a@zu.edu.ly', firstName: 'أ', lastName: 'ب', role: 'STUDENT' };
const calls: string[] = [];

beforeEach(() => {
  // The boot splash owns the first paint; this screen shows once it has left.
  loaderOrchestrator.markReady();
  loaderOrchestrator.splashExited();
  calls.length = 0;
  api.defaults.adapter = async (config: ApiRequestConfig) => {
    calls.push(config.url ?? '');
    if ((config.url ?? '').includes('/auth/logout')) {
      return { data: {}, status: 200, statusText: '200', headers: {}, config };
    }
    throw new ApiError('Network Error', config);
  };
  useAuthStore.setState({ user: USER, accessToken: null, isRestoringSession: true, restoreFailed: true });
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
});

const show = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <SessionRestoreSurface />
    </QueryClientProvider>,
  );

describe('SessionRestoreSurface after a failed check', () => {
  it('retries the session check', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    await waitFor(() => expect(calls).toEqual(['/auth/refresh']));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(useAuthStore.getState().user?.id).toBe('u1');
  });

  it('signs out only when asked', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الخروج' }));
    await waitFor(() => expect(useAuthStore.getState().user).toBeNull());
    expect(calls).toContain('/auth/logout');
  });

  it('signs out with the browser offline, dropping the cached data', async () => {
    onlineManager.setOnline(false);
    api.defaults.adapter = async (config: ApiRequestConfig) => {
      calls.push(config.url ?? '');
      throw new ApiError('Network Error', config);
    };
    queryClient.setQueryData(['me', 'dashboard'], { grade: 97 });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الخروج' }));
    expect(useAuthStore.getState().user).toBeNull();
    expect(queryClient.getQueryData(['me', 'dashboard'])).toBeUndefined();
    await waitFor(() => expect(calls).toContain('/auth/logout'));
  });

  it('announces the message, not the buttons', () => {
    show();
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('لم نُنهِ جلستك');
    expect(alert.querySelector('button')).toBeNull();
  });
});
