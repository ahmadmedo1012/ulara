/**
 * r382 L3 — PaymentPage honest-surface pins (no fake money path).
 *
 * The platform has no Fee/Payment/Invoice entities and the backend
 * exposes no fee endpoints, so this page must never show amounts, a
 * checkout form, or a pay button. These tests pin that contract and
 * the honest identity states (loading / error + retry / data):
 *  · the fees disclosure states payment integration is under
 *    development and the platform shows no estimated amounts;
 *  · no form, no text input, no «ادفع/سداد/دفع» action exists;
 *  · loading renders skeletons, never the error banner;
 *  · a load error renders the retry and the retry refetches;
 *  · loaded identity renders the student's name + university id
 *    (bidi-isolated LTR).
 *
 * Hooks are mocked at the useResources boundary (house pattern); the
 * auth store is seeded per-role like AiAssistantPage tests.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PaymentPage from '../../src/pages/student/PaymentPage';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';

const mocks = vi.hoisted(() => ({
  profile: {
    data: undefined as undefined | { student: { universityId: string | null; faculty: { name: string | null } | null } },
    isPending: true,
    isError: false,
    isSuccess: false,
    refetch: vi.fn(),
  },
}));

vi.mock('../../src/hooks/useResources', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/hooks/useResources')>();
  return { ...actual, useMyProfile: () => mocks.profile };
});

vi.mock('../../src/lib/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const STUDENT: AuthUser = {
  id: 'u1', role: 'STUDENT', email: 's@test.dev',
  firstName: 'طالب', lastName: 'تجريبي', avatarInitials: 'تج',
};

function renderPage() {
  return render(
    <MemoryRouter>
      <PaymentPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ user: STUDENT });
  mocks.profile = {
    data: undefined, isPending: true, isError: false, isSuccess: false, refetch: vi.fn(),
  };
});

afterEach(() => cleanup());

describe('PaymentPage honesty (r382 L3)', () => {
  it('states payment integration is under development and shows no estimated amounts', () => {
    renderPage();
    expect(screen.getByText(/تكامل الدفع الإلكترونيّ مع نظام الخزينة الجامعيّة قيد التطوير/)).toBeTruthy();
    expect(screen.getByText(/لا تعرض\s*أيّ مبالغ تقديريّة/)).toBeTruthy();
    // No money path: no form, no text input, no pay action.
    expect(document.querySelector('form')).toBeNull();
    expect(document.querySelector('input')).toBeNull();
    expect(screen.queryByRole('button', { name: /ادفع|سداد|دفع/ })).toBeNull();
  });

  it('loading renders skeletons and never the error banner', () => {
    mocks.profile.isPending = true;
    renderPage();
    expect(screen.queryByText(/تعذّر تحميل بياناتك الدراسية/)).toBeNull();
    expect(screen.queryByRole('button', { name: /إعادة المحاولة/ })).toBeNull();
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('load error renders retry and the retry refetches', () => {
    mocks.profile.isPending = false;
    mocks.profile.isError = true;
    renderPage();
    expect(screen.getByText(/تعذّر تحميل بياناتك الدراسية من الخادم/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /إعادة المحاولة/ }));
    expect(mocks.profile.refetch).toHaveBeenCalledTimes(1);
  });

  it('load-error seat announces as role="alert" (house error register), never polite status', () => {
    mocks.profile.isPending = false;
    mocks.profile.isError = true;
    const { container } = renderPage();
    const seats = container.querySelectorAll('.fact-error');
    expect(seats).toHaveLength(1);
    const seat = seats[0]!;
    expect(seat.getAttribute('role')).toBe('alert');
    // copy + retry action byte-intact (display/semantics-only change)
    expect(seat.textContent).toContain('تعذّر تحميل بياناتك الدراسية من الخادم.');
    expect(seat.querySelector('button')?.textContent).toContain('إعادة المحاولة');
    // no duplicate live-region nesting: no ancestor in the mount tree
    // (SheetSection/PageFrame) already carries a live role
    let node: HTMLElement | null = seat.parentElement;
    while (node && node !== container) {
      expect(node.getAttribute('role')).not.toBe('alert');
      expect(node.getAttribute('role')).not.toBe('status');
      expect(node.getAttribute('aria-live')).toBeNull();
      node = node.parentElement;
    }
  });

  it('loaded identity shows the student name and university id', () => {
    mocks.profile.isPending = false;
    mocks.profile.isSuccess = true;
    mocks.profile.data = { student: { universityId: '2024-1042', faculty: { name: 'كلية العلوم' } } };
    renderPage();
    expect(screen.getByText('طالب تجريبي')).toBeTruthy();
    const id = screen.getByText('2024-1042');
    expect(id.closest('bdi')?.getAttribute('dir')).toBe('ltr');
  });
});
