/**
 * components/ai/AiSidebar.tsx — the side column (r351 AI-3): the
 * conversations list (open / current marker / two-step delete) and
 * the suggested prompts. Quiet labels, no section numerals — the chat
 * page is one surface, not a numbered report.
 */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, MessageSquareText, Plus, Pencil, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Card, AlertRow } from '../primitives';
import { Skeleton } from '../primitives/States';
import { EmptyCell } from '../student';
import { Icon } from '../Icon';
import { apiErrorMessage, formatRelativeAr } from '../../lib/format';
import { normalizeArabicSearch } from '../../lib/search';
import type { AiConversation } from '../../hooks/resources/ai';
import { HISTORY_LIMIT, type ConversationHistory } from './useConversationHistory';

/* Calendar days, not 24h windows: «أمس» means yesterday's date. */
function dayGroup(createdAt: string, now = new Date()): string {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  const age = day(now) - day(new Date(createdAt));
  if (age <= 0) return 'اليوم';
  if (age === 1) return 'أمس';
  return age < 7 ? 'آخر 7 أيام' : 'أقدم';
}

/* Local (de-exported in the r351 A3 debt-pay): no importer anywhere —
 * the component is consumed as JSX via the barrel, never as a type. */
interface AiSidebarProps {
  conversations: AiConversation[];
  /** Older pages and server search; without it the list filters locally. */
  history?: ConversationHistory;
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
  /** Saves a new title; rejects when the server refuses it. */
  onRename?: (id: string, title: string) => Promise<void>;
  onSuggestion: (q: string) => void;
}

