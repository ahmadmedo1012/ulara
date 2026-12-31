/**
 * useConversationHistory — reaching past the newest 50 conversations:
 * older pages and server-side title search. The server lists and
 * searches the newest 500 only, so nothing here may claim «all».
 *
 * It lives in the page, not the sidebar: the phone drawer and the
 * collapsed column unmount the sidebar.
 */
import { useEffect, useRef, useState } from 'react';
import { fetchAiConversationPage, type AiConversation } from '../../hooks/resources/ai';
import { normalizeArabicSearch } from '../../lib/search';

const HISTORY_PAGE = 50;
export const HISTORY_LIMIT = 500;
const SEARCH_DELAY_MS = 300;

interface Found {
  q: string;
  rows: AiConversation[];
  nextCursor: string | null;
}

function unique(rows: AiConversation[], removed: ReadonlySet<string>): AiConversation[] {
  const seen = new Set(removed);
  return rows.filter((r) => !seen.has(r.id) && Boolean(seen.add(r.id)));
}

/* The server restarts from the top on a cursor it no longer has, so a
 * deleted one is replaced by the oldest row still held. */
function resumeFrom(cursor: string, held: AiConversation[], removed: ReadonlySet<string>): string {
  if (!removed.has(cursor)) return cursor;
  const left = unique(held, removed);
  if (left.length === 0) return '';
  const at = (c: AiConversation) => c.lastMessageAt ?? c.createdAt;
  return left.reduce((a, b) => (at(b) < at(a) || (at(b) === at(a) && b.id < a.id) ? b : a)).id;
}

export function useConversationHistory(newest: AiConversation[]) {
  const [query, setQuery] = useState('');
  const [older, setOlder] = useState<AiConversation[]>([]);
  /* undefined = no walk yet · null = nothing further. */
  const [cursor, setCursor] = useState<string | null | undefined>();
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  /* Older pages and search results are copies held here, not refetched. */
  const [titles, setTitles] = useState<ReadonlyMap<string, string>>(new Map());
  const [found, setFound] = useState<Found | null>(null);
  const [pending, setPending] = useState<'older' | 'search' | null>(null);
  const [failed, setFailed] = useState<'older' | 'search' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const inFlight = useRef(false);

  const q = query.trim().slice(0, 120);

  useEffect(() => {
    setFailed((f) => (f === 'search' ? null : f));
    if (!q) {
      setPending((p) => (p === 'search' ? null : p));
      return;
    }
    const abort = new AbortController();
    setPending('search');
    const timer = window.setTimeout(() => {
      fetchAiConversationPage({ q, cursor: '' }, abort.signal)
        .then((page) => {
          if (abort.signal.aborted) return;
          /* No meta: the server ignored `q`, so its rows are not results. */
          setFound(page.paged ? { q, rows: page.rows, nextCursor: page.nextCursor } : null);
          setPending(null);
        })
        .catch(() => {
          if (abort.signal.aborted) return;
          setFailed('search');
          setPending(null);
        });
    }, SEARCH_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [q, attempt]);

  const results = q && found?.q === q ? found : null;
  const retitle = (list: AiConversation[]) =>
    list.map((c) => (titles.has(c.id) ? { ...c, title: titles.get(c.id)! } : c));
  const loaded = retitle(unique([...newest, ...older], removed));
  const wanted = normalizeArabicSearch(q);
  /* Loaded rows filter at once; server results replace them on arrival. */
  const rows = results
    ? retitle(unique(results.rows, removed))
    : wanted
      ? loaded.filter((c) => normalizeArabicSearch(c.title ?? 'محادثة').includes(wanted))
      : loaded;

  const hasMore = results
    ? results.nextCursor !== null
    : !q && (cursor === undefined ? newest.length >= HISTORY_PAGE : cursor !== null);

  const loadMore = async () => {
    if (inFlight.current) return;
    const held = results ? results.rows : [...newest, ...older];
    const last = results ? results.nextCursor : (cursor ?? newest[newest.length - 1]?.id);
    if (!last) return;
    const from = resumeFrom(last, held, removed);
    inFlight.current = true;
    setFailed(null);
    const kind = results ? 'search' : 'older';
    setPending(kind);
    try {
      const page = await fetchAiConversationPage({ ...(results && { q: results.q }), cursor: from });
      const next = page.paged ? page.nextCursor : null;
      if (results) {
        setFound((f) =>
          f?.q === results.q
            ? { q: f.q, rows: [...f.rows, ...(page.paged ? page.rows : [])], nextCursor: next }
            : f,
        );
      } else {
        /* Keep the newest rows as they were too: a new chat pushes one
         * out of the live list, and no later page would bring it back. */
        setOlder((prev) => unique([...prev, ...newest, ...(page.paged ? page.rows : [])], new Set()));
        setCursor(next);
      }
    } catch {
      setFailed(kind);
    } finally {
      inFlight.current = false;
      setPending((p) => (p === kind ? null : p));
    }
  };

  return {
    query,
    setQuery,
    rows,
    total: loaded.length,
    searched: results !== null,
    hasMore,
    pending,
    failed,
    loadMore: () => void loadMore(),
    retry: () => {
      /* A failed first search reruns; a failed page asks for that page. */
      if (failed === 'search' && !results) {
        setFailed(null);
        setAttempt((n) => n + 1);
      } else {
        void loadMore();
      }
    },
    rename: (id: string, title: string) => setTitles((prev) => new Map(prev).set(id, title)),
    remove: (id: string) => setRemoved((prev) => new Set(prev).add(id)),
  };
}

export type ConversationHistory = ReturnType<typeof useConversationHistory>;
