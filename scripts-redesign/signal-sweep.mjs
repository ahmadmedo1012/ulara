#!/usr/bin/env node
/* The v2 signal sweep: re-point the brand amber rungs to the royal
 * family in the APP-SIDE sheets. Warning/status seats stay amber.
 * Exclusions are line-level, matched on the amber rung + context.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../frontend/src/', import.meta.url).pathname;

const FILES = [
  'styles/shell/app-shell.css',
  'styles/shell/app-learn.css',
  'styles/shell/chrome.css',
  'styles/shell/shell.css',
  'styles/shell/sheet-frame.css',
  'styles/shell/r397-identity.css',
  'styles/shell/system-chips.css',
  'styles/shell/scroll-spine.css',
  'styles/shell/fullscreen-menu.css',
  'styles/student/world.css',
  'styles/student/app-student.css',
  'styles/student/dayline.css',
  'styles/student/student-calendar.css',
  'styles/world/controls.css',
  'styles/world/data.css',
  'styles/world/design-page.css',
  'styles/world/fixes.css',
  'styles/world/patterns-parity.css',
  'styles/world/shell.css',
  'styles/world/surfaces.css',
  'styles/world/theme.css',
  'styles/auth/r424-auth.css',
  'styles/auth/stage2-auth.css',
  'styles/auth/world-auth.css',
  'styles/teacher/ds-core.css',
  'styles/admin.css',
  'styles/components.css',
  'styles/patterns.css',
  'styles/layout.css',
  'styles/polish.css',
  'styles/notifications.css',
  'styles/base.css',
  'styles/shared/ds-research.css',
  'styles/shared/r359-grammar.css',
  'styles/life/life-lab.css',
  'styles/landing/hero-path.css',
];

// Lines that must KEEP the amber rungs (warning/status/achievement):
const KEEP_PATTERNS = [
  /badge\.amber/,
  /metric\.amber/,
  /metric\.gold/,
  /btn\.gold/,
  /sg-flag\[data-tone='signal'\]/,
  /sg-kpi-delta\.up/,
  /gold-hairline/,
  /c-yellow-/,
  /warning/,
  /--w-warn/,
];

let total = 0;
const report = [];
for (const f of FILES) {
  let src;
  try { src = readFileSync(ROOT + f, 'utf8'); } catch { continue; }
  const lines = src.split('\n');
  let changed = 0;
  let inComment = false;
  let ctx = '';
  for (let i = 0; i < lines.length; i++) {
    let ln = lines[i];
    if (!inComment && ln.includes('/*')) {
      const before = ln.slice(0, ln.indexOf('/*'));
      if (!ln.slice(ln.indexOf('/*')).includes('*/')) inComment = true;
      ln = before;
    }
    if (inComment) {
      if (ln.includes('*/')) inComment = false;
      continue; // never rewrite comment lines
    }
    const trimmed = ln.trim();
    if (trimmed.endsWith('{')) {
      ctx = trimmed;
    }
    if (!/w-amber(-deep|-soft|-text|-hover)?\b/.test(ln)) continue;
    if (KEEP_PATTERNS.some(p => p.test(ctx) || p.test(ln))) continue;

    const next = ln
      .replace(/var\(--w-amber-deep\)/g, 'var(--w-royal-deep)')
      .replace(/var\(--w-amber-text\)/g, 'var(--w-royal-deep)')
      .replace(/var\(--w-amber-hover\)/g, 'var(--w-royal-deep)')
      .replace(/var\(--w-amber-soft\)/g, 'var(--w-royal-soft)')
      .replace(/var\(--w-amber-bright\)/g, 'var(--w-royal)')
      .replace(/var\(--w-amber\)/g, 'var(--w-royal)');
    if (next !== ln) {
      lines[i] = next;
      changed++;
    }
  }
  if (changed) {
    writeFileSync(ROOT + f, lines.join('\n'));
    report.push(`${f}: ${changed} lines`);
    total += changed;
  }
}
console.log(report.join('\n'));
console.log(`total: ${total} lines re-pointed`);
