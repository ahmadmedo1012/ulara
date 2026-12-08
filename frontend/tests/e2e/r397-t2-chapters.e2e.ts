/**
 * Per-chapter T2 proof: all twenty-four chapters render through the live WebGL2
 * path — a REAL WebGL2 context, never a 2d fallback — and the deterministic
 * `?seed=&t=` harness freeze is provable.
 *
 * Harness (r397 A-1, see playwright.config.ts `SOFTWARE_GL_ARGS`): the `e2e`
 * project launches Chromium through ANGLE/SwiftShader (software GL), so this
 * spec runs identically on a GPU workstation and on a GPU-less CI runner.
 * The spec asserts a software renderer explicitly — that is the documented,
 * reproducible path; it is a harness change, not a weakened assertion.
 *
 * Determinism contract: the spec uses the app's own deterministic time
 * (`?t=1.2`), which holds a stable frame instead of letting the frame-pacing
 * monitor adapt; each chapter then paints its own frame, and that paint is
 * observable as `data-chapter-painted`. Freezing is proven two ways: the
 * frame counter stalls while `t` is frozen, and two independent loads with
 * the same seed + time paint byte-identical engine frames. The capture is
 * clipped below the experience's DOM chrome (the header buttons): Chromium
 * text raster of the chrome is not byte-stable across loads (measured: the
 * only cross-load deltas, 0.063 % of bytes, sat inside the header strip),
 * while the engine's frozen frame below it is byte-identical.
 *
 * Performance budgets are CPU-side proxies only (draw calls, texture bytes,
 * JS ms per frame, dye-grid pixels — engine/perf.ts): SwiftShader frame
 * TIMES measure software rasterisation and are NOT representative of visitor
 * hardware; real-GPU numbers remain "not measured" until the owner supplies
 * a GPU runner.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  checkInkPerfBudgets,
  INK_PERF_BUDGETS,
  type InkPerfSnapshot,
} from '../../src/components/landing/experience/engine/perf';

/** evidence (screenshots) live outside git — never in the repo */
const EVIDENCE_DIR = join(process.env.HOME ?? homedir(), 'ulara-evidence', 'r397', 'A');

function evidencePath(file: string): string {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  return join(EVIDENCE_DIR, file);
}

async function captureCanvas(page: Page, file: string): Promise<string> {
  /* the engine frame below the DOM chrome — see the header note on why the
     chrome strip itself is excluded from the byte-equality proof */
  const shot = await page.screenshot({ clip: { x: 0, y: 110, width: 1440, height: 790 } });
  writeFileSync(evidencePath(file), shot);
  return createHash('sha256').update(shot).digest('hex');
}

async function glRendererString(page: Page): Promise<string> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.exp-canvas');
    const gl = canvas?.getContext('webgl2');
    if (!gl) return 'no-webgl2';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const unmasked = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
    return String(unmasked ?? gl.getParameter(gl.RENDERER));
  });
}

test('all twenty-four chapters render through the live T2 WebGL2 path', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?seed=397&t=1.2');

  const root = page.locator('.exp-root');
  await expect(root).toBeVisible({ timeout: 10000 });
  await expect(root).toHaveAttribute('data-tier', 'T2', { timeout: 10000 });

  const dots = page.locator('.exp-gold-rail .exp-rail-dot');
  await expect(dots).toHaveCount(24);

  for (let i = 0; i < 24; i += 1) {
    await dots.nth(i).click();
    await expect(root).toHaveAttribute('data-chapter', String(i));

    /* the T2 program painted THIS chapter's beat, not the previous one */
    await expect(root).toHaveAttribute('data-chapter-painted', String(i));

    const scene = await root.getAttribute('data-scene');
    expect(scene === 'engraved' || scene === 'dye').toBe(true);

    await expect(page.locator('.exp-canvas')).toHaveCount(1);
    const gl = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.exp-canvas');
      const context = canvas?.getContext('webgl2');
      return canvas && context
        ? {
            ok: true,
            width: canvas.width,
            height: canvas.height,
            /* a REAL WebGL2 context — not a 2d fallback, not a lost context */
            real: context instanceof WebGL2RenderingContext && !context.isContextLost(),
            drawingBuffer: context.drawingBufferWidth > 0 && context.drawingBufferHeight > 0,
            noFallback: canvas.getContext('2d') === null,
          }
        : { ok: false, width: 0, height: 0, real: false, drawingBuffer: false, noFallback: false };
    });
    expect(gl.ok).toBe(true);
    expect(gl.real).toBe(true);
    expect(gl.drawingBuffer).toBe(true);
    expect(gl.noFallback).toBe(true);
    expect(gl.width).toBeGreaterThan(0);
    expect(gl.height).toBeGreaterThan(0);
    expect(Number((await root.getAttribute('data-scene-frames')) ?? 0)).toBeGreaterThan(0);
  }

  /* no silent degradation: the whole ride stayed on T2 */
  await expect(root).toHaveAttribute('data-tier', 'T2');
});

