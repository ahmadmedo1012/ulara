/**
 * components/ai/AiSidebar.tsx — the side column (r351 AI-3): the
 * conversations list (open / current marker / two-step delete) and
 * the suggested prompts. Quiet labels, no section numerals — the chat
 * page is one surface, not a numbered report.
 */
import { useMemo, useState } from 'react';
import { AlertCircle, MessageSquareText, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Card, AlertRow } from '../primitives';
import { Skeleton } from '../primitives/States';
import { EmptyCell } from '../student';
import { Icon } from '../Icon';
import { formatRelativeAr } from '../../lib/format';
import { normalizeArabicSearch } from '../../lib/search';
import type { AiConversation } from '../../hooks/resources/ai';

/* Local (de-exported in the r351 A3 debt-pay): no importer anywhere —
 * the component is consumed as JSX via the barrel, never as a type. */
interface AiSidebarProps {
  conversations: AiConversation[];
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
  deleteError: string | null;
  deletePending: boolean;
  conversationId?: string;
  confirmDeleteId: string | null;
  busy: boolean;
  suggestions: readonly string[];
  /* r405 W6 — false while the canvas carries the welcome deck (the
   * greeting-only state): the starters get ONE seat, the in-canvas
   * deck; this card returns with the first real exchange. */
  showSuggestions?: boolean;
  onOpen: (id: string) => void;
  onNew: () => void;
  onAskDelete: (id: string | null) => void;
  onDelete: (id: string) => void;
  onSuggestion: (q: string) => void;
}

export function AiSidebar({
  conversations,
  isPending,
  isError,
  refetch,
  deleteError,
  deletePending,
  conversationId,
  confirmDeleteId,
  busy,
  suggestions,
  showSuggestions = true,
  onOpen,
  onNew,
  onAskDelete,
  onDelete,
  onSuggestion,
}: AiSidebarProps) {
  /* r425 FS2 — conversation search: the list filters by title as the
   * student types (Arabic substring, case inherent). Local state —
   * no fetch; the column already holds every conversation. */
  const [query, setQuery] = useState('');
  const visibleConversations = useMemo(() => {
    const q = normalizeArabicSearch(query.trim());
    if (!q) return conversations;
    return conversations.filter((c) => normalizeArabicSearch(c.title ?? 'محادثة').includes(q));
  }, [conversations, query]);
  return (
    /* R359 final: a plain div, not <aside> — the column lives INSIDE the
     * route's <main>, and axe's landmark-complementary-is-top-level rule
     * (rightly) demands complementary landmarks sit at top level. The
     * sheet column carries no independent landmark semantics; the h2
     * labels inside keep the structure honest. */
    <div className="ai-side">
      <div className="ai-side-head">
        <h2 className="ai-side-label">محادثاتك</h2>
        <button type="button" className="btn ghost sm" onClick={onNew} disabled={busy}>
          <Icon icon={Plus} size={16} />
          جديدة
        </button>
      </div>
      {conversations.length > 0 && (
        <div className="ai-conv-search">
          <Icon icon={Search} size={16} aria-hidden />
          <input
            type="search"
            className="ai-conv-search-input"
            placeholder="ابحث في محادثاتك…"
            aria-label="ابحث في محادثاتك"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      {conversations.length >= 50 && (
        /* GET /ai/conversations is capped at 50: say what search covers. */
        <p className="ai-empty-note">تظهر أحدث 50 محادثة فقط، والبحث ضمنها.</p>
      )}
      <Card className="ai-conv-card">
        {isPending ? (
          <div className="flex-col gap-2" aria-busy="true" aria-live="polite">
            {[0, 1, 2].map((i) => (
              <div key={i} className="list-row" aria-hidden>
                <div className="list-row-body">
                  <Skeleton width="70%" height={12} />
                  <Skeleton width="35%" height={10} />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <AlertRow
            color="red"
            icon={AlertCircle}
            title="تعذَّر تحميل المحادثات"
            actions={
              <button type="button" className="btn ghost sm" onClick={refetch}>
                <Icon icon={RefreshCw} size={16} />
                إعادة المحاولة
              </button>
            }
          />
        ) : conversations.length === 0 ? (
          /* The family's reserved-but-empty region (the §B2 hatched
           * cell) — r351 AI-3: the SHORT copy (one label, one note). */
          <EmptyCell label="لا محادثات بعد" note="ابدأ بسؤال وستظهر هنا." />
        ) : visibleConversations.length === 0 ? (
          <EmptyCell label="لا نتائج مطابقة" note="جرّب كلمة أخرى أو امسح البحث." />
        ) : (
          <div className="flex-col">
            {deleteError && (
              <div className="ai-conv-error-pad">
                <AlertRow color="red" icon={AlertCircle} title="تعذَّر حذف المحادثة" description={deleteError} />
              </div>
            )}
            {visibleConversations.map((c) => {
              const current = c.id === conversationId;
              const title = c.title ?? 'محادثة';
              const confirming = confirmDeleteId === c.id;
              return (
                <div key={c.id} className="list-row ai-conv-row" aria-current={current ? 'true' : undefined}>
                  <button
                    type="button"
                    className="list-row-body ai-conv-open"
                    onClick={() => onOpen(c.id)}
                    disabled={busy}
                  >
                    {/* r380 (axe `label-content-name-mismatch`): the row's
                        visible title + date name it; an aria-label that
                        dropped the date contradicted them. */}
                    <span className="sr-only">فتح محادثة:</span>{' '}
                    {current && <span className="ai-current-dot" aria-hidden />}
                    <span className="list-row-title ai-conv-title">{title}</span>
                    <span className="list-row-sub">{formatRelativeAr(c.createdAt)}</span>
                  </button>
                  {confirming ? (
                    <div className="ai-conv-actions">
                      <button
                        type="button"
                        className="btn danger sm"
                        onClick={() => onDelete(c.id)}
                        disabled={deletePending}
                        aria-disabled={deletePending || undefined}
                        title="سيُحذف سجلّ هذه المحادثة نهائيًا"
                      >
                        <Icon icon={Trash2} size={16} />
                        تأكيد
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => onAskDelete(null)}
                        disabled={deletePending}
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <div className="ai-conv-actions">
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => onAskDelete(c.id)}
                        disabled={busy || deletePending}
                        aria-label={`حذف محادثة: ${title}`}
                        title="حذف هذه المحادثة نهائيًا"
                      >
                        <Icon icon={Trash2} size={16} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {showSuggestions && (
        <>
          <h2 className="ai-side-label">أسئلة مقترحة</h2>
          <Card>
            <div className="flex-col gap-2">
              {suggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSuggestion(q)}
                  className="list-row"
                  disabled={busy}
                >
                  <Icon icon={MessageSquareText} size={16} />
                  <span className="list-row-body text-sm ai-suggestion-text">{q}</span>
                </button>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
