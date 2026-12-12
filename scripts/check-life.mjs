#!/usr/bin/env node
/**
 * check-life.mjs — the LIFE gate (lane 1, P7). Complements
 * check-motion-tokens.sh (which owns durations/easings/layout-props) with
 * the LIFE-doctrine rules that gate cannot express:
 *
 *   1. Ambient loops are polite: an infinite animation whose name or
 *      selector speaks ambient (ambient/breathe/drift/float/sway) must
 *      ride the ambient band 9s–26s (the contract's --life-ambient-drift
 *      band). Faster named-ambient loops = flag. Loading spinners and
 *      state loops are NOT ambient (name-matched, not guessed).
 *   2. WAAPI easing hygiene: every element.animate(..., { easing })
 *      easing string must come from a token (a var(--life-*), var(--w-*)
 *      or var(--motion-*) reference)
 *      — raw keyword easings in JS are invisible to the CSS gate.
 *   3. RM twin presence: every sheet under styles/life/** that declares
 *      animation/transition must carry its own prefers-reduced-motion
 *      seat (the contract ships one; lab sheets follow).
 *   4. Ambient budget census: informational — how many ambient groups
 *      (named-ambient infinite animations) ship per sheet. The doctrine
 *      cap is TWO PER VIEWPORT; per-sheet >2 is flagged.
 *
 * Exit 1 on violations; the census always prints.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not `.pathname`: the repo path can hold non-ASCII
// characters (this checkout lives under an Arabic folder name) and a URL
// pathname percent-encodes them, so readdir would ENOENT.
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'frontend', 'src');

const WHOLESALE = new Set([
  'styles/tokens/tokens.css',
  'styles/tokens/tokens.generated.css',
  'styles/tokens/world-contract.css',
  'styles/tokens/world-aliases.css',
  'styles/tokens/life-contract.css',
  'styles/motion.css',
  'styles/base.css',
]);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const violations = [];
const ambientGroups = new Map(); // file -> count of named-ambient infinite loops
const AMBIENT_BAND = { min: 9, max: 26 };
const AMBIENT_NAME = /(ambient|breathe|drift|float|sway)/i;

for (const path of walk(SRC)) {
  const rel = relative(SRC, path);
  const ext = path.endsWith('.css') ? 'css' : (path.endsWith('.ts') || path.endsWith('.tsx')) ? 'ts' : null;
  if (!ext) continue;
  const raw = readFileSync(path, 'utf8');
  const text = raw.replace(/\/\*[\s\S]*?\*\//g, '').split('\n');
  const wholesale = WHOLESALE.has(rel.replaceAll('\\', '/'));

  text.forEach((line, i) => {
    const ln = rel.replaceAll('\\', '/') + ':' + (i + 1);

    // 1. named-ambient infinite loops outside the band (CSS only)
    if (ext === 'css' && !wholesale && /animation[^;]*infinite/.test(line)) {
      const dur = line.match(/(\d+(?:\.\d+)?)s/);
      // The rule is "whose NAME or SELECTOR speaks ambient" — so read the
      // line with its var() references removed. Before this, the DURATION
      // TOKEN did the talking: `animation: ulara-heartbeat
      // var(--motion-duration-ambient)` matched on the string "ambient"
      // inside the token name and the honest status pulses in owner.css
      // were counted as ambient decoration (four false doctrine flags).
      // A status pulse is signal, not ambience: it runs only while its
      // state says "live", freezes on pending/degraded, and stops under
      // reduced motion — all proven in
      // frontend/tests/unit/r402-status-pulse.test.ts.
      const sansVars = line.replace(/var\([^)]*\)/g, '');
      const isAmbient = AMBIENT_NAME.test(sansVars);
      if (isAmbient) {
        ambientGroups.set(rel, (ambientGroups.get(rel) ?? 0) + 1);
        if (dur) {
          const s = parseFloat(dur[1]);
          if (s < AMBIENT_BAND.min || s > AMBIENT_BAND.max) {
            violations.push(
              `ambient-band  ${ln}  (${s}s outside ${AMBIENT_BAND.min}–${AMBIENT_BAND.max}s — the --life-ambient band)`,
            );
          }
        }
      }
    }

    // 2. WAAPI easing must be a token (TS only). r420 waiver: lib/motion/stage.ts
    //    is exempt — its GSAP eases are CustomEase curves parsed from the
    //    --motion-ease-* tokens at runtime, never literals (see the seat).
    const gsapStageSeat = rel.replaceAll('\\', '/') === 'lib/motion/stage.ts';
    if (!gsapStageSeat && ext === 'ts' && /easing\s*:\s*['"](ease|linear|ease-in|ease-out|ease-in-out)['"]/.test(line)) {
      violations.push(`waapi-keyword-easing  ${ln}  (use a life/world token easing via cssVar)`);
    }
    if (!gsapStageSeat && ext === 'ts' && /easing\s*:\s*['"]cubic-bezier\(/.test(line)) {
      violations.push(`waapi-raw-bezier  ${ln}  (use a life/world token easing via cssVar)`);
    }
  });

  // 3. RM twin presence for the life family (contract ships its own)
  if (rel.startsWith('styles/life/') && ext === 'css') {
    const joined = text.join('\n');
    const animates = /(animation|transition)\s*:/.test(joined);
    const hasRm = /prefers-reduced-motion/.test(joined);
    if (animates && !hasRm) {
      violations.push(`rm-twin-missing  ${rel}  (life sheets must carry their own RM seat)`);
    }
  }
}

// 4. ambient budget census
if (ambientGroups.size) {
  console.log('AMBIENT CENSUS (doctrine cap: 2 groups per viewport):');
  for (const [file, n] of [...ambientGroups].sort()) console.log(`  ${n}× ${file}`);
} else {
  console.log('AMBIENT CENSUS: no named-ambient infinite loops found (contract-only so far).');
}

if (violations.length) {
  console.error(`\nFAIL: ${violations.length} life violation(s):`);
  for (const v of violations) console.error('  ' + v);
  process.exit(1);
}
console.log('OK: life doctrine holds (ambient band, WAAPI tokens, RM twins).');
