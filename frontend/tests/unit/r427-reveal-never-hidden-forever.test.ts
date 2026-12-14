/**
 * r427-reveal-never-hidden-forever.test.ts — the lib/life reveal seat's
 * unit belt (the landing lane-2 engine's twin, b2a4b94d's doctrine).
 *
 * The bug (CI's r420 student-hero reds, 14:08): an armed group parked
 * BELOW the fold — the dashboard hero rides under the r422 masthead +
 * the r421f day line — never intersects while the reader stays at the
 * top, the observer never reports, and the group stays `.life-arm`
 * (visibility:hidden) forever: the test's 15s toBeVisible died, and a
 * screen reader that never scrolls would have read nothing.
 *
 * The cure: revealOnce arms a 3s max-wait timer per element — the
 * never-intersected group still reveals (content exists in the a11y
 * tree no matter how it is reached); an observer report cancels the
 * timer (a real reader always intersects long before, choreography
 * unchanged); the disposer clears every timer.
 *
 * jsdom notes: revealOnce needs a REAL IntersectionObserver surface to
 * reach the arm path — the setup.ts default is only a silent no-op, so
 * the tests install a recording stub whose callbacks the tests drive.
 * Fake timers drive the 3s seat.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { revealOnce } from '../../src/lib/life/life';

/** Recording IO stub — observed targets exposed, tests drive entries. */
class RecordingIO {
  static instances: RecordingIO[] = [];
  observed = new Set<Element>();
  private cb: IntersectionObserverCallback;

  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb;
    RecordingIO.instances.push(this);
  }

  observe(el: Element): void {
    this.observed.add(el);
  }

  unobserve(el: Element): void {
    this.observed.delete(el);
  }

  disconnect(): void {
    this.observed.clear();
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  intersect(el: Element): void {
    this.cb(
      [
        {
          target: el,
          isIntersecting: true,
          boundingClientRect: el.getBoundingClientRect(),
          intersectionRatio: 1,
          intersectionRect: el.getBoundingClientRect(),
          rootBounds: null,
          time: Date.now(),
        } as unknown as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    );
  }
}

describe('revealOnce — the r427 never-hidden-forever seat', () => {
  let realIO: typeof IntersectionObserver | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    RecordingIO.instances.length = 0;
    realIO = (globalThis as { IntersectionObserver?: typeof IntersectionObserver })
      .IntersectionObserver;
    (globalThis as { IntersectionObserver: unknown }).IntersectionObserver = RecordingIO;
    document.body.textContent = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    if (realIO) {
      (globalThis as { IntersectionObserver: typeof IntersectionObserver }).IntersectionObserver =
        realIO;
    }
  });

  it('reveals an armed group the observer never reported after the 3s max wait', () => {
    const el = document.createElement('section');
    document.body.appendChild(el);
    let revealed = 0;
    const dispose = revealOnce([el], () => {
      revealed += 1;
      /* the useLifeReveal consumer's callback: the seat must land the
         SAME swap the observer's report would (arm → in). */
      el.classList.add('life-in');
      el.classList.remove('life-arm');
    });

    // armed and observed, not yet revealed
    expect(el.classList.contains('life-in')).toBe(false);
    const io = RecordingIO.instances[0];
    expect(io?.observed.has(el)).toBe(true);
    expect(revealed).toBe(0);

    // the seat: no intersection, no scroll — the timer still reveals
    vi.advanceTimersByTime(3000);
    expect(revealed).toBe(1);
    expect(el.classList.contains('life-in')).toBe(true);
    dispose();
  });

  it('an observer report reveals earlier and cancels the timer (run never fires twice)', () => {
    const el = document.createElement('section');
    document.body.appendChild(el);
    let revealed = 0;
    const dispose = revealOnce([el], () => {
      revealed += 1;
    });

    RecordingIO.instances[0]?.intersect(el);
    expect(revealed).toBe(1);

    // the fired seat must not reveal again
    vi.advanceTimersByTime(5000);
    expect(revealed).toBe(1);
    dispose();
  });

  it('the disposer clears the seat timer — no reveal after unmount', () => {
    const el = document.createElement('section');
    document.body.appendChild(el);
    let revealed = 0;
    const dispose = revealOnce([el], () => {
      revealed += 1;
    });

    dispose();
    vi.advanceTimersByTime(5000);
    expect(revealed).toBe(0);
    expect(el.classList.contains('life-in')).toBe(false);
  });
});
