/**
 * Riveted — the reference's button signature (plan §2.3-1):
 * four corner rivets that fade on hover, and a double-track label
 * that slides up one line (`0.32s cubic-bezier(.22,1,.36,1)`), the
 * second line aria-hidden so the accessible name stays single.
 *
 * CSS lives in styles/andrew/andrew.css (.andrew-btn-track / the pill's
 * ::after rivet layers). The reduced-motion law kills the slide.
 */
export default function RivetedLabel({ label }: { label: string }) {
  return (
    <span className="andrew-btn-track">
      <span className="andrew-btn-track-inner">
        <span>{label}</span>
        <span aria-hidden="true">{label}</span>
      </span>
    </span>
  );
}
