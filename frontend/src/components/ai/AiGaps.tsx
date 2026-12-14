/**
 * components/ai/AiGaps.tsx — the mastery-gaps context strip (r351
 * AI-3, student-only): the top-3 priority gaps as one-tap question
 * cards above the chat surface. The whole card is the button (the old
 * in-card «اسأل المساعد…» CTA line was a label duplicating the tap);
 * the percentage rides dir="ltr" so the bidi algorithm can never
 * split «42%» into «%200»-style debris inside the RTL row.
 */
import { formatPctValue } from '../../utils/numbers';
import { AlertCircle } from 'lucide-react';
import { Icon } from '../Icon';
import { Skeleton } from '../primitives/States';

/* r351 A3 debt-pay: the gap row shape stays file-local (no importer
 * anywhere — src or tests; the knip ratchet pinned it as unused debt
 * the day it shipped). */
interface AiGap {
  conceptId: string;
  conceptName: string;
  courseName: string;
  level: number;
}

export function AiGapsSkeleton() {
  return (
    <div className="ai-gaps" aria-busy="true" aria-live="polite">
      <div className="ai-gaps-head">
        <h2 className="ai-side-label">فجواتك</h2>
      </div>
      <div className="ai-gaps-row">
        {[0, 1, 2].map((i) => (
          <div key={i} className="ai-gap-card" aria-hidden>
            <Skeleton width="60%" height={10} />
            <Skeleton width="80%" height={14} />
            <Skeleton width="45%" height={10} />
          </div>
        ))}
      </div>
    </div>
  );
}

interface AiGapsProps {
  gaps: AiGap[];
  busy: boolean;
  onAsk: (conceptName: string) => void;
}

export function AiGaps({ gaps, busy, onAsk }: AiGapsProps) {
  /* r425 FS2b — the weakest gap (lowest level) gets a one-tap ask in
   * the head: the student need not hunt the smallest percentage. */
  const weakest = gaps.reduce<AiGap | null>(
    (acc, g) => (acc === null || g.level < acc.level ? g : acc),
    null,
  );
  return (
    <div className="ai-gaps">
      <div className="ai-gaps-head">
        <h2 className="ai-side-label">فجواتك</h2>
        <p className="ai-gaps-hint">اضغط مفهومًا لطرحه على المساعد</p>
        {weakest && (
          <button
            type="button"
            className="btn ghost sm ai-gaps-weakest"
            onClick={() => onAsk(weakest.conceptName)}
            disabled={busy}
          >
            اسأل عن الأضعف: {weakest.conceptName}
          </button>
        )}
      </div>
      <div className="ai-gaps-row">
        {gaps.slice(0, 3).map((g) => (
          <button
            key={g.conceptId}
            type="button"
            className="ai-gap-card"
            onClick={() => onAsk(g.conceptName)}
            disabled={busy}
          >
            {/* r380 (axe `label-content-name-mismatch`): the card's own
                text — course and percentage included — names it; the
                verb rides a visually-hidden prefix instead of an
                aria-label that contradicted that text. */}
            <span className="sr-only">اسأل المساعد عن: </span>
            <div className="ai-gap-head">
              <Icon icon={AlertCircle} size={16} className="ai-gap-warn" />
              <span className="text-xxs text-subtle">{g.courseName}</span>
              {/* dir="ltr": the digits+percent stay one visual unit —
                  the bare «NN%» inside an RTL row could otherwise
                  shatter into mirrored debris. */}
              <span className="ai-gap-pct" dir="ltr">{formatPctValue(g.level * 100, 0)}</span>
            </div>
            <div className="ai-gap-name">{g.conceptName}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
