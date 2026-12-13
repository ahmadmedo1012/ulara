/* r424-F5 — the theme segmented control as a radiogroup: one tab
 * stop (the checked segment), arrows act + rove RTL-correctly,
 * Home/End land on the edges, clicks still ride the reveal. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '../../src/components/layout/ThemeToggle';
import { useThemeStore } from '../../src/stores/theme.store';

vi.mock('../../src/components/layout/themeReveal', () => ({
  setThemeWithReveal: vi.fn((mode: string) => {
    useThemeStore.setState({ mode: mode as never });
  }),
}));

describe('ThemeToggle radiogroup (r424-F5)', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: 'light' });
    document.documentElement.removeAttribute('data-theme');
  });

  it('exposes three radios with exactly one checked and one tab stop', () => {
    render(<ThemeToggle />);
    const group = screen.getByRole('radiogroup', { name: 'السمة' });
    const radios = screen.getAllByRole('radio') as HTMLButtonElement[];
    expect(radios).toHaveLength(3);
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    expect(radios[0]!.tabIndex).toBe(0);
    expect(radios[1]!.tabIndex).toBe(-1);
    expect(radios[2]!.tabIndex).toBe(-1);
    expect(group).toBeTruthy();
  });

  it('ArrowLeft acts (RTL next), ArrowRight steps back, Home/End hit the edges', () => {
    render(<ThemeToggle />);
    const light = screen.getByRole('radio', { name: 'فاتح' });
    act(() => {
      fireEvent.keyDown(light, { key: 'ArrowLeft' });
    });
    expect(useThemeStore.getState().mode).toBe('dark');
    expect(screen.getByRole('radio', { name: 'داكن' })).toHaveAttribute('aria-checked', 'true');
    act(() => {
      fireEvent.keyDown(light, { key: 'ArrowRight' });
    });
    expect(useThemeStore.getState().mode).toBe('system');
    act(() => {
      fireEvent.keyDown(light, { key: 'Home' });
    });
    expect(useThemeStore.getState().mode).toBe('light');
    act(() => {
      fireEvent.keyDown(light, { key: 'End' });
    });
    expect(useThemeStore.getState().mode).toBe('system');
  });

  it('click still picks (and wraps from the last segment)', () => {
    render(<ThemeToggle />);
    act(() => {
      fireEvent.click(screen.getByRole('radio', { name: 'تلقائي' }));
    });
    expect(useThemeStore.getState().mode).toBe('system');
    act(() => {
      fireEvent.keyDown(screen.getByRole('radio', { name: 'تلقائي' }), { key: 'ArrowLeft' });
    });
    expect(useThemeStore.getState().mode).toBe('light');
  });
});
