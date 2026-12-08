/**
 * r397 A-1 — the CPU-side performance proxy meter (engine/perf.ts).
 *
 * What is asserted here is the accounting and the budget contract, never a
 * wall-clock frame time: SwiftShader timings measure software rasterisation
 * (real-GPU numbers are "not measured"), so only hardware-independent work
 * (draw calls, texture bytes, dye grid, JS ms inside stepAndRender) has a
 * budget. See the perf.ts header for the honest limits.
 */
import { describe, expect, it } from 'vitest';
import {
  checkInkPerfBudgets,
  INK_PERF_BUDGETS,
  InkPerfMeter,
  type InkPerfSnapshot,
} from '../../src/components/landing/experience/engine/perf';
import { InkScene } from '../../src/components/landing/experience/engine/inkScene';
import { InkEngineWebGL2 } from '../../src/components/landing/experience/engine/inkEngineWebGL2';
import { inkPerf } from '../../src/components/landing/experience/engine/perf';

function snapshotOf(partial: Partial<InkPerfSnapshot>): InkPerfSnapshot {
  return {
    renderer: 'webgl2',
    scene: 'dye',
    frames: 1,
    drawCallsLast: 2,
    drawCallsMean: 2,
    jsMsMean: 1,
    jsMsMax: 1,
    textureBytes: 1024,
    dyeGrid: [256, 256],
    ...partial,
  };
}

describe('ink perf meter', () => {
  it('attributes draws since the previous endFrame to the next frame', () => {
    const meter = new InkPerfMeter();
    meter.countDrawCall(); // an inter-frame splat
    meter.countDrawCall();
    meter.endFrame(2);
    expect(meter.snapshot().drawCallsLast).toBe(2);
    meter.countDrawCall();
    meter.endFrame(4);
    const s = meter.snapshot();
    expect(s.frames).toBe(2);
    expect(s.drawCallsLast).toBe(1);
    expect(s.drawCallsMean).toBeCloseTo(1.5);
  });

  it('keeps the JS mean/max over the sample window and reset clears all', () => {
    const meter = new InkPerfMeter();
    meter.endFrame(3);
    meter.endFrame(9);
    let s = meter.snapshot();
    expect(s.jsMsMean).toBeCloseTo(6);
    expect(s.jsMsMax).toBe(9);
    meter.reset();
    s = meter.snapshot();
    expect(s.frames).toBe(0);
    expect(s.jsMsMean).toBe(0);
    expect(s.jsMsMax).toBe(0);
    expect(s.dyeGrid).toBeNull();
  });

  it('the budget contract passes at the limit and names every violation', () => {
    expect(checkInkPerfBudgets(snapshotOf({}))).toEqual([]);
    const over = snapshotOf({
      drawCallsLast: INK_PERF_BUDGETS.drawCallsPerFrame + 1,
      textureBytes: INK_PERF_BUDGETS.textureBytes + 1,
      jsMsMax: INK_PERF_BUDGETS.jsMsPerFrame + 1,
      dyeGrid: [2000, 2000],
    });
    const violations = checkInkPerfBudgets(over);
    expect(violations).toHaveLength(4);
    expect(violations.join(' ')).toMatch(/drawCalls/);
    expect(violations.join(' ')).toMatch(/textureBytes/);
    expect(violations.join(' ')).toMatch(/jsMs/);
    expect(violations.join(' ')).toMatch(/dyeGrid/);
    /* a canvas2d frame (no dye grid) never trips the dye budget */
    expect(checkInkPerfBudgets(snapshotOf({ renderer: 'canvas2d', dyeGrid: null }))).toEqual([]);
  });
});

/* ── engines report into the shared meter ─────────────────────────── */

