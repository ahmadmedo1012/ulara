/**
 * inkScene.ts — the T2 engraving scene (raw WebGL2, no Three.js).
 *
 * One context, one render target, one composite. The scene the plan asks for:
 * a wandering sky, the antigravity floor, the portal, the character (inverted
 * hull in pure #000000, then the hatched front pass), the floating zoom inset,
 * the jittered plate border, the pouring-ink basin, the hold cursor, the brush
 * scrollbar, and finally the paper-grain composite over the whole frame.
 *
 * Everything the renderer needs is either a shader from ./shaders or a mesh
 * from ./geometry, so the module can be exercised against a fake GL context in
 * Node: `new InkScene(canvas)` compiles and links every program, and any
 * compile/link failure throws so ExperienceShell can degrade to T1/T0.
 */
import { SHADERS, type ShaderProgram } from './shaders';
import { characterMesh, type Mesh } from './geometry';
import { characterForRole } from './characters';
import { fallbackPalette, type InkPalette, type Rgb } from './palette';
import { exposeInkPerfProbe, inkPerf } from './perf';
import type { InkTextureId } from './textures';
import type { ExperienceRole } from './types';

type Gl = WebGL2RenderingContext;

interface MeshEntry {
  readonly buffer: WebGLBuffer;
  readonly index: WebGLBuffer;
  readonly mesh: Mesh;
}

export interface InkSceneState {
  readonly role: ExperienceRole;
  /** 0..17 — the story chapter; drives per-beat scene variation */
  readonly chapter: number;
  readonly act: number;
  readonly holdProgress: number;
  readonly scrollY: number;
  readonly delta: number;
  readonly velocity: readonly [number, number];
  readonly isDark: boolean;
}

interface CompiledProgram {
  readonly spec: ShaderProgram;
  readonly program: WebGLProgram;
  readonly attribs: Readonly<Record<string, number>>;
  readonly uniforms: Readonly<Record<string, WebGLUniformLocation | null>>;
}

const SCREEN_QUAD = new Float32Array([-1, -1, 3, -1, -1, 3]);
const ATLAS_QUADRANTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0.5, 0.5, 0.5],
  [0.5, 0.5, 0.5, 0.5],
  [0, 0, 0.5, 0.5],
  [0.5, 0, 0.5, 0.5],
];

function compile(gl: Gl, id: string, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error(`InkScene: createShader failed for ${id}`);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'unknown';
    gl.deleteShader(shader);
    throw new Error(`InkScene: ${id} ${type === gl.VERTEX_SHADER ? 'vertex' : 'fragment'} compile failed: ${log}`);
  }
  return shader;
}

function link(gl: Gl, spec: ShaderProgram): CompiledProgram {
  const vs = compile(gl, spec.id, gl.VERTEX_SHADER, spec.vertex);
  const fs = compile(gl, spec.id, gl.FRAGMENT_SHADER, spec.fragment);
  const program = gl.createProgram();
  if (!program) throw new Error(`InkScene: createProgram failed for ${spec.id}`);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'unknown';
    gl.deleteProgram(program);
    throw new Error(`InkScene: ${spec.id} link failed: ${log}`);
  }
  const attribs: Record<string, number> = {};
  for (const name of ['aPos', 'aNormal', 'aUv']) attribs[name] = gl.getAttribLocation(program, name);
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of spec.uniforms) uniforms[name] = gl.getUniformLocation(program, name);
  return { spec, program, attribs, uniforms };
}

/** Column-major orthographic projection. */
export function orthoProjection(aspect: number): Float32Array {
  const left = -1.1 * aspect;
  const right = 1.1 * aspect;
  const bottom = -1.05;
  const top = 1.05;
  const near = -1;
  const far = 1;
  const out = new Float32Array(16);
  out[0] = 2 / (right - left);
  out[5] = 2 / (top - bottom);
  out[10] = -2 / (far - near);
  out[12] = -(right + left) / (right - left);
  out[13] = -(top + bottom) / (top - bottom);
  out[14] = -(far + near) / (far - near);
  out[15] = 1;
  return out;
}

