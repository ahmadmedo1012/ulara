/**
 * 2D Canvas Ink Approximation Engine (T1) — Lightweight fallback for mid-tier phones.
 */
import type { Point2D } from './types';
import { exposeInkPerfProbe, inkPerf } from './perf';

interface InkDrop {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

export class InkEngineCanvas2D {
  private ctx: CanvasRenderingContext2D;
  private drops: InkDrop[] = [];
  private w: number;
  private h: number;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.w = canvas.width;
    this.h = canvas.height;
    inkPerf.noteRenderer('canvas2d', 'flat');
    inkPerf.noteTextureBytes(0);
    inkPerf.noteDyeGrid(0, 0);
    exposeInkPerfProbe();
  }

  splat(from: Point2D, to: Point2D, colorCss: string, radiusPx = 14): void {
    const steps = Math.max(1, Math.ceil(Math.hypot((to.x - from.x) * this.w, (to.y - from.y) * this.h) / 6));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = (from.x + (to.x - from.x) * t) * this.w;
      const y = (from.y + (to.y - from.y) * t) * this.h;
      this.drops.push({
        x,
        y,
        r: radiusPx * 0.65,
        maxR: radiusPx * 1.35,
        color: colorCss,
        alpha: 0.72,
      });
    }
    if (this.drops.length > 420) this.drops.splice(0, this.drops.length - 420);
  }

  stepAndRender(isDark: boolean): void {
    const frameStart = performance.now();
    const { ctx, w, h } = this;
    ctx.fillStyle = isDark ? '#121212' : '#F3F1E9';
    ctx.fillRect(0, 0, w, h);
    inkPerf.countDrawCall();

    for (const d of this.drops) {
      if (d.r < d.maxR) d.r += 0.35;
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      inkPerf.countDrawCall();
    }
    ctx.globalAlpha = 1;
    inkPerf.endFrame(performance.now() - frameStart);
  }

  clear(): void {
    this.drops.length = 0;
  }
}
