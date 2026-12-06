/**
 * r397 A-3 evidence (ember-A) — measured, never copied.
 *
 * All runs ride the deterministic harness (?seed=&t=) — frozen scene time
 * also holds data-tier=T2 (the frame monitor never accumulates samples),
 * so the real WebGL2 dye engine is the one under measurement.
 *
 * 1. HOLD-TO-ADVANCE: the ring tightens per the DOM contract (r = 40 − 8p
 *    at the sampled progress), the settle beat and the advance both fire
 *    EXACTLY ONCE (no double-fire on release), an early release SPRINGS
 *    back to idle without advancing. The ring is rAF-driven real-time
 *    physics — scene freeze does not touch it.
 * 2. INK ATTACK: a pass-through wrapper on the live WebGL2 context's
 *    uniform1f captures the ACTUAL radius/strength stream the engine
 *    receives (per splat: radius, strength, aspect triplets). A SLOW nib
 *    (small per-event steps — the speed proxy is distance-per-event) must
 *    ease INTO wide wet ink through the damped spring; a FAST nib must
 *    stay thin; the lift must lay exactly one fixed bleed bloom.
 *    Plus the scribe-assistant nib (is-pressing) and keyboard parity.
 * 3. FROZEN-TIME CHAINS over t ∈ {1.2, 2.4, 3.6}: frame counter stalls;
 *    an identical scripted stroke + keyboard sequence yields an identical
 *    drawn-path hash + seal state across two loads at each t.
 *
 * Gate note: Enter/Escape/wheel at the WelcomeGate are wired to onSkip =
 * EXIT the experience; the enter flow is one click on «لا» (chooseAudio
 * itself advances act 0→1).
 *
 * Run against the BUILT app: npm --prefix frontend run build &&
 *   npx --prefix frontend vite preview --port 5398 --strictPort
 */
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = '/home/rh2011/ulara-evidence/r397/A';
mkdirSync(OUT, { recursive: true });
const BASE = process.env.A3_BASE_URL ?? 'http://127.0.0.1:5398';
const sha16 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'ar' });
const report = { measuredAt: new Date().toISOString(), base: BASE, harness: '?seed=&t= frozen (tier-stable T2)' };

async function passGate() {
  const root = page.locator('.exp-root');
  await root.waitFor({ timeout: 15000 });
  /* ONE click on the audio choice («لا» — no audio engine = deterministic).
     chooseAudio itself advances act 0→1 and unmounts the gate. */
  const ghost = page.locator('.exp-audio-gate .exp-btn-ghost');
  await ghost.waitFor({ timeout: 15000 }); // the boot loader must finish first
  await ghost.click();
  await page.waitForTimeout(250);
  return root;
}

/* pass-through instrumentation on the REAL WebGL2 context: every splat is
   uniform1f(radius), uniform1f(strength), uniform1f(aspect) in order —
   values are forwarded untouched; this only records them */
const HOOK = () => {
  const canvas = document.querySelector('.exp-canvas');
  const gl = canvas && canvas.getContext('webgl2');
  if (!gl || window.__gl1f) return false;
  window.__gl1f = [];
  const orig = gl.uniform1f.bind(gl);
  gl.uniform1f = (loc, v) => { window.__gl1f.push(v); return orig(loc, v); };
  return true;
};
async function splatTriplets() {
  return page.evaluate(() => {
    const f = window.__gl1f ?? [];
    const triplets = [];
    for (let i = 0; i + 2 < f.length; i += 3) triplets.push({ radius: f[i], strength: f[i + 1], aspect: f[i + 2] });
    window.__gl1f = [];
    return triplets;
  });
}

/* ── 1: HOLD-TO-ADVANCE at frozen t (real-time ring physics) ─────── */
await page.goto(`${BASE}/?seed=397&t=1.2`);
const root = await passGate();
const actAfterGate = await root.getAttribute('data-act'); // chooseAudio advances 0→1
const tierHold = await root.getAttribute('data-tier');

// 1a. the ring tightens per contract: r = 40 − 8p at sampled progress.
// The first completed hold at act 1 is the brief's SETTLE beat (act stays,
// chapter 4, announcement); the second advances 1→2 exactly once.
const stage = page.locator('#exp-stage');
const box = await stage.boundingBox();
const x = box.x + box.width / 2, y = box.y + box.height * 0.4;
async function holdFor(ms) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (ms > 0) await page.waitForTimeout(ms);
}
await holdFor(0);
const ringSamples = [];
for (let i = 0; i < 3; i += 1) {
  await page.waitForTimeout(90);
  const p = Number(await page.locator('.exp-advance-ring').getAttribute('data-hold-progress'));
  const r = Number(await page.locator('.exp-advance-ring circle').nth(1).getAttribute('r'));
  ringSamples.push({ p, r, contract: Math.abs(r - (40 - 8 * p)) < 0.01 });
}
const ringStateMid = await page.locator('.exp-advance-ring').getAttribute('data-hold-state');
await page.screenshot({ path: `${OUT}/a3-hold-ring-mid.png` });
// complete the hold (≥ 450 ms) — the settle beat fires during the hold, once
await page.waitForTimeout(320);
const settleAnnouncement = (await page.locator('.exp-root .sr-only[aria-live="polite"]').textContent())?.trim();
await page.mouse.up();
await page.waitForTimeout(500);
const actAfterSettle = await root.getAttribute('data-act');