export class InkScene {
  private readonly gl: Gl;
  private readonly programs = new Map<string, CompiledProgram>();
  private readonly quad: WebGLBuffer;
  private readonly meshes = new Map<string, MeshEntry>();
  private readonly textures = new Map<InkTextureId, WebGLTexture>();
  private readonly sceneTexture: WebGLTexture;
  private readonly framebuffer: WebGLFramebuffer;
  private readonly palette: InkPalette;
  private readonly dpr: number;
  private width = 1;
  private height = 1;
  private disposed = false;
  private drawCalls = 0;
  private frames = 0;
  /** bytes of attached plate textures (for the perf meter) */
  private attachedBytes = 0;

  constructor(canvas: HTMLCanvasElement, options: { palette?: InkPalette; dpr?: number } = {}) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: true,
      powerPreference: 'default',
    });
    if (!gl) throw new Error('InkScene: WebGL2 unavailable');
    this.gl = gl;
    this.palette = options.palette ?? fallbackPalette();
    this.dpr = Math.min(options.dpr ?? (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1), 1.5);

    for (const spec of SHADERS) this.programs.set(spec.id, link(gl, spec));

    const quad = gl.createBuffer();
    if (!quad) throw new Error('InkScene: buffer allocation failed');
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, SCREEN_QUAD, gl.STATIC_DRAW);
    this.quad = quad;

    const sceneTexture = gl.createTexture();
    const framebuffer = gl.createFramebuffer();
    if (!sceneTexture || !framebuffer) throw new Error('InkScene: render target allocation failed');
    this.sceneTexture = sceneTexture;
    this.framebuffer = framebuffer;
    this.bindWhiteTexture(0);
    this.bindWhiteTexture(1);
    this.bindWhiteTexture(2);
    this.bindWhiteTexture(3);
    this.resize(canvas.width || 1, canvas.height || 1);
    inkPerf.noteRenderer('webgl2', 'engraved');
    exposeInkPerfProbe();
  }

  get programCount(): number {
    return this.programs.size;
  }

  get stats(): { drawCalls: number; frames: number; meshes: number } {
    return { drawCalls: this.drawCalls, frames: this.frames, meshes: this.meshes.size };
  }

  resize(width: number, height: number): void {
    const gl = this.gl;
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.width, this.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTexture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    inkPerf.noteTextureBytes(this.width * this.height * 4 + 16 + this.attachedBytes);
  }

  attachTextures(images: Map<InkTextureId, TexImageSource>): void {
    const gl = this.gl;
    for (const [id, source] of images) {
      let tex = this.textures.get(id);
      if (!tex) {
        const created = gl.createTexture();
        if (!created) continue;
        tex = created;
        this.textures.set(id, tex);
      }
      const unit = id === 'hatch' ? 1 : id === 'noise' ? 2 : 3;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const sw = (source as { width?: number }).width ?? 1;
      const sh = (source as { height?: number }).height ?? 1;
      this.attachedBytes += sw * sh * 4;
    }
    inkPerf.noteTextureBytes(this.width * this.height * 4 + 16 + this.attachedBytes);
  }

  stepAndRender(timeSec: number, state: InkSceneState): void {
    if (this.disposed) return;
    const frameStart = performance.now();
    const gl = this.gl;
    const character = characterForRole(state.role);
    const entry = this.ensureMesh(character.kind);
    const track = this.palette.track[character.track];

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1 — the wandering sky (opaque)
    this.drawScreen('wanderSky', (p) => {
      this.vec3(p, 'uInk', this.palette.ink);
      this.vec3(p, 'uPaper', this.palette.paper);
      this.float(p, 'uTime', timeSec);
      this.texture(p, 'uHatch', 1);
    });

    // 2 — the antigravity floor + the portal light (blended over the sky)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.drawScreen('antiGravityFloor', (p) => {
      this.vec3(p, 'uTrack', track);
      this.vec3(p, 'uInk', this.palette.ink);
      this.float(p, 'uTime', timeSec + (state.chapter % 3) * 0.4);
      this.float(p, 'uTile', 18 + (state.chapter % 5) * 2);
    });
    if (state.act <= 1) {
      this.drawScreen('portal', (p) => {
        this.vec3(p, 'uCrimson', this.palette.crimson);
        this.vec3(p, 'uInk', this.palette.ink);
        this.vec2(p, 'uCenter', 0.5, 0.42);
        this.float(p, 'uTime', timeSec);
      });
    }

    // 3 — the pouring basin (act 3+) before the figure so the ink reads behind it
    if (state.act >= 3) {
      this.drawScreen('waterHand', (p) => {
        this.vec3(p, 'uTrack', track);
        this.vec3(p, 'uInk', this.palette.ink);
        this.float(p, 'uFill', Math.min(1, Math.max(0, state.holdProgress)));
        this.float(p, 'uTime', timeSec);
      });
    }

    // 4 — the figure: inverted hull #000000, then the hatched front
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    const characterProgram = this.use('staticCharacterBase');
    this.attachMesh(characterProgram, entry);
    this.mat4(characterProgram, 'uViewProj', orthoProjection(this.width / this.height));
    this.float(characterProgram, 'uLineWidth', character.hullLineWidth);
    this.float(characterProgram, 'uTime', timeSec);
    this.vec3(characterProgram, 'uInk', this.palette.ink);
    this.vec3(characterProgram, 'uHullInk', this.palette.hullInk);
    this.vec3(characterProgram, 'uPaper', this.palette.paper);
    this.vec3(characterProgram, 'uTrack', track);
    this.vec3f(characterProgram, 'uLightDir', 0.35, 0.72, 0.6);
    this.vec2f(characterProgram, 'uThreshold', 0.46, 0.78);
    this.float(characterProgram, 'uUseAtlas', this.textures.has('atlas') ? 1 : 0);
    this.texture(characterProgram, 'uHatch', 1);
    this.texture(characterProgram, 'uAtlas', 3);

    gl.cullFace(gl.FRONT);
    this.float(characterProgram, 'uHull', 1);
    this.drawMesh(entry.mesh);

    gl.cullFace(gl.BACK);
    this.float(characterProgram, 'uHull', 0);
    this.drawMesh(entry.mesh);

    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);

    // 5 — the floating zoom inset (blended, atlas quadrant of the active face)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const quadrant = ATLAS_QUADRANTS[character.faceQuadrant]!;
    this.drawScreen('floatingFrame', (p) => {
      this.vec2(p, 'uPoint1', 0.62, 0.58);
      this.vec2(p, 'uPoint2', 0.9, 0.62);
      this.vec2(p, 'uPoint3', 0.88, 0.86);
      this.vec2(p, 'uPoint4', 0.6, 0.82);
      this.vec3(p, 'uFrameBase', this.palette.frameBase);
      this.vec3(p, 'uHullInk', this.palette.hullInk);
      this.float(p, 'uDPR', this.dpr);
      this.float(p, 'uTime', timeSec);
      this.texture(p, 'uAtlas', 3);
      this.vec4(p, 'uAtlasRect', quadrant[0], quadrant[1], quadrant[2], quadrant[3]);
    });

    // 6 — the jittered plate border
    this.drawScreen('border', (p) => {
      this.vec3(p, 'uInkStroke', this.palette.inkStroke);
      this.vec2(p, 'uPad', this.width, this.height);
      this.float(p, 'uTime', timeSec);
      this.float(p, 'uFadeTop', 0);
    });

    // 7 — the hold cursor (a square viewport, bottom-centre)
    if (state.act === 3) {
      const size = Math.floor(Math.min(this.width, this.height) * 0.22);
      gl.viewport(Math.floor(this.width / 2 - size / 2), Math.floor(this.height * 0.06), size, size);
      this.drawScreen('gluiCursorBg', (p) => {
        this.vec2(p, 'uVelocity', state.velocity[0], state.velocity[1]);
        this.vec3(p, 'uPaper', this.palette.paper);
        this.vec3(p, 'uHullInk', this.palette.hullInk);
        this.float(p, 'uProgress', state.holdProgress);
        this.float(p, 'uTime', timeSec);
      });
      gl.viewport(0, 0, this.width, this.height);
    }

    // 8 — the brush scrollbar on the RTL start edge (left)
    gl.viewport(0, 0, Math.max(8, Math.floor(this.width * 0.02)), this.height);
    this.drawScreen('scrollbarThumb', (p) => {
      this.float(p, 'uScrollY', state.scrollY);
      this.float(p, 'uDelta', state.delta);
      this.float(p, 'uTime', timeSec);
      this.vec3(p, 'uCrimson', this.palette.crimson);
      this.vec3(p, 'uInkStroke', this.palette.inkStroke);
      this.texture(p, 'uScene', 0);
    });
    gl.viewport(0, 0, this.width, this.height);

    // 9 — the paper-grain composite to the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.BLEND);
    this.drawScreen('composite', (p) => {
      this.texture(p, 'uScene', 0);
      this.texture(p, 'uNoise', 2);
      this.float(p, 'uScrollY', state.scrollY);
      this.float(p, 'uGrain', state.isDark ? 0.16 : 0.1);
    });

    this.frames += 1;
    inkPerf.endFrame(performance.now() - frameStart);
  }

  dispose(): void {
    if (this.disposed) return;
    const gl = this.gl;
    for (const compiled of this.programs.values()) gl.deleteProgram(compiled.program);
    for (const entry of this.meshes.values()) {
      gl.deleteBuffer(entry.buffer);
      gl.deleteBuffer(entry.index);
    }
    for (const tex of this.textures.values()) gl.deleteTexture(tex);
    gl.deleteTexture(this.sceneTexture);
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteBuffer(this.quad);
    this.programs.clear();
    this.meshes.clear();
    this.textures.clear();
    this.disposed = true;
  }

  /* ── internals ─────────────────────────────────────────────────────── */

  private use(id: ShaderProgram['id']): CompiledProgram {
    const compiled = this.programs.get(id);
    if (!compiled) throw new Error(`InkScene: program ${id} missing`);
    this.gl.useProgram(compiled.program);
    return compiled;
  }

  private drawScreen(id: ShaderProgram['id'], bind: (p: CompiledProgram) => void): void {
    const gl = this.gl;
    const compiled = this.use(id);
    const loc = compiled.attribs.aPos ?? -1;
    if (loc >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    bind(compiled);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.drawCalls += 1;
    inkPerf.countDrawCall();
  }

  private ensureMesh(kind: string): MeshEntry {
    const existing = this.meshes.get(kind);
    if (existing) return existing;
    const gl = this.gl;
    const mesh = characterMesh(kind as Parameters<typeof characterMesh>[0]);
    const buffer = gl.createBuffer();
    const index = gl.createBuffer();
    if (!buffer || !index) throw new Error('InkScene: mesh buffer allocation failed');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    const entry: MeshEntry = { buffer, index, mesh };
    this.meshes.set(kind, entry);
    return entry;
  }

  private attachMesh(compiled: CompiledProgram, entry: MeshEntry): void {
    const gl = this.gl;
    const buffer = entry.buffer;
    const index = entry.index;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const aPos = compiled.attribs.aPos ?? -1;
    if (aPos >= 0) {
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  }

  private drawMesh(mesh: Mesh): void {
    this.gl.drawElements(this.gl.TRIANGLES, mesh.indices.length, this.gl.UNSIGNED_INT, 0);
    this.drawCalls += 1;
    inkPerf.countDrawCall();
  }

  private bindWhiteTexture(unit: number): void {
    const gl = this.gl;
    const tex = gl.createTexture();
    if (!tex) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    if (unit === 1) this.textures.set('hatch', tex);
    if (unit === 2) this.textures.set('noise', tex);
    if (unit === 3) this.textures.set('atlas', tex);
  }

  private float(p: CompiledProgram, name: string, value: number): void {
    this.gl.uniform1f(p.uniforms[name] ?? null, value);
  }

  private vec2f(p: CompiledProgram, name: string, a: number, b: number): void {
    this.gl.uniform2f(p.uniforms[name] ?? null, a, b);
  }

  private vec2(p: CompiledProgram, name: string, a: number, b: number): void {
    this.vec2f(p, name, a, b);
  }

  private vec3f(p: CompiledProgram, name: string, a: number, b: number, c: number): void {
    this.gl.uniform3f(p.uniforms[name] ?? null, a, b, c);
  }

  private vec3(p: CompiledProgram, name: string, color: Rgb): void {
    this.gl.uniform3f(p.uniforms[name] ?? null, color.r, color.g, color.b);
  }

  private vec4(p: CompiledProgram, name: string, a: number, b: number, c: number, d: number): void {
    this.gl.uniform4f(p.uniforms[name] ?? null, a, b, c, d);
  }

  private mat4(p: CompiledProgram, name: string, value: Float32Array): void {
    this.gl.uniformMatrix4fv(p.uniforms[name] ?? null, false, value);
  }

  private texture(p: CompiledProgram, name: string, unit: number): void {
    this.gl.uniform1i(p.uniforms[name] ?? null, unit);
  }
}

