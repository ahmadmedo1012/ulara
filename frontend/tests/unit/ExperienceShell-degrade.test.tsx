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
    // the static twin still tells the whole story: 18 chapters and the plate
    expect(container.querySelectorAll('.exp-rail-dot')).toHaveLength(18);
    expect(container.querySelector('.exp-chapter-beat')?.getAttribute('data-twin')).toBe('T0');
    expect(container.querySelector('.exp-twin-panel')).not.toBeNull();
  });

  it('a context with no WebGL2 and no 2D still renders the static plate (T0)', async () => {
    stubMatchMedia(false);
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