// 1b. the second hold advances 1→2 EXACTLY ONCE (no double-fire on release)
await holdFor(520);
const actDuringHold = await root.getAttribute('data-act');
await page.mouse.up();
await page.waitForTimeout(500);
const actAfterHold = await root.getAttribute('data-act');

// 1c. early release springs back — never advances
const actBeforeEarly = await root.getAttribute('data-act');
await holdFor(180);
await page.mouse.up();
const springState = await page.locator('.exp-advance-ring').getAttribute('data-hold-state');
await page.screenshot({ path: `${OUT}/a3-hold-ring-spring.png` });
await page.waitForTimeout(700);
const actAfterEarly = await root.getAttribute('data-act');
const settledP = await page.locator('.exp-advance-ring').getAttribute('data-hold-progress');
const settledState = await page.locator('.exp-advance-ring').getAttribute('data-hold-state');

report.holdAdvance = {
  harness: '?seed=397&t=1.2', tierHold, actAfterGate,
  ringSamples, ringStateMid, ringContractAll: ringSamples.every((s) => s.contract),
  settleAnnouncement, actAfterSettle,
  settleHeldAct: Number(actAfterGate) === Number(actAfterSettle),
  actDuringHold, actAfterHold,
  holdAdvancedExactlyOnce: Number(actAfterSettle) + 1 === Number(actDuringHold) && actDuringHold === actAfterHold,
  springState, settledP, settledState, actBeforeEarly, actAfterEarly,
  earlyReleaseDidNotAdvance: actBeforeEarly === actAfterEarly,
};

/* ── 2: INK ATTACK + scribe assistant + keyboard parity ──────────── */
await page.locator('.exp-gold-rail .exp-rail-dot').nth(7).click();
await page.waitForTimeout(300);
const tierInk = await root.getAttribute('data-tier');
const hooked = await page.evaluate(HOOK);
const map = page.locator('.exp-map-svg');
const mbInfo = await map.boundingBox();

async function stroke(yFrac, moves, stepW, delayMs) {
  const b = await map.boundingBox(); // live box — element shots can scroll
  await page.mouse.move(b.x + b.width * 0.15, b.y + b.height * yFrac);
  await page.mouse.down();
  for (let i = 1; i <= moves; i += 1) {
    await page.mouse.move(b.x + b.width * (0.15 + i * stepW), b.y + b.height * (yFrac + Math.sin(i / 12) * 0.01), { steps: 1 });
    await page.waitForTimeout(delayMs);
  }
  await page.mouse.up();
}
// slow nib: 76 × 0.006w steps ≈ 6px → speed ≈ 0.07 → wetness target ≈ 0.93
await splatTriplets(); // drop anything stale
await stroke(0.22, 76, 0.006, 5);
const slowSplat = await splatTriplets();
// fast nib: 4 × 0.114w steps ≈ 80px → speed = 1 → wetness target = 0
await stroke(0.78, 4, 0.114, 2);
const fastSplat = await splatTriplets();
await page.screenshot({ path: `${OUT}/a3-act3-ink-draw.png` });

function summarise(triplets) {
  const moves = triplets.slice(0, -1); // the last splat is the fixed lift bleed
  const bleed = triplets[triplets.length - 1] ?? null;
  const radii = moves.map((t) => t.radius);
  return {
    splats: triplets.length,
    moveSplats: moves.length,
    firstRadius: radii[0] ?? null,
    lastRadius: radii[radii.length - 1] ?? null,
    minRadius: radii.length ? Math.min(...radii) : null,
    maxRadius: radii.length ? Math.max(...radii) : null,
    meanRadius: radii.length ? Number((radii.reduce((a, b) => a + b, 0) / radii.length).toFixed(4)) : null,
    meanStrength: moves.length ? Number((moves.reduce((a, b) => a + b.strength, 0) / moves.length).toFixed(4)) : null,
    liftBleed: bleed,
  };
}
const slowSum = summarise(slowSplat);
const fastSum = summarise(fastSplat);

// scribe assistant: the nib follows the pointer and presses into the paper
await page.mouse.move(mbInfo.x + mbInfo.width * 0.5, mbInfo.y + mbInfo.height * 0.5);
await page.waitForTimeout(120);
const scribeVisible = await page.evaluate(() => !!document.querySelector('.exp-scribe-cursor'));
await page.mouse.down();
await page.waitForTimeout(80);
const scribePressed = await page.evaluate(() => document.querySelector('.exp-scribe-cursor')?.classList.contains('is-pressing') ?? false);
await page.mouse.up();

