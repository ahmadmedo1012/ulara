import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHADERS, SHADER_GROUP_COUNT, SHADER_IDS } from '../../src/components/landing/experience/engine/shaders';
import { characterMesh, CHARACTER_MESH_KINDS } from '../../src/components/landing/experience/engine/geometry';
import { INK_TEXTURES, textureUrl } from '../../src/components/landing/experience/engine/textures';
import { resolveExperienceTier, type ExperienceEnv } from '../../src/components/landing/experience/engine/tier';
import { InkScene, orthoProjection } from '../../src/components/landing/experience/engine/inkScene';
import { characterForRole } from '../../src/components/landing/experience/engine/characters';
import type { ExperienceRole } from '../../src/components/landing/experience/engine/types';
import { fallbackPalette, parseColor } from '../../src/components/landing/experience/engine/palette';

/* ── 1. the shader registry ────────────────────────────────────────── */
describe('experience shaders', () => {
  it('registers 10 programs across the 9 plan groups, with unique ids', () => {
    expect(SHADERS).toHaveLength(10);
    expect(SHADER_GROUP_COUNT).toBe(9);
    expect(new Set(SHADER_IDS).size).toBe(SHADERS.length);
  });

  it('every program is GLSL ES 3.00 with the ES3 in/out contract', () => {
    for (const spec of SHADERS) {
      for (const source of [spec.vertex, spec.fragment]) {
        expect(source, spec.id).toMatch(/^#version 300 es/m);
        expect(source, spec.id).not.toMatch(/\battribute\b/);
        expect(source, spec.id).not.toMatch(/\bvarying\b/);
        expect(source, spec.id).not.toMatch(/\bgl_FragColor\b/);
      }
      expect(spec.fragment, spec.id).toMatch(/out\s+vec4\s+outColor/);
    }
  });

  it('declares every uniform it advertises, and uses the inversion contract', () => {
    for (const spec of SHADERS) {
      const declared = new Set<string>();
      for (const match of spec.vertex.matchAll(/uniform\s+\w+\s+(\w+)/g)) declared.add(match[1]!);
      for (const match of spec.fragment.matchAll(/uniform\s+\w+\s+(\w+)/g)) declared.add(match[1]!);
      for (const name of spec.uniforms) expect(declared, `${spec.id} advertises ${name}`).toContain(name);
      expect(declared.size, `${spec.id} uniform inventory`).toBe(spec.uniforms.length);
      // the plates are single-channel: ink is read from .r, never from alpha
      expect(spec.fragment, `${spec.id} samples .a`).not.toMatch(/texture\([^)]*\)\.a\b/);
    }
  });

  it('the character pass keeps a pure-black hull branch', () => {
    const character = SHADERS.find((s) => s.id === 'staticCharacterBase')!;
    expect(character.fragment).toMatch(/uHullInk/);
    expect(character.fragment).toMatch(/uHull\b/);
    expect(character.fragment).toMatch(/1\.0\s*-\s*texture\(/);
    const palette = fallbackPalette();
    expect(palette.hullInk).toEqual({ r: 0, g: 0, b: 0 });
  });
});

/* ── 2. geometry ───────────────────────────────────────────────────── */
describe('experience geometry', () => {
  it.each(CHARACTER_MESH_KINDS)('builds an index/vertex-consistent %s mesh', (kind) => {
    const mesh = characterMesh(kind);
    expect(mesh.positions.length).toBeGreaterThan(0);
    expect(mesh.indices.length).toBeGreaterThan(0);
    expect(mesh.positions.length % 3).toBe(0);
    expect(mesh.indices.length % 3).toBe(0);
    const vertexCount = mesh.positions.length / 3;
    for (const index of mesh.indices) expect(index).toBeLessThan(vertexCount);
  });

  it('is deterministic for the same kind and different across kinds', () => {
    const a = characterMesh('student');
    const b = characterMesh('student');
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
    expect(Array.from(a.positions)).not.toEqual(Array.from(characterMesh('dean').positions));
  });

  it('maps every role to a known character and atlas quadrant', () => {
    const roles: readonly ExperienceRole[] = ['student', 'teacher', 'institution'];
    for (const role of roles) {
      const character = characterForRole(role);
      expect(CHARACTER_MESH_KINDS).toContain(character.kind);
      expect(character.faceQuadrant).toBeGreaterThanOrEqual(0);
      expect(character.faceQuadrant).toBeLessThanOrEqual(3);
    }
  });

  it('projects the scene without a degenerate matrix', () => {
    const m = orthoProjection(16 / 9);
    expect(m).toHaveLength(16);
    for (const value of m) expect(Number.isFinite(value)).toBe(true);
    expect(m[0]).toBeGreaterThan(0);
    expect(m[15]).toBe(1);
  });
});

/* ── 3. the generated plates ───────────────────────────────────────── */
describe('experience textures', () => {
  for (const spec of INK_TEXTURES) it(`ships ${spec.file} inside the 45 KB budget at the declared size`, () => {
    const bytes = readFileSync(join(process.cwd(), 'public', textureUrl(spec)));
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(bytes.readUInt32BE(16)).toBe(spec.width);
    expect(bytes.readUInt32BE(20)).toBe(spec.height);
    expect(bytes[24]).toBe(8); // 8-bit
    expect(bytes[25]).toBe(0); // grayscale
    expect(bytes.length).toBeLessThanOrEqual(spec.maxBytes);
    expect(bytes.length).toBeLessThanOrEqual(45 * 1024);
  });
});

/* ── 4. the degradation ladder ─────────────────────────────────────── */
describe('experience tier resolution', () => {
  const base: ExperienceEnv = {
    hasWindow: true,
    reducedMotion: false,
    saveData: false,
    webgl2: true,
    hardwareConcurrency: 8,
    deviceMemory: 8,
    viewportWidth: 1440,
  };

  it('never blocks a visitor: every environment resolves to a tier', () => {
    const cases: Array<[Partial<ExperienceEnv>, string]> = [
      [{ hasWindow: false }, 'T0'],
      [{ reducedMotion: true }, 'T0'],
      [{ saveData: true }, 'T0'],
      [{ hardwareConcurrency: 2 }, 'T1'],
      [{ webgl2: false }, 'T1'],
      [{ viewportWidth: 390, deviceMemory: 2 }, 'T1'],
      [{ viewportWidth: 390, deviceMemory: 4 }, 'T2'],
      [{}, 'T2'],
    ];
    for (const [patch, expected] of cases) {
      expect(resolveExperienceTier({ ...base, ...patch }), JSON.stringify(patch)).toBe(expected);
    }
  });

  it('reads tokens with parseColor, refusing junk', () => {
    expect(parseColor('#000000')).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseColor('#fff')).toEqual({ r: 1, g: 1, b: 1 });
    expect(parseColor('nope')).toBeNull();
  });
});