export function AiSidebar({
  conversations,
  history,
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
  onRename,
  onSuggestion,
}: AiSidebarProps) {
  const [edit, setEdit] = useState<{ id: string; title: string; saving: boolean; error: string | null } | null>(null);
  /* The form replaces the row, so focus goes back to its pencil after. */
  const refocus = useRef<string | null>(null);
  const pencils = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    if (edit || !refocus.current) return;
    pencils.current.get(refocus.current)?.focus();
    refocus.current = null;
  }, [edit]);
  const closeEdit = (id: string) => {
    refocus.current = id;
    setEdit(null);
  };
  const saveEdit = async () => {
    if (!edit || edit.saving || !onRename) return;
    const { id } = edit;
    const title = edit.title.trim();
    if (!title) return;
    setEdit({ ...edit, saving: true, error: null });
    try {
      await onRename(id, title);
      closeEdit(id);
    } catch (err) {
      setEdit((e) => (e?.id === id ? { ...e, saving: false, error: apiErrorMessage(err, 'لم يُحفظ العنوان. حاول مرة أخرى.') } : e));
    }
  };
  /* r425 FS2 — conversation search. Loaded titles filter as the student
   * types; `history` adds the server's answer and the older pages. */
  const [localQuery, setLocalQuery] = useState('');
  const localRows = useMemo(() => {
    const q = normalizeArabicSearch(localQuery.trim());
    if (!q) return conversations;
    return conversations.filter((c) => normalizeArabicSearch(c.title ?? 'محادثة').includes(q));
  }, [conversations, localQuery]);
  const query = history ? history.query : localQuery;
  const setQuery = history ? history.setQuery : setLocalQuery;
  const visibleConversations = history ? history.rows : localRows;
  const total = history ? history.total : conversations.length;
  const searching = query.trim() !== '';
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
      {total > 0 && (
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
      {searching && history?.searched && (
        <p className="ai-empty-note" role="status">البحث ضمن أحدث {HISTORY_LIMIT} محادثة.</p>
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
        ) : total === 0 ? (
          /* The family's reserved-but-empty region (the §B2 hatched
           * cell) — r351 AI-3: the SHORT copy (one label, one note). */
          <EmptyCell label="لا محادثات بعد" note="ابدأ بسؤال وستظهر هنا." />
        ) : visibleConversations.length === 0 ? (
          history?.pending === 'search' ? (
            <p className="ai-empty-note" role="status">جارٍ البحث…</p>
          ) : (
            <EmptyCell label="لا نتائج مطابقة" note="جرّب كلمة أخرى أو امسح البحث." />
          )
        ) : (
          <div className="flex-col">
            {deleteError && (
              <div className="ai-conv-error-pad">
                <AlertRow color="red" icon={AlertCircle} title="تعذَّر حذف المحادثة" description={deleteError} />
              </div>
            )}
            {visibleConversations.map((c, i) => {
              const group = dayGroup(c.lastMessageAt ?? c.createdAt);
              const prev = visibleConversations[i - 1];
              const current = c.id === conversationId;
              const title = c.title ?? 'محادثة';
              const confirming = confirmDeleteId === c.id;
              return (
                <Fragment key={c.id}>
                {(!prev || dayGroup(prev.lastMessageAt ?? prev.createdAt) !== group) && <h3 className="ai-conv-group">{group}</h3>}
                {edit?.id === c.id ? (
                <form
                  className="ai-conv-rename"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveEdit();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && !edit.saving) closeEdit(c.id);
                  }}
                >
                  <input
                    className="ai-conv-rename-input"
                    aria-label="عنوان المحادثة"
                    value={edit.title}
                    maxLength={120}
                    autoFocus
                    dir="auto"
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                  />
                  <div className="ai-conv-actions">
                    <button type="submit" className="btn accent sm" disabled={edit.saving || !edit.title.trim()}>
                      {edit.saving ? 'جارٍ الحفظ…' : 'حفظ'}
                    </button>
                    <button type="button" className="btn ghost sm" onClick={() => closeEdit(c.id)} disabled={edit.saving}>
                      إلغاء
                    </button>
                  </div>
                  {edit.error && <p className="ai-conv-rename-error" role="alert">{edit.error}</p>}
                </form>
                ) : (
                <div className="list-row ai-conv-row" aria-current={current ? 'true' : undefined}>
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
                    <span className="list-row-sub">{formatRelativeAr(c.lastMessageAt ?? c.createdAt)}</span>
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
                      {onRename && (
                        <button
                          ref={(el) => {
                            if (el) pencils.current.set(c.id, el);
                            else pencils.current.delete(c.id);
                          }}
                          type="button"
                          className="btn ghost sm"
                          onClick={() => {
                            onAskDelete(null);
                            setEdit({ id: c.id, title: c.title ?? '', saving: false, error: null });
                          }}
                          disabled={busy || deletePending || edit?.saving}
                          aria-label={`إعادة تسمية: ${title}`}
                          title="إعادة تسمية"
                        >
                          <Icon icon={Pencil} size={16} />
                        </button>
                      )}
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
                )}
                </Fragment>
              );
            })}
          </div>
        )}
      </Card>

      {history?.failed ? (
        <div role="alert">
          <AlertRow
            color="red"
            icon={AlertCircle}
            title={history.failed === 'search' ? 'تعذَّر البحث في المحادثات الأقدم' : 'تعذَّر تحميل المحادثات الأقدم'}
            actions={
              <button type="button" className="btn ghost sm ai-history-more" onClick={history.retry}>
                <Icon icon={RefreshCw} size={16} />
                إعادة المحاولة
              </button>
            }
          />
        </div>
      ) : history?.hasMore ? (
        <button
          type="button"
          className="btn ghost sm ai-history-more"
          onClick={history.loadMore}
          disabled={history.pending !== null}
        >
          {history.pending ? 'جارٍ التحميل…' : searching ? 'نتائج أقدم' : 'محادثات أقدم'}
        </button>
      ) : !searching && total >= HISTORY_LIMIT ? (
        <p className="ai-empty-note">تظهر هنا أحدث {HISTORY_LIMIT} محادثة فقط.</p>
      ) : null}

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
