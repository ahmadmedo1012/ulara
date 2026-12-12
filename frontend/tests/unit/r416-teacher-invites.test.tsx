/**
 * r416 (role-workspaces audit) — the invite-codes card's two honesty
 * seats (teacher workspace, T-D1/T-D2).
 *
 * 1. A failed GET /invites renders the family ErrorState with retry —
 *    the old branch fell into the «لا أكواد لهذا المقرّر بعد» empty
 *    state and fabricated a no-codes read on API-down (never a word
 *    about the failure, no way out).
 * 2. The revoke verb rides the canonical ConfirmDialog: the row button
 *    opens the gate, nothing fires until the confirm, the pending lock
 *    holds the row verbs, and a failed revoke surfaces as a named,
 *    retriable alert instead of leaving the row byte-identical.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  invites: {
    data: [] as Array<Record<string, unknown>>,
    isPending: false,
    isError: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  create: { mutate: vi.fn(), isPending: false },
  revoke: { mutateAsync: vi.fn(), mutate: vi.fn(), isPending: false },
}));

vi.mock('../../src/hooks/resources/invites', () => ({
  useInvites: () => mocks.invites,
  useCreateInvite: () => mocks.create,
  useRevokeInvite: () => mocks.revoke,
}));

import { InviteCodesCard } from '../../src/components/teacher/InvitesCard';

const ROW = {
  id: 'inv1',
  code: 'ULARA7X2',
  offeringId: 'off1',
  usedCount: 3,
  maxUses: 60,
  expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  offering: { course: { code: 'CS301', name: 'شبكات الحاسوب' } },
};

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <InviteCodesCard offeringId="off1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mocks.invites = {
    data: [],
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
  mocks.create = { mutate: vi.fn(), isPending: false };
  mocks.revoke = { mutateAsync: vi.fn(), mutate: vi.fn(), isPending: false };
});

describe('r416 — the invites card failure seat (T-D1)', () => {
  it('a failed /invites renders the ErrorState with a working retry — never the fabricated no-codes empty', async () => {
    mocks.invites = {
      ...mocks.invites,
      isError: true,
      error: new Error('network down'),
      refetch: vi.fn(),
    };
    renderCard();

    // The fabricated empty read is gone…
    expect(screen.queryByText('لا أكواد لهذا المقرّر بعد')).toBeNull();
    // …replaced by the family's honest failure seat with a retry.
    const retry = await screen.findByRole('button', { name: /إعادة المحاولة|أعد المحاولة/ });
    fireEvent.click(retry);
    expect(mocks.invites.refetch).toHaveBeenCalled();
  });
});

describe('r416 — the revoke confirm gate (T-D2)', () => {
  it('the row verb opens the gate; the DELETE only fires from the confirm', async () => {
    mocks.invites.data = [ROW];
    renderCard();

    const rowVerb = await screen.findByRole('button', { name: 'ألغِ الكود ULARA7X2' });
    fireEvent.click(rowVerb);

    // The gate is up, the code is named (inside the dialog), and
    // nothing has fired yet.
    const dialog = await screen.findByRole('dialog', { name: 'إلغاء كود دعوة' });
    expect(within(dialog).getByText(/ULARA7X2/)).toBeInTheDocument();
    expect(mocks.revoke.mutateAsync).not.toHaveBeenCalled();

    // Confirm fires the DELETE exactly once.
    fireEvent.click(screen.getByRole('button', { name: 'إلغاء الكود' }));
    await waitFor(() => {
      expect(mocks.revoke.mutateAsync).toHaveBeenCalledTimes(1);
    });
    expect(mocks.revoke.mutateAsync).toHaveBeenCalledWith('inv1');
  });

  it('cancel closes the gate without any DELETE', async () => {
    mocks.invites.data = [ROW];
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: 'ألغِ الكود ULARA7X2' }));
    // Scope the cancel to the dialog — the row verb carries the same
    // bare «إلغاء» word.
    const dialog = await screen.findByRole('dialog', { name: 'إلغاء كود دعوة' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    expect(mocks.revoke.mutateAsync).not.toHaveBeenCalled();
    // The dialog is gone.
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'إلغاء كود دعوة' })).toBeNull();
    });
  });

  it('a failed revoke surfaces as a named, retriable alert — the row no longer fails silently', async () => {
    mocks.invites.data = [ROW];
    mocks.revoke.mutateAsync.mockRejectedValueOnce(new Error('boom'));
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: 'ألغِ الكود ULARA7X2' }));
    fireEvent.click(await screen.findByRole('button', { name: 'إلغاء الكود' }));

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('button', { name: 'أعد المحاولة' })).toBeInTheDocument();

    // The retry path fires the DELETE again (the gate is still the only
    // door — the retry reuses the held target).
    fireEvent.click(within(alert).getByRole('button', { name: 'أعد المحاولة' }));
    await waitFor(() => {
      expect(mocks.revoke.mutateAsync).toHaveBeenCalledTimes(2);
    });
  });

  it('a pending revoke locks the row verbs (no double-DELETE)', async () => {
    mocks.invites.data = [ROW];
    mocks.revoke.isPending = true;
    renderCard();

    const rowVerb = await screen.findByRole('button', { name: 'ألغِ الكود ULARA7X2' });
    expect(rowVerb).toBeDisabled();
  });
});
