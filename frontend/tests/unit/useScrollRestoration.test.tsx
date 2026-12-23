/**
 * useScrollRestoration — regression pins (r164-j, deliverable: the
 * list→detail→back journey).
 *
 * The shell contract (layout.css "SHELL SCROLL ARCHITECTURE"):
 * `.content` is the app's scroll container; the hook persists its
 * scrollTop per history entry and answers navigations —
 *   POP  (browser back/forward) → restore the entry's saved position
 *   PUSH/REPLACE                  → top of the new route
 * with sessionStorage guarded (r152a A4 P3) and the restore deferred
 * one rAF so content is laid out first.
 *
 * jsdom notes (probed): requestAnimationFrame EXISTS in the vitest
 * env (pretendToBeVisual), but Element.scrollTo is NOT a function —
 * the harness installs a faithful stub (records calls, writes
 * scrollTop) so both the POP restore and the PUSH top-scroll are
 * observable.
 */
import { describe, expect, it, vi, beforeAll, afterEach } from 'vitest';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { render, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useScrollRestoration } from '../../src/components/layout/useScrollRestoration';

const flushFrame = () =>
  act(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      ),
  );

const flushFrames = async (n: number) => {
  for (let i = 0; i < n; i += 1) await flushFrame();
};

function Harness() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  useScrollRestoration(scrollerRef);
  const navigate = useNavigate();
  return (
    <div
      ref={scrollerRef}
      data-testid="scroller"
      style={{ height: 120, overflow: 'auto' }}
    >
      <button type="button" onClick={() => navigate('/detail')}>
        go-detail
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        back
      </button>
      <button type="button" onClick={() => navigate('/list?filter=open', {
        replace: true, state: { preserveScrollOnReplace: true },
      })}>
        replace-view
      </button>
      <button type="button" onClick={() => navigate('/detail?filter=open', {
        replace: true, state: { preserveScrollOnReplace: true },
      })}>
        replace-route
      </button>
      <button type="button" onClick={() => navigate('/list?filter=closed', { replace: true })}>
        replace-without-opt-in
      </button>
      <Routes>
        <Route path="/list" element={<div style={{ height: 2000 }}>list page</div>} />
        <Route path="/detail" element={<div style={{ height: 2000 }}>detail page</div>} />
      </Routes>
    </div>
  );
}

function mount() {
  return render(
    <MemoryRouter initialEntries={['/list']}>
      <Harness />
    </MemoryRouter>,
  );
}

const scrollerOf = () => document.querySelector<HTMLElement>('[data-testid="scroller"]')!;
/** Drive the scroller to a position the way a real user would. */
const scrollToPosition = (top: number) => {
  const el = scrollerOf();
  el.scrollTop = top;
  fireEvent.scroll(el);
};

