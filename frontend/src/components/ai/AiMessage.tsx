/**
 * components/ai/AiMessage.tsx — one transcript row (r351 AI-3):
 * the role label, the bubble (markdown-lite reply / verbatim user
 * text), the source chips (the citations' referent), the recoverable
 * error row, the streaming caret, the per-turn engine tags, and the
 * per-answer affordances (copy / thumbs / regenerate). Purely
 * presentational — the page owns every handler.
 */
import { useTenantWords } from '../../hooks/useTenantWords';
import {
  Bot,
  Check,
  Copy,
  RefreshCw,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  UserRound,
} from 'lucide-react';
import { Icon } from '../Icon';
import { AiReply } from './AiReply';
import { useAuthStore } from '../../stores/auth.store';
import type { AiCitation } from '../../lib/ai-stream';
import { citationHref, type ChatMsg } from './chat';

function RoleLabel({ who }: { who: 'bot' | 'user' }) {
  return (
    <span className="r305ai-role">
      <Icon icon={who === 'bot' ? Bot : UserRound} size={16} />
      {who === 'bot' ? 'المساعد' : 'أنت'}
    </span>
  );
}

/** User text renders VERBATIM (typed by a human, no markup to strip). */
function Multiline({ children }: { children: string }) {
  return (
    <>
      {children.split('\n').map((line, i) => (
        <p key={i} className={line ? 'r305ai-line' : 'r305ai-line r305ai-line--breath'} dir="auto">
          {line}
        </p>
      ))}
    </>
  );
}

/** The source chips — the referent of the reply's inline «المصدر:
 * [رقم]» citations (r351 AI-2/AI-3 parity with the mobile chips):
 * a chip WITH a url is an openable anchor (deep link to the
 * material); a chip without one is informational (its title carries
 * the locator). The index rides in mono — the same [رقم] the answer
 * itself prints. */
function CitationChips({ citations }: { citations: AiCitation[] }) {
  const role = useAuthStore((st) => st.user?.role);
  return (
    <div className="ai-cite-row" aria-label="المصادر">
      {citations.map((c) => {
        const href = citationHref(c.url, role);
        const label = (
          <>
            <span className="ai-cite-index">[{c.index}]</span>
            {c.title}
            {c.locator && <span className="ai-cite-index">{c.locator}</span>}
          </>
        );
        if (href) {
          return (
            <div key={c.index} className="ai-cite-item">
              <a
                className="ai-cite-chip"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                title={c.locator ?? c.title}
              >
                {label}
              </a>
              {/* The excerpt can be checked before leaving the chat. */}
              {c.snippet && (
                <details className="ai-cite-source">
                  <summary className="ai-cite-peek" aria-label={`مقتطف [${c.index}]`}>
                    مقتطف
                  </summary>
                  <p className="ai-cite-snippet" dir="auto">{c.snippet}</p>
                </details>
              )}
            </div>
          );
        }
        /* No page to open: the excerpt itself is the source, one tap away
         * (a hover title never reaches a touch screen). */
        return c.snippet ? (
          <details key={c.index} className="ai-cite-source">
            <summary className="ai-cite-chip ai-cite-chip--info">{label}</summary>
            <p className="ai-cite-snippet" dir="auto">{c.snippet}</p>
          </details>
        ) : (
          <span key={c.index} className="ai-cite-chip ai-cite-chip--info">{label}</span>
        );
      })}
    </div>
  );
}

/* Local (de-exported in the r351 A3 debt-pay): no importer anywhere —
 * the component is consumed as JSX via the barrel, never as a type. */
interface AiMessageProps {
  msg: ChatMsg;
  index: number;
  /** No affordances on the greeting placeholder (no turn behind it). */
  greetingOnly: boolean;
  /** Regenerate belongs to the last completed answer alone. */
  isLastAnswer: boolean;
  busy: boolean;
  copied: boolean;
  /** Only the newest row may be re-sent: an older retry would answer out of order. */
  isLastRow?: boolean;
  onCopy: (index: number, text: string) => void;
  onRate: (index: number, messageId: string, rating: 1 | -1) => void;
  onRegenerate: (index: number) => void;
  onRetry: (index: number) => void;
}

