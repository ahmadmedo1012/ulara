/**
 * Logo.tsx — the ULARA <Logo> implementation (the public barrel ./index
 * re-exports it under the frozen contract).
 *
 * ONE logo for the whole product, from the official kit:
 *   · mark      — the 64-grid U-vessel (one round ink stroke) + the amber star
 *   · lockup    — horizontal, RTL: mark right, «أُلارا» left (default)
 *   · stacked   — mark / «أُلارا» / ULARA, the full vertical identity
 *   · wordmark  — the outlined Arabic word alone (size = its ink height)
 *
 * Everything is inline SVG (no <img>) and themes without props: the stem and
 * the word ride currentColor, the star rides var(--mark-star). tokens re-key both
 * per theme (light: ink #1E1A3C + gold #F29A1F, dark: #EFE9FF + #F7B34A —
 * the kit's dark variant). The root svg carries data-logo (the loader tests
 * count them) and role="img" + <title>.
 *
 * `animated` plays the construction once: the U draws as one stroke, then
 * the star pops in with a short turn. `live` is the loading mark: the same
 * construction on a loop. The U fills as one stroke, the star pops in and
 * breathes while the mark holds, then both ease out and it starts again.
 * Both are transform/opacity/stroke-offset only (no layout), and under
 * prefers-reduced-motion nothing animates: the mark is simply there,
 * complete and filled.
 *
 * r441 (TD-12's completion): the keyframes ship in the STATIC sheet
 * ./logo.css (hash-proof under CSP — the per-instance <style> element
 * with useId-random frame names is gone), and the seats are classes:
 * the root carries .ula-logo + .is-anim/.is-live, the animated nodes
 * carry .ula-logo-vessel/.ula-logo-star/.ula-logo-word.
 */
import './logo.css';
import type React from 'react';
import {
  MARK_COLORS,
  MARK_STAR,
  MARK_STAR_PATH,
  MARK_VESSEL_PATH,
  MARK_VESSEL_STROKE,
  MARK_VIEWBOX,
} from './mark';
import { LOCKUP, STACKED, WORDMARK_VIEWBOX } from './lockups';
import { WORDMARK_AR, WORDMARK_LATIN } from './wordmark.generated';

type LogoVariant = 'lockup' | 'mark' | 'wordmark' | 'stacked';
/** 'auto' themes by tokens; 'ink' / 'paper' are literal settings for fixed
 *  grounds; 'mono' is one colour (currentColor everywhere). 'royal' and
 *  'sienna' are retired spellings kept as aliases of 'ink' (the star keeps
 *  its gold) so older callers keep rendering. */
type LogoTone = 'auto' | 'ink' | 'paper' | 'mono' | 'royal' | 'sienna';

export function Logo(props: {
  /** default 'lockup' (horizontal, RTL order: mark right, wordmark left) */
  variant?: LogoVariant;
  /** mark height in px; lockup/stacked scale from it. In the 'wordmark'
   * variant it is the wordmark's ink height in px. */
  size?: number;
  /** 'auto' = currentColor stem/word + var(--mark-star) star */
  tone?: LogoTone;
  className?: string;
  /** play the construction once: the U draws, the star pops in */
  animated?: boolean;
  /** loading screens: the star keeps breathing after the draw (implies animated) */
  live?: boolean;
}): React.JSX.Element {
  const {
    variant = 'lockup',
    size = 32,
    tone = 'auto',
    className,
    live = false,
  } = props;
  const animated = props.animated || live;

  const ink =
    tone === 'paper'
      ? MARK_COLORS.paper
      : tone === 'ink' || tone === 'royal' || tone === 'sienna'
        ? MARK_COLORS.ink
        : 'currentColor';
  const star =
    tone === 'auto'
      ? `var(--mark-star, ${MARK_COLORS.gold})`
      : tone === 'paper'
        ? MARK_COLORS.goldDark
        : tone === 'mono'
          ? 'currentColor'
          : MARK_COLORS.gold;

  /* the animation seats ride the static sheet (logo.css): the root's
   * state classes (is-anim/is-live) + the per-node classes below —
   * identical frames, durations, easings and delay slots */
  const animState = live ? 'ula-logo is-anim is-live' : animated ? 'ula-logo is-anim' : 'ula-logo';

  /* ── the mark (shared by mark/lockup/stacked) ───────────────────────
   * The U is ONE stroke with round caps and joins; the star is seated at
   * (50.5, 14.5), tilted -10 degrees. The star's animation runs on its own
   * wrapper so the seat transform stays declarative. */
  const markShape = (
    <>
      <path
        d={MARK_VESSEL_PATH}
        pathLength={1}
        fill="none"
        stroke={ink}
        strokeWidth={MARK_VESSEL_STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="ula-logo-vessel"
      />
      <g transform={`translate(${MARK_STAR.x} ${MARK_STAR.y})`}>
        <g className="ula-logo-star">
          <path
            d={MARK_STAR_PATH}
            transform={`rotate(${MARK_STAR.rotate})`}
            fill={star}
            stroke={star}
            strokeWidth={MARK_STAR.stroke}
            strokeLinejoin="round"
          />
        </g>
      </g>
    </>
  );

  const wordPath = (transform: string): React.JSX.Element => (
    <path d={WORDMARK_AR.d} transform={transform || undefined} fill={ink} className="ula-logo-word" />
  );
  const latinPath = (transform: string): React.JSX.Element => (
    <path d={WORDMARK_LATIN.d} transform={transform} fill={ink} />
  );

  /* ── variant canvases (size = mark height; wordmark: ink height) ──── */
  let viewBox: string;
  let width: number;
  let height: number;
  let body: React.JSX.Element;

  if (variant === 'mark') {
    viewBox = MARK_VIEWBOX;
    width = size;
    height = size;
    body = markShape;
  } else if (variant === 'wordmark') {
    viewBox = WORDMARK_VIEWBOX;
    width = +((size * WORDMARK_AR.ink.w) / WORDMARK_AR.ink.h).toFixed(2);
    height = size;
    body = wordPath('');
  } else if (variant === 'stacked') {
    /* the mark is 128 units tall on this canvas */
    const k = size / (64 * STACKED.markScale);
    viewBox = STACKED.viewBox;
    width = +(STACKED.w * k).toFixed(2);
    height = +(STACKED.h * k).toFixed(2);
    body = (
      <>
        <g transform={`translate(${STACKED.mark.x} ${STACKED.mark.y}) scale(${STACKED.markScale})`}>{markShape}</g>
        {wordPath(`translate(${STACKED.ar.x} ${STACKED.ar.y}) scale(${STACKED.ar.scale})`)}
        {latinPath(`translate(${STACKED.latin.x} ${STACKED.latin.y}) scale(${STACKED.latin.scale})`)}
      </>
    );
  } else {
    viewBox = LOCKUP.viewBox;
    width = +((size * LOCKUP.w) / LOCKUP.h).toFixed(2);
    height = size;
    body = (
      <>
        {wordPath(`translate(${LOCKUP.ar.x} ${LOCKUP.ar.y}) scale(${LOCKUP.ar.scale})`)}
        <g transform={`translate(${LOCKUP.mark.x} ${LOCKUP.mark.y})`}>{markShape}</g>
      </>
    );
  }

  return (
    <svg
      viewBox={viewBox}
      width={width}
      height={height}
      className={className ? `${animState} ${className}` : animState}
      role="img"
      data-logo={variant}
      focusable="false"
      style={{ display: 'block' }}
      aria-label="أُلارا"
    >
      <title>أُلارا</title>
      {body}
    </svg>
  );
}
