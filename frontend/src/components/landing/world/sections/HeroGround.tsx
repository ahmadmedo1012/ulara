/**
 * HeroGround — r420 P2: the living ground behind the poster hero.
 *
 * A warm MeshGradient in the world palette (paper → amber-soft →
 * peach/lilac) with grain, mounted lazily (its own chunk, landing
 * route only) and only while the hero is on screen. Behind it sits a
 * static CSS poster in the same tokens — that poster IS the render
 * for reduced-motion users, for no-WebGL environments, and for the
 * frames before the shader chunk lands. Dark theme swaps the palette
 * (ink ground, amber glow) by observing the theme attribute.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../../../../lib/life/life';
import { canAnimateShader } from '../../../../lib/gpu';

const MeshGradient = lazy(() =>
  import('@paper-design/shaders-react').then((m) => ({ default: m.MeshGradient })),
);

const LIGHT_COLORS = ['#FBF6EC', '#FDE8C4', '#F6B7A0', '#F7D774', '#C2B5F4'];
const DARK_COLORS = ['#141126', '#1E1A3C', '#4B2D0A', '#2B2654'];

export default function HeroGround() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [dark, setDark] = useState(false);
  const [rm, setRm] = useState(true);
  const [glOk, setGlOk] = useState(false);

  useEffect(() => {
    setRm(reducedMotion());
    /* r427 D2 — the shader only promises frames where a REAL GPU
     * answers: under SwiftShader/llvmpipe the animated MeshGradient
     * rasterised on the CPU at ~250ms/frame (Lighthouse TBT 8–35 s on
     * the no-GPU runner) and the poster below is the honest render.
     * 'unknown' (renderer string hidden) also keeps the poster. */
    setGlOk(canAnimateShader());
    const root = document.documentElement;
    const read = () => setDark(root.dataset.theme === 'dark');
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    const el = ref.current;
    let io: IntersectionObserver | undefined;
    if (el && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => setVisible(entries.some((e) => e.isIntersecting)),
        { rootMargin: '240px' },
      );
      io.observe(el);
    } else {
      setVisible(true);
    }
    return () => { mo.disconnect(); io?.disconnect(); };
  }, []);

  const mountShader = visible && !rm && glOk;

  return (
    <div className="r4-ground" ref={ref} aria-hidden="true">
      {/* static poster: the RM / no-WebGL / pre-chunk render */}
      <div className="r4-ground-poster" data-dark={dark || undefined} />
      {mountShader && (
        <Suspense fallback={null}>
          <MeshGradient
            className="r4-ground-shader"
            colors={dark ? DARK_COLORS : LIGHT_COLORS}
            speed={0.45}
            distortion={0.55}
            swirl={0.35}
            grainMixer={0.12}
            grainOverlay={0.08}
            width="100%"
            height="100%"
          />
        </Suspense>
      )}
      <div className="r4-ground-veil" />
    </div>
  );
}
