import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { useAppointments } from '../../src/hooks/institutional/queries';
import { listAppointments } from '../../src/lib/institutional/api';
import { useAuthStore } from '../../src/stores/auth.store';

vi.mock('../../src/lib/institutional/api', () => ({ listAppointments: vi.fn() }));
const institution = (id: string) => ({ id, name: id, slug: id });
const read = vi.mocked(listAppointments);
const paged = { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } };
const setScope = (id: string, accessToken = `fixture-${id}`) => useAuthStore.setState({ currentInstitution: institution(id), accessToken });

function queryHarness() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 5, staleTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

afterEach(() => {
  act(() => useAuthStore.setState({ currentInstitution: null, accessToken: null }));
  read.mockReset();
});

it('cancels an explicitly refetched stale appointment key back to idle and lets that key fetch after re-entry', async () => {
  const params = { status: 'ACTIVE', page: 2 };
  const keyA = ['inst', 'appointments', params, 'A'];
  setScope('A');
  const { client, wrapper } = queryHarness();
  read.mockResolvedValue(paged);
  const { result } = renderHook(() => useAppointments(params, { checkScopeOnRefetch: true }), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  const calls: Array<string | undefined> = [];
  read.mockImplementation(async () => {
    calls.push(useAuthStore.getState().currentInstitution?.id);
    return paged;
  });
  await act(async () => {
    // Mirror the gap before React can re-render an A observer under B.
    setScope('B');
    await result.current.refetch();
  });
  await waitFor(() => expect(calls).toEqual(['B']));
  expect(client.getQueryState(keyA)).toMatchObject({ fetchStatus: 'idle', status: 'success', data: paged, fetchFailureCount: 0 });
  act(() => setScope('A', 'fixture-a-refreshed'));
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  await act(async () => { await result.current.refetch(); });
  expect(calls).toEqual(['B', 'A']);
});

it('keeps normal same-institution retries for the guarded register and the existing Organization consumer', async () => {
  setScope('A');
  const { wrapper } = queryHarness();
  read.mockRejectedValueOnce(new Error('fixture transient')).mockResolvedValue(paged);
  const register = renderHook(() => useAppointments({ page: 1 }, { checkScopeOnRefetch: true }), { wrapper });
  await waitFor(() => expect(register.result.current.isSuccess).toBe(true));
  expect(read.mock.calls).toEqual([[{ page: 1 }], [{ page: 1 }]]);
  const organization = renderHook(() => useAppointments({ orgUnitId: 'fixture-unit', limit: 10 }), { wrapper });
  await waitFor(() => expect(organization.result.current.isSuccess).toBe(true));
  expect(read).toHaveBeenLastCalledWith({ orgUnitId: 'fixture-unit', limit: 10 });
});
