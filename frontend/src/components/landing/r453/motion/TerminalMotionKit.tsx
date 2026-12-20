import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Logo } from '../../../../brand';
import { gsap, ScrollTrigger } from '../../../../lib/motion/stage';
import './terminal-motion.css';

const DIGITS = '0123456789';

function useTerminalNumberFormat(fractionDigits: number) {
  const precision = Math.max(0, Math.min(6, Math.trunc(fractionDigits) || 0));
  return useMemo(() => new Intl.NumberFormat('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  }), [precision]);
}

/** Calculator changes use a counting text tween, not digit columns. */
export function TerminalAnimatedNumber({ value, fractionDigits = 0 }: { value: number; fractionDigits?: number }) {
  const format = useTerminalNumberFormat(fractionDigits);
  const shown = useRef(value);
  const first = useRef(Number.isFinite(value) ? format.format(value) : '–');
  const visual = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = visual.current;
    if (!el) return undefined;
    if (!Number.isFinite(value)) {
      shown.current = value;
      el.textContent = '–';
      return undefined;
    }
    const media = gsap.matchMedia();
    media.add({
      animate: '(prefers-reduced-motion: no-preference)',
      reduce: '(prefers-reduced-motion: reduce)',
    }, (ctx) => {
      if (!ctx.conditions?.animate || shown.current === value || !Number.isFinite(shown.current)) {
        shown.current = value;
        el.textContent = format.format(value);
        return;
      }
      const from = { number: shown.current };
      gsap.to(from, {
        number: value,
        duration: 0.6,
        ease: 'power2.out',
        onUpdate: () => {
          shown.current = from.number;
          const next = format.format(from.number);
          if (el.textContent !== next) el.textContent = next;
        },
        onComplete: () => { shown.current = value; el.textContent = format.format(value); },
      });
    });
    return () => media.revert();
  }, [format, value]);
  return (
    <span className="terminal-animated-number" dir="ltr">
      <span className="terminal-motion-sr">{Number.isFinite(value) ? format.format(value) : '–'}</span>
      <span aria-hidden="true" ref={visual}>{first.current}</span>
    </span>
  );
}

/** The visible tape moves; the accessible value always reflects the real number. */
export function TerminalOdometer({
  value,
  fractionDigits = 0,
  className,
}: {
  value: number;
  fractionDigits?: number;
  className?: string;
}) {
  const format = useTerminalNumberFormat(fractionDigits);
  const formatted = Number.isFinite(value) ? format.format(value) : '–';
  return (
    <span className={['terminal-odometer', className].filter(Boolean).join(' ')} dir="ltr">
      <span className="terminal-motion-sr">{formatted}</span>
      <span className="terminal-odometer-visual" aria-hidden="true">
        {Array.from(formatted).map((character, index) => {
          const place = formatted.length - index;
          const digit = DIGITS.indexOf(character);
          return digit < 0 ? <span key={`symbol-${place}`}>{character}</span> : (
            <span className="terminal-odometer-window" key={`digit-${place}`}>
              <span className="terminal-odometer-tape" style={{ '--terminal-digit': digit } as CSSProperties}>
                {Array.from(DIGITS).map((glyph) => <span key={glyph}>{glyph}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

export function TerminalCross({ className }: { className?: string }) {
  return <span className={['terminal-motion-cross', className].filter(Boolean).join(' ')} aria-hidden="true" />;
}

/** The desktop label follows the pointer; mobile only receives the orientation rail. */
export function TerminalScrollChrome({ rootRef }: { rootRef: RefObject<HTMLElement> }) {
  const indicator = useRef<HTMLSpanElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const rail = indicator.current;
    const label = cursor.current;
    if (!root || !rail || !label) return undefined;
    const allow = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let trigger: ReturnType<typeof ScrollTrigger.create> | undefined;
    let scheduled = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      scheduled = 0;
      label.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const hide = () => label.removeAttribute('data-terminal-visible');
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !fine.matches || !allow.matches) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('a, button, input, select, textarea, summary, [role="button"]')) {
        hide();
        return;
      }
      const context = target?.closest<HTMLElement>('[data-terminal-cursor], [data-terminal-hero]');
      if (!context) {
        hide();
        return;
      }
      const text = context.dataset.terminalCursor || 'مرّر للاستكشاف';
      if (label.textContent !== text) label.textContent = text;
      x = Math.max(8, Math.min(window.innerWidth - 148, event.clientX + 29));
      y = Math.max(8, Math.min(window.innerHeight - 40, event.clientY + 14));
      label.setAttribute('data-terminal-visible', '');
      if (!scheduled) scheduled = requestAnimationFrame(paint);
    };
    const connect = () => {
      trigger?.kill();
      hide();
      if (!allow.matches) return;
      const set = (p: number) => rail.style.setProperty('--terminal-motion-progress', String(p));
      trigger = ScrollTrigger.create({
        start: 0,
        end: () => ScrollTrigger.maxScroll(window),
        onUpdate: ({ progress }) => set(progress),
        onRefresh: ({ progress }) => set(progress),
      });
      set(trigger.progress);
    };
    connect();
    allow.addEventListener('change', connect);
    root.addEventListener('pointermove', move, { passive: true });
    root.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);
    return () => {
      trigger?.kill();
      cancelAnimationFrame(scheduled);
      allow.removeEventListener('change', connect);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', hide);
      window.removeEventListener('blur', hide);
    };
  }, [rootRef]);
  return (
    <div className="terminal-scroll-chrome" aria-hidden="true">
      <span className="terminal-scroll-cursor" ref={cursor} />
      <span className="terminal-scroll-indicator" ref={indicator} />
    </div>
  );
}

const LOADER_SEEN = 'ulara-terminal-loader-v1';
let loaderShown = false;

/** Only appears for a real pending first load; never captures input or holds the route. */
export function TerminalPageLoader({ pending }: { pending: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!pending) {
      setShow(false);
      return undefined;
    }
    if (loaderShown) return undefined;
    try { if (sessionStorage.getItem(LOADER_SEEN)) return undefined; } catch { /* Storage is optional. */ }
    const reveal = window.setTimeout(() => {
      loaderShown = true;
      try { sessionStorage.setItem(LOADER_SEEN, '1'); } catch { /* Storage is optional. */ }
      setShow(true);
    }, 140);
    const ceiling = window.setTimeout(() => setShow(false), 1080);
    return () => { window.clearTimeout(reveal); window.clearTimeout(ceiling); };
  }, [pending]);
  if (!pending || !show) return null;
  return (
    <div className="terminal-motion-loader" role="status">
      <span className="terminal-motion-sr">جارٍ تحميل أولارا</span>
      <span className="terminal-motion-loader-brand" aria-hidden="true"><Logo variant="wordmark" size={64} tone="mono" /></span>
      <span className="terminal-motion-loader-track" aria-hidden="true" />
    </div>
  );
}
