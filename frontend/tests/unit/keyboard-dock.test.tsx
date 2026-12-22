import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const sourceRoot = resolve(fileURLToPath(import.meta.url), '../../../src');
const source = (path: string) => readFileSync(resolve(sourceRoot, path), 'utf8');

describe('the retired phone dock cannot reappear on a keyboard resize', () => {
  it('does not mount a dock or a keyboard-triggered dock layout class', () => {
    expect(source('components/layout/AppShell.tsx')).not.toMatch(/<BottomNav\b|useKeyboardDockHide/);
    expect(source('styles/polish.css')).not.toContain('.has-keyboard-open');
  });

  it('keeps the home indicator in end padding, not in a dock-height margin', () => {
    const base = source('styles/base.css');
    expect(base).toMatch(/padding-block-end:\s*calc\(env\(safe-area-inset-bottom,\s*0px\) \+ var\(--sp-4\)\)/);
    expect(base).not.toMatch(/margin-block-end:\s*calc\(84px\s*\+\s*env/);
  });
});
