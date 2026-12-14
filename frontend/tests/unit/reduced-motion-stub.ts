import { vi } from 'vitest';

/**
 * stubReducedMotion — pretend the OS-level «reduce motion» preference is
 * ON for the calling test file.
 *
 * Why: the r424-F7 CountIn sweep seeds at 0 and counts up on rAF when
 * motion is allowed; jsdom never drives rAF, so assertions on KPI
 * numerals would read the seed («0») instead of the settled datum. Under
 * the stub every motion-adjacent component (CountIn, Reveal, …) takes its
 * reduced-motion twin — the settled render the tests were written for.
 * The repo's reduced-motion twin contract is what makes this an honest
 * render, not a cheat.
 *
 * NOTE: tests/setup.ts reinstalls its matchMedia default in a GLOBAL
 * beforeEach (registered before file hooks), so call this from the test
 * file's own beforeEach (or inside the it) — it always wins.
 */
export function stubReducedMotion(): void {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}
