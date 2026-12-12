/**
 * stage2-batch1-css.test.ts — Stage 2 batch 1 pins (live recon 2026-12-12).
 *
 * Defects measured on production (ulara.vercel.app, 1280px):
 *   · hero word spans sat adjacent (جامعتك|كلّها) — the split dropped the
 *     spaces; the word box must carry the gap (padding-inline-end) and
 *     the last word of a line must not.
 *   · inline text links .w2-inst-fine a / .w2-faq-more a measured 19px /
 *     24px tall — below the 44px touch floor that .w2-quiet-link carries.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '');

const life = stripComments(read('src/styles/landing/life.css'));
const world = stripComments(read('src/styles/landing/world.css'));

describe('stage2 batch-1 · hero word gaps', () => {
  it('.w2-hero-w carries the neighbour gap on padding-inline-end', () => {
    expect(life).toMatch(/\.w2-hero-w\s*\{[^}]*padding-inline-end:/);
  });

  it('the last word of a hero line carries no trailing pad', () => {
    expect(life).toMatch(/\.w2-hero-line \.w2-hero-w:last-child\s*\{[^}]*padding-inline-end:\s*0/);
  });
});

describe('stage2 batch-1 · inline link touch floor', () => {
  it('.w2-inst-fine a carries min-block-size var(--w-touch, 44px)', () => {
    expect(world).toMatch(/\.w2-inst-fine a\s*\{[^}]*min-block-size:\s*var\(--w-touch,\s*44px\)/);
  });

  it('.w2-faq-more a carries min-block-size var(--w-touch, 44px)', () => {
    expect(world).toMatch(/\.w2-faq-more a\s*\{[^}]*min-block-size:\s*var\(--w-touch,\s*44px\)/);
  });
});
