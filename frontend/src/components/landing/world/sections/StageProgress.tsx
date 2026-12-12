/**
 * StageProgress — r420 P3: the thin progress hairline. A 3px amber
 * rule fixed to the viewport top, scaleX scrubbed to the whole page
 * scroll (transform only). Reduced-motion renders nothing; phones
 * keep it (a hairline costs no layout and reads as orientation).
 */
import { useEffect, useRef, useState } from 'react';
import { gsap, stageReducedMotion, useGSAP } from '../../../../lib/motion/stage';
import '../../../../styles/landing/landing-stage-chapters.css';

export default function StageProgress() {
  const ref = useRef<HTMLDivElement>(null);
  const [rm, setRm] = useState(true);

  useEffect(() => { setRm(stageReducedMotion()); }, []);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || stageReducedMotion()) return;
      gsap.fromTo(el, { scaleX: 0 }, {
        scaleX: 1,
        ease: 'none',
        transformOrigin: 'right center',
        scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
      });
    },
    { scope: ref },
  );

  if (rm) return null;
  return <div className="stage-progress" ref={ref} aria-hidden="true" />;
}
