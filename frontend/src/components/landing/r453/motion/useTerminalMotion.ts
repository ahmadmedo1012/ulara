import { useEffect, useState, type RefObject } from 'react';
import { gsap, ScrollTrigger, splitStageWords, syncStageScroll } from '../../../../lib/motion/stage';
import { clampProgress, terminalEase, terminalStoryBeat } from './timing';

const ALLOW_MOTION = '(prefers-reduced-motion: no-preference)';
const getNodes = (root: ParentNode, selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));

/** One playhead drives the Arabic word masks and the caller's original scene. */
export function useTerminalHeroProgress(heroRef: RefObject<HTMLElement>): number {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return undefined;
    const media = gsap.matchMedia();
    media.add(ALLOW_MOTION, () => {
      const titles = getNodes(hero, '[data-terminal-hero-title]');
      const splits = titles.map((title) => splitStageWords(title));
      const ease = terminalEase('enter');
      const fade = terminalEase('fade');
      gsap.set(titles, { opacity: 0 });
      const seats = titles.map((title, index) => {
        const words = splits[index]?.words ?? [];
        gsap.set(words, { yPercent: 0, opacity: 1 });
        return {
          opacity: gsap.quickSetter(title, 'opacity'),
          words: words.map((word) => ({
            shift: gsap.quickSetter(word, 'yPercent'),
            opacity: gsap.quickSetter(word, 'opacity'),
          })),
        };
      });
      let previous = -1;
      let lastScene = -1;
      const paint = (current: number) => {
        const { index, local } = terminalStoryBeat(current);
        if (previous !== index) {
          seats[previous]?.opacity(0);
          seats[index]?.opacity(1);
          previous = index;
        }
        const active = seats[index];
        // The opening statement is readable at rest. Later beats start with a
        // staggered word rise; the last quarter exits at roughly twice its pace.
        active?.words.forEach((word, i, words) => {
          const delay = (i / Math.max(1, words.length - 1)) * 0.18;
          const enter = index === 0 ? 1 : ease(clampProgress((local - delay) / 0.34));
          const exit = index === 2 ? 0 : fade(clampProgress((local - 0.78 - delay * 0.12) / 0.19));
          word.shift(100 * (1 - enter) - 58 * exit);
          word.opacity(enter * (1 - exit));
        });
        if (active && active.words.length === 0) {
          const enter = index === 0 ? 1 : ease(clampProgress(local / 0.52));
          const exit = index === 2 ? 0 : fade(clampProgress((local - 0.78) / 0.19));
          active.opacity(enter * (1 - exit));
        }
        const frame = Math.round(clampProgress(current) * 480) / 480;
        if (frame !== lastScene) {
          lastScene = frame;
          setProgress(frame);
        }
      };
      const trigger = ScrollTrigger.create({
        trigger: hero,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress: p }) => paint(p),
        onRefresh: ({ progress: p }) => paint(p),
      });
      paint(trigger.progress);
      hero.setAttribute('data-terminal-hero-ready', '');
      return () => {
        trigger.kill();
        splits.forEach((split) => split.revert());
        hero.removeAttribute('data-terminal-hero-ready');
      };
    });
    const reduced = window.matchMedia(ALLOW_MOTION);
    const onChange = () => { if (!reduced.matches) setProgress(0); };
    reduced.addEventListener('change', onChange);
    return () => {
      media.revert();
      reduced.removeEventListener('change', onChange);
    };
  }, [heroRef]);

  return progress;
}

/** Bind page-scoped motion once, keeping native touch and the house Lenis clock. */
export function useTerminalMotion(rootRef: RefObject<HTMLElement>): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const media = gsap.matchMedia();
    media.add(ALLOW_MOTION, () => {
      let live = true;
      let offLenis: (() => void) | undefined;
      const frame = requestAnimationFrame(() => { offLenis = syncStageScroll(); });
      void document.fonts?.ready.then(() => { if (live) ScrollTrigger.refresh(); });

      const splits = getNodes(root, '[data-terminal-reveal]').map((title) => {
        const split = splitStageWords(title);
        const ink = getComputedStyle(title).color;
        const dark = title.getAttribute('data-terminal-reveal') === 'dark';
        const middle = dark ? 'var(--terminal-lime)' : 'var(--terminal-motion-muted)';
        const vars = {
          trigger: title,
          start: 'top 90%',
          end: 'center 52%',
          scrub: true,
        } as const;
        const timeline = gsap.timeline({ scrollTrigger: vars });
        // Let CSS mix token colours natively; GSAP only interpolates percentages.
        gsap.set(split.words, { color: `color-mix(in srgb, color-mix(in srgb, var(--terminal-motion-muted), ${middle} var(--terminal-reveal-flash, 0%)), ${ink} var(--terminal-reveal-ink, 0%))` });
        if (dark) {
          timeline.to(split.words, { '--terminal-reveal-flash': '100%', ease: 'none', duration: 0.3, stagger: 0.055 }, 0);
        }
        timeline.to(split.words, { '--terminal-reveal-ink': '100%', ease: 'none', duration: 0.32, stagger: 0.055 }, dark ? 0.18 : 0);
        return split;
      });

      getNodes(root, '[data-terminal-parallax]').forEach((image) => {
        const stage = image.parentElement;
        if (!stage) return;
        gsap.fromTo(image, { yPercent: -4 }, {
          yPercent: 4,
          ease: 'none',
          scrollTrigger: { trigger: stage, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });

      const pinCleanups = getNodes(root, '[data-terminal-pins]').map((track) => {
        const steps = getNodes(track, '[data-terminal-step]');
        if (!steps.length) return () => undefined;
        const desktop = window.matchMedia('(min-width: 768px) and (pointer: fine)');
        let current = -1;
        const paint = (p: number) => {
          const index = Math.min(steps.length - 1, Math.floor(clampProgress(p) * steps.length));
          if (index !== current) {
            steps[current]?.removeAttribute('data-terminal-active');
            steps[index]?.setAttribute('data-terminal-active', '');
            current = index;
          }
          track.style.setProperty('--terminal-motion-progress', String(p));
        };
        const trigger = ScrollTrigger.create({
          trigger: track,
          start: () => desktop.matches ? 'top top' : 'top 75%',
          end: () => desktop.matches ? 'bottom bottom' : 'bottom 25%',
          onUpdate: ({ progress: p }) => paint(p),
          onRefresh: ({ progress: p }) => paint(p),
        });
        paint(trigger.progress);
        return () => {
          trigger.kill();
          steps[current]?.removeAttribute('data-terminal-active');
          track.style.removeProperty('--terminal-motion-progress');
        };
      });

      return () => {
        live = false;
        cancelAnimationFrame(frame);
        offLenis?.();
        splits.forEach((split) => split.revert());
        pinCleanups.forEach((cleanup) => cleanup());
      };
    });
    return () => media.revert();
  }, [rootRef]);
}
