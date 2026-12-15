/**
 * HeroGround — the living ground behind the poster hero.
 *
 * The animated MeshGradient (r420 P2) was removed in the r434 bundle-diet
 * batch: it shipped an extra ~8 KB gz lazy chunk and added Lighthouse TBT
 * on no-GPU runners. The static CSS poster (same tokens) is now the render
 * for everyone — reduced-motion, no-WebGL, and full-GPU alike. Dark theme
 * swaps the palette via the `data-dark` attribute on the poster.
 */
import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../../../../lib/life/life';

export default function HeroGround() {
  const ref = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setDark(root.dataset.theme === 'dark');
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  /* keep the ref so callers/tests that query .r4-ground still resolve */
  void reducedMotion;
  void ref;

  return (
    <div className="r4-ground" ref={ref} aria-hidden="true">
      <div className="r4-ground-poster" data-dark={dark || undefined} />
      <div className="r4-ground-veil" />
    </div>
  );
}
