import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { R453CapabilityWall, R453ExpandableCarousel } from '../../src/components/landing/r453/engagement';

afterEach(cleanup);

describe('r453 landing engagement sections', () => {
  it('renders the eighteen verified capability cells, with decorative asset slots outside the accessible text', () => {
    render(<R453CapabilityWall icons={{ schedule: <svg data-testid="custom-calendar" /> }} />);
    const wall = screen.getByRole('region', { name: 'تعمل خلف كل ما تحتاجه الجامعة' });
    expect(wall).toHaveAttribute('dir', 'rtl');
    expect(within(wall).getAllByRole('listitem')).toHaveLength(18);
    for (const label of ['هيكل الجامعة', 'الكليات والأقسام', 'الشُّعب', 'التسجيل بالبرامج', 'تنزيلات المقرّر']) {
      expect(within(wall).getByText(label)).toBeInTheDocument();
    }
    expect(within(wall).getByTestId('custom-calendar').parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('advances the tab and panel together with RTL keyboard navigation', () => {
    const change = vi.fn();
    render(<R453ExpandableCarousel onActiveChange={change} />);
    const first = screen.getByRole('tab', { name: 'للطالب' });
    expect(first).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'الميزة السابقة' })).toBeDisabled();
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    const second = screen.getByRole('tab', { name: 'للمدرّس' });
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute('aria-selected', 'true');
    expect(first).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('id', second.getAttribute('aria-controls'));
    expect(change).toHaveBeenLastCalledWith('teacher');
    fireEvent.keyDown(second, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'عبر الجامعة' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'الميزة التالية' })).toBeDisabled();
  });

  it('mounts slot media and the configured link in the active panel when a card is expanded', () => {
    render(<R453ExpandableCarousel media={{ admin: <img src="/example.webp" alt="" /> }} moreHref={{ admin: '/capabilities#operations' }} />);
    const expand = screen.getByRole('button', { name: 'استعرض المزايا للإدارة' });
    expect(expand).toHaveTextContent('استعرض المزايا');
    fireEvent.click(expand);
    const panel = screen.getByRole('tabpanel', { name: 'للإدارة' });
    expect(panel).toHaveAttribute('data-terminal-expanded');
    expect(panel.querySelector('img')).toHaveAttribute('src', '/example.webp');
    expect(within(panel).getByRole('link', { name: /المزيد/ })).toHaveAttribute('href', '/capabilities#operations');
    expect(screen.getByRole('tab', { name: 'للإدارة' })).toHaveFocus();
  });
});
