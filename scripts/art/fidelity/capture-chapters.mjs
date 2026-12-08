#!/usr/bin/env node
/**
 * capture-chapters.mjs — the r397 whole-story fidelity run (no spot checks).
 *
 * For BOTH render paths (?tier=T2 = the WebGL/plate path, ?tier=T0 = the
 * reduced-motion / no-GPU single scroll path) this walks all twenty-four
 * chapters and proves, per chapter:
 *
 *   1 · the chapter actually painted (data-chapter matches the rail click);
 *   2 · it owns a unique art mode (24 distinct modes across the story — the
 *       duplication guard the wave-1 bug needed);
 *   3 · the frame is not blank (≥ 6 % of pixels differ from the modal colour,
 *       ≥ 6 colour clusters) — the V0 class of bug;
 *   4 · no overlapping columns: the chapter stamp and the act body must not
 *       intersect, and no control may be covered by the stamp;
 *   5 · zero page errors and zero console errors.
 *
 * Screenshots land in ~/ulara-evidence/r397/chapters/<tier>/ and the gallery at
 * ~/ulara-evidence/r397/gallery/index.html is rewritten from this run, so the
 * owner's progress view is generated from measurements, never from a claim.
 *
 * Usage: node scripts/art/fidelity/capture-chapters.mjs [baseURL]
 * Exit: 0 all green · 1 a chapter failed a check · 2 the harness itself broke.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const baseURL = process.argv[2] || process.env.R397_BASE_URL || 'http://127.0.0.1:4318';
const root = process.env.R397_EVIDENCE_DIR || join(process.env.HOME || homedir(), 'ulara-evidence', 'r397');
const CHAPTERS = 24;

const PATHS = [
  { tier: 'T2', label: 'WebGL / plate path', viewport: { width: 1440, height: 900 } },
  { tier: 'T0', label: 'reduced-motion / no-GPU single scroll', viewport: { width: 1440, height: 900 } },
  { tier: 'T0', label: 'reduced-motion / phone', viewport: { width: 390, height: 844 } },
];

const failures = [];
const rows = [];
/* act IV: one printed spread per chapter, keyed by its composition signature */
const spreadSignatures = new Map();

function countClusters(png) {
  const buckets = new Set();
  for (let y = 0; y < png.height; y += 10) {
    for (let x = 0; x < png.width; x += 10) {
      const o = (png.width * y + x) << 2;
      buckets.add(`${png.data[o] >> 4}:${png.data[o + 1] >> 4}:${png.data[o + 2] >> 4}`);
    }
  }
  return buckets.size;
}

