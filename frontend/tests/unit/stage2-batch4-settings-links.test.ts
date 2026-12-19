/**
 * stage2-batch4-settings-links.test.ts — Stage 2 batch 4 (2026-12-12).
 *
 * The last ADMIN lane finding: 1× AXE `color-contrast`/serious on
 * `/admin/settings` (768, light) — the linked-resources anchor
 * painted `#B8680A` (4.11:1 on `#FFFDF8`, needs 4.5:1 at 13px).
 * `.settings-links a` rode `--accent-ink`, which resolves to the
 * SIGNAL amber-deep; text seats ride the AA twin `--accent-strong`
 * (= `--w-amber-text`, 6.51:1 light). Pin: the recipe must never ride
 * the signal seat again.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const adminCss = readFileSync(path.join(root, 'src/styles/admin.css'), 'utf8');
const stripComments = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\*[\s\S]*?$/, '');

describe('stage2 batch-4 · settings-links contrast', () => {
  it('the anchor rides the AA amber text seat, not --accent-ink', () => {
    const clean = stripComments(adminCss);
    const block = clean.match(/\.settings-links a\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(block).toMatch(/color:\s*var\(--accent-strong/);
    expect(block).not.toMatch(/--accent-ink/);
  });

  it('the AA seat resolves to --w-royal-deep in the alias sheet (v2 canon)', () => {
    const aliases = stripComments(
      readFileSync(path.join(root, 'src/styles/tokens/world-aliases.css'), 'utf8'),
    );
    expect(aliases).toMatch(/--accent-strong:\s*var\(--w-royal-deep\)/);
  });
});