function fakeGl(): { gl: WebGL2RenderingContext; calls: string[] } {
  const calls: string[] = [];
  const noop = () => undefined;
  const target: Record<string, unknown> = {
    canvas: { width: 640, height: 360 },
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    createShader: (type: number) => ({ type }),
    shaderSource: noop,
    compileShader: noop,
    getShaderParameter: () => true,
    getShaderInfoLog: () => '',
    createProgram: () => ({}),
    attachShader: noop,
    linkProgram: noop,
    getProgramParameter: () => true,
    getProgramInfoLog: () => '',
    getAttribLocation: () => 0,
    getUniformLocation: () => ({}),
    createBuffer: () => ({}),
    createTexture: () => ({}),
    createVertexArray: () => ({}),
    createFramebuffer: () => ({}),
    bindBuffer: noop,
    bufferData: noop,
    bindVertexArray: noop,
    bindTexture: noop,
    texImage2D: noop,
    texParameteri: noop,
    activeTexture: noop,
    bindFramebuffer: noop,
    framebufferTexture2D: noop,
    viewport: noop,
    disable: noop,
    enable: noop,
    clearColor: noop,
    clear: noop,
    useProgram: noop,
    cullFace: noop,
    enableVertexAttribArray: noop,
    vertexAttribPointer: noop,
    blendFunc: noop,
    drawArrays: () => calls.push('arrays'),
    drawElements: () => calls.push('elements'),
    uniform1f: noop,
    uniform1i: noop,
    uniform2f: noop,
    uniform3f: noop,
    uniform4f: noop,
    uniformMatrix4fv: noop,
    deleteShader: noop,
    deleteProgram: noop,
    deleteBuffer: noop,
    deleteTexture: noop,
    deleteFramebuffer: noop,
    deleteVertexArray: noop,
  };
  return { gl: target as unknown as WebGL2RenderingContext, calls };
}

function fakeCanvas(gl: WebGL2RenderingContext | null) {
  return { width: 640, height: 360, getContext: () => gl } as unknown as HTMLCanvasElement;
}

const sceneState = {
  role: 'student' as const,
  chapter: 0,
  act: 0,
  holdProgress: 0,
  scrollY: 0,
  delta: 0,
  velocity: [0, 0] as const,
  isDark: false,
};

describe('engines report hardware-independent work to the meter', () => {
  it('InkScene counts its draw calls per frame and its render-target bytes', () => {
    /* one WARM scene outside the meter: the budgets are steady-state JS
       per frame — the cold first call JITs the engine and its wall-clock
       is hardware noise, which contradicts the hardware-independent
       contract this file exists to assert (V5: a borderline machine made
       the cold frame read 38–47ms against the 32ms steady budget) */
    const warmGl = fakeGl();
    const warm = new InkScene(fakeCanvas(warmGl.gl), { dpr: 1 });
    warm.stepAndRender(1, sceneState);
    warm.dispose();
    inkPerf.reset();
    const { gl, calls } = fakeGl();
    const scene = new InkScene(fakeCanvas(gl), { dpr: 1 });
    scene.stepAndRender(1, sceneState);
    /* the meter's per-frame count equals the fake GL's draw list — the
       measured scene owns its own fake GL, so the list is all its own */
    const expected = calls.filter((c) => c === 'arrays' || c === 'elements').length;
    const s = inkPerf.snapshot();
    scene.dispose();
    expect(expected).toBeGreaterThan(5);
    expect(s.renderer).toBe('webgl2');
    expect(s.scene).toBe('engraved');
    expect(s.frames).toBe(1);
    expect(s.drawCallsLast).toBe(expected);
    /* one RGBA8 render target at canvas size + four 1×1 white plates */
    expect(s.textureBytes).toBe(640 * 360 * 4 + 16);
    expect(s.dyeGrid).toBeNull();
    expect(checkInkPerfBudgets(s)).toEqual([]);
  });

  it('InkEngineWebGL2 registers the dye grid and the RGBA8 pair bytes', () => {
    inkPerf.reset();
    const { gl } = fakeGl();
    const engine = new InkEngineWebGL2(fakeCanvas(gl), 0.5);
    engine.stepAndRender(1, false);
    const s = inkPerf.snapshot();
    engine.dispose();
    expect(s.renderer).toBe('webgl2');
    expect(s.scene).toBe('dye');
    expect(s.frames).toBe(1);
    /* advect + composite — two submissions per simulated frame */
    expect(s.drawCallsLast).toBe(2);
    expect(s.dyeGrid).toEqual([320, 180]);
    expect(s.textureBytes).toBe(2 * 320 * 180 * 4);
    expect(checkInkPerfBudgets(s)).toEqual([]);
  });
});
