/**
 * gpu.ts — one honest question: does this environment rasterise on a
 * real GPU, or is WebGL falling back to a CPU software rasterizer
 * (SwiftShader / llvmpipe / generic "Software" strings)?
 *
 * Why it exists (r427 D2, measured): the landing's living MeshGradient
 * pinned a no-GPU headless runner's main thread at ~250ms PER FRAME
 * (Lighthouse TBT 8.4–35 s, performance 0.52 against the 0.85 floor) —
 * software rasterisation of a full-viewport animated shader is
 * main-thread work on that hardware, not GPU work. Real-GPU devices
 * are unaffected; a software-GL environment keeps the static poster
 * (the same render reduced-motion and no-WebGL visitors already get),
 * so the background never costs the visitor its interactivity.
 *
 * The detection reads the UNMASKED_RENDERER_WEBGL string once and
 * caches it. Anything that names a known CPU rasterizer counts as
 * software; an unreadable renderer string (privacy-blocked) is treated
 * as UNKNOWN → the caller decides (HeroGround keeps its static poster
 * there too — a hidden GPU is not one we can promise frames to).
 */

const SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software|basic render|bluestacks/i;

export type GlQuality = 'hardware' | 'software' | 'unknown';

let cached: GlQuality | null = null;

function probe(): GlQuality {
  if (typeof document === 'undefined') return 'unknown';
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ??
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'unknown';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER) || '');
    if (!renderer) return 'unknown';
    return SOFTWARE_GL.test(renderer) ? 'software' : 'hardware';
  } catch {
    return 'unknown';
  }
}

/** 'hardware' = a real GPU answers; 'software' = CPU rasterizer — skip
 *  animated GL canvases; 'unknown' = renderer string hidden — treat as
 *  software at the call sites that promise continuous animation. */
export function glQuality(): GlQuality {
  if (cached === null) cached = probe();
  return cached;
}

/** The HeroGround contract: mount the living shader ONLY when a real
 *  GPU answers (reduced-motion and no-WebGL already fall back at the
 *  call site). */
export function canAnimateShader(): boolean {
  return glQuality() === 'hardware';
}
