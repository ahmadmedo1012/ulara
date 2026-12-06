/**
 * textures.ts — the three ink plates the shaders sample.
 *
 * Generated deterministically by scripts/experience/build-textures.mjs (pure
 * Node, no image toolchain) into frontend/public/experience/textures/. Each
 * plate is a single-channel grayscale PNG under 45 KB, so the experience ships
 * no CDN request and no multi-megabyte atlas.
 */

export type InkTextureId = 'hatch' | 'noise' | 'atlas';

export interface InkTextureSpec {
  readonly id: InkTextureId;
  readonly file: string;
  readonly width: number;
  readonly height: number;
  /** hard budget from the plan: each plate ≤ 45 KB */
  readonly maxBytes: number;
  readonly role: string;
}

export const INK_TEXTURE_DIR = '/experience/textures';

export const INK_TEXTURES: readonly InkTextureSpec[] = [
  {
    id: 'hatch',
    file: 'tex_lines_hatch.png',
    width: 512,
    height: 512,
    maxBytes: 45 * 1024,
    role: 'tHatch — the cross-hatching that shades every character in staticCharacterBase',
  },
  {
    id: 'noise',
    file: 'tex_blue_noise.png',
    width: 256,
    height: 256,
    maxBytes: 45 * 1024,
    role: 'tNoise — the paper grain multiplied over the whole frame by composite',
  },
  {
    id: 'atlas',
    file: 'tex_atlas_faces.png',
    width: 1024,
    height: 512,
    maxBytes: 45 * 1024,
    role: 'tAtlas — the four engraved face/hand quadrants used by the characters and the zoom inset',
  },
] as const;

export function textureUrl(spec: InkTextureSpec): string {
  return `${INK_TEXTURE_DIR}/${spec.file}`;
}

/**
 * Load every plate. A missing or undecodable plate is skipped, never fatal:
 * the renderer binds a 1×1 white texture for the missing id, so the scene
 * still draws (ink falls back to its procedural lighting).
 */
export async function loadInkTextures(
  doc: Pick<Document, 'createElement'> | undefined = typeof document === 'undefined' ? undefined : document,
): Promise<Map<InkTextureId, HTMLImageElement>> {
  const out = new Map<InkTextureId, HTMLImageElement>();
  if (!doc) return out;
  await Promise.all(
    INK_TEXTURES.map(
      (spec) =>
        new Promise<void>((resolve) => {
          const img = doc.createElement('img') as HTMLImageElement;
          img.onload = () => {
            out.set(spec.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = textureUrl(spec);
          img.decoding = 'async';
        }),
    ),
  );
  return out;
}