/* ── 5. the renderer against a fake GL context ─────────────────────── */
interface FakeGl {
  gl: WebGL2RenderingContext;
  calls: string[];
}

function fakeGl(options: { failCompile?: boolean } = {}): FakeGl {
  const calls: string[] = [];
  let id = 1;
  const noop = () => undefined;
  const target: Record<string, unknown> = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    createShader: (type: number) => ({ type }),
    shaderSource: noop,
    compileShader: noop,
    getShaderParameter: (shader: { type: number }) => !(options.failCompile && shader.type === 0x8b31),
    getShaderInfoLog: () => 'fake compile log',
    createProgram: () => ({}),
    attachShader: noop,
    linkProgram: noop,
    getProgramParameter: () => true,
    getProgramInfoLog: () => '',
    getAttribLocation: (_p: unknown, name: string) => ['aPos', 'aNormal', 'aUv'].indexOf(name),
    getUniformLocation: () => ({}),
    createBuffer: () => id++,
    createTexture: () => id++,
    createFramebuffer: () => id++,
    bindBuffer: noop,
    bufferData: noop,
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
  };
  return { gl: target as unknown as WebGL2RenderingContext, calls };
}

function fakeCanvas(gl: WebGL2RenderingContext | null) {
  return { width: 640, height: 360, getContext: () => gl } as unknown as HTMLCanvasElement;
}

const state = {
  role: 'student' as const,
  chapter: 0,
  act: 0,
  holdProgress: 0,
  scrollY: 0,
  delta: 0,
  velocity: [0, 0] as const,
  isDark: false,
};

describe('InkScene', () => {
  it('compiles and links all ten programs on construction', () => {
    const { gl } = fakeGl();
    const scene = new InkScene(fakeCanvas(gl), { dpr: 1 });
    expect(scene.programCount).toBe(10);
    scene.dispose();
  });

  it('draws the hull + front passes and the full screen stack for acts 0–2', () => {
    const { gl, calls } = fakeGl();
    const scene = new InkScene(fakeCanvas(gl), { dpr: 1 });
    scene.stepAndRender(1, state);
    expect(calls.filter((c) => c === 'elements')).toHaveLength(2);
    // sky, floor, portal, border, frame, scrollbar, composite
    expect(calls.filter((c) => c === 'arrays').length).toBeGreaterThanOrEqual(6);
    expect(scene.stats.frames).toBe(1);
    expect(scene.stats.meshes).toBe(1);
    scene.dispose();
  });

  it('adds the basin and the hold cursor at act 3, mesh cached across frames', () => {
    const { gl, calls } = fakeGl();
    const scene = new InkScene(fakeCanvas(gl), { dpr: 1 });
    scene.stepAndRender(1, { ...state, act: 0 });
    const act0 = calls.length;
    scene.stepAndRender(2, { ...state, act: 3, role: 'teacher', holdProgress: 0.5 });
    expect(calls.length).toBeGreaterThan(act0);
    expect(scene.stats.meshes).toBe(2);
    scene.stepAndRender(3, { ...state, act: 3 });
    expect(scene.stats.frames).toBe(3);
    scene.dispose();
  });

  it('throws on a shader compile failure so the shell can degrade', () => {
    const { gl } = fakeGl({ failCompile: true });
    expect(() => new InkScene(fakeCanvas(gl), { dpr: 1 })).toThrow(/compile failed/);
  });

  it('throws when WebGL2 is unavailable', () => {
    expect(() => new InkScene(fakeCanvas(null), { dpr: 1 })).toThrow(/WebGL2 unavailable/);
  });

  it('stops drawing after dispose and is idempotent', () => {
    const { gl, calls } = fakeGl();
    const scene = new InkScene(fakeCanvas(gl), { dpr: 1 });
    scene.stepAndRender(1, state);
    const drawn = calls.length;
    scene.dispose();
    scene.dispose();
    scene.stepAndRender(2, state);
    expect(calls.length).toBe(drawn);
  });
});