export function AiMessage({
  msg: m,
  index: i,
  greetingOnly,
  isLastAnswer,
  busy,
  copied,
  isLastRow = true,
  onCopy,
  onRate,
  onRegenerate,
  onRetry,
}: AiMessageProps) {
  const words = useTenantWords({ passive: true });
  return (
    <div className={`chat-msg ${m.role}`}>
      <RoleLabel who={m.role} />
      {m.error ? (
        /* r431 slice 12 (inventory-2 #1) — the envelope machine code is
           support/diagnostic data, never visible user copy: the same
           Arabic-first voice law that took the code out of States'
           ErrorState in slice 1 (no UPPER_SNAKE runs inside Arabic
           copy, and screen readers never read it aloud). The code
           rides as `data-support-code` on the alert row instead of a
           rendered chip, so support can still read it from the DOM;
           the Arabic message and the retry verb are unchanged. */
        <div className="chat-error" role="alert" data-support-code={m.code || undefined}>
          <span>{m.text}</span>
          {m.retryText && !busy && isLastRow && (
            <button type="button" className="chat-retry" onClick={() => onRetry(i)}>
              <Icon icon={RefreshCw} size={16} />
              أعد الإرسال
            </button>
          )}
        </div>
      ) : (
        <div className="chat-bubble">
          {m.role === 'bot' ? <AiReply text={m.text} /> : <Multiline>{m.text}</Multiline>}
          {m.streaming && <span className="ai-stream-cursor" aria-hidden />}
          {m.interrupted && (
            <div className="ai-interrupted" role="status">
              <span>
                {m.interrupted === 'stopped'
                  ? 'أوقفتَ الردّ قبل اكتماله.'
                  : 'هذا الردّ غير مكتمل.'}
              </span>
              {m.retryText && !busy && isLastRow && (
                <button type="button" className="chat-retry" onClick={() => onRetry(i)}>
                  <Icon icon={RefreshCw} size={16} />
                  اسأل مجدّدًا
                </button>
              )}
            </div>
          )}
          {!m.streaming && m.role === 'bot' && m.citations && m.citations.length > 0 && (
            <CitationChips citations={m.citations} />
          )}
          {/* An external model that retrieved nothing says so, or its
              answer reads like one grounded in course material. */}
          {!m.streaming && !m.notice && (m.unsourced || (m.engine && m.engine !== 'local' && m.citations?.length === 0)) && (
            <p className="ai-no-source">{words.provider ? 'لا مصدر من الدورات لهذا الردّ.' : 'لا مصدر من المقرّرات لهذا الردّ.'}</p>
          )}
          {m.notice && (
            <div className="font-mono text-xxs ai-engine-tag" role="status">
              {m.notice}
            </div>
          )}
          {(m.model ?? m.engine) && (
            <div className="font-mono text-xxs text-subtle ai-engine-tag">
              {m.model ?? m.engine}
            </div>
          )}
          {m.role === 'bot' && !greetingOnly && !m.streaming && m.text.trim().length > 0 && (
            /* r380 (axe 4.14 `label-content-name-mismatch`): a control
               whose accessible name omits its own visible text is a
               violation — so «تم النسخ» names the copied state and the
               regenerate button is named by its visible «إعادة توليد». */
            <div className="ai-msg-actions">
              <button
                type="button"
                className="ai-msg-action"
                onClick={() => onCopy(i, m.text)}
                aria-label={copied ? 'تم النسخ' : 'نسخ الردّ'}
                title="نسخ الردّ"
              >
                <Icon icon={copied ? Check : Copy} size={16} />
                {copied && <span className="ai-msg-action-note">تم النسخ</span>}
              </button>
              {m.messageId && (
                <>
                  <button
                    type="button"
                    className="ai-msg-action"
                    onClick={() => onRate(i, m.messageId!, 1)}
                    aria-label="ردّ مفيد"
                    aria-pressed={m.rating === 1 || undefined}
                    title="ردّ مفيد"
                  >
                    <Icon icon={ThumbsUp} size={16} />
                  </button>
                  <button
                    type="button"
                    className="ai-msg-action"
                    onClick={() => onRate(i, m.messageId!, -1)}
                    aria-label="ليس ردًّا مفيدًا"
                    aria-pressed={m.rating === -1 || undefined}
                    title="ليس ردًّا مفيدًا"
                  >
                    <Icon icon={ThumbsDown} size={16} />
                  </button>
                </>
              )}
              {isLastAnswer && (
                <button
                  type="button"
                  className="ai-msg-action"
                  onClick={() => onRegenerate(i)}
                  aria-label="إعادة توليد"
                  title="إعادة توليد الردّ"
                  disabled={busy}
                >
                  <Icon icon={RotateCcw} size={16} />
                  إعادة توليد
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
