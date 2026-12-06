/**
 * EngravedScrollbar — the ink thumb on the RTL start edge (Phase 3, §5).
 *
 * A 14vh tapered thumb. Its tone inverts against the scene's measured luma:
 * on a dark/crimson scene it is paper; on a paper scene it is ink. Pure DOM,
 * so T1/T0 render the same thumb without a second GL context.
 */
export interface EngravedScrollbarProps {
  /** 0..1 progress through the story */
  progress: number;
  /** 0..1 luminance of the scene behind; < 0.35 flips the thumb to paper */
  sceneLuma: number;
}

export function thumbTone(sceneLuma: number): 'paper' | 'ink' {
  return sceneLuma < 0.35 ? 'paper' : 'ink';
}

export function EngravedScrollbar({ progress, sceneLuma }: EngravedScrollbarProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <div
      className="exp-scrollbar"
      data-tone={thumbTone(sceneLuma)}
      role="progressbar"
      aria-label="موضع الحكاية"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <span className="exp-scrollbar-thumb" style={{ insetBlockStart: `${clamped * 86}%` }} />
    </div>
  );
}
