/**
 * geometry.ts — procedural meshes for the R397 characters and stage.
 *
 * No GLB, no loader, no binary asset: the plan's «< 35 KB instead of a heavy
 * GLB» rule is met by building the three figures from a lathe profile, a
 * sphere and a few boxes at module load. Every mesh is plain typed arrays
 * (positions · normals · uvs · indices) so a fake GL context can upload it in
 * tests and the bundle carries only arithmetic.
 */

export interface Mesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
}

export type CharacterKind = 'student' | 'professor' | 'dean';

/** every mesh kind the scene can build — the renderer caches one per kind */
export const CHARACTER_MESH_KINDS: readonly CharacterKind[] = ['student', 'professor', 'dean'];

export interface Transform {
  sx?: number;
  sy?: number;
  sz?: number;
  rz?: number;
  tx?: number;
  ty?: number;
  tz?: number;
}

const EMPTY: Mesh = {
  positions: new Float32Array(0),
  normals: new Float32Array(0),
  uvs: new Float32Array(0),
  indices: new Uint32Array(0),
  vertexCount: 0,
  triangleCount: 0,
};

/** Revolve a [radius, y] profile around the Y axis (closed top/bottom rings). */
export function lathe(profile: ReadonlyArray<readonly [number, number]>, segments = 32): Mesh {
  if (profile.length < 2) throw new Error('lathe needs at least two profile points');
  const rings = profile.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (let j = 0; j < rings; j += 1) {
    const [r, y] = profile[j]!;
    const [prevR, prevY] = profile[Math.max(0, j - 1)]!;
    const [nextR, nextY] = profile[Math.min(rings - 1, j + 1)]!;
    const dr = nextR - prevR;
    const dy = nextY - prevY;
    const len = Math.hypot(dy, -dr) || 1;
    const n2x = dy / len;
    const n2y = -dr / len;
    for (let i = 0; i <= segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      positions.push(r * cos, y, r * sin);
      normals.push(n2x * cos, n2y, n2x * sin);
      uvs.push(i / segments, j / (rings - 1));
    }
  }

  const indices: number[] = [];
  const stride = segments + 1;
  for (let j = 0; j < rings - 1; j += 1) {
    for (let i = 0; i < segments; i += 1) {
      const a = j * stride + i;
      const b = a + stride;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return finalize(positions, normals, uvs, indices);
}

/** A UV sphere; the head of every character. */
export function sphere(radius: number, rings = 16, segments = 24): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (let j = 0; j <= rings; j += 1) {
    const v = j / rings;
    const phi = v * Math.PI;
    const y = Math.cos(phi);
    const r = Math.sin(phi);
    for (let i = 0; i <= segments; i += 1) {
      const u = i / segments;
      const theta = u * Math.PI * 2;
      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      positions.push(x * radius, y * radius, z * radius);
      normals.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }
  const indices: number[] = [];
  const stride = segments + 1;
  for (let j = 0; j < rings; j += 1) {
    for (let i = 0; i < segments; i += 1) {
      const a = j * stride + i;
      const b = a + stride;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return finalize(positions, normals, uvs, indices);
}

/** An axis-aligned box (books, the professor's ledger, the dean's plinth). */
export function box(w: number, h: number, d: number): Mesh {
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const faces: ReadonlyArray<readonly [number[], number[]]> = [
    [[-x, -y, z, x, -y, z, x, y, z, -x, y, z], [0, 0, 1]],
    [[x, -y, -z, -x, -y, -z, -x, y, -z, x, y, -z], [0, 0, -1]],
    [[x, -y, z, x, -y, -z, x, y, -z, x, y, z], [1, 0, 0]],
    [[-x, -y, -z, -x, -y, z, -x, y, z, -x, y, -z], [-1, 0, 0]],
    [[-x, y, z, x, y, z, x, y, -z, -x, y, -z], [0, 1, 0]],
    [[-x, -y, -z, x, -y, -z, x, -y, z, -x, -y, z], [0, -1, 0]],
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  faces.forEach(([quad, normal], f) => {
    const base = positions.length / 3;
    for (let i = 0; i < 4; i += 1) {
      positions.push(quad[i * 3]!, quad[i * 3 + 1]!, quad[i * 3 + 2]!);
      normals.push(normal[0]!, normal[1]!, normal[2]!);
      uvs.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    void f;
  });
  return finalize(positions, normals, uvs, indices);
}

export function transform(mesh: Mesh, t: Transform): Mesh {
  const { sx = 1, sy = 1, sz = 1, rz = 0, tx = 0, ty = 0, tz = 0 } = t;
  const cos = Math.cos(rz);
  const sin = Math.sin(rz);
  const positions = new Float32Array(mesh.positions);
  const normals = new Float32Array(mesh.normals);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]! * sx;
    const y = positions[i + 1]! * sy;
    positions[i] = x * cos - y * sin + tx;
    positions[i + 1] = x * sin + y * cos + ty;
    positions[i + 2] = positions[i + 2]! * sz + tz;
    const nx = normals[i]! / (sx || 1);
    const ny = normals[i + 1]! / (sy || 1);
    const nz = normals[i + 2]! / (sz || 1);
    const rx = nx * cos - ny * sin;
    const ry = nx * sin + ny * cos;
    const len = Math.hypot(rx, ry, nz) || 1;
    normals[i] = rx / len;
    normals[i + 1] = ry / len;
    normals[i + 2] = nz / len;
  }
  return { ...mesh, positions, normals };
}

export function merge(meshes: readonly Mesh[]): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let offset = 0;
  for (const m of meshes) {
    positions.push(...m.positions);
    normals.push(...m.normals);
    uvs.push(...m.uvs);
    for (let i = 0; i < m.indices.length; i += 1) indices.push(m.indices[i]! + offset);
    offset += m.vertexCount;
  }
  return finalize(positions, normals, uvs, indices);
}

function finalize(positions: number[], normals: number[], uvs: number[], indices: number[]): Mesh {
  const vertexCount = positions.length / 3;
  if (positions.length % 3 !== 0 || normals.length !== positions.length) {
    throw new Error('geometry: position/normal length mismatch');
  }
  if (uvs.length !== vertexCount * 2) throw new Error('geometry: uv length mismatch');
  for (const idx of indices) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= vertexCount) throw new Error('geometry: index out of range');
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
    vertexCount,
    triangleCount: indices.length / 3,
  };
}

/**
 * The three figures. Each mesh is centred on y = 0 so the orthographic camera
 * can frame it without a per-character model matrix:
 *   · student   — the tilting cloak, a satchel, two arms;
 *   · professor — a straight coat, the raised ledger, a collar;
 *   · dean      — the plinth, two engraved columns, a formal robe.
 */
export function characterMesh(kind: CharacterKind): Mesh {
  if (kind === 'student') {
    const cloak = lathe([[0, -0.95], [0.56, -0.9], [0.64, -0.35], [0.52, 0.3], [0.34, 0.72], [0.22, 0.86]], 40);
    const head = transform(sphere(0.22, 18, 28), { ty: 1.02 });
    const armL = transform(box(0.16, 0.54, 0.15), { tx: -0.48, ty: 0.12, rz: 0.18 });
    const armR = transform(box(0.16, 0.54, 0.15), { tx: 0.48, ty: 0.16, rz: -0.2 });
    const satchel = transform(box(0.34, 0.26, 0.14), { tx: -0.52, ty: -0.42, tz: 0.2, rz: -0.12 });
    const folio = transform(box(0.3, 0.38, 0.08), { tx: 0.3, ty: -0.24, tz: 0.42, rz: 0.12 });
    const folioPage = transform(box(0.24, 0.31, 0.018), { tx: 0.3, ty: -0.24, tz: 0.47, rz: 0.12 });
    const strap = transform(box(0.055, 0.72, 0.04), { tx: -0.2, ty: -0.1, tz: 0.3, rz: -0.64 });
    return merge([cloak, head, armL, armR, satchel, strap, folio, folioPage]);
  }
  if (kind === 'professor') {
    const coat = lathe([[0, -0.95], [0.48, -0.92], [0.52, -0.2], [0.44, 0.42], [0.3, 0.86], [0.19, 0.96]], 36);
    const head = transform(sphere(0.2, 18, 28), { ty: 1.14 });
    const collar = transform(lathe([[0.16, 0.9], [0.28, 0.98], [0.21, 1.02]], 28), { ty: 0 });
    const ledger = transform(box(0.42, 0.42, 0.08), { tx: 0.39, ty: 0.18, tz: 0.36, rz: -0.08 });
    const ledgerPage = transform(box(0.34, 0.33, 0.02), { tx: 0.39, ty: 0.18, tz: 0.42, rz: -0.08 });
    const ledgerSpine = transform(box(0.045, 0.42, 0.025), { tx: 0.19, ty: 0.18, tz: 0.43, rz: -0.08 });
    const armR = transform(box(0.14, 0.5, 0.13), { tx: 0.43, ty: 0.12, rz: -0.2 });
    return merge([coat, collar, head, ledger, ledgerPage, ledgerSpine, armR]);
  }
  if (kind === 'dean') {
    const robe = lathe([[0, -0.95], [0.66, -0.9], [0.7, -0.1], [0.54, 0.5], [0.37, 0.9], [0.23, 0.98]], 36);
    const head = transform(sphere(0.19, 18, 28), { ty: 1.16 });
    const columnL = transform(lathe([[0.06, 0], [0.08, 0.1], [0.07, 1.5], [0.1, 1.55]], 20), { tx: -0.72, ty: -0.35 });
    const columnR = transform(lathe([[0.06, 0], [0.08, 0.1], [0.07, 1.5], [0.1, 1.55]], 20), { tx: 0.72, ty: -0.35 });
    const plinth = transform(box(1.7, 0.12, 0.5), { ty: -0.95 });
    const standards = transform(box(0.52, 0.44, 0.08), { ty: 0.2, tz: 0.42 });
    const standardsFace = transform(box(0.4, 0.32, 0.02), { ty: 0.2, tz: 0.47 });
    const standardsRule = transform(box(0.28, 0.025, 0.02), { ty: 0.27, tz: 0.49 });
    const armR = transform(box(0.12, 0.48, 0.12), { tx: 0.47, ty: 0.12, rz: -0.16 });
    return merge([robe, head, columnL, columnR, plinth, standards, standardsFace, standardsRule, armR]);
  }
  throw new Error(`unknown character kind: ${String(kind)}`);
}

/** The stage's static meshes are intentionally absent — screen passes draw it. */
export const EMPTY_MESH = EMPTY;
