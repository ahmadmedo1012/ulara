import { useLayoutEffect, useRef } from 'react';
import { paintCampus } from './campus-paint';
import './campus-scene.css';

type CampusSceneProps = {
  /** Scroll position from the containing pinned scene, in [0, 1]. */
  progress?: number;
  /** Static illustration for a single reduced-motion chapter. */
  still?: boolean;
};

export function CampusScene({ progress = 0, still = false }: CampusSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(progress);
  const redraw = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0, height = 0, ratio = 1, mono = 'monospace', sans = 'sans-serif';
    let last = -1, frame = 0, visible = true;
    const draw = () => {
      frame = 0;
      if (!width || !height || !visible || document.hidden) return;
      const p = still ? latest.current : Math.round(Math.max(0, Math.min(1, latest.current || 0)) * 460) / 460;
      if (p === last) return;
      last = p;
      paintCampus(ctx, width, height, p, mono, sans, still);
    };
    const schedule = () => { if (!frame && visible && !document.hidden) frame = window.requestAnimationFrame(draw); };
    const fullRedraw = () => { last = -1; schedule(); };
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const density = Math.min(window.devicePixelRatio || 1, box.width < 640 ? 1.35 : 1.55);
      if (width === box.width && height === box.height && density === ratio) return;
      width = box.width; height = box.height; ratio = density;
      if (!width || !height) return;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      const typography = getComputedStyle(canvas);
      mono = typography.getPropertyValue('--terminal-font-mono').trim() || 'monospace';
      sans = typography.getPropertyValue('--terminal-font-sans').trim() || 'sans-serif';
      fullRedraw();
    };
    // The stage's scroll driver supplies progress; there is no continuous render loop.
    redraw.current = schedule;
    resize();
    if (frame) { window.cancelAnimationFrame(frame); draw(); }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    else window.addEventListener('resize', resize, { passive: true });
    const visibility = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible) schedule();
    }) : null;
    visibility?.observe(canvas);
    reduced.addEventListener('change', fullRedraw);
    document.addEventListener('visibilitychange', schedule);
    document.fonts?.addEventListener('loadingdone', fullRedraw);
    return () => {
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', resize);
      visibility?.disconnect();
      reduced.removeEventListener('change', fullRedraw);
      document.removeEventListener('visibilitychange', schedule);
      document.fonts?.removeEventListener('loadingdone', fullRedraw);
      if (frame) window.cancelAnimationFrame(frame);
      redraw.current = null;
    };
  }, [still]);

  useLayoutEffect(() => {
    latest.current = progress;
    redraw.current?.();
  }, [progress]);

  return (
    <canvas
      ref={canvasRef}
      className="terminal-campus-scene"
      aria-hidden="true"
      data-terminal-campus-scene={still ? 'still' : 'scroll'}
    />
  );
}