describe('useScrollRestoration', () => {
  beforeAll(() => {
    // jsdom has no Element.scrollTo — stub it faithfully.
    if (typeof HTMLElement.prototype.scrollTo !== 'function') {
      (HTMLElement.prototype as unknown as {
        scrollTo: (opts?: ScrollToOptions | number) => void;
      }).scrollTo = function (this: HTMLElement, opts?: ScrollToOptions | number) {
        const top = typeof opts === 'number' ? opts : (opts?.top ?? 0);
        this.scrollTop = top;
      };
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('list → detail → back: the list position is restored on POP', async () => {
    mount();
    scrollToPosition(800);

    // PUSH to the detail route → top of the new page.
    fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
    await flushFrame();
    expect(scrollerOf().scrollTop).toBe(0);

    // Read on the detail page, then browser-back.
    scrollToPosition(300);
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
    await flushFrame();
    expect(scrollerOf().textContent).toContain('list page');
    expect(scrollerOf().scrollTop).toBe(800);
  });

  it.each([95, 894])('saves the first real scroll to %i after pending content shrinks', (position) => {
    let height = 1737;
    const heightRead = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => height);
    const viewportRead = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(676);
    try {
      mount();
      height = 1570;
      scrollToPosition(position);
      fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
      expect(sessionStorage.getItem('ulara.scroll:default')).toBe(String(position));
    } finally {
      heightRead.mockRestore();
      viewportRead.mockRestore();
    }
  });

  it.each([161, 0])('does not save an incoming scroll of %i to the departing entry', async (incomingTop) => {
    let height = 1737;
    const heightRead = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => height);
    const viewportRead = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(676);
    function CommitEdge() {
      const location = useLocation();
      useLayoutEffect(() => {
        if (location.pathname !== '/detail') return;
        // The child hook's layout effect has run, but its passive write
        // has not. The new geometry either clamps to its end (161) or
        // emits the WebKit route reset to zero, before PUSH scrollTo.
        height = 837;
        scrollToPosition(incomingTop);
      }, [location.pathname]);
      return <Harness />;
    }
    try {
      render(<MemoryRouter initialEntries={['/list']}><CommitEdge /></MemoryRouter>);
      scrollToPosition(600);
      fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
      expect(sessionStorage.getItem('ulara.scroll:default')).toBe('600');
      height = 1737;
      fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
      await flushFrame();
      expect(scrollerOf().scrollTop).toBe(600);
    } finally {
      heightRead.mockRestore();
      viewportRead.mockRestore();
    }
  });

  it('a PUSH navigation always lands at the top, never the previous offset', async () => {
    mount();
    scrollToPosition(900);
    fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
    await flushFrame();
    expect(scrollerOf().textContent).toContain('detail page');
    expect(scrollerOf().scrollTop).toBe(0);
  });

  it('preserves the offset only for an opted-in same-path search replacement, including on the next Back', async () => {
    const { getByRole } = mount();
    scrollToPosition(800);
    fireEvent.click(getByRole('button', { name: 'replace-view' }));
    await flushFrame();
    expect(scrollerOf().scrollTop).toBe(800);

    fireEvent.click(getByRole('button', { name: 'go-detail' }));
    expect(scrollerOf().scrollTop).toBe(0);
    fireEvent.click(getByRole('button', { name: 'back' }));
    await flushFrame();
    expect(scrollerOf().scrollTop).toBe(800);

    fireEvent.click(getByRole('button', { name: 'replace-without-opt-in' }));
    await flushFrame();
    expect(scrollerOf().scrollTop).toBe(0);
    scrollToPosition(500);
    fireEvent.click(getByRole('button', { name: 'replace-route' }));
    await flushFrame();
    expect(scrollerOf().scrollTop).toBe(0);
  });

  it('POP with no stored position falls back to the top (deep-link back)', async () => {
    mount();
    scrollToPosition(800);
    fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
    await flushFrame();
    // Simulate the stored entry being unavailable (expired tab restore,
    // storage cleared between navigations).
    sessionStorage.clear();
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
    await flushFrame();
    expect(scrollerOf().scrollTop).toBe(0);
  });

  it('persists per history key under the ulara.scroll: prefix', async () => {
    mount();
    scrollToPosition(640);
    fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
    await flushFrame();
    const keys = Object.keys(sessionStorage).filter((k) =>
      k.startsWith('ulara.scroll:'),
    );
    expect(keys).toHaveLength(1);
    expect(sessionStorage.getItem(keys[0]!)).toBe('640');
  });

  it('a throwing sessionStorage degrades silently — no crash, POP falls back to top', async () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => { throw new Error('SecurityError: opaque origin'); },
      setItem: () => { throw new Error('SecurityError: opaque origin'); },
    });

    mount();
    scrollToPosition(800);
    // PUSH with a throwing setItem — the persist step is skipped, not fatal.
    fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
    await flushFrame();
    expect(scrollerOf().textContent).toContain('detail page');

    // POP with a throwing getItem — restore degrades to top, no throw.
    scrollToPosition(0);
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
    await flushFrame();
    expect(scrollerOf().textContent).toContain('list page');
    expect(scrollerOf().scrollTop).toBe(0);

  });
});

/* ── r305-A4 (task 2-e): POP through late-arriving content height ──
 *
 * The one-rAF restore apply can land while the destination's height
 * hasn't arrived yet — the shell's inner Suspense fallback on a cold
 * chunk, or a page whose data (lists/charts/media) lands after mount.
 * A real scroller CLAMPS the programmatic write to
 * scrollHeight − clientHeight, so the stored offset silently degrades
 * to whatever the short state could hold, and the user loses their
 * position the moment the real content replaces it.
 *
 * jsdom has no layout, so these two tests install a CLAMPING scrollTo
 * stub (faithful to a real scroller) scoped to themselves, with
 * clientHeight/scrollHeight defined on the scroller node.
 */
