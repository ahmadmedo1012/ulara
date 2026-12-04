import type { LucideIcon } from 'lucide-react';
import { Icon } from '../Icon';

/** r389 Q5 — the role-page header glyph seat (decorative duotone icon).
 *  Place it as a direct flex sibling before the `.page-title-block`. */
export function PageGlyph({ icon }: { icon: LucideIcon }) {
  return (
    <span className="page-glyph icon-container icon-container--lg icon-chip icon-duo" aria-hidden="true">
      <Icon icon={icon} size={24} />
    </span>
  );
}
