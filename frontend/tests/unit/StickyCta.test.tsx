/**
 * StickyCta (pages/public-kit) — direct-import pin (r420a11, CI red:
 * design-gates coverage-inventory «new page(s) without direct test
 * import: frontend/src/pages/public-kit/StickyCta.tsx»).
 *
 * Contract pinned here (src/pages/public-kit/StickyCta.tsx):
 *   · the bar repeats the caller's primary verbatim but stays out of
 *     the a11y tree (aria-hidden) and tab order (tabIndex −1 cloned
 *     onto the single child) — the in-flow twin carries the action
 *   · mounting stamps body.has-sticky-cta so the footer clears the
 *     fixed bar; unmount removes it
 *   · twinRef (r420 A6): while the in-flow twin is on screen the bar
 *     retires (sticky-cta--twin-visible) so the same action never
 *     shows twice; the moment the twin scrolls off, the bar returns
 *   · no twinRef / null twin / no IntersectionObserver: the bar
 *     behaves exactly as before (always seated), never throws
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { createRef, type RefObject } from 'react';
import { StickyCta } from '../../src/pages/public-kit/StickyCta';

type IOCallback = (entries: IntersectionObserverEntry[]) => void;

interface FakeObserverInstance {
  cb: IOCallback;
  observed: Element[];
  disconnected: boolean;
  options?: IntersectionObserverInit;
}

let lastObserver: FakeObserverInstance | null = null;
let observers: FakeObserverInstance[] = [];

class FakeObserver {
  cb: IOCallback;
  observed: Element[] = [];
  disconnected = false;
  options?: IntersectionObserverInit;

  constructor(cb: IOCallback, options?: IntersectionObserverInit) {
    this.cb = cb;
    this.options = options;
    const inst: FakeObserverInstance = {
      cb,
      observed: this.observed,
      disconnected: false,
      options,
    };
    Object.defineProperty(this, '__inst', { value: inst });
    lastObserver = inst;
    observers.push(inst);
  }

  observe(el: Element) {
    this.observed.push(el);
  }
  unobserve(el: Element) {
    this.observed = this.observed.filter((x) => x !== el);
  }
  disconnect() {
    this.disconnectCount += 1;
    this.observed = [];
    const inst = (this as unknown as { __inst: FakeObserverInstance }).__inst;
    if (inst) {
      inst.disconnected = true;
      inst.observed = this.observed;
    }
  }
  disconnectCount = 0;
  takeRecords() {
    return [];
  }
  root = null;
  rootMargin = '0px';
  thresholds = [0.05];
}

function installIO() {
  Object.defineProperty(global, 'IntersectionObserver', {
    configurable: true,
    writable: true,
    value: FakeObserver,
  });
}

function fire(isIntersecting: boolean, target: Element) {
  if (!lastObserver) return;
  act(() => {
    lastObserver?.cb([
      {
        isIntersecting,
        target,
        boundingClientRect: {} as DOMRectReadOnly,
        intersectionRatio: isIntersecting ? 1 : 0,
        intersectionRect: {} as DOMRectReadOnly,
        rootBounds: {} as DOMRectReadOnly,
        time: 0,
      } as unknown as IntersectionObserverEntry,
    ] as IntersectionObserverEntry[]);
  });
}

function bar(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>('.sticky-cta');
  if (!el) throw new Error('sticky-cta bar not rendered');
  return el;
}

beforeEach(() => {
  lastObserver = null;
  observers = [];
  document.body.classList.remove('has-sticky-cta');
  installIO();
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.classList.remove('has-sticky-cta');
});

describe('StickyCta — duplicate-action seating', () => {
  it('renders the child verbatim, aria-hidden and out of the tab order', () => {
    const { container } = render(
      <StickyCta>
        <a href="/auth">ابدأ الآن</a>
      </StickyCta>,
    );
    const link = screen.getByText('ابدأ الآن');
    expect(link.getAttribute('href')).toBe('/auth');
    expect(link.getAttribute('tabindex')).toBe('-1');
    const root = bar(container);
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.classList.contains('sticky-cta--twin-visible')).toBe(false);
  });

  it('stamps body.has-sticky-cta on mount and removes it on unmount', () => {
    const { unmount } = render(
      <StickyCta>
        <button type="button">متابعة</button>
      </StickyCta>,
    );
    expect(document.body.classList.contains('has-sticky-cta')).toBe(true);
    unmount();
    expect(document.body.classList.contains('has-sticky-cta')).toBe(false);
  });

  it('without a twinRef no observer is created and the bar stays seated', () => {
    const { container } = render(
      <StickyCta>
        <button type="button">متابعة</button>
      </StickyCta>,
    );
    expect(observers).toHaveLength(0);
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(false);
  });
});

describe('StickyCta — twinRef retire / return (r420 A6)', () => {
  function renderWithTwin() {
    const twinRef = createRef<HTMLElement>();
    const view = render(
      <>
        <a href="/auth" ref={twinRef as RefObject<HTMLAnchorElement>}>
          الإجراء الأساسي
        </a>
        <StickyCta twinRef={twinRef}>
          <a href="/auth">الإجراء الأساسي</a>
        </StickyCta>
      </>,
    );
    return { ...view, twinRef };
  }

  it('observes the twin at threshold 0.05 and retires while it is visible', () => {
    const { container, twinRef } = renderWithTwin();
    expect(twinRef.current).not.toBeNull();
    expect(lastObserver).not.toBeNull();
    expect(lastObserver?.observed).toContain(twinRef.current as unknown as Element);
    expect(lastObserver?.options?.threshold).toBe(0.05);
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(false);

    fire(true, twinRef.current as unknown as Element);
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(true);
  });

  it('returns the moment the twin scrolls off screen', () => {
    const { container, twinRef } = renderWithTwin();
    const twin = twinRef.current as unknown as Element;
    fire(true, twin);
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(true);
    fire(false, twin);
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(false);
    // and retires again on re-entry — no sticky one-way state
    fire(true, twin);
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(true);
  });

  it('disconnects the observer on unmount', () => {
    const { unmount } = renderWithTwin();
    const inst = lastObserver;
    unmount();
    expect(inst?.disconnected).toBe(true);
  });

  it('a null twin seats the bar and creates no observer', () => {
    const twinRef: RefObject<HTMLElement | null> = { current: null };
    const { container } = render(
      <StickyCta twinRef={twinRef}>
        <button type="button">متابعة</button>
      </StickyCta>,
    );
    expect(observers).toHaveLength(0);
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(false);
  });

  it('without IntersectionObserver the bar stays seated and never throws', () => {
    Object.defineProperty(global, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: undefined,
    });
    const twinRef = createRef<HTMLElement>();
    const { container } = render(
      <>
        <a href="/auth" ref={twinRef as RefObject<HTMLAnchorElement>}>
          الإجراء الأساسي
        </a>
        <StickyCta twinRef={twinRef}>
          <a href="/auth">الإجراء الأساسي</a>
        </StickyCta>
      </>,
    );
    expect(bar(container).classList.contains('sticky-cta--twin-visible')).toBe(false);
  });
});