test('the ?seed=&t= freeze is deterministic and provable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  /* Font-cache warm-up (lead 2026-12-07, LEDGER): the display faces ride
   * font-display: optional, so the FIRST load of a context may legally
   * paint the metric fallback and the second (warm) load the real face —
   * a 10409-px stamp/ghost-word difference that is the BROWSER's font
   * cache state, not the engine's determinism. One unhashed warm load
   * makes the two hashed loads symmetric; the determinism assertion
   * below (two loads byte-equal) is untouched. Measured: cold 10409 px
   * differ between the two loads; warm 0 px differ (probes saved in
   * ~/ulara-evidence/r397/A/t2-freeze-load*.png). */
  await page.goto('/?seed=397&t=1.2');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  const hashes: string[] = [];
  for (let load = 0; load < 2; load += 1) {
    await page.goto('/?seed=397&t=1.2');
    const root = page.locator('.exp-root');
    await expect(root).toBeVisible({ timeout: 10000 });
    await expect(root).toHaveAttribute('data-tier', 'T2', { timeout: 10000 });

    /* freeze proof 1 — the frame counter stalls while `t` is frozen */
    const frames = Number(await root.getAttribute('data-scene-frames'));
    await page.waitForTimeout(600);
    expect(Number(await root.getAttribute('data-scene-frames'))).toBe(frames);

    /* the deterministic repaint must include the attached plates */
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(300);
    await page.locator('.exp-gold-rail .exp-rail-dot').nth(5).click();
    await expect(root).toHaveAttribute('data-chapter-painted', '5');

    /* freeze proof 2 — same seed + same frozen t = byte-identical frame */
    hashes.push(await captureCanvas(page, `t2-freeze-load${load}-chapter5.png`));
  }
  expect(hashes[1]).toBe(hashes[0]);

  /* the freeze is per-chapter — different beats paint different frames */
  const root = page.locator('.exp-root');
  await page.locator('.exp-gold-rail .exp-rail-dot').nth(10).click();
  await expect(root).toHaveAttribute('data-chapter-painted', '10');
  const chapterTen = await captureCanvas(page, 't2-freeze-chapter10.png');
  expect(chapterTen).not.toBe(hashes[0]);
});

test('T2 CPU-side proxy budgets hold (SwiftShader — frame times not representative)', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?seed=397&t=1.2');

  const root = page.locator('.exp-root');
  await expect(root).toBeVisible({ timeout: 10000 });
  await expect(root).toHaveAttribute('data-tier', 'T2', { timeout: 10000 });

  /* the documented software path is the one under test — prove it */
  const renderer = await glRendererString(page);
  testInfo.annotations.push({ type: 'gl-renderer', description: renderer });
  expect(renderer.toLowerCase()).toMatch(/swiftshader|llvmpipe|software|mesa/);

  /* exercise both T2 engines so each is measured against the budgets:
     acts 0–2 paint the engraved InkScene, act 3+ the ink-dye engine */
  const dots = page.locator('.exp-gold-rail .exp-rail-dot');
  const checkNow = async (label: string) => {
    const measured = await page.evaluate(
      () => (window.__ularaInkPerf ? window.__ularaInkPerf.snapshot() : null),
    );
    expect(measured).not.toBeNull();
    const stats = measured as InkPerfSnapshot;
    /* the measured numbers travel with the run log and the report */
    console.log(`[r397 A-1] T2 CPU proxies (${label}):`, JSON.stringify(stats));
    testInfo.annotations.push({ type: `perf-measured:${label}`, description: JSON.stringify(stats) });
    expect(stats.renderer).toBe('webgl2');
    expect(stats.frames).toBeGreaterThan(0);
    /* CPU-side proxies only — see the spec header for what is NOT claimed */
    expect(checkInkPerfBudgets(stats)).toEqual([]);
  };

  for (const i of [0, 4]) {
    await dots.nth(i).click();
    await expect(root).toHaveAttribute('data-chapter-painted', String(i));
  }
  const engraved = await page.evaluate(() => window.__ularaInkPerf?.snapshot().scene ?? null);
  expect(engraved).toBe('engraved');
  await checkNow('engraved');

  for (const i of [12, 16, 17]) {
    await dots.nth(i).click();
    await expect(root).toHaveAttribute('data-chapter-painted', String(i));
  }
  const dye = await page.evaluate(() => window.__ularaInkPerf?.snapshot().scene ?? null);
  expect(dye).toBe('dye');
  await checkNow('dye');

  testInfo.annotations.push({ type: 'perf-budgets', description: JSON.stringify(INK_PERF_BUDGETS) });
});
