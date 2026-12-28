import { useEffect, useState, type RefObject } from 'react';
import { gsap, ScrollTrigger, splitStageWords, syncStageScroll } from '../../../../lib/motion/stage';
import { clampProgress, terminalEase, terminalStoryBeat, TERMINAL_FEATURE_STAGE_MEDIA } from './timing';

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
      const cards = getNodes(hero, '[data-terminal-hero-card]');
      const splits = titles.map((title) => splitStageWords(title));
      const ease = terminalEase('enter');
      gsap.set(cards, { opacity: 0 });
      const seats = cards.map((card, index) => ({
        opacity: gsap.quickSetter(card, 'opacity'),
        words: (splits[index]?.words ?? []).map((word) => ({
          shift: gsap.quickSetter(word, 'yPercent'),
          opacity: gsap.quickSetter(word, 'opacity'),
        })),
      }));
      let previous = -1;
      let lastScene = -1;
      const paint = (current: number) => {
        const { index, local } = terminalStoryBeat(current);
        if (previous !== index) {
          seats[previous]?.opacity(0);
          titles[previous]?.setAttribute('data-active', 'false');
          titles[index]?.setAttribute('data-active', 'true');
          previous = index;
        }
        const active = seats[index];
        active?.opacity(1);
        // Start each Arabic word legible; the short lift aligns its baseline
        // with the new drawing without hiding the sentence across the cut.
        active?.words.forEach((word, i, words) => {
          const delay = (i / Math.max(1, words.length - 1)) * .06;
          const enter = index === 0 ? 1 : ease(clampProgress((local - delay) / .14));
          word.shift(6 * (1 - enter));
          word.opacity(.86 + .14 * enter);
        });
        const frame = Math.round(clampProgress(current) * 480) / 480;
        if (frame !== lastScene) {
          lastScene = frame;
          hero.style.setProperty('--terminal-progress', String(frame));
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
        titles.forEach((title, index) => title.setAttribute('data-active', String(index === 0)));
        hero.style.removeProperty('--terminal-progress');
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
export function useTerminalMotion(rootRef: RefObject<HTMLElement>, sectionsReady = true): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const media = gsap.matchMedia();
    media.add(ALLOW_MOTION, () => {
      let live = true;
      let offLenis: (() => void) | undefined;
      const frame = requestAnimationFrame(() => { offLenis = syncStageScroll(); });
      void document.fonts?.ready.then(() => { if (live) ScrollTrigger.refresh(); });

      // One-shot entrances only. Before the observer runs, or if it is
      // unavailable, the final layout and every control remain visible.
      const arrivals = getNodes(root, '[data-terminal-arrival]');
      const arrivalObserver = typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries, observer) => {
            for (const entry of entries) {
              if (!live || entry.intersectionRatio < .12) continue;
              entry.target.setAttribute('data-terminal-arrived', '');
              observer.unobserve(entry.target);
            }
          }, { threshold: .12 })
        : undefined;
      arrivals.forEach((node) => arrivalObserver?.observe(node));

      // Each title is split only as it comes near: doing all of them at mount
      // doubled the page's elements and held the main thread on phones.
      const reveals: Array<() => void> = [];
      const revealTitle = (title: HTMLElement) => {
        const split = splitStageWords(title);
        const ink = getComputedStyle(title).color;
        const dark = title.getAttribute('data-terminal-reveal') === 'dark';
        const middle = dark ? 'var(--terminal-lime)' : 'var(--terminal-motion-muted)';
        // A held section lights its words across the whole hold.
        const held = title.closest<HTMLElement>('.tl-held--reading');
        const vars = held
          ? { trigger: held, start: 'top 60%', end: 'bottom bottom', scrub: true }
          : { trigger: title, start: 'top 90%', end: 'center 52%', scrub: true };
        const timeline = gsap.timeline({ scrollTrigger: vars });
        // Let CSS mix token colours natively; GSAP only interpolates percentages.
        gsap.set(split.words, { color: `color-mix(in srgb, color-mix(in srgb, var(--terminal-motion-muted), ${middle} var(--terminal-reveal-flash, 0%)), ${ink} var(--terminal-reveal-ink, 0%))` });
        if (dark) {
          timeline.to(split.words, { '--terminal-reveal-flash': '100%', ease: 'none', duration: 0.3, stagger: 0.055 }, 0);
        }
        timeline.to(split.words, { '--terminal-reveal-ink': '100%', ease: 'none', duration: 0.32, stagger: 0.055 }, dark ? 0.18 : 0);
        // Made after matchMedia's setup, so this cleanup is ours to run.
        reveals.push(() => {
          timeline.scrollTrigger?.kill();
          timeline.kill();
          split.revert();
        });
      };
      const titles = getNodes(root, '[data-terminal-reveal]');
      const revealObserver = typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries, observer) => {
            for (const entry of entries) {
              if (!live || !entry.isIntersecting) continue;
              observer.unobserve(entry.target);
              revealTitle(entry.target as HTMLElement);
            }
          }, { rootMargin: '50% 0px' })
        : undefined;
      if (revealObserver) titles.forEach((title) => revealObserver.observe(title));
      else titles.forEach(revealTitle);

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
        const desktop = window.matchMedia(TERMINAL_FEATURE_STAGE_MEDIA);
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
        arrivalObserver?.disconnect();
        arrivals.forEach((node) => node.removeAttribute('data-terminal-arrived'));
        revealObserver?.disconnect();
        reveals.forEach((cleanup) => cleanup());
        pinCleanups.forEach((cleanup) => cleanup());
      };
    });
    return () => media.revert();
  }, [rootRef, sectionsReady]);
}
