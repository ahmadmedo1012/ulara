/**
 * r166e — actions-column regression pin (fs-level).
 *
 * The r166-SMOKE live DOM pass measured the r166b regression on
 * /admin/courses: th «إجراءات» carried the r166b alignment class
 *   (text-align: end → LEFT in RTL) while the td's button cluster kept
 * a justify-end utility that has NO rule in any stylesheet (computed
 * justify-content: normal → flex-start = RIGHT in RTL) — header and
 * buttons on OPPOSITE ends of the column. The sibling /admin/students
 * table is the family pattern (plain th + start-packed cluster, both
 * on the same RIGHT edge in RTL).
 *
 * The contract is pinned on disk (the r166a-student-visual pattern —
 * stripComments so tombstone prose can't satisfy a selector pin):
 *
 * 1. No stylesheet defines the r166b class/rule — it must
 *    not resurrect (it would oppose the start-packed cluster again).
 * 2. In the DataSheet register, /admin/courses actions stay in a
 *    noLabel column. Its scoped cluster packs at the start and can
 *    reflow at the registrar ledger's mobile/tablet breakpoints.
 * 3. (r167 amendment) The utility set now DEFINES .justify-end — the
 *    r166e "never define" pin guarded a markup shape that no longer
 *    exists: AdminPages has carried NO justify-end since r166e, so the
 *    definition cannot flip its cluster. What stays pinned instead is
 *    the actual regression contract: /admin/courses markup must never
 *    re-adopt the class (the flip risk), while the live consumer
 *    (TeacherLivePage) keeps it — aligned with every .modal-footer's
 *    flex-end convention.
 *
 * The r166b class name is assembled at runtime (`deadClass`) so this
 * pin file keeps the repo-wide sweep grep for the class name
 * empty — the string must not survive anywhere.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
/** Drop /* … *‌/ blocks so tombstone prose can't satisfy a selector pin. */
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const styles = readdirSync(path.join(root, 'src/styles'))
  .filter((f) => f.endsWith('.css'))
  .map((f) => stripComments(read(`src/styles/${f}`)));
/** Assembled so this file never spells the dead class out. */
const deadClass = ['admin', 'table', 'actions'].join('-');

describe('r166e — /admin/courses actions column follows the family pattern', () => {
  it('no stylesheet defines the r166b actions-alignment rule (it is gone)', () => {
    for (const css of styles) {
      expect(css).not.toContain(deadClass);
    }
  });

  /* The registrar ledger moved the action group from inline utilities
   * into its scoped stylesheet to keep the same alignment while making
   * the actions reachable at tablet widths. Pin that actual contract. */
  it('keeps the noLabel DataSheet action cluster scoped and start-packed', () => {
    const page = stripComments(read('src/pages/admin/AdminPages.tsx'));
    expect(page).toMatch(/key: 'actions',\s+label: '',\s+noLabel: true,\s+render: \(c\) => \(\s+<div className="admin-course-actions">/);
    expect(page).not.toContain(deadClass);
    expect(page).not.toContain('justify-end');
    const ledger = stripComments(read('src/styles/admin/course-ledger.css'));
    expect(ledger).toMatch(/\.admin-course-ledger \.admin-course-actions\s*\{\s*display:\s*flex;\s*align-items:\s*center;/);
    expect(ledger).not.toMatch(/justify-content:\s*(?:end|flex-end)\b/);
  });

  it('the utility set defines .justify-between and .justify-end, but /admin/courses never re-adopts the latter', () => {
    const joined = styles.join('\n');
    expect(joined).toContain('.justify-between {');
    // r167: the utility exists (TeacherLivePage's live consumer) — the
    // r166e flip risk is pinned at the MARKUP level below, where it
    // actually lives, not at the utility level.
    expect(joined).toContain('.justify-end {');
    const admin = stripComments(read('src/pages/admin/AdminPages.tsx'));
    expect(admin).not.toContain('justify-end');
  });
});