// keyboard parity: Enter LAYS ink + seals, Backspace LIFTS both
const sealsAfterDraw = await page.locator('.exp-station.is-sealed').count();
await page.keyboard.press('ArrowLeft');
await page.keyboard.press('Enter');
await page.waitForTimeout(120);
const sealsAfterEnter = await page.locator('.exp-station.is-sealed').count();
const live1 = (await page.locator('.exp-root .sr-only[aria-live="polite"]').textContent())?.trim();
await page.keyboard.press('Backspace');
await page.waitForTimeout(120);
const sealsAfterBackspace = await page.locator('.exp-station.is-sealed').count();
const live2 = (await page.locator('.exp-root .sr-only[aria-live="polite"]').textContent())?.trim();
await page.screenshot({ path: `${OUT}/a3-act3-keyboard.png` });

report.inkAttack = {
  harness: '?seed=397&t=1.2', tierInk, hooked, mapBox: mbInfo,
  slowSplat: slowSum, fastSplat: fastSum,
  slowWiderThanFast: (slowSum.meanRadius ?? 0) > (fastSum.meanRadius ?? 0),
  slowOverFastRadius: fastSum.meanRadius ? Number((slowSum.meanRadius / fastSum.meanRadius).toFixed(2)) : null,
  slowAttackEasesIn: slowSum.firstRadius !== null && slowSum.firstRadius < slowSum.meanRadius,
  bleedIsFixed: JSON.stringify(slowSum.liftBleed) === JSON.stringify(fastSum.liftBleed),
  scribeVisible, scribePressed,
  sealsAfterDraw, sealsAfterEnter, sealsAfterBackspace,
  enterSealDelta: sealsAfterEnter - sealsAfterDraw,
  backspaceLiftDelta: sealsAfterBackspace - sealsAfterEnter,
  live1, live2,
  enterAnnounced: Boolean(live1 && live1.includes('خُتمت')),
  backspaceAnnounced: Boolean(live2 && live2.includes('رُفع')),
};

/* ── 3: FROZEN-TIME CHAINS (?seed=&t=) ───────────────────────────── */
async function frozenRun(t, tag) {
  await page.goto(`${BASE}/?seed=397&t=${t}`);
  await passGate();
  await page.waitForTimeout(250);
  const f0 = await root.getAttribute('data-scene-frames');
  await page.waitForTimeout(600);
  const f1 = await root.getAttribute('data-scene-frames');
  await page.locator('.exp-gold-rail .exp-rail-dot').nth(7).click();
  await page.waitForTimeout(150);
  const b = await page.locator('.exp-map-svg').boundingBox();
  // deterministic script: Enter seals station 0 (disables the 4s idle demo),
  // then a fixed stroke, then ArrowLeft+Enter (seal) + Backspace (lift)
  await page.keyboard.press('Enter');
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.3);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) {
    await page.mouse.move(b.x + b.width * (0.2 + i * 0.05), b.y + b.height * (0.3 + Math.sin(i / 2.5) * 0.02), { steps: 1 });
    await page.waitForTimeout(15);
  }
  await page.mouse.up();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(120);
  const drawnD = String(await page.locator('.exp-map-svg path').nth(1).getAttribute('d'));
  const seals = await page.locator('.exp-station.is-sealed').count();
  await page.screenshot({ path: `${OUT}/a3-freeze-${tag}.png` });
  return {
    framesStalled: f0 === f1, f0, f1,
    drawnPathHash: sha16(drawnD),
    drawnPathChars: drawnD.length,
    seals,
  };
}

report.frozenChains = [];
for (const t of [1.2, 2.4, 3.6]) {
  const load0 = await frozenRun(t, `t${t}-load0`);
  const load1 = await frozenRun(t, `t${t}-load1`);
  report.frozenChains.push({
    t, load0, load1,
    pathIdenticalAcrossLoads: load0.drawnPathHash === load1.drawnPathHash,
    sealsIdenticalAcrossLoads: load0.seals === load1.seals,
  });
}
report.frozenChainsSummary = {
  allFramesStalled: report.frozenChains.every((c) => c.load0.framesStalled && c.load1.framesStalled),
  allLoadsIdentical: report.frozenChains.every((c) => c.pathIdenticalAcrossLoads && c.sealsIdenticalAcrossLoads),
  distinctPathHashesAcrossT: new Set(report.frozenChains.map((c) => c.load0.drawnPathHash)).size,
  note: 'the draw state is a pure function of the input stream: same script → same hash at every frozen t (distinctPathHashesAcrossT = 1 = time-independent)',
};

writeFileSync(`${OUT}/a3-evidence.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 1));
await browser.close();
