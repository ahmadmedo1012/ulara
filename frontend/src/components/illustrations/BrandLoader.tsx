/**
 * mk-ill <BrandLoader /> — the kit's accessible loading mark.
 *
 * Usage:
 *
 *   import { BrandLoader } from '../../components/illustrations/BrandLoader';
 *
 *   <BrandLoader label="جارٍ التحميل…" />
 *   <BrandLoader label="…نجهّز لوحتك" size={40} />
 *
 * Contract:
 *   - default: `role="status"` + the caller's Arabic `label` as
 *     aria-label — the mark itself is aria-hidden decoration, so
 *     screen readers announce exactly the phrase the surface chose.
 *   - r280 `decorative`: for compositions where an outer surface
 *     already owns the single status announcement (e.g. the shell's
 *     ServerWakePill): the mark renders fully aria-hidden with no
 *     role — the caller's outer live region is the only voice.
 *   - the loading mark is the brand's live logo (the U fills, the gold
 *     star pops and breathes, then it repeats) with a Geist Mono elapsed
 *     counter (MM:SS, tabular) beneath.
 *     The counter measures REAL elapsed time — the honest
 *     indeterminate counterpart of the reference's asset-gated
 *     percentage; it never fabricates progress. Everything visual is
 *     aria-hidden: the Arabic `label` stays the single announcement.
 *   - Motion is token-only: both segments glide on var(--t-cinema)
 *     over var(--ease-linear) (the sanctioned constant-speed easing),
 *     half a phase apart. Under prefers-reduced-motion the glide
 *     stops and the mark rests as its static frame (track + segments
 *     + the still-honest counter) — see styles/illustrations.css.
 *   - `size` is the nominal scale in px (default 32, legible 20–64);
 *     the band spans size × 3 and the counter rides beneath it.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { Logo } from '../../brand/Logo';
import '../../styles/illustrations.css';

export interface BrandLoaderProps {
  /** Arabic status text announced to assistive tech (required when
   * not decorative — a role="status" without a name violates the
   * 11-e P2-18 rule the kit enforces everywhere else). */
  label: string;
  /** Nominal scale in px. Default 32; legible 20–64. */
  size?: number;
  /** r280: fully aria-hidden decoration — the owning surface
   * announces. Never combine with a non-decorative outer silence. */
  decorative?: boolean;
  className?: string;
}

/** The honest indeterminate counter: elapsed MM:SS since mount,
 * zero-padded, tabular. A measurement, never a fabricated percent. */
function elapsedLabel(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BrandLoader({ label, size = 32, decorative = false, className }: BrandLoaderProps) {
  const classes = ['mk-loader', 'illustration'];
  if (className) classes.push(className);
  const style = { '--mk-loader-size': `${size}px` } as CSSProperties;

  // The elapsed counter (r313): ticks once per second while mounted.
  // Content, not decoration-by-motion — it keeps ticking under
  // prefers-reduced-motion (the glide is what freezes, not the truth).
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const t = window.setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => window.clearInterval(t);
  }, []);

  const accessibilityProps = decorative
    ? { 'aria-hidden': true as const }
    : { role: 'status' as const, 'aria-label': label };

  return (
    <span
      className={classes.join(' ')}
      style={style}
      {...accessibilityProps}
    >
      {/* The instrument frame — every visual run is decoration; the
          Arabic label (or the owning surface) is the only voice. */}
      <span className="mk-loader-frame" aria-hidden="true">
        {/* The live mark: the U fills as one stroke, the gold star pops
            and breathes, then it repeats (the brand's loading mark).
            Static and filled under prefers-reduced-motion. */}
        <span className="mk-loader-mark">
          <Logo variant="mark" size={size} live />
        </span>
        {/* the mono counter — the reference's instrument voice
            (Geist Mono, tabular, signal ink); LTR digits never
            bidi-flip inside the RTL page. */}
        <span className="mk-loader-count" dir="ltr">{elapsedLabel(elapsed)}</span>
      </span>
    </span>
  );
}
