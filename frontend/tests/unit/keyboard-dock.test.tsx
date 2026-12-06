/* r397 (W2/T205): the dock hides while the software keyboard is open. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';

const listeners: Record<string, ((e?: unknown) => void)[]> = {};
const vvMock = {
  height: 844,
  addEventListener: vi.fn((type: string, fn: (e?: unknown) => void) => { (listeners[type] ??= []).push(fn); }),
  removeEventListener: vi.fn((type: string, fn: (e?: unknown) => void) => { listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn); }),
};

async function mount() {
  const { useKeyboardDockHide } = await import('../../src/hooks/useKeyboardDockHide');
  function Probe() { useKeyboardDockHide(); return null; }
  const un = render(<Probe />);
  return un;
}

describe('useKeyboardDockHide', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: vvMock, writable: true });
    (window as unknown as { innerHeight: number }).innerHeight = 844;
    document.documentElement.classList.remove('has-keyboard-open');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    // @ts-expect-error test cleanup
    delete window.visualViewport;
    document.documentElement.classList.remove('has-keyboard-open');
  });

  it('adds has-keyboard-open when the visual viewport shrinks >150px', async () => {
    await mount();
    vvMock.height = 620; // keyboard ≈224px
    (listeners['resize'] ?? []).forEach((f) => f());
    expect(document.documentElement.classList.contains('has-keyboard-open')).toBe(true);
  });

  it('removes the class when the keyboard closes (≤150px delta)', async () => {
    await mount();
    vvMock.height = 620;
    (listeners['resize'] ?? []).forEach((f) => f());
    vvMock.height = 844;
    (listeners['resize'] ?? []).forEach((f) => f());
    expect(document.documentElement.classList.contains('has-keyboard-open')).toBe(false);
  });

  it('no-ops without visualViewport (old engines)', async () => {
    // @ts-expect-error removing the API
    delete window.visualViewport;
    await mount(); // must not throw
    expect(document.documentElement.classList.contains('has-keyboard-open')).toBe(false);
  });
});
