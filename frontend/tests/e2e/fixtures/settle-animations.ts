/**
 * settle-animations — the axe-contrast precondition, shared.
 *
 * axe reads computed colors; an entry reveal mid-fade (opacity 0→1 with
 * staggered delays) composites the ink toward the ground and reads as a
 * contrast miss that no user ever sees (r438 CI reds: owner/content,
 * owner/education, owner/institutions at 768 light, and the AI page —
 * measured fg #ede8e3→#79758a racing to the final ink as the reveal ran).
 *
 * The settle waits for every FINITE animation/transition whose target
 * carries text to reach its finished state — re-polling so animations
 * that START during the wait are awaited too. Ambient-band loops
 * (iterations: Infinity — the LIFE doctrine's 9–26s decorations) and
 * aria-hidden/icon seats are excluded: they never carry scored text.
 * «Nothing is animating» is also true before the page has rendered, and for
 * the frames between a section mounting and its observer starting the
 * reveal. Both count as unsettled: no heading yet, or a text-carrying
 * [data-reveal] seat on screen that has not been revealed. Without that the
 * wait returned early and axe scored the reveal mid-fade (owner/feedback,
 * dark 360/320: muted ink at 56% read 3.65:1).
 *
 * A timeout resolve keeps the audit honest (axe still runs; a real miss
 * still fails) — the wait only removes the mid-flight race.
 */
import type { Page } from '@playwright/test';

export async function settleAnimations(page: Page, timeoutMs = 12000): Promise<void> {
  await page.evaluate(async (limit) => {
    const hasScoredText = (root: Element): boolean => {
      if (root.closest('[aria-hidden="true"], [data-axe-ignored]')) return false;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        if ((node.textContent ?? '').trim()) return true;
        node = walker.nextNode();
      }
      return false;
    };
    const pending = (): Animation[] =>
      [...document.getAnimations()].filter((a) => {
        const t = a.effect?.getComputedTiming();
        if (!t || t.iterations === Infinity) return false; // ambient band
        if (a.playState === 'finished' || a.playState === 'idle') return false;
        const target = a.effect instanceof KeyframeEffect ? a.effect.target : null;
        if (!(target instanceof Element)) return false;
        if (target.closest('[aria-hidden="true"]')) return false;
        return hasScoredText(target);
      });

    const unrendered = (): boolean =>
      !document.querySelector('h1') ||
      [...document.querySelectorAll('[data-reveal][data-revealed="false"]')].some((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.top < window.innerHeight * 0.9 && box.bottom > 0 && hasScoredText(el);
      });

    const t0 = performance.now();
    for (;;) {
      const list = pending();
      if (list.length === 0 && !(unrendered() && performance.now() - t0 <= limit)) {
        // double-rAF stable gate: an animation whose trigger (reveal IO,
        // font-swap class flip) fires one tick later must not escape the
        // settle — return only after two frames still report zero pending.
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        if (pending().length === 0 && (!unrendered() || performance.now() - t0 > limit)) return;
        if (performance.now() - t0 > limit) return;
        continue;
      }
      if (performance.now() - t0 > limit) return; // honest timeout — axe judges what it sees
      await Promise.race([
        // With nothing to await yet, this arm would resolve at once and spin.
        list.length ? Promise.all(list.map((a) => a.finished.catch(() => undefined))) : new Promise(() => undefined),
        new Promise((r) => setTimeout(r, list.length ? 150 : 50)),
      ]);
    }
  }, timeoutMs);
}
