#!/usr/bin/env node
/* lane1-alias-tokens.css generator — P1 (a).
 * Emits frontend/src/styles/tokens/world-aliases.css: every EXISTING
 * token name re-pointed at the world contract so lanes 2/3 recolour
 * the moment they merge. The old r313/r397 palette is replaced, not
 * layered: this sheet loads AFTER tokens.css and BEFORE base.css.
 * Unlayered by design (unlayered beats every @layer — it must win).
 */
import fs from 'fs';

const out = `/* ═════════════════════════════════════════════════════════════════════
   ULARA — WORLD ALIASES (lane 1 · P1-a)
   ─────────────────────────────────────────────────────────────────────
   The one re-key of the old token canon onto the world contract
   (tokens/world-contract.css). Every legacy name keeps resolving, now
   to the contract value, so all of lanes 2/3's CSS recolours the
   instant the four branches merge. This sheet is UNLAYERED on purpose:
   unlayered declarations outrank every @layer, so it beats both
   tokens.css (also unlayered in parts) and any layered seat, while
   still losing only to inline styles and !important (unused by the DS).

   Rules of the road (lane 1 owns this file):
   · NEVER delete a name — unknown consumers must keep working.
   · NEVER introduce a new raw colour here; every value is either a
     var(--w-*) reference or a derivation the contract itself defines.
   · The neutrals ladder keeps its 11 rungs but re-derives from the
     contract paper/ink poles with color-mix, so both themes resolve.
   ═════════════════════════════════════════════════════════════════════ */

:root {
  /* ── the neutral ramp, re-derived from the contract poles ──────
     neutral-0/50 = the paper family; 900/800 = the ink family.
     Light theme: paper ground, ink text. Dark: the same names flip
     via the contract's own [data-theme="dark"] values. */
  --neutral-0: var(--w-surface);
  --neutral-50: var(--w-paper);
  --neutral-100: var(--w-paper-2);
  --neutral-150: var(--w-paper-2);
  --neutral-200: color-mix(in srgb, var(--w-ink) 14%, var(--w-paper));
  --neutral-300: color-mix(in srgb, var(--w-ink) 26%, var(--w-paper));
  --neutral-400: color-mix(in srgb, var(--w-ink) 48%, var(--w-paper));
  --neutral-500: var(--w-ink-3);
  --neutral-700: var(--w-ink-2);
  --neutral-800: var(--w-ink-2);
  --neutral-900: var(--w-ink);
  --white: var(--w-surface);
  --black: var(--w-ink);

  /* ── roles ─────────────────────────────────────────────────── */
  --bg: var(--w-paper);
  --surface: var(--w-surface);
  --surface-1: var(--w-surface);
  --surface-2: var(--w-surface-2);
  --surface-3: var(--w-paper-2);
  --bg-soft: var(--w-paper-2);
  --surface-elevated: var(--w-surface);
  --text: var(--w-ink);
  --text-strong: var(--w-ink);
  --text-secondary: var(--w-ink-2);
  --text-muted: var(--w-ink-3);
  --text-faint: var(--w-ink-3);
  --text-on-accent: var(--w-ink);          /* amber fill = ink text */
  --text-on-dark: var(--w-paper);
  --border: var(--w-line);
  --border-strong: var(--w-line-strong);
  --border-faint: var(--w-line);
  --rule: var(--w-line);
  --rule-strong: var(--w-line-strong);
  --hairline: var(--w-line);
  --r359-hair: var(--w-line);
  --r359-ink: var(--w-ink);
  --r359-ink-2: var(--w-ink-2);
  --r359-paper: var(--w-paper);
  --r359-sig: var(--w-amber-deep);

  /* ── signals — amber is THE accent; royal = links/info only ── */
  --accent: var(--w-amber);
  --accent-hover: var(--w-amber-deep);
  --accent-hover-fg: var(--w-ink);
  --accent-soft: var(--w-amber-soft);
  --accent-strong: var(--w-amber-deep);
  --accent-fg: var(--w-ink);
  --accent-ink: var(--w-amber-deep);
  --accent-border: var(--w-amber-deep);
  --brand: var(--w-amber-deep);
  --brand-purple: var(--w-royal);
  --primary: var(--w-ink);                  /* primary action = ink button */
  --primary-fg: var(--w-paper);
  --success: var(--w-ok);
  --success-soft: var(--w-ok-soft);
  --success-ink: var(--w-ok);
  --warning: var(--w-amber-deep);
  --warning-soft: var(--w-amber-soft);
  --warning-ink: var(--w-amber-deep);
  --danger: var(--w-danger);
  --danger-soft: var(--w-danger-soft);
  --danger-ink: var(--w-danger);
  --danger-fg: var(--w-paper);
  --info: var(--w-royal);
  --info-soft: var(--w-royal-soft);
  --info-ink: var(--w-royal);
  --gold: var(--w-amber);
  --gold-soft: var(--w-amber-soft);
  --gold-ink: var(--w-amber-deep);
  --gold-hairline: color-mix(in srgb, var(--w-amber-deep) 35%, var(--w-line));
  --cinnabar-seal: var(--w-danger);
  --warm-ink: var(--w-ink-2);
  --on-signal: var(--w-ink);
  --lapis-field: var(--w-royal-soft);
  --college-accent: var(--w-royal);
  --college-accent-soft: var(--w-royal-soft);
  --role-accent: var(--w-amber);
  --content--brand: var(--w-amber-deep);

  /* ── the 9 section families → contract shape/soft pairs ─────── */
  --c-lavender-bg: color-mix(in srgb, var(--w-shape-lilac) 26%, var(--w-surface));
  --c-lavender-ink: color-mix(in srgb, var(--w-shape-lilac) 60%, var(--w-ink));
  --c-lavender-deep: var(--w-ink);
  --c-mint-bg: color-mix(in srgb, var(--w-shape-mint) 30%, var(--w-surface));
  --c-mint-ink: var(--w-ok);
  --c-mint-deep: color-mix(in srgb, var(--w-ok) 70%, var(--w-ink));
  --c-sky-bg: color-mix(in srgb, var(--w-shape-sky) 26%, var(--w-surface));
  --c-sky-ink: color-mix(in srgb, var(--w-royal) 80%, var(--w-ink));
  --c-sky-deep: var(--w-royal);
  --c-peach-bg: color-mix(in srgb, var(--w-shape-peach) 30%, var(--w-surface));
  --c-peach-ink: color-mix(in srgb, var(--w-amber-deep) 80%, var(--w-danger));
  --c-peach-deep: var(--w-amber-deep);
  --c-copper-bg: var(--c-peach-bg);
  --c-copper-ink: var(--c-peach-ink);
  --c-copper-deep: var(--c-peach-deep);
  --c-yellow-bg: color-mix(in srgb, var(--w-shape-sun) 28%, var(--w-surface));
  --c-yellow-ink: var(--w-amber-deep);
  --c-yellow-deep: color-mix(in srgb, var(--w-amber-deep) 70%, var(--w-ink));
  --c-rose-bg: var(--w-danger-soft);
  --c-rose-ink: var(--w-danger);
  --c-rose-deep: color-mix(in srgb, var(--w-danger) 70%, var(--w-ink));
  --c-sand-bg: color-mix(in srgb, var(--w-shape-mint) 22%, var(--w-paper-2));
  --c-sand-ink: var(--w-ok);
  --c-sand-deep: color-mix(in srgb, var(--w-ok) 70%, var(--w-ink));
  --c-grey-bg: var(--w-paper-2);
  --c-grey-ink: var(--w-ink-2);
  --c-grey-deep: var(--w-ink);
  --c-royal-bg: var(--w-royal-soft);
  --c-royal-ink: var(--w-royal);
  --c-royal-deep: color-mix(in srgb, var(--w-royal) 70%, var(--w-ink));
  --c-coral-bg: var(--c-peach-bg);
  --c-coral-ink: var(--c-peach-ink);
  --c-coral-deep: var(--c-peach-deep);

  /* ── radii ladder → the contract ladder ─────────────────────── */
  --radius-sm: var(--w-r-xs);
  --radius-lg: var(--w-r-md);
  --radius-2xl: var(--w-r-lg);
  --r-sm: var(--w-r-sm);
  --st-r-default: var(--w-r-md);
  --st-r-xl: var(--w-r-lg);
  --st-r-full: var(--w-r-pill);

  /* ── elevation → contract shadows ───────────────────────────── */
  --shadow-subtle: var(--w-shadow-1);
  --shadow-sm: var(--w-shadow-1);
  --shadow-md: var(--w-shadow-1);
  --shadow-lg: var(--w-shadow-2);
  --shadow-xl: var(--w-shadow-2);
  --shadow-2xl: var(--w-shadow-3);
  --shadow-card: var(--w-shadow-1);
  --shadow-card-h: var(--w-shadow-2);
  --shadow-card-glow: var(--w-shadow-2);
  --shadow-card-premium: var(--w-shadow-2);
  --shadow-card-premium-h: var(--w-shadow-3);
  --shadow-modal: var(--w-shadow-3);
  --shadow-overlay: var(--w-shadow-3);
  --shadow-pop: var(--w-shadow-2);
  --shadow-raised: var(--w-shadow-2);
  --shadow-signal: var(--w-shadow-2);
  --shadow-mockup: var(--w-shadow-2);
  --elev-1: var(--w-shadow-1);
  --elev-2: var(--w-shadow-1);
  --elev-3: var(--w-shadow-2);
  --elev-4: var(--w-shadow-2);
  --elev-5: var(--w-shadow-3);
  --hover-lift: var(--w-shadow-2);

  /* ── motion → the ONE family ────────────────────────────────── */
  --ease-out: var(--w-ease-out);
  --ease-in: var(--w-ease-in-out);
  --ease-ink: var(--w-ease-out);
  --ease-soft: var(--w-ease-out);
  --ease-settle: var(--w-ease-out);
  --ease-spring: var(--w-ease-spring);
  --ease-spring-bounce: var(--w-ease-spring);
  --ease-spring-snappy: var(--w-ease-out);
  --ease-spring-soft: var(--w-ease-out);
  --ease-bounce: var(--w-ease-spring);
  --ease-linear: linear-gradient(0deg, transparent, transparent); /* placeholder never used as easing alone */
  --ease-pixel: steps(6, end);
  --brand-draw-ease: var(--w-ease-out);
  --motion-ease-standard: var(--w-ease-out);
  --motion-ease-control: var(--w-ease-out);
  --motion-ease-decelerate: var(--w-ease-out);
  --motion-ease-accelerate: var(--w-ease-in-out);
  --motion-ease-emphasized: var(--w-ease-in-out);
  --motion-ease-band-exit: var(--w-ease-in-out);
  --t-micro: var(--w-dur-instant);
  --t-fast: var(--w-dur-fast);
  --t-clean: var(--w-dur-fast);
  --t-base: var(--w-dur-base);
  --t-ring: var(--w-dur-fast);
  --t-slower: var(--w-dur-slow);
  --t-sheet-exit: var(--w-dur-base);
  --motion-duration-micro: var(--w-dur-instant);
  --motion-duration-short: var(--w-dur-fast);
  --motion-duration-medium: var(--w-dur-base);
  --motion-duration-long: var(--w-dur-slow);
  --motion-duration-control: var(--w-dur-fast);
  --motion-duration-card: var(--w-dur-base);
  --motion-duration-overlay: var(--w-dur-slow);
  --motion-duration-page: var(--w-dur-scene);
  --motion-duration-reveal: var(--w-dur-slow);
  --motion-duration-skeleton: var(--w-dur-slow);
  --motion-duration-stat: var(--w-dur-base);
  --motion-duration-sheet-exit: var(--w-dur-base);
  --motion-duration-guest-reveal: var(--w-dur-slow);
  --motion-duration-scene-reveal: var(--w-dur-scene);
  --motion-duration-brand-draw-word: var(--w-dur-slow);
  --motion-duration-brand-draw-mark: var(--w-dur-scene);
  --motion-duration-brand-loop: var(--w-dur-scene);
  --motion-duration-brand-pop: var(--w-dur-fast);
  --motion-duration-ambient: 6s;
  --motion-duration-ambient-slow: 12s;
  --motion-duration-ambient-drift: 16s;
  --motion-duration-ambient-pulse: 3s;
  --motion-duration-ambient-scene: 20s;
  --press-scale: 0.985;

  /* ── layout/focus/state seats ───────────────────────────────── */
  --state-focus-ring: var(--w-ring);
  --state-focus-ring-color: var(--w-royal);
  --state-focus-ring-width: 2px;
  --state-focus-ring-offset: 2px;
  --state-layer-hover: color-mix(in srgb, var(--w-ink) 4%, transparent);
  --state-layer-pressed: color-mix(in srgb, var(--w-ink) 8%, transparent);
  --state-card-hover-border: var(--w-line-strong);
  --state-card-pressed-scale: 0.992;
  --state-card-selected-ring: var(--w-ring);
  --state-btn-disabled-opacity: 0.45;
  --state-input-disabled-opacity: 0.55;
  --state-input-error-border: var(--w-danger);
  --state-input-focus-border: var(--w-ink);
  --state-input-focus-halo: color-mix(in srgb, var(--w-royal) 18%, transparent);
  --state-input-loading-cursor: progress;
  --state-loading-spinner-size: 18px;
  --state-loading-spinner-stroke: 2.5px;
  --state-nav-pressed-scale: 0.98;
  --overlay-veil: color-mix(in srgb, var(--w-ink) 45%, transparent);
  --overlay-veil-deep: color-mix(in srgb, var(--w-ink) 62%, transparent);
  --overlay-veil-max: color-mix(in srgb, var(--w-ink) 78%, transparent);
  --scrim-blur: 6px;
  --glass-bg: color-mix(in srgb, var(--w-surface) 78%, transparent);
  --glass-bg-strong: color-mix(in srgb, var(--w-surface) 92%, transparent);
  --glass-blur: 10px;
  --glass-blur-strong: 18px;
  --glass-border: var(--w-line-strong);
  --sidebar-bg: var(--w-paper-2);
  --sidebar-item: var(--w-ink-2);
  --sidebar-item-active-bg: var(--w-surface);
  --sidebar-item-active-text: var(--w-ink);
  --sidebar-item-hover-bg: color-mix(in srgb, var(--w-ink) 5%, transparent);
  --sidebar-rule: var(--w-line);
  --topbar-bg: color-mix(in srgb, var(--w-paper) 88%, transparent);
  --topbar-border: var(--w-line);
  --topbar-h: 60px;
  --scrollbar-thumb: color-mix(in srgb, var(--w-ink) 22%, transparent);
  --scrollbar-thumb-hover: color-mix(in srgb, var(--w-ink) 38%, transparent);
  --grid-line: var(--w-line);
  --grid-line-rule: var(--w-line);
  --grid-line-paper: var(--w-line);
  --grid-ink: var(--w-ink);
  --grid-ink-72: var(--w-ink-2);
  --grid-margin: var(--w-line-strong);
  --ill-paper: var(--w-paper-2);
  --ill-stroke: var(--w-ink);
  --ill-shadow: var(--w-shadow-1);
  --ill-hue-1: var(--w-shape-peach);
  --ill-hue-2: var(--w-shape-mint);
  --ill-hue-3: var(--w-shape-lilac);
  --ill-hue-4: var(--w-shape-sky);
  --ill-hue-5: var(--w-shape-sun);
  --ill-hue-6: var(--w-ink-2);
  --chart-1: var(--w-amber);
  --chart-2: var(--w-royal);
  --chart-3: var(--w-ok);
  --chart-4: var(--w-shape-lilac);
  --chart-5: var(--w-shape-peach);
  --chart-6: var(--w-shape-mint);
  --chart-7: var(--w-ink-2);
  --chart-8: var(--w-shape-sky);
  --chart-grid: var(--w-line);
  --chart-text: var(--w-ink-3);
  --paper-ink: var(--w-ink);
  --paper-ink-2: var(--w-ink-2);
  --stop-runway: var(--w-dur-slow);
  --stop-runway-arrive: var(--w-dur-scene);
  --stop-runway-phone: var(--w-dur-base);
  --mark-star: var(--w-amber);
  --ink: var(--w-ink);
  --paper: var(--w-paper);
  --border-strong: var(--w-line-strong);
  --motion-distance-small: 8px;
  --motion-distance-medium: 16px;
  --motion-distance-large: 28px;
  --motion-direction: -1;
  --motion-stagger-step: 45ms;
  --motion-stagger-cap: 320ms;
}

/* Dark-theme seats the contract itself flips are automatic (they
   reference --w-* names). Only derivations that must NOT flip stay
   here — none today: color-mix over contract tokens re-resolves per
   theme on its own. */

/* A veil dims in both themes. --w-ink turns light at night, which washed the
   page grey-green, so dark restores the black veils. */
:root[data-theme='dark'] {
  --overlay-veil: color-mix(in srgb, black 62%, transparent);
  --overlay-veil-deep: color-mix(in srgb, black 65%, transparent);
  --overlay-veil-max: color-mix(in srgb, black 66%, transparent);
}

/* Reduced motion: the contract already zeroes --w-dur-*; the legacy
   ladder rides on them, so nothing extra is needed. */
`;

fs.writeFileSync('frontend/src/styles/tokens/world-aliases.css', out);
console.log('world-aliases.css written:', out.length, 'bytes');