describe('useScrollRestoration — POP restores through the late content height (r305-A4)', () => {
  /** Shared, mutable "layout": the scroller reads these via getters. */
  function makeLateHarness() {
    const layout = { contentHeight: 100, clientHeight: 600 };
    let resolveContent = () => {};

    // The destination mounts SHORT (Suspense fallback / pre-data state)
    // and grows when the test resolves its pending payload.
    function LateHeightPage() {
      const [tall, setTall] = useState(false);
      useEffect(() => {
        layout.contentHeight = 100;
        resolveContent = () => {
          layout.contentHeight = 2000;
          setTall(true);
        };
        return () => { resolveContent = () => {}; };
      }, []);
      return <div>{tall ? 'late list tall' : 'late list short'}</div>;
    }

    function LateHarness() {
      const scrollerRef = useRef<HTMLDivElement>(null);
      useScrollRestoration(scrollerRef);
      const navigate = useNavigate();
      return (
        <div ref={scrollerRef} data-testid="scroller" style={{ overflow: 'auto' }}>
          <button type="button" onClick={() => navigate('/detail')}>
            go-detail
          </button>
          <button type="button" onClick={() => navigate(-1)}>
            back
          </button>
          <Routes>
            <Route path="/list" element={<LateHeightPage />} />
            <Route path="/detail" element={<div>detail page</div>} />
          </Routes>
        </div>
      );
    }

    return {
      layout,
      resolveContent: () => resolveContent(),
      mountLate: () =>
        render(
          <MemoryRouter initialEntries={['/list']}>
            <LateHarness />
          </MemoryRouter>,
        ),
    };
  }

  /** jsdom-faithful scrollTo: clamps to the scrollable overflow, exactly
   *  like a real scroller (the file-wide stub writes scrollTop raw). */
  function installClampingStub(layout: { contentHeight: number; clientHeight: number }) {
    const previous = HTMLElement.prototype.scrollTo;
    const el = document.querySelector<HTMLElement>('[data-testid="scroller"]')!;
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => layout.clientHeight });
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => layout.contentHeight });
    (HTMLElement.prototype as unknown as { scrollTo: (opts?: ScrollToOptions) => void }).scrollTo =
      function (this: HTMLElement, opts?: ScrollToOptions) {
        const top = typeof opts === 'number' ? opts : (opts?.top ?? 0);
        const max = Math.max(0, this.scrollHeight - this.clientHeight);
        this.scrollTop = Math.min(top, max);
      };
    return () => {
      HTMLElement.prototype.scrollTo = previous;
      delete (el as unknown as { clientHeight?: number }).clientHeight;
      delete (el as unknown as { scrollHeight?: number }).scrollHeight;
    };
  }

  it('re-applies the stored offset once the destination height arrives', async () => {
    const { layout, mountLate, resolveContent } = makeLateHarness();
    mountLate();
    const remove = installClampingStub(layout);
    try {
      // Resolve the first mount, then scroll for real.
      act(() => resolveContent());
      scrollToPosition(800);

      // PUSH to /detail → top; read a bit; then browser-back to /list.
      fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
      await flushFrame();
      expect(scrollerOf().scrollTop).toBe(0);
      scrollToPosition(300);

      // POP lands while /list is SHORT again (its payload is pending):
      // the first rAF apply clamps to 0 — measured symptom.
      fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
      await flushFrame();
      expect(scrollerOf().textContent).toContain('late list short');
      expect(scrollerOf().scrollTop).toBe(0);

      // The payload lands → the restore completes on its own.
      act(() => resolveContent());
      await flushFrames(6);
      expect(scrollerOf().textContent).toContain('late list tall');
      expect(scrollerOf().scrollTop).toBe(800);
    } finally {
      remove();
    }
  });

  it('stands down the moment the user scrolls the container themselves', async () => {
    const { layout, mountLate, resolveContent } = makeLateHarness();
    mountLate();
    const remove = installClampingStub(layout);
    try {
      act(() => resolveContent());
      scrollToPosition(800);
      fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
      await flushFrame();
      scrollToPosition(300);

      // POP → clamped apply (0) arms the watcher; the user then takes
      // the scroller — their intent wins, the pending restore aborts.
      fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
      await flushFrame();
      expect(scrollerOf().scrollTop).toBe(0);
      const el = scrollerOf();
      el.scrollTop = 120;
      fireEvent.scroll(el);

      act(() => resolveContent());
      await flushFrames(6);
      expect(scrollerOf().textContent).toContain('late list tall');
      expect(scrollerOf().scrollTop).toBe(120);
    } finally {
      remove();
    }
  });

  it('the watch budget is wall-clock, not frame-count — a starved frame cadence cannot strand the restore (r363)', async () => {
    const { layout, mountLate, resolveContent } = makeLateHarness();
    mountLate();
    const remove = installClampingStub(layout);
    /* The CI class (022f5db, ef92b4f — both attempts): the main thread
     * janks, rAF fires sparsely, and the old 60-FRAME budget stood the
     * watcher down BEFORE the late height arrived — the restore was
     * stranded at the clamped top while the test's 40s window starved.
     * Drive the watcher's clock at 50ms of wall time per delivered
     * frame: the height lands around frame 63 (t≈3.2s) — past the old
     * frame budget (60), still inside the wall-clock window (4s). The
     * old engine never re-applies; the wall-clock engine completes. */
    let fakeNow = 0;
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);
    const jankyFrame = async () => {
      fakeNow += 50;
      await flushFrame();
    };
    try {
      act(() => resolveContent());
      scrollToPosition(800);
      fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
      await flushFrame();
      expect(scrollerOf().scrollTop).toBe(0);
      scrollToPosition(300);

      // POP → clamped to 0 (the payload is pending) — the watcher arms.
      fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
      await flushFrame();
      expect(scrollerOf().scrollTop).toBe(0);

      // 62 janky frames: past the old frame budget (60), inside the
      // wall-clock window (62 × 50ms = 3.1s < 4s) — then the payload.
      for (let i = 0; i < 62; i += 1) await jankyFrame();
      act(() => resolveContent());
      await jankyFrame();
      expect(scrollerOf().textContent).toContain('late list tall');
      expect(scrollerOf().scrollTop).toBe(800);

      // After the window the watcher stands down — the position holds.
      fakeNow += 10_000;
      for (let i = 0; i < 4; i += 1) await jankyFrame();
      expect(scrollerOf().scrollTop).toBe(800);
    } finally {
      nowSpy.mockRestore();
      remove();
    }
  });

  /* ── r415 — the watcher's write is gated on height actually arriving ──
   *
   * r377 removed every cutoff, so the re-apply loop ran apply() — a
   * programmatic scrollTo (layout write + scroll read) — on EVERY
   * frame for as long as the stored offset stayed un-honored. A
   * permanently short destination (data that refetched smaller, a
   * filtered list) burned that loop at 60fps forever. r415 keeps the
   * determinism (no cutoffs) but only re-applies when the container's
   * scrollHeight changed since the last apply. */
  it('an unchanged height never re-writes — one apply while the destination stays short', async () => {
    const { layout, mountLate, resolveContent } = makeLateHarness();
    mountLate();
    const remove = installClampingStub(layout);
    /* Count the programmatic writes: the clamping stub itself, wrapped
     * with a counter (the stub is what the hook calls). */
    const proto = HTMLElement.prototype as unknown as { scrollTo: (opts?: ScrollToOptions) => void };
    const realScrollTo = proto.scrollTo;
    let writes = 0;
    proto.scrollTo = function (this: HTMLElement, opts?: ScrollToOptions) {
      writes += 1;
      return realScrollTo.call(this, opts);
    };
    try {
      // Grow /list, reach 800, leave — the entry persists 800.
      act(() => resolveContent());
      scrollToPosition(800);
      fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
      await flushFrame();
      scrollToPosition(300);

      // POP: /list remounts SHORT (max scroll 0) — the stored 800 can
      // never be honored by the first apply.
      fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
      await flushFrame();
      expect(scrollerOf().textContent).toContain('late list short');
      const writesAfterFirstApply = writes; // the clamped apply already ran

      // 40 frames of an unchanged height: the watcher stays armed but
      // must not re-write the same clamped position each frame.
      await flushFrames(40);
      expect(writes).toBe(writesAfterFirstApply);
      expect(scrollerOf().scrollTop).toBe(0);

      // The moment the height DOES arrive, the restore re-applies.
      layout.contentHeight = 2000;
      await flushFrames(4);
      expect(writes).toBe(writesAfterFirstApply + 1);
      expect(scrollerOf().scrollTop).toBe(800);
    } finally {
      proto.scrollTo = realScrollTo;
      remove();
    }
  });

  it('a corrupted stored row (NaN) degrades to the top instead of arming a NaN loop', async () => {
    const { mountLate } = makeLateHarness();
    mountLate();
    try {
      // Reach /detail, then corrupt the outgoing entry's row.
      fireEvent.click(document.querySelector<HTMLButtonElement>('button')!);
      await flushFrame();
      const key = Object.keys(sessionStorage).find((k) =>
        k.startsWith('ulara.scroll:'),
      )!;
      sessionStorage.setItem(key, 'NaN');

      // POP with the corrupted row: no stored position → the top, and
      // the restore machinery stands down immediately (no NaN target).
      fireEvent.click(document.querySelectorAll<HTMLButtonElement>('button')[1]!);
      await flushFrame();
      await flushFrames(3);
      expect(Number.isNaN(scrollerOf().scrollTop)).toBe(false);
      expect(scrollerOf().scrollTop).toBe(0);
    } finally {
      sessionStorage.clear();
    }
  });
});