function modalDiff(png) {
  const counts = new Map();
  for (let y = 0; y < png.height; y += 6) {
    for (let x = 0; x < png.width; x += 6) {
      const o = (png.width * y + x) << 2;
      const key = `${png.data[o] >> 3}:${png.data[o + 1] >> 3}:${png.data[o + 2] >> 3}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const modal = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const [mr, mg, mb] = modal.split(':').map((n) => Number(n) << 3);
  let differing = 0;
  let sampled = 0;
  for (let y = 0; y < png.height; y += 6) {
    for (let x = 0; x < png.width; x += 6) {
      const o = (png.width * y + x) << 2;
      const delta = Math.abs(png.data[o] - mr) + Math.abs(png.data[o + 1] - mg) + Math.abs(png.data[o + 2] - mb);
      if (delta > 24) differing += 1;
      sampled += 1;
    }
  }
  return differing / sampled;
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });

  const seenModes = new Map();

  for (const path of PATHS) {
    const dir = join(root, 'chapters', `${path.tier}-${path.viewport.width}`);
    await mkdir(dir, { recursive: true });

    const page = await browser.newPage({ viewport: path.viewport, reducedMotion: 'no-preference' });
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });

    await page.goto(`${baseURL}/?tier=${path.tier}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.exp-root', { timeout: 25000 });
    await page.waitForTimeout(2500);

    const tier = await page.locator('.exp-root').getAttribute('data-tier');
    if (tier !== path.tier) failures.push(`[${path.tier}/${path.viewport.width}] pinned tier not honoured (got ${tier})`);

    for (let chapter = 0; chapter < CHAPTERS; chapter += 1) {
      const dot = page.locator('.exp-rail-dot').nth(chapter);
      if ((await dot.count()) === 0) {
        failures.push(`[${path.tier}/${path.viewport.width}] chapter ${chapter}: no rail dot`);
        continue;
      }
      /* a DOM click: the rail can sit under the sticky band on a phone, and
         the harness is proving the chapter paints, not pointer reachability */
      await dot.evaluate((el) => el.click());
      try {
        await page.waitForFunction(
          (n) => document.querySelector('.exp-root')?.getAttribute('data-chapter') === String(n),
          chapter,
          { timeout: 5000 },
        );
      } catch {
        failures.push(`[${path.tier}/${path.viewport.width}] chapter ${chapter}: data-chapter never became ${chapter}`);
      }
      await page.waitForTimeout(650);

      const probe = await page.evaluate(() => {
        const q = (s) => document.querySelector(s);
        const box = (el) => (el ? el.getBoundingClientRect().toJSON() : null);
        const overlaps = (a, b) => Boolean(a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
        const stamp = q('.exp-chapter-beat');
        const act = q('.exp-act');
        const actChildren = act ? [...act.children].map(box).filter((b) => b && b.width > 60 && b.height > 24) : [];
        const plate = q('.exp-beat-plate');
        const controls = [...document.querySelectorAll('.exp-act button, .exp-act a')]
          .map((el) => box(el))
          .filter(Boolean);
        const stampBox = box(stamp);
        const coverControls = controlBoxesCovered(stampBox, controls);
        function controlBoxesCovered(s, boxes) {
          if (!s) return 0;
          return boxes.filter((c) => c.left < s.right && s.left < c.right && c.top < s.bottom && s.top < c.bottom).length;
        }
        const spread = q('.exp-spread');
        const spreadBox = box(spread);
        const spreadIndex = spread ? [...spread.querySelectorAll('.exp-spread-index .exp-plate')] : [];
        return {
          spread: spread
            ? {
                row: spread.getAttribute('data-spread'),
                variant: spread.getAttribute('data-variant'),
                tone: spread.getAttribute('data-tone'),
                mark: q('.exp-spread-mark')?.textContent?.trim() || null,
                folio: q('.exp-spread-folio')?.textContent?.trim() || null,
                title: q('.exp-spread-title')?.textContent?.trim() || null,
                lead:
                  spread.querySelector('.exp-spread-index .exp-plate.is-lead .exp-plate-num')?.textContent?.trim() ||
                  null,
                indexRows: spreadIndex.length,
                figure: Boolean(spread.querySelector('.exp-spread-lead .exp-plate-demo .exp-mini-matrix, .exp-spread-lead .exp-plate-demo .exp-mini-path, .exp-spread-lead .exp-plate-demo .exp-mini-flipped, .exp-spread-lead .exp-plate-demo .exp-mini-research')),
                box: spreadBox,
              }
            : null,
          mode: plate?.getAttribute('data-mode') || null,
          archetype: plate?.getAttribute('data-archetype') || null,
          plateBox: box(plate),
          stampBox,
          actBox: box(act),
          columnsOverlap: actChildren.some((b) => overlaps(stampBox, b)),
          coveredControls: coverControls,
          ghost: q('.exp-beat-plate-ghost')?.textContent || null,
        };
      });

      const shot = await page.screenshot();
      const file = join(dir, `${String(chapter).padStart(2, '0')}-${probe.mode || 'no-mode'}.png`);
      await writeFile(file, shot);
      const png = PNG.sync.read(shot);
      const differing = modalDiff(png);
      const clusters = countClusters(png);

      const tag = `[${path.tier}/${path.viewport.width}] ch${chapter} (${probe.mode})`;
      if (!probe.mode) failures.push(`${tag}: no art mode on the plate`);
      if (probe.plateBox && probe.plateBox.height < path.viewport.height * 0.55) {
        failures.push(`${tag}: plate covers only ${Math.round(probe.plateBox.height)}px of a ${path.viewport.height}px frame`);
      }
      if (differing < 0.06) failures.push(`${tag}: frame nearly blank (${(differing * 100).toFixed(1)} % differing)`);
      if (clusters < 6) failures.push(`${tag}: only ${clusters} colour clusters`);
      if (probe.columnsOverlap) failures.push(`${tag}: chapter stamp overlaps the act column`);
      if (chapter >= 16 && chapter <= 21) {
        const sp = probe.spread;
        if (!sp) failures.push(`${tag}: act IV printed no collection spread`);
        else {
          if (!sp.figure) failures.push(`${tag}: spread lead carries no plate figure`);
          if (sp.indexRows !== 4) failures.push(`${tag}: spread index lists ${sp.indexRows}/4 plates`);
          if (!sp.mark) failures.push(`${tag}: spread prints no monumental mark`);
          if (!sp.lead) failures.push(`${tag}: spread marks no lead plate`);
          if (!sp.box || sp.box.height < path.viewport.height * 0.32) {
            failures.push(`${tag}: spread is only ${Math.round(sp.box?.height ?? 0)}px tall`);
          }
          if (sp.box && probe.stampBox) {
            const overlapX = sp.box.left < probe.stampBox.right && probe.stampBox.left < sp.box.right;
            const overlapY = sp.box.top < probe.stampBox.bottom && probe.stampBox.top < sp.box.bottom;
            if (overlapX && overlapY) failures.push(`${tag}: spread runs under the chapter stamp`);
          }
          const signature = `${sp.row}|${sp.variant}|${sp.mark}|${sp.title}|${sp.folio}|${sp.lead}`;
          /* one registry for the T2 desktop pass: the T0 pass prints the same
             six spreads at a different size, which is not a duplicate */
          if (path.tier === 'T2' && path.viewport.width === 1440) {
            const prior = spreadSignatures.get(signature);
            if (prior !== undefined) failures.push(`${tag}: spread composition already printed by chapter ${prior}`);
            else spreadSignatures.set(signature, chapter);
          }
        }
      }
      if (probe.coveredControls > 0) failures.push(`${tag}: chapter stamp covers ${probe.coveredControls} control(s)`);
      /* uniqueness is per render path: T0 and T2 draw the same twenty-four
         beats two different ways, so the key includes the tier */
      if (path.viewport.width === 1440 && probe.mode) {
        const key = `${path.tier}:${probe.mode}`;
        const prior = seenModes.get(key);
        if (prior !== undefined) failures.push(`${tag}: mode "${probe.mode}" already used by chapter ${prior}`);
        else seenModes.set(key, chapter);
      }

      rows.push({
        tier: path.tier,
        width: path.viewport.width,
        chapter,
        mode: probe.mode,
        archetype: probe.archetype,
        ghost: probe.ghost,
        differing,
        clusters,
        file: file.replace(root, '..'),
      });
    }

    if (pageErrors.length) failures.push(`[${path.tier}/${path.viewport.width}] page errors: ${pageErrors.join(' | ')}`);
    if (consoleErrors.length) failures.push(`[${path.tier}/${path.viewport.width}] console errors: ${consoleErrors.slice(0, 3).join(' | ')}`);
    await page.close();
  }

  await browser.close();

  const t2 = rows.filter((r) => r.tier === 'T2' && r.width === 1440);
  if (spreadSignatures.size !== 6) {
    failures.push(`act IV printed ${spreadSignatures.size} distinct spreads, expected 6`);
  }
  const distinct = new Set(t2.map((r) => r.mode)).size;
  if (distinct !== CHAPTERS) failures.push(`only ${distinct}/${CHAPTERS} distinct art modes on the T2 path`);

  const gallery = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>r397 — 24 فصلًا في المسارين</title>
<style>
body{background:#F3F1E9;color:#121212;font-family:system-ui,sans-serif;margin:0;padding:2rem}
h1{font-size:1.6rem;margin:0 0 .25rem}
p.meta{color:#5b5b5b;margin:0 0 1.5rem}
section{margin-block-end:2.5rem}
h2{font-size:1.1rem;border-block-end:2px solid #C82924;padding-block-end:.35rem}
ul{list-style:none;padding:0;margin:0;display:grid;gap:.75rem;grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
li{background:#fff;border:1px solid #ddd;padding:.4rem}
img{width:100%;display:block;border:1px solid #121212}
code{font-size:.72rem;color:#C82924}
span.stats{display:block;font-size:.68rem;color:#666}
</style></head><body>
<h1>r397 — الفصول الأربعة والعشرون في المسارين</h1>
<p class="meta">${new Date().toISOString()} · تم إنشاء هذه الصفحة من قياس الهارنس مباشرة</p>
${['T2', 'T0'].map((tier) => `<section><h2>${tier} — ${tier === 'T2' ? 'مسار WebGL / اللوحة' : 'مسار تقليل الحركة / التمرير الواحد'}</h2><ul>
${rows.filter((r) => r.tier === tier && r.width === 1440).map((r) => `<li>
<code>${String(r.chapter).padStart(2, '0')} · ${r.mode}</code>
<img src="${r.file.replace('../', '')}" alt="الفصل ${r.chapter + 1}">
<span class="stats">${r.archetype} · ${(r.differing * 100).toFixed(1)}% · ${r.clusters} clusters</span>
</li>`).join('\n')}
</ul></section>`).join('\n')}
</body></html>`;
  await mkdir(join(root, 'gallery'), { recursive: true });
  await writeFile(join(root, 'gallery', 'index.html'), gallery);

  console.log(`\nchapters captured: ${rows.length} (24 × ${PATHS.length} runs)`);
  console.log(`distinct T2 modes: ${distinct}/24`);
  if (failures.length) {
    console.log(`\nFAIL — ${failures.length} finding(s):`);
    for (const f of failures) console.log(`  · ${f}`);
    process.exit(1);
  }
  console.log('\nPASS — all 24 chapters, both paths, no overlap, no blank frames, no errors.');
  process.exit(0);
}

main().catch((err) => {
  console.error('HARNESS ERROR', err);
  process.exit(2);
});
