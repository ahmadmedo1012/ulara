import { Check } from 'lucide-react';
import { Icon } from '../Icon';

/**
 * CompletionTick — r403 (A5) · the lesson-completion moment's mark.
 *
 * The success banner's «أنهيت هذه المحاضرة» used to arrive with a static
 * Lucide CheckCircle2 — the loop closed without a beat. The r403 moment
 * gives it ONE calm beat: the Lucide Check (the Lucide-only icon
 * contract — Icon.tsx renders the same svg the chrome uses everywhere)
 * rides the §B2 success disc, and on the moment render the stroke
 * DRAWS itself (stroke-dashoffset keyframes, `stroke-dasharray` sized
 * just past the path's true length so the offset start hides it whole).
 * The motion lives in the family sheet (lecture-player.css §r403) on
 * the LIFE springs; reduced motion collapses through the contract
 * tokens + the base.css belt — the tick ships drawn.
 *
 * Static seat (the disc): transform/opacity only ever animate here.
 */
export function CompletionTick({ label }: { label: string }) {
  return (
    <span className="stu-done-tick" role="img" aria-label={label}>
      <Icon icon={Check} size={16} />
    </span>
  );
}
