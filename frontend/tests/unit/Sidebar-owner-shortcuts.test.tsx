/** Owner's former mobile shortcuts and personal inbox remain in the role drawer. */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from '../../src/components/layout/Sidebar';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';
import { useUiStore } from '../../src/stores/ui.store';

vi.mock('../../src/hooks/useAuth', () => ({
  useMe: () => ({ data: undefined }),
  useLogout: () => ({ mutate: vi.fn(), isPending: false }),
}));

const ownerUser: AuthUser = {
  id: 'u-owner',
  email: 'owner@zu.edu.ly',
  firstName: 'مالك',
  lastName: 'المنصة',
  role: 'OWNER',
};

const studentUser: AuthUser = {
  id: 'u-student',
  email: 'student@zu.edu.ly',
  firstName: 'طالب',
  lastName: 'تجريبي',
  role: 'STUDENT',
};

function renderNav() {
  return render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  );
}

function drawer() {
  return within(screen.getByRole('navigation', { name: /^القائمة الرئيسية$/ }));
}

const hrefs = () => drawer().getAllByRole('link').map(link => link.getAttribute('href'));

describe('OWNER sidebar shortcuts', () => {
  beforeEach(() => {
    useUiStore.setState({ sidebarOpen: false, sidebarCollapsed: true });
    useAuthStore.setState({ user: ownerUser, isHydrated: true });
  });

  afterEach(() => {
    act(() => useAuthStore.setState({ user: null }));
  });

  it('keeps each of the four former shortcuts and governance exactly once', () => {
    renderNav();
    for (const to of ['/owner/dashboard', '/owner/users', '/owner/realtime', '/owner/notifications', '/owner/governance']) {
      expect(hrefs().filter(href => href === to), to).toHaveLength(1);
    }
  });

  it('exposes a distinct personal inbox and operational alerts link', () => {
    renderNav();
    expect(drawer().getByRole('link', { name: /^الإشعارات$/ })).toHaveAttribute('href', '/owner/notifications');
    expect(drawer().getByRole('link', { name: /^التنبيهات التشغيلية$/ })).toHaveAttribute('href', '/owner/alerts');
  });

  it('does not leak student links into the owner drawer', () => {
    renderNav();
    const links = hrefs();
    expect(links).toContain('/owner/dashboard');
    expect(links.some(to => to?.startsWith('/student/'))).toBe(false);
  });

  it('keeps the student dashboard and no owner links for students', () => {
    useAuthStore.setState({ user: studentUser });
    renderNav();
    const links = hrefs();
    expect(links).toContain('/student/dashboard');
    expect(links.some(to => to?.startsWith('/owner/'))).toBe(false);
  });
});
