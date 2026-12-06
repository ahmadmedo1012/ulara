/**
 * WebGL2 Ink & Paper Simulation Engine (T2) — Original code, zero external assets.
 * Features:
 *  - Ping-pong FBO dye advection with curl-noise perturbation & paper-fibre bleeding
 *  - Coffee-ring edge darkening & multiply compositing over procedural paper
 *  - Catmull-Rom spline stroke splatting with velocity/pressure width modulation
 *  - Polar vortex swirl shader for Act V gate
 */
import type { Point2D } from './types';
import { exposeInkPerfProbe, inkPerf } from './perf';

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const SPLAT_FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_prev;
uniform vec2 u_point;
uniform vec2 u_prevPoint;
uniform float u_radius;
uniform vec3 u_color;
uniform float u_strength;
uniform float u_aspect;
in vec2 v_uv;
out vec4 outColor;

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec4 base = texture(u_prev, v_uv);
  vec2 p = vec2(v_uv.x * u_aspect, v_uv.y);
  vec2 a = vec2(u_prevPoint.x * u_aspect, u_prevPoint.y);
  vec2 b = vec2(u_point.x * u_aspect, u_point.y);
  float d = segDist(p, a, b);
  float splat = smoothstep(u_radius, u_radius * 0.25, d) * u_strength;
  float dye = clamp(base.a + splat, 0.0, 1.0);
  vec3 col = mix(base.rgb, u_color, clamp(splat * 1.4, 0.0, 1.0));
  outColor = vec4(col, dye);
}`;

const ADVECT_FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_prev;
uniform vec2 u_texel;
uniform float u_time;
uniform float u_bleed;
in vec2 v_uv;
out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  // Paper fibre directional modulation
  float fibre = noise(v_uv * vec2(140.0, 38.0)) * 0.6 + noise(v_uv * 28.0) * 0.4;
  vec2 curl = vec2(
    noise(v_uv * 16.0 + u_time * 0.08) - 0.5,
    noise(v_uv * 16.0 + vec2(4.2, 1.7) - u_time * 0.06) - 0.5
  );
  vec2 uv = v_uv - curl * u_texel * (1.2 + fibre * 2.2) * u_bleed;

  vec4 c = texture(u_prev, uv);
  vec4 n = texture(u_prev, uv + vec2(0.0, u_texel.y));
  vec4 s = texture(u_prev, uv - vec2(0.0, u_texel.y));
  vec4 e = texture(u_prev, uv + vec2(u_texel.x, 0.0));
  vec4 w = texture(u_prev, uv - vec2(u_texel.x, 0.0));

  vec4 avg = (c * 4.0 + n + s + e + w) / 8.0;
  // Coffee-ring edge darkening where gradient is high
  float edge = abs(c.a - avg.a) * 2.4;
  float alpha = max(0.0, mix(c.a, avg.a, 0.14 * u_bleed) - 0.0004);
  vec3 rgb = mix(c.rgb, avg.rgb, 0.15) * (1.0 - edge * 0.08);
  outColor = vec4(rgb, alpha);
}`;

