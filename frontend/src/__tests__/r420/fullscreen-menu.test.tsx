/**
 * r420 P4 (impeccable) — the full-screen menu contract:
 *  · renders the CALLER's groups verbatim (Topbar passes NAV_BY_ROLE —
 *    the sidebar's exact routes, never a second list to drift);
 *  · dialog semantics: role=dialog + aria-modal + labelledby title;
 *  · Esc closes via the shared focus trap (topmost layer answers);
 *  · the dismiss button is named «إغلاق القائمة» and is never the
 *    initial focus (the trap's policy — first link is);
 *  · every row carries its stagger index (--fsm-i) for the CSS sweep;
 *  · closed = absent from the DOM entirely.
 */
import { describe, expect, it, vi } from 'vitest'; import screen from '@testing-library/react/jsdom';
import { render } from '@testing-library/react';
import { userEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Home, BookOpen } from 'lucide-react';
import { FullScreenMenu } from '../../components/overlays/FullScreenMenu';
import type { NavGroup } from '../../lib/nav';

const GROUPS: NavGroup[] = [
  {
    label: 'الرئيسية',
    items: [
      { to: '/student/dashboard', icon: Home, label: 'لوحة التحكم' },
      { to: '/student/courses', icon: BookOpen, label: 'مقرّراتي الدراسية' },
    ],
  },
];

function renderMenu(open: boolean, onClose = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/student/dashboard']}>
      <FullScreenMenu open={open} onClose={onClose} groups={GROUPS} contextLine="طالب" />
    </MemoryRouter>,
  );
  return onClose;
}

describe('FullScreenMenu — r420 P4', () => {
  it('renders nothing while closed', () => {
    renderMenu(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders every caller route as a link inside a modal dialog', () => {
    renderMenu(true);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('fsm-title');
    expect(screen.getByRole('link', { name: /لوحة التحكم/ }).getAttribute('href')).toBe('/student/dashboard');
    expect(screen.getByRole('link', { name: /مقرّراتي الدراسية/ }).getAttribute('href')).toBe('/student/courses');
    expect(screen.getByText('طالب')).not.toBeNull();
  });

  it('Escape closes (shared focus-trap contract)', () => {
    const onClose = renderMenu(true);
    userEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('names its dismiss control and staggers rows by index', () => {
    renderMenu(true);
    expect(screen.getByRole('button', { name: 'إغلاق القائمة' })).not.toBeNull();
    const rows = document.querySelectorAll('.fsm-item');
    expect(rows.length).toBe(2);
    expect((rows[0] as HTMLElement).style.getPropertyValue('--fsm-i')).toBe('0');
    expect((rows[1] as HTMLElement).style.getPropertyValue('--fsm-i')).toBe('1');
  });
});
