#!/usr/bin/env node
/* Contrast audit for the ULARA v2 blue canon — the AA gate behind the
 * r451 contract header table. Every TEXT seat pair the canon documents,
 * both themes, computed from the same values world-contract.css ships.
 * Exit 1 on any AA miss. Usage: node scripts/contrast-audit.mjs
 *
 * The deep-band rung (--w-royal-lum) is checked against EVERY deep
 * register rung — the inkstage paints a deep ground in both themes, so
 * the rung must clear the darkest and the lightest of them alike.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTRACT = join(ROOT, 'frontend/src/styles/tokens/world-contract.css');
const css = readFileSync(CONTRACT, 'utf8');
const sourceColors = JSON.parse(readFileSync(join(ROOT, 'shared/design-tokens.json'), 'utf8')).color.semantic;

function hexOf(name, themeBlock) {
  // pull the value straight out of the shipped canon — never a copy.
  // Theme-stable seats (the --w-void pattern) are declared once in the
  // light block and inherited by dark: fall back to light, never copy.
  const darkIdx = css.indexOf(':root[data-theme="dark"]');
  const block = themeBlock === 'dark'
    ? css.slice(darkIdx)
    : css.slice(css.indexOf(':root {'), darkIdx);
  const declaration = new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6}|var\\(--op-[a-z-]+\\))`);
  const match = block.match(declaration) ?? css.slice(css.indexOf(':root {'), darkIdx).match(declaration);
  const value = match?.[1];
  if (value?.startsWith('#')) return value;
  if (value?.startsWith('var(')) {
    const seat = value.slice(6, -1).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const resolved = sourceColors[themeBlock]?.[seat];
    if (/^#[0-9A-Fa-f]{6}$/.test(resolved)) return resolved;
  }
  throw new Error(`token ${name} (${themeBlock}) not found in world-contract.css or shared source`);
}

const L = {}, D = {};
for (const t of ['--w-paper', '--w-paper-2', '--w-paper-3', '--w-surface', '--w-surface-2',
  '--w-ink', '--w-ink-2', '--w-ink-3', '--w-royal', '--w-royal-deep', '--w-royal-soft',
  '--w-royal-lum', '--w-ink-on-royal', '--w-amber', '--w-amber-soft', '--w-amber-text',
  '--w-ok', '--w-ok-soft', '--w-ok-text', '--w-danger', '--w-danger-soft', '--w-danger-text', '--w-danger-fill',
  '--w-deep-1', '--w-deep-2', '--w-deep-3', '--w-deep-4', '--w-deep-5']) {
  L[t] = hexOf(t, 'light');
  D[t] = hexOf(t, 'dark');
}

const lum = (hex) => {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
// color-mix(in srgb, fg P%, transparent→over bg) — the alias seats composite
const mixHex = (fg, bg, pct) => {
  const p = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
  const [fr, fgc, fb] = p(fg); const [br, bgc, bb] = p(bg);
  const a = pct / 100;
  const mix = (f, b) => Math.round(f * a + b * (1 - a));
  return '#' + [mix(fr, br), mix(fgc, bgc), mix(fb, bb)].map((v) => v.toString(16).padStart(2, '0')).join('');
};

const cssAliases = readFileSync(join(ROOT, 'frontend/src/styles/tokens/world-aliases.css'), 'utf8');
const N400 = (() => {
  const m = cssAliases.match(/--neutral-400:\s*color-mix\(in srgb, var\(--w-ink\) (\d+)%, var\(--w-paper\)\)/);
  if (!m) throw new Error('--neutral-400 mix not found in world-aliases.css');
  return parseInt(m[1], 10);
})();

const rows = [];
const check = (name, fg, bg, floor = 4.5) => {
  const r = ratio(fg, bg);
  rows.push({ name, fg, bg, r: r.toFixed(2), pass: r >= floor, floor });
};

for (const [theme, T] of [['light', L], ['dark', D]]) {
  const ink = T['--w-ink'], ink2 = T['--w-ink-2'], ink3 = T['--w-ink-3'];
  const paper = T['--w-paper'], paper2 = T['--w-paper-2'], surface = T['--w-surface'];
  const royal = T['--w-royal'], deep = T['--w-royal-deep'], soft = T['--w-royal-soft'];
  check(`${theme} ink on paper`, ink, paper);
  check(`${theme} ink on paper-2`, ink, paper2);
  check(`${theme} ink on surface`, ink, surface);
  check(`${theme} ink-2 on paper`, ink2, paper);
  check(`${theme} ink-2 on paper-2`, ink2, paper2);
  check(`${theme} ink-2 on surface`, ink2, surface);
  check(`${theme} ink-3 on paper`, ink3, paper);
  check(`${theme} ink-3 on paper-2`, ink3, paper2);
  check(`${theme} ink-3 on surface`, ink3, surface);
  check(`${theme} royal text on paper`, royal, paper);
  check(`${theme} royal text on surface`, royal, surface);
  check(`${theme} ink-on-royal on royal fill`, T['--w-ink-on-royal'], royal);
  check(`${theme} royal-deep text on paper`, deep, paper);
  if (theme === 'light') {
    // white on the deep fill is a LIGHT-theme pair only: dark's
    // --w-royal-deep rung IS the luminous #A7B7FF (a text twin, never
    // a white-label fill).
    check(`${theme} white on royal-deep fill`, '#ffffff', deep);
  }
  check(`${theme} royal on royal-soft chip`, royal, soft);
  check(`${theme} amber-text on paper`, T['--w-amber-text'], paper);
  check(`${theme} amber-text on amber-soft`, T['--w-amber-text'], T['--w-amber-soft']);
  check(`${theme} ok-text on ok-soft`, T['--w-ok-text'], T['--w-ok-soft']);
  // ok as a raw seat on paper is a NON-TEXT UI pair (status dots,
  // icons, rings — WCAG 1.4.11, 3:1); its TEXT voice is --w-ok-text.
  check(`${theme} ok on paper (non-text UI, 1.4.11)`, T['--w-ok'], paper, 3.0);
  check(`${theme} danger-text on danger-soft`, T['--w-danger-text'], T['--w-danger-soft']);
  check(`${theme} danger on paper`, T['--w-danger'], paper);
  check(`${theme} destructive label on fill`, surface, T['--w-danger-fill']);
  const { opControlBorder, opWarningInk, opWarningFill } = sourceColors[theme];
  check(`${theme} warning badge text`, opWarningInk, opWarningFill);
  check(`${theme} warning text on surface`, opWarningInk, surface);
  for (const seat of ['--w-paper', '--w-paper-2', '--w-paper-3', '--w-surface', '--w-surface-2']) {
    check(`${theme} control border on ${seat}`, opControlBorder, T[seat], 3);
    check(`${theme} keyboard focus on ${seat}`, royal, T[seat], 3);
  }
  // the deep band: bg = ink pole in light, paper pole in dark (the inkstage rule)
  const bandBg = theme === 'light' ? ink : paper;
  check(`${theme} royal-lum on deep band`, T['--w-royal-lum'], bandBg);
}
// royal-lum must clear EVERY deep register rung, both themes (the
// chapters/inkstage paint deep in both themes)
for (const [theme, T] of [['light', L], ['dark', D]]) {
  for (const d of ['--w-deep-1', '--w-deep-2', '--w-deep-3', '--w-deep-4', '--w-deep-5']) {
    check(`${theme} royal-lum on ${d}`, T['--w-royal-lum'], T[d]);
  }
}
// the r451b neutral-400 re-pin: composite over both paper rungs + the
// governance surface the axe catch measured
{
  const n400L = mixHex(L['--w-ink'], L['--w-paper'], N400);
  const n400D = mixHex(D['--w-ink'], D['--w-paper'], N400);
  check(`light neutral-400 composite on paper (ink ${N400}%)`, n400L, L['--w-paper']);
  check(`dark neutral-400 composite on paper (ink ${N400}%)`, n400D, D['--w-paper']);
  check('dark neutral-400 composite on governance surface', n400D, '#0F1623');
}

let fails = 0;
console.log('seat                                        fg       bg       ratio  AA');
for (const r of rows) {
  if (!r.pass) fails++;
  console.log(`${r.name.padEnd(44)}${r.fg}  ${r.bg}  ${r.r.padStart(5)}  ${r.pass ? 'PASS' : `FAIL (<${r.floor})`}`);
}
const passed = rows.length - fails;
console.log(`\n${passed}/${rows.length} pairs AA${fails ? '' : ' — the canon holds'}`);
if (fails) process.exit(1);
