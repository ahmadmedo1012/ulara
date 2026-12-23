import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CountIn } from '../../src/components/motion/CountIn';

const QUERY = '(prefers-reduced-motion: reduce)';

function installPreference(initial = false) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const media = {
    matches: initial,
    media: QUERY,
    addEventListener: (_: string, update: (event: MediaQueryListEvent) => void) => listeners.add(update),
    removeEventListener: (_: string, update: (event: MediaQueryListEvent) => void) => listeners.delete(update),
  };
  vi.stubGlobal('matchMedia', () => media);
  return (matches: boolean) => {
    media.matches = matches;
    listeners.forEach((update) => update({ matches } as MediaQueryListEvent));
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  document.documentElement.style.setProperty('--motion-duration-stat', '700ms');
});

afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty('--motion-duration-stat');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('CountIn', () => {
  it('samples at LIFE cadence and preserves the exact formatted value and suffix', () => {
    installPreference();
    const { container } = render(<CountIn value={87.5} suffix="٪" />);
    expect(container).toHaveTextContent('0.0٪');
    act(() => vi.advanceTimersByTime(49));
    expect(container).toHaveTextContent('0.0٪');
    act(() => vi.advanceTimersByTime(1));
    expect(container).not.toHaveTextContent('0.0٪');
    expect(container).not.toHaveTextContent('87.5٪');
    act(() => vi.advanceTimersByTime(650));
    expect(container).toHaveTextContent('87.5٪');
  });

  it('uses the real timing token when CSS serializes milliseconds as seconds', () => {
    document.documentElement.style.setProperty('--motion-duration-stat', '.26s');
    installPreference();
    const { container } = render(<CountIn value={10000} />);
    act(() => vi.advanceTimersByTime(100));
    expect(container).not.toHaveTextContent('10,000');
    act(() => vi.advanceTimersByTime(160));
    expect(container).toHaveTextContent('10,000');
  });

  it('settles on a live reduced preference and does not count again when it is lifted', () => {
    const changePreference = installPreference();
    const { container } = render(<CountIn value={500} />);
    act(() => vi.advanceTimersByTime(100));
    expect(container).not.toHaveTextContent('500');
    act(() => changePreference(true));
    expect(container).toHaveTextContent('500');
    act(() => changePreference(false));
    act(() => vi.advanceTimersByTime(100));
    expect(container).toHaveTextContent('500');
  });

  it('shows new data immediately even while the first count is still in progress', () => {
    installPreference();
    const { container, rerender } = render(<CountIn value={800} />);
    act(() => vi.advanceTimersByTime(50));
    expect(container).not.toHaveTextContent('800');
    rerender(<CountIn value={61.2} />);
    expect(container).toHaveTextContent('61.2');
    act(() => vi.advanceTimersByTime(900));
    expect(container).toHaveTextContent('61.2');
  });

  it('shows the true value on a reduced-motion mount and leaves no timer on unmount', () => {
    const preference = installPreference(true);
    const { container, unmount } = render(<CountIn value={62} />);
    expect(container).toHaveTextContent('62');
    expect(vi.getTimerCount()).toBe(0);
    act(() => preference(false));
    expect(vi.getTimerCount()).toBe(0);
    unmount();
    const animated = render(<CountIn value={62} />);
    expect(vi.getTimerCount()).toBe(1);
    animated.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
