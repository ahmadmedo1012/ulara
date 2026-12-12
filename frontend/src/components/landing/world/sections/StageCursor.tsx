/**
 * StageCursor — r420 P2: the lerped cursor companion (fine pointers
 * only). A ring trails the native cursor (the native cursor always
 * stays — usability first); it swells over interactive targets and
 * expands into a labelled pill over [data-cursor-label] surfaces.
 * Reduced-motion and coarse pointers render nothing at all.
 */
import { useEffect, useRef, useState } from 'react';
import { gsap, stageEase, stageReducedMotion, stageFinePointer } from '../../../../lib/motion/stage';

export default function StageCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (stageReducedMotion() || !stageFinePointer()) return undefined;
    const ring = ringRef.current;
    if (!ring) return undefined;
    setActive(true);
    gsap.set(ring, { xPercent: -50, yPercent: -50, scale: 1, opacity: 0 });
    const xTo = gsap.quickTo(ring, 'x', { duration: 0.45, ease: stageEase('out') });
    const yTo = gsap.quickTo(ring, 'y', { duration: 0.45, ease: stageEase('out') });
    let shown = false;

    const onMove = (e: PointerEvent) => {
      if (!shown) { shown = true; gsap.to(ring, { opacity: 1, duration: 0.3 }); }
      xTo(e.clientX);
      yTo(e.clientY);
      const t = e.target as HTMLElement | null;
      const labelled = t?.closest?.('[data-cursor-label]') as HTMLElement | null;
      const interactive = t?.closest?.('a, button, input, [role="button"]');
      const label = labelled?.dataset.cursorLabel ?? '';
      if (labelRef.current && labelRef.current.textContent !== label) {
        labelRef.current.textContent = label;
      }
      ring.dataset.state = labelled ? 'label' : interactive ? 'hot' : 'idle';
    };
    const onLeave = () => { shown = false; gsap.to(ring, { opacity: 0, duration: 0.25 }); };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf(ring);
    };
  }, []);

  if (!active) return null;
  return (
    <div className="stage-cursor" ref={ringRef} data-state="idle" aria-hidden="true">
      <i className="stage-cursor-ring" />
      <span className="stage-cursor-label" ref={labelRef} />
    </div>
  );
}
