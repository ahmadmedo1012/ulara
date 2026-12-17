/**
 * scrollLock unit tests (wave 12-14, audit 11-e P2-12) — the
 * ref-counted single writer:
 *   - acquire applies ONE body class (the lock rule ships in the
 *     static base.css sheet — r441, TD-12 completion: the runtime
 *     <style> injection retired with style-src 'unsafe-inline';
 *     the rule is pinned here against the shipped sheet)
 *   - acquire is idempotent per holder (double-acquire cannot leak)
 *   - the class survives while any holder remains, drops with the last
 *   - release of an unknown holder is a no-op
 *   - body.style.overflow is NEVER written (legacy writers — e.g. the
 *     Sidebar drawer until it migrates — compose safely with a class)
 */
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SCROLL_LOCK_BODY_CLASS,
  acquireScrollLock,
  isScrollLocked,
  releaseScrollLock,
} from '../../src/lib/scrollLock';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('scrollLock', () => {
  const holders: string[] = [];
  const hold = (key: string) => {
    acquireScrollLock(key);
    holders.push(key);
  };
  afterEach(() => {
    holders.splice(0).forEach(releaseScrollLock);
    document.body.classList.remove(SCROLL_LOCK_BODY_CLASS);
    expect(isScrollLocked()).toBe(false);
  });

  it('acquire applies the single body class and reports locked', () => {
    expect(isScrollLocked()).toBe(false);
    hold('modal-a');
    expect(isScrollLocked()).toBe(true);
    expect(document.body.classList.contains(SCROLL_LOCK_BODY_CLASS)).toBe(true);
  });

  it('the lock rule ships in the static base.css sheet (once, exact)', () => {
    /* r441 (TD-12 completion): the rule used to be injected at runtime
     * as a <style> element (a style-src 'unsafe-inline' seat); it is
     * static policy, so it ships in base.css and the module toggles
     * only the class. The runtime must never create the element again,
     * and the shipped rule must lock BOTH seats. */
    hold('modal-a');
    hold('modal-b');
    expect(document.querySelector('style')).toBeNull();
    expect(document.querySelector('#ula-scroll-lock-rule')).toBeNull();
    const base = readFileSync(path.join(FRONTEND, 'src', 'styles', 'base.css'), 'utf8');
    /* R313 override (D11-int): the rule now locks html TOO (body-only
     * overflow does not propagate when html owns an overflow value) and
     * sheetLenis pauses the engine off the html class (owner decision —
     * the menu/drawer lock must hold against the smooth engine). */
    expect(base).toContain(`body.${SCROLL_LOCK_BODY_CLASS} { overflow: hidden; }`);
    expect(base).toContain(`html.${SCROLL_LOCK_BODY_CLASS} { overflow: hidden; }`);
    /* exactly one rule pair — a second copy would be dead weight */
    expect(base.split(SCROLL_LOCK_BODY_CLASS).length - 1).toBe(2);
  });

  it('acquire is idempotent per holder — double-acquire cannot leak', () => {
    acquireScrollLock('modal-a');
    acquireScrollLock('modal-a');
    holders.push('modal-a');
    releaseScrollLock('modal-a');
    // One logical holder → one release unlocks.
    expect(isScrollLocked()).toBe(false);
    expect(document.body.classList.contains(SCROLL_LOCK_BODY_CLASS)).toBe(false);
  });

  it('the class survives while other holders remain (stacked overlays)', () => {
    hold('modal-base');
    hold('modal-top');
    releaseScrollLock('modal-top');
    expect(isScrollLocked()).toBe(true);
    expect(document.body.classList.contains(SCROLL_LOCK_BODY_CLASS)).toBe(true);
    releaseScrollLock('modal-base');
    expect(isScrollLocked()).toBe(false);
    expect(document.body.classList.contains(SCROLL_LOCK_BODY_CLASS)).toBe(false);
  });

  it('release of an unknown holder is a no-op', () => {
    hold('modal-a');
    releaseScrollLock('never-acquired');
    expect(isScrollLocked()).toBe(true);
  });

  it('never writes body.style.overflow — legacy inline writers compose', () => {
    document.body.style.overflow = 'auto'; // e.g. the Sidebar drawer's write
    hold('modal-a');
    expect(document.body.style.overflow).toBe('auto'); // untouched
    releaseScrollLock('modal-a');
    expect(document.body.style.overflow).toBe('auto'); // still untouched
    document.body.style.overflow = '';
  });
});

describe('scrollLock — position restore on the last release', () => {
  it('puts the page back at the offset it had when the first holder arrived', () => {
    const calls: unknown[] = [];
    const orig = window.scrollTo;
    let y = 592;
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
    window.scrollTo = ((o: ScrollToOptions) => { calls.push(o); y = o.top ?? y; }) as typeof window.scrollTo;
    acquireScrollLock('menu');
    y = 0; /* something reset the page while the overlay was open */
    releaseScrollLock('menu');
    expect(y).toBe(592);
    expect(calls).toHaveLength(1);
    /* unchanged offset → no write at all */
    acquireScrollLock('menu');
    releaseScrollLock('menu');
    expect(calls).toHaveLength(1);
    window.scrollTo = orig;
    delete (window as { scrollY?: number }).scrollY;
  });
});
