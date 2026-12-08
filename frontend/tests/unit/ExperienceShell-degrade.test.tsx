import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ExperienceShell from '../../src/components/landing/experience/ExperienceShell';

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })),
  );
}

describe('ExperienceShell degradation', () => {
  beforeEach(() => {
    window.innerWidth = 1280;
    window.innerHeight = 900;
  });

  it('reduced motion resolves to T0 and renders no canvas at all', async () => {
    stubMatchMedia(true);
    const { container } = render(
      <MemoryRouter>
        <ExperienceShell onExitToDocument={() => undefined} />
      </MemoryRouter>,
    );
    const root = await waitFor(() => {
      const el = container.querySelector('[data-tier]');
      expect(el).not.toBeNull();
      return el!;
    });
    expect(root.getAttribute('data-tier')).toBe('T0');
    expect(container.querySelector('canvas')).toBeNull();
    // the static twin still tells the whole story: 24 chapters and the plate
    expect(container.querySelectorAll('.exp-rail-dot')).toHaveLength(24);
    expect(container.querySelector('.exp-chapter-beat')?.getAttribute('data-twin')).toBe('T0');
    expect(container.querySelector('.exp-twin-panel')).not.toBeNull();
  });

  it('a context with no WebGL2 and no 2D still renders the static plate (T0)', async () => {
    stubMatchMedia(false);
    /* r397 harness repair (lead, LEDGER): this test's premise is "no
       WebGL2 AND no 2D" — but it relied on jsdom lacking a canvas
       implementation. jsdom 31 rides @napi-rs/canvas's prebuilt
       binaries: where they install (CI's linux-x64), getContext('2d')
       returns a REAL context, the T1 engine legitimately starts, and
       the shell correctly stays T1 — the test was asserting its own
       environment, not the shell's degrade contract. The premise is
       now enforced by stub, exactly as the test name says. */
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { container } = render(
      <MemoryRouter>
        <ExperienceShell onExitToDocument={() => undefined} />
      </MemoryRouter>,
    );
    await waitFor(
      () => expect(container.querySelector('[data-tier]')?.getAttribute('data-tier')).toBe('T0'),
      { timeout: 4000 },
    );
    expect(container.querySelector('canvas')).toBeNull();
    // the textual experience survives: the first act's heading is present
    expect(container.textContent?.length ?? 0).toBeGreaterThan(80);
  });
});
