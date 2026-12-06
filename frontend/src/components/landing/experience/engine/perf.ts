/**
 * perf.ts — CPU-side performance proxies for the ink engines (r397 A-1).
 *
 * HONEST LIMITS (stated because they are real):
 *   · This harness renders through SwiftShader (software GL). Frame TIMES
 *     under SwiftShader measure software rasterisation, not visitor
 *     hardware, so NO wall-clock frame budget is asserted anywhere.
 *   · Real-GPU numbers are **not measured** — the sandbox has no GPU.
 *
 * What IS hardware-independent is the work an engine schedules per frame,
 * and that is what this meter counts:
 *   · drawCalls        — GL draw calls issued per frame
 *   · textureBytes     — bytes of GPU texture memory the engine allocated
 *   · dyeGrid          — the ink-dye simulation grid (w × h pixels)
 *   · jsMsPerFrame     — JS time INSIDE stepAndRender (CPU side only; the
 *                        GPU's own time is not included and not claimed)
 *
 * The singleton `inkPerf` is the one meter the engines report to;
 * `exposeInkPerfProbe()` installs it as `window.__ularaInkPerf`, the
 * read-only probe surface the e2e harness reads (the same family of proof
 * hooks as `data-chapter-painted` / `data-scene-frames`).
 */

const SAMPLE_WINDOW = 120;

export interface InkPerfSnapshot {
  readonly renderer: 'webgl2' | 'canvas2d' | null;
  readonly scene: 'engraved' | 'dye' | 'flat' | null;
  readonly frames: number;
  readonly drawCallsLast: number;
  readonly drawCallsMean: number;
  readonly jsMsMean: number;
  readonly jsMsMax: number;
  readonly textureBytes: number;
  readonly dyeGrid: readonly [number, number] | null;
}

/**
 * CPU-proxy budgets — each derived from the engine's own architecture, not
 * from a frame time (see the header). Re-measured on every engine change;
 * the e2e asserts these and prints the measured values.
 */
export const INK_PERF_BUDGETS = {
  /** engraved screen stack (≤ 11) + 2 character passes + inset + cursor +
   *  scrollbar + composite, plus draw-time splats → ~3× the measured max */
  drawCallsPerFrame: 48,
  /** worst visible seat: full-canvas render target at the 1.5 dpr cap on a
   *  1920×1080 viewport ≈ 2880×1620×4 ≈ 17.9 MB (engraved) — 24 MB headroom */
  textureBytes: 24 * 1024 * 1024,
  /** CPU-side JS only (see header). The dye pass at the 0.5 sim scale is a
   *  handful of draw submissions; 32 ms is a lax CPU ceiling, not a frame
   *  budget — SwiftShader raster time is NOT counted here */
  jsMsPerFrame: 32,
  /** 0.5 × canvas at the 1.5 dpr cap on 1920×1080 → 1440×810 ≈ 1.17 MP */
  dyeGridPixels: 1_600_000,
} as const;

export function checkInkPerfBudgets(s: InkPerfSnapshot): string[] {
  const out: string[] = [];
  if (s.drawCallsLast > INK_PERF_BUDGETS.drawCallsPerFrame) {
    out.push(`drawCalls ${s.drawCallsLast} > ${INK_PERF_BUDGETS.drawCallsPerFrame}`);
  }
  if (s.textureBytes > INK_PERF_BUDGETS.textureBytes) {
    out.push(`textureBytes ${s.textureBytes} > ${INK_PERF_BUDGETS.textureBytes}`);
  }
  if (s.jsMsMax > INK_PERF_BUDGETS.jsMsPerFrame) {
    out.push(`jsMsMax ${s.jsMsMax.toFixed(2)} > ${INK_PERF_BUDGETS.jsMsPerFrame}`);
  }
  const dyePixels = s.dyeGrid ? s.dyeGrid[0] * s.dyeGrid[1] : 0;
  if (dyePixels > INK_PERF_BUDGETS.dyeGridPixels) {
    out.push(`dyeGrid ${dyePixels}px > ${INK_PERF_BUDGETS.dyeGridPixels}px`);
  }
  return out;
}

export class InkPerfMeter {
  private renderer: 'webgl2' | 'canvas2d' | null = null;
  private scene: 'engraved' | 'dye' | 'flat' | null = null;
  private frames = 0;
  private frameDrawCalls = 0;
  private drawCallsLast = 0;
  private drawSamples: number[] = [];
  private jsSamples: number[] = [];
  private jsMax = 0;
  private textureBytes = 0;
  private dyeGrid: [number, number] | null = null;

  noteRenderer(renderer: 'webgl2' | 'canvas2d', scene: 'engraved' | 'dye' | 'flat'): void {
    this.renderer = renderer;
    this.scene = scene;
  }

  /** absolute total for the active engine (engines replace each other) */
  noteTextureBytes(bytes: number): void {
    this.textureBytes = Math.max(0, Math.floor(bytes));
  }

  noteDyeGrid(w: number, h: number): void {
    this.dyeGrid = [Math.floor(w), Math.floor(h)];
  }

  countDrawCall(): void {
    this.frameDrawCalls += 1;
  }

  /** records one rendered frame; draws since the previous endFrame belong to it */
  endFrame(jsMs: number): void {
    this.frames += 1;
    this.drawCallsLast = this.frameDrawCalls;
    this.frameDrawCalls = 0;
    this.push(this.drawSamples, this.drawCallsLast);
    this.push(this.jsSamples, Math.max(0, jsMs));
    if (jsMs > this.jsMax) this.jsMax = jsMs;
  }

  private push(window_: number[], value: number): void {
    window_.push(value);
    if (window_.length > SAMPLE_WINDOW) window_.splice(0, window_.length - SAMPLE_WINDOW);
  }

  private mean(window_: number[]): number {
    if (window_.length === 0) return 0;
    return window_.reduce((a, b) => a + b, 0) / window_.length;
  }

  snapshot(): InkPerfSnapshot {
    return {
      renderer: this.renderer,
      scene: this.scene,
      frames: this.frames,
      drawCallsLast: this.drawCallsLast,
      drawCallsMean: this.mean(this.drawSamples),
      jsMsMean: this.mean(this.jsSamples),
      jsMsMax: this.jsMax,
      textureBytes: this.textureBytes,
      dyeGrid: this.dyeGrid ? [this.dyeGrid[0], this.dyeGrid[1]] : null,
    };
  }

  reset(): void {
    this.renderer = null;
    this.scene = null;
    this.frames = 0;
    this.frameDrawCalls = 0;
    this.drawCallsLast = 0;
    this.drawSamples = [];
    this.jsSamples = [];
    this.jsMax = 0;
    this.textureBytes = 0;
    this.dyeGrid = null;
  }
}

/** the one meter every engine reports to */
export const inkPerf = new InkPerfMeter();

declare global {
  interface Window {
    __ularaInkPerf?: InkPerfMeter;
  }
}

/** proof-hook install (engine constructors call this after successful init) */
export function exposeInkPerfProbe(): void {
  if (typeof window === 'undefined') return;
  window.__ularaInkPerf = inkPerf;
}