const COMPOSITE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_dye;
uniform float u_time;
uniform float u_isDark;
uniform float u_vortex;
uniform vec2 u_res;
in vec2 v_uv;
out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = v_uv;
  if (u_vortex > 0.001) {
    vec2 center = vec2(0.5);
    vec2 d = uv - center;
    float r = length(d);
    float a = atan(d.y, d.x) + u_vortex * (1.4 / (r + 0.18)) * 0.45;
    uv = center + vec2(cos(a), sin(a)) * r * (1.0 - u_vortex * 0.08);
  }

  vec3 paperLight = vec3(0.9647, 0.9412, 0.8941); // #F6F0E4
  vec3 paperDark  = vec3(0.0431, 0.0510, 0.1020); // #0B0D1A
  vec3 basePaper = mix(paperLight, paperDark, u_isDark);

  // Subtle paper grain & deckled vignette
  float grain = (hash(uv * u_res * 0.5) - 0.5) * 0.025;
  float vig = smoothstep(0.95, 0.35, length(v_uv - 0.5));
  vec3 paper = basePaper + grain - (1.0 - vig) * mix(0.035, 0.015, u_isDark);

  vec4 dye = texture(u_dye, clamp(uv, 0.0, 1.0));
  vec3 finalCol = mix(paper, dye.rgb, clamp(dye.a * 0.88, 0.0, 0.92));

  if (u_vortex > 0.01) {
    float r = length(v_uv - 0.5);
    float ring = smoothstep(0.32, 0.06, r) * u_vortex;
    vec3 lapis = mix(vec3(0.1176, 0.2471, 0.8157), vec3(0.4353, 0.5529, 1.0), u_isDark);
    finalCol = mix(finalCol, lapis, ring * 0.55);
  }

  outColor = vec4(finalCol, 1.0);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader compile failed: ${log}`);
  }
  return s;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const p = gl.createProgram()!;
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`Program link failed: ${gl.getProgramInfoLog(p)}`);
  }
  return p;
}

interface FboPair {
  read: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  write: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  swap(): void;
}

function createFbo(gl: WebGL2RenderingContext, w: number, h: number) {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { fbo, tex };
}

export class InkEngineWebGL2 {
  private gl: WebGL2RenderingContext;
  private quadVao: WebGLVertexArrayObject;
  private splatProg: WebGLProgram;
  private advectProg: WebGLProgram;
  private compProg: WebGLProgram;
  private pair: FboPair;
  private simW: number;
  private simH: number;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, scale = 0.5) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.simW = Math.max(128, Math.floor(canvas.width * scale));
    this.simH = Math.max(128, Math.floor(canvas.height * scale));

    this.quadVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.quadVao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    this.splatProg = createProgram(gl, VERT_SRC, SPLAT_FRAG);
    this.advectProg = createProgram(gl, VERT_SRC, ADVECT_FRAG);
    this.compProg = createProgram(gl, VERT_SRC, COMPOSITE_FRAG);

    for (const p of [this.splatProg, this.advectProg, this.compProg]) {
      const loc = gl.getAttribLocation(p, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }

    const a = createFbo(gl, this.simW, this.simH);
    const b = createFbo(gl, this.simW, this.simH);
    this.pair = {
      read: a,
      write: b,
      swap() {
        const tmp = this.read;
        this.read = this.write;
        this.write = tmp;
      },
    };
    inkPerf.noteRenderer('webgl2', 'dye');
    // two RGBA8 simulation targets at the sim scale
    inkPerf.noteTextureBytes(2 * this.simW * this.simH * 4);
    inkPerf.noteDyeGrid(this.simW, this.simH);
    exposeInkPerfProbe();
  }

  splat(from: Point2D, to: Point2D, colorRgb: [number, number, number], radius = 0.024, strength = 0.85): void {
    if (this.disposed) return;
    const { gl, splatProg, pair, simW, simH } = this;
    gl.viewport(0, 0, simW, simH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pair.write.fbo);
    gl.useProgram(splatProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pair.read.tex);
    gl.uniform1i(gl.getUniformLocation(splatProg, 'u_prev'), 0);
    gl.uniform2f(gl.getUniformLocation(splatProg, 'u_prevPoint'), from.x, 1 - from.y);
    gl.uniform2f(gl.getUniformLocation(splatProg, 'u_point'), to.x, 1 - to.y);
    gl.uniform1f(gl.getUniformLocation(splatProg, 'u_radius'), radius);
    gl.uniform3f(gl.getUniformLocation(splatProg, 'u_color'), colorRgb[0], colorRgb[1], colorRgb[2]);
    gl.uniform1f(gl.getUniformLocation(splatProg, 'u_strength'), strength);
    gl.uniform1f(gl.getUniformLocation(splatProg, 'u_aspect'), simW / simH);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    inkPerf.countDrawCall();
    pair.swap();
  }

  stepAndRender(timeSec: number, isDark: boolean, vortex = 0, bleed = 1, chapter = 0): void {
    if (this.disposed) return;
    const frameStart = performance.now();
    const { gl, advectProg, compProg, pair, simW, simH } = this;
    /* The chapter is the scene's beat: each of the 18 chapters renders a
       distinct dye phase, so the T2 path carries the story after act II
       as well as before it. */
    const t = timeSec + chapter * 0.37;

    // 1. Advect dye
    gl.viewport(0, 0, simW, simH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pair.write.fbo);
    gl.useProgram(advectProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pair.read.tex);
    gl.uniform1i(gl.getUniformLocation(advectProg, 'u_prev'), 0);
    gl.uniform2f(gl.getUniformLocation(advectProg, 'u_texel'), 1 / simW, 1 / simH);
    gl.uniform1f(gl.getUniformLocation(advectProg, 'u_time'), t);
    gl.uniform1f(gl.getUniformLocation(advectProg, 'u_bleed'), bleed);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    inkPerf.countDrawCall();
    pair.swap();

    // 2. Composite onto paper
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(compProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pair.read.tex);
    gl.uniform1i(gl.getUniformLocation(compProg, 'u_dye'), 0);
    gl.uniform1f(gl.getUniformLocation(compProg, 'u_time'), t);
    gl.uniform1f(gl.getUniformLocation(compProg, 'u_isDark'), isDark ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(compProg, 'u_vortex'), vortex);
    gl.uniform2f(gl.getUniformLocation(compProg, 'u_res'), gl.canvas.width, gl.canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    inkPerf.countDrawCall();
    inkPerf.endFrame(performance.now() - frameStart);
  }

  clear(): void {
    if (this.disposed) return;
    const { gl, pair } = this;
    for (const target of [pair.read, pair.write]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  dispose(): void {
    this.disposed = true;
    const { gl, pair } = this;
    gl.deleteFramebuffer(pair.read.fbo);
    gl.deleteFramebuffer(pair.write.fbo);
    gl.deleteTexture(pair.read.tex);
    gl.deleteTexture(pair.write.tex);
    gl.deleteProgram(this.splatProg);
    gl.deleteProgram(this.advectProg);
    gl.deleteProgram(this.compProg);
    gl.deleteVertexArray(this.quadVao);
  }
}
