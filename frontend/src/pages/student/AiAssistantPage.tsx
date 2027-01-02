import { useState, useRef, useEffect } from 'react';
import { useTenantWords } from '../../hooks/useTenantWords';
import { MessageSquareText, AlertCircle, ArrowDown, ArrowLeft, History, Plus } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { AlertRow, Badge } from '../../components/primitives';
import { Skeleton } from '../../components/primitives/States';
import { PageFrame, PageHeader } from '../../components/patterns';
import { useReducedMotion } from '../../components/motion';
import { useAuthStore, useInstitutionScope } from '../../stores/auth.store';
import { useIsNarrowLayout } from '../../hooks/useIsNarrowLayout';
import {
  useAiChat,
  useAiConfig,
  useGaps,
  useAiConversations,
  useDeleteAiConversation,
  fetchAiConversationMessages,
} from '../../hooks/useResources';
import { renameAiConversation } from '../../hooks/resources/ai';
import { apiErrorMessage, countAr } from '../../lib/format';
/* r323 B1.1 — the SSE streaming client (lib/ai-stream): fetch +
 * ReadableStream consumption, the pure frame parser, the typed
 * pre-stream HTTP error, the per-answer feedback call, and the daily
 * quota phrase matcher. The JSON mutation (useAiChat) STAYS as the
 * fallback transport — same endpoint, same engine, honestly labeled. */
import {
  AiStreamHttpError,
  canStreamAi,
  isDailyQuotaMessage,
  sendAiFeedback,
  streamAiChat,
} from '../../lib/ai-stream';
import { queryClient } from '../../lib/queryClient';
/* r351 AI-3 — the page is orchestration only; every presentational
 * piece lives in components/ai/* and the copy/tables in chat.ts. */
import {
  AiMessage,
  AiComposer,
  AiSidebar,
  AiHistoryDrawer,
  AiGaps,
  AiGapsSkeleton,
} from '../../components/ai';
import { useConversationHistory } from '../../components/ai/useConversationHistory';
import {
  LOCAL_GREETING_STUDENT,
  LOCAL_GREETING_OTHER,
  REAL_GREETING_STUDENT,
  REAL_GREETING_OTHER,
  STUDENT_SUGGESTIONS,
  OTHER_SUGGESTIONS,
  PRIVACY_DISCLOSURE,
  DAILY_QUOTA_FALLBACK_NOTE,
  QUOTA_UNKNOWN,
  transcriptFromRows,
  apiErrorCode,
  type ChatMsg,
} from '../../components/ai/chat';
import '../../styles/ai.css'; /* r261: سطح المحادثة المركّز — البنية الجديدة فقط */
import '../../styles/shared/ds-research.css'; /* R305-A7 «ds»: لغة العائلة التقنيّة — يُستورد مباشرة بعد ai.css (عقد §0؛ يغذّي .r305rp .r305ai-* و سكة الإدخال) */
import '../../styles/student/pages.css'; /* EmptyCell (البطاقة المفرّغة للائحة المحادثات الفارغة) */
/* r405 W6 — the welcome register (the greeting-only canvas). */
import '../../styles/student/student-ai.css';
// r405 W6 contract: the welcome register (.r405-ai-welcome-*) lives in
// student-alerts.css whose header says «imported by AiAssistantPage» —
// the import was missing, so the welcome cards shipped unstyled
// (inline-block stack, clipped reads). Scoped selectors, safe here.
import '../../styles/student/student-alerts.css';

/** GET /ai/conversations/:id/messages returns the newest 200 rows. */
const TRANSCRIPT_LIMIT = 200;

/** A conversation switch in flight / failed. */
type ConvLoad =
  | { phase: 'idle' }
  | { phase: 'loading'; id: string }
  | { phase: 'error'; id: string; message: string };

/* The transcript is session state that belongs to one account in one
 * institution. Keying on both unmounts it on a switch, which aborts any
 * stream in flight, so nothing from the old context can land in the new. */
export default function AiAssistantPage() {
  const userId = useAuthStore((s) => s.user?.id);
  const institution = useInstitutionScope();
  return <AiAssistantSession key={`${userId ?? ''}:${institution ?? ''}`} />;
}

/* The shared greeting and prompts, in a training provider's words. */
const providerAsk = (text: string) => text.replace('ومقرّراتك', 'ودوراتك').replace('وتنظيم المقرّرات', 'وتنظيم الدورات').replace('فهم الطلاب', 'فهم المتدرّبين');

function AiAssistantSession() {
  const words = useTenantWords({ passive: true });
  const user = useAuthStore((s) => s.user);
  const chat = useAiChat();
  const gaps = useGaps();
  const conversations = useAiConversations();
  const delConversation = useDeleteAiConversation();
  const history = useConversationHistory(conversations.data ?? []);
  /* Which engine answers — drives the badge, the one-line description
   * and the greeting. Any non-local, non-null label is a REAL external
   * LLM; the label itself stays honest (gemini/openrouter/openai/…). */
  const aiConfig = useAiConfig();
  const isRealLlm = aiConfig.data?.provider != null && aiConfig.data.provider !== 'local';
  const reducedMotion = useReducedMotion();
  const [conversationId, setConversationId] = useState<string | undefined>();
  const isStudent = user?.role === 'STUDENT';
  const universityGreeting = isRealLlm
    ? isStudent
      ? REAL_GREETING_STUDENT
      : REAL_GREETING_OTHER
    : isStudent
      ? LOCAL_GREETING_STUDENT
      : LOCAL_GREETING_OTHER;
  const greeting = words.provider ? providerAsk(universityGreeting) : universityGreeting;
  const suggestions = isStudent ? STUDENT_SUGGESTIONS : words.provider ? OTHER_SUGGESTIONS.map(providerAsk) : OTHER_SUGGESTIONS;
  const [messages, setMessages] = useState<ChatMsg[]>([{ role: 'bot', text: greeting }]);
  /* The transcript's initial greeting renders DERIVED from the config
   * (the state row is a placeholder instance): once the user sends
   * anything, the state-owned transcript takes over for good. */
  const transcript: ChatMsg[] =
    messages.length === 1 && messages[0]!.role === 'bot' && !messages[0]!.error
      ? [{ role: 'bot', text: greeting }]
      : messages;
  const [input, setInput] = useState('');
  const [convLoad, setConvLoad] = useState<ConvLoad>({ phase: 'idle' });
  /* Two-step delete confirm — clearing a conversation is destructive. */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /* History: an inline column on wide screens (collapsible), a drawer
   * below the layout breakpoint. */
  const narrow = useIsNarrowLayout(980);
  const [historyOpen, setHistoryOpen] = useState(false);
  /* Phones keep the gap strip folded so the conversation has the height. */
  const [gapsOpen, setGapsOpen] = useState(false);
  const [historyCollapsed, setHistoryCollapsed] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  /* The SSE streaming state machine. 'connecting' = the request is in
   * flight (no token yet); 'writing' = deltas are landing. The
   * AbortController rides a ref (stop cancels without a re-render). */
  const [streamPhase, setStreamPhase] = useState<'idle' | 'connecting' | 'writing'>('idle');
  const abortRef = useRef<AbortController | null>(null);
  /* The daily-quota card state + the last known remaining count. */
  const [quotaLimited, setQuotaLimited] = useState<string | null>(null);
  const [quotaRemaining, setQuotaRemaining] = useState<number>(QUOTA_UNKNOWN);
  /* Transient «تم النسخ» state for the per-answer copy affordance. */
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const copiedTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  /* Everything that could strand or duplicate an in-flight exchange is
   * disabled while a reply or a conversation switch is pending. */
  const replying = chat.isPending || streamPhase !== 'idle';
  const busy = replying || convLoad.phase === 'loading';
  /* Switching stays open while a conversation loads: the latest choice
   * wins and an earlier, slower answer is dropped. */
  const openSeq = useRef(0);
  const latest = useRef<{ conversationId?: string; loadingId?: string }>({});
  latest.current = {
    conversationId,
    loadingId: convLoad.phase === 'loading' ? convLoad.id : undefined,
  };
  const openingAtBottom = useRef(false);
  const [cut, setCut] = useState(false);

  /* a11y — the busy-window focus restore: disabling the FOCUSED control
   * drops focus to <body>; track the last focused element and hand
   * focus back when the window closes (only if genuinely stranded). */
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const track = () => {
      const el = document.activeElement;
      if (el instanceof HTMLElement && el !== document.body) lastFocusedRef.current = el;
    };
    document.addEventListener('focusin', track);
    return () => document.removeEventListener('focusin', track);
  }, []);
  useEffect(() => {
    if (busy) return;
    const memo = lastFocusedRef.current;
    if (!memo || !memo.isConnected) return;
    const active = document.activeElement;
    if (active === null || active === document.body) {
      memo.focus();
      lastFocusedRef.current = null;
    }
  }, [busy]);

  /* Auto-scroll only when the user is AT (or near ≤80px) the bottom —
   * a student scrolled up to reread is never yanked down. */
  const autoScroll = useRef(true);
  const handleScroll = () => {
    const el = scroller.current;
    if (!el) return;
    autoScroll.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 80;
    setShowJump(!autoScroll.current);
  };

  const jumpToLatest = () => {
    autoScroll.current = true;
    setShowJump(false);
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'auto' });
  };

  useEffect(() => {
    if (!autoScroll.current) return;
    /* The welcome state reads from the top: greeting first. */
    const welcome = messages.length === 1 && messages[0]!.role === 'bot';
    scroller.current?.scrollTo({
      top: welcome ? 0 : scroller.current.scrollHeight,
      /* A smooth scroll restarted per token never arrives, and its
       * mid-flight offset reads as «the reader scrolled away». */
      /* An opened history lands on its newest turn without travelling. */
      behavior: reducedMotion || streamPhase === 'writing' || openingAtBottom.current ? 'auto' : 'smooth',
    });
    openingAtBottom.current = false;
  }, [messages, chat.isPending, reducedMotion, streamPhase]);

  /* ── the reply delivery dispatcher ──────────────────────────────
   * The SAME user turn rides whichever transport the environment
   * supports, against the SAME endpoint (POST /ai/chat): STREAM
   * (default) then the JSON fallback for pre-stream transport
   * failures only — a REAL rejection renders honestly (re-asking
   * would double-consume the daily quota). */

  const openStreamingBubble = (streamed: { value: boolean }): void => {
    if (streamed.value) return;
    streamed.value = true;
    setStreamPhase('writing');
    setMessages((m) => [...m, { role: 'bot', text: '', streaming: true }]);
  };

  const appendToken = (delta: string): void => {
    setMessages((m) => {
      const next = [...m];
      const last = next.length - 1;
      if (last >= 0 && next[last]?.streaming) {
        next[last] = { ...next[last]!, text: next[last]!.text + delta };
      }
      return next;
    });
  };

  const deliverStreamed = async (t: string, regenerate?: true): Promise<void> => {
    const controller = new AbortController();
    abortRef.current = controller;
    setStreamPhase('connecting');
    setAnnouncement('');
    const streamed = { value: false };
    try {
      const done = await streamAiChat({
        conversationId,
        message: t,
        regenerate,
        signal: controller.signal,
        onToken: (delta) => {
          openStreamingBubble(streamed);
          appendToken(delta);
        },
      });
      // The SERVER's final turn replaces the client buffer (honest by
      // construction — the persisted answer is exactly what renders).
      openStreamingBubble(streamed);
      setMessages((m) => {
        const next = [...m];
        const last = next.length - 1;
        const finalMsg = {
          role: 'bot' as const,
          text: done.reply,
          engine: done.engine,
          model: done.model,
          citations: done.citations,
          notice: done.notice,
          messageId: done.messageId,
        };
        if (last >= 0 && next[last]?.streaming) {
          next[last] = finalMsg;
        } else {
          next.push(finalMsg);
        }
        return next;
      });
      setConversationId(done.conversationId);
      setAnnouncement('اكتمل ردّ المساعد.');
      if (typeof done.remaining === 'number') {
        setQuotaRemaining(done.remaining);
        setQuotaLimited(done.remaining <= 0 ? DAILY_QUOTA_FALLBACK_NOTE : null);
      }
      void queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
    } catch (err) {
      if (controller.signal.aborted) {
        // STOP: the server persists nothing for an aborted turn, so
        // whatever arrived stays marked incomplete and re-sendable.
        setMessages((m) => {
          const kept = m.filter((msg) => !msg.streaming);
          const partial = m.find((msg) => msg.streaming)?.text ?? '';
          return [...kept, { role: 'bot', text: partial, interrupted: 'stopped', retryText: t, regenerate }];
        });
        return;
      }
      if (err instanceof AiStreamHttpError) {
        // An expired access token: the JSON transport refreshes and re-sends.
        if (err.status === 401) throw err;
        // Tokens that arrived before a failure are not an answer.
        setMessages((m) =>
          m.map((msg) => (msg.streaming ? { role: 'bot', text: msg.text, interrupted: 'failed' } : msg)),
        );
        if (isDailyQuotaMessage(err.serverMessage)) {
          setQuotaLimited(err.serverMessage);
          return;
        }
        setMessages((m) => [
          ...m,
          { role: 'bot', text: err.serverMessage, error: true, retryText: t, regenerate, code: err.code },
        ]);
        return;
      }
      throw err;
    } finally {
      abortRef.current = null;
      setStreamPhase('idle');
    }
  };

  const deliverJson = async (t: string, regenerate?: true): Promise<void> => {
    try {
      const res = await chat.mutateAsync({ conversationId, message: t, ...(regenerate && { regenerate }) });
      setConversationId(res.conversationId);
      setMessages((m) => [
        ...m,
        {
          role: 'bot',
          text: res.reply,
          engine: res.engine,
          model: res.model,
          citations: res.citations,
          notice: res.notice,
          messageId: (res as { messageId?: string }).messageId,
        },
      ]);
    } catch (err) {
      const serverMsg = apiErrorMessage(err, '');
      if (serverMsg && isDailyQuotaMessage(serverMsg)) {
        setQuotaLimited(serverMsg);
        return;
      }
      setMessages((m) => [
        ...m,
        {
          role: 'bot',
          text: serverMsg || 'تعذَّر الاتصال بالمساعد الآن.',
          error: true,
          retryText: t,
          regenerate,
          code: apiErrorCode(err) ?? undefined,
        },
      ]);
    }
  };

  /* `regenerate` rides only «إعادة توليد» and «اسأل مجدّدًا». */
  const deliver = async (t: string, regenerate?: true): Promise<void> => {
    if (canStreamAi()) {
      try {
        await deliverStreamed(t, regenerate);
        return;
      } catch (err) {
        // Only a 401 escapes as typed; anything else failed before the
        // server answered, so the JSON transport may safely try.
        if (!(err instanceof AiStreamHttpError) && !(err instanceof TypeError)) throw err;
      }
    }
    await deliverJson(t, regenerate);
  };

  const send = async (text?: string) => {
    const t = (text ?? input).trim();
    if (!t || busy) return;
    autoScroll.current = true;
    setShowJump(false);
    setConvLoad({ phase: 'idle' });
    setMessages((m) => [...m, { role: 'user', text: t }]);
    setInput('');
    await deliver(t);
  };

  /* Retry a failed exchange IN PLACE: the failed row is removed and
   * the same prompt re-delivered — no duplicate question bubble. */
  const retryExchange = (index: number) => {
    const failed = messages[index];
    if (!failed?.retryText || busy) return;
    autoScroll.current = true;
    // The partial text of the same failed turn goes with its error row.
    const from = failed.error && messages[index - 1]?.interrupted ? index - 1 : index;
    setMessages((m) => m.slice(0, from));
    void deliver(failed.retryText, failed.interrupted === 'stopped' || failed.regenerate || undefined);
  };

  const stopStreaming = () => {
    /* The stop button unmounts under the keyboard user: hand focus to the
     * composer. Not on touch, where focusing would raise the keyboard. */
    if (window.matchMedia?.('(pointer: fine)').matches) {
      lastFocusedRef.current = document.querySelector<HTMLElement>('.ai-composer .chat-input');
    }
    abortRef.current?.abort();
  };

  const copyAnswer = (index: number, text: string) => {
    const clip = navigator.clipboard;
    if (!clip) return;
    clip
      .writeText(text)
      .then(() => {
        setCopiedIdx(index);
        if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
        copiedTimer.current = window.setTimeout(() => {
          setCopiedIdx((cur) => (cur === index ? null : cur));
          copiedTimer.current = null;
        }, 2000);
      })
      .catch(() => undefined);
  };

  const rateAnswer = (index: number, messageId: string, rating: 1 | -1) => {
    const previous = messages[index]?.rating;
    setMessages((m) => m.map((msg, j) => (j === index ? { ...msg, rating } : msg)));
    sendAiFeedback(messageId, rating).catch(() => {
      setMessages((m) => m.map((msg) => (msg.messageId === messageId ? { ...msg, rating: previous } : msg)));
    });
  };

  /* Regenerate the LAST answer: the question is re-delivered in the
   * SAME conversation while the local log swaps the old answer out. */
  const regenerateAnswer = (botIndex: number) => {
    if (busy) return;
    let question: string | undefined;
    for (let i = botIndex - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        question = messages[i]!.text;
        break;
      }
    }
    if (!question) return;
    setMessages((m) => m.slice(0, botIndex));
    void deliver(question, true);
  };

  /* Back to an empty conversation; a load still in flight is dropped. */
  const clearConversation = () => {
    openSeq.current += 1;
    setConversationId(undefined);
    setMessages([{ role: 'bot', text: greeting }]);
    setConvLoad({ phase: 'idle' });
    setCut(false);
  };

  const openConversation = async (id: string) => {
    if (replying) return;
    const loading = convLoad.phase === 'loading' ? convLoad.id : null;
    if (id === loading) return;
    if (id === conversationId) {
      // Choosing the one on screen again cancels the other load.
      if (loading) {
        openSeq.current += 1;
        setConvLoad({ phase: 'idle' });
      }
      return;
    }
    const seq = (openSeq.current += 1);
    setConfirmDeleteId(null);
    setCopiedIdx(null);
    autoScroll.current = true;
    setShowJump(false);
    setConvLoad({ phase: 'loading', id });
    try {
      const rows = await fetchAiConversationMessages(id);
      if (seq !== openSeq.current) return;
      openingAtBottom.current = true;
      setConversationId(id);
      setMessages(transcriptFromRows(rows, greeting));
      setCut(rows.length >= TRANSCRIPT_LIMIT);
      setConvLoad({ phase: 'idle' });
    } catch (err) {
      if (seq !== openSeq.current) return;
      setConvLoad({ phase: 'error', id, message: apiErrorMessage(err, 'تعذَّر فتح المحادثة.') });
    }
  };

  const startNewConversation = () => {
    if (replying) return;
    clearConversation();
    setConfirmDeleteId(null);
  };

  const deleteConversation = async (id: string) => {
    try {
      await delConversation.mutateAsync(id);
      history.remove(id);
      setConfirmDeleteId(null);
      if (id === latest.current.conversationId || id === latest.current.loadingId) clearConversation();
    } catch {
      setConfirmDeleteId(null);
    }
  };

  const renameConversation = async (id: string, title: string) => {
    const row = await renameAiConversation(id, title);
    history.rename(id, row.title ?? title);
    void queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
  };

  const askAboutGap = (conceptName: string) => {
    void send(`اشرح لي مفهوم «${conceptName}»: لديّ فجوة فيه.`);
  };

  const convList = conversations.data ?? [];

  /* The transcript's action-row context. */
  const greetingOnly = messages.length === 1 && messages[0]!.role === 'bot' && !messages[0]!.error;
  let lastAnswerIndex = -1;
  transcript.forEach((m, i) => {
    if (m.role === 'bot' && !m.error && !m.streaming && !m.interrupted && m.text.trim().length > 0) lastAnswerIndex = i;
    else if (m.role === 'user' || m.interrupted || m.error) lastAnswerIndex = -1;
  });

  const quotaRemainingLabel =
    quotaRemaining !== QUOTA_UNKNOWN
      ? countAr(quotaRemaining, [
          'سؤال واحد متبقٍّ اليوم',
          'سؤالان متبقّيان اليوم',
          'أسئلة متبقّية اليوم',
          'سؤالًا متبقّيًا اليوم',
        ])
      : null;

  const historyShown = narrow ? historyOpen : !historyCollapsed;
  const sidebar = (
    <AiSidebar
          conversations={convList}
          history={history}
          isPending={conversations.isPending}
          isError={conversations.isError}
          refetch={() => void conversations.refetch()}
          deleteError={
            delConversation.isError
              ? apiErrorMessage(delConversation.error, 'لم تُحذف المحادثة. حاول مرة أخرى.')
              : null
          }
          deletePending={delConversation.isPending}
          conversationId={convLoad.phase === 'loading' ? convLoad.id : conversationId}
          confirmDeleteId={confirmDeleteId}
          busy={replying}
          suggestions={suggestions}
          /* r405 W6 — one seat per state: while the canvas carries the
           * welcome deck, the sidebar suggestion card rests (the same
           * prompts may not own two visible seats); it returns with the
           * first real exchange. */
          showSuggestions={!(greetingOnly && !busy) && convLoad.phase !== 'loading'}
          onOpen={(id: string) => {
            setHistoryOpen(false);
            void openConversation(id);
          }}
          onNew={() => {
            setHistoryOpen(false);
            startNewConversation();
          }}
          onAskDelete={setConfirmDeleteId}
          onDelete={(id: string) => void deleteConversation(id)}
          onRename={renameConversation}
          onSuggestion={(q: string) => {
            setHistoryOpen(false);
            void send(q);
          }}
        />
  );

  return (
    /* r305rp: غلاف لغة العائلة التقنيّة — مقرّ أنماط r305ai-* (فقاعات
     * الردّ/السطور/الرقائق) من ds-research.css؛ الشريط العميق نفسه
     * تقاعد مع r351 AI-3 (الهدوء المقصود). */
    <div className="r305rp ai-page">
    <PageFrame>
      <PageHeader
        title="المساعد الذكيّ"
        description={
          isRealLlm
            ? words.provider ? 'نموذج لغويّ يرى إتقانك ودوراتك.' : 'نموذج لغويّ يرى إتقانك ومقرّراتك.'
            : 'مساعد تحليليّ محليّ بلا نموذج خارجيّ.'
        }
        actions={
          /* The badge names the real model when one answers — an LLM
           * badge on template replies (or the reverse) is a lie. */
          <Badge color="gold" icon={MessageSquareText}>{isRealLlm && aiConfig.data?.model ? aiConfig.data.model : 'AI'}</Badge>
        }
      />

      <div className="ai-layout" data-history={!narrow && historyCollapsed ? 'collapsed' : undefined}>
        <section className="ai-surface" aria-label="محادثتك مع المساعد" data-gaps={gapsOpen ? 'open' : 'closed'}>
          {/* The one honest disclosure of the real-engine mode (one
           * quiet line — the old banded head duplicated the header). */}
          <div className="ai-toolbar">
            <button
              type="button"
              className="btn ghost sm"
              data-testid="ai-history-toggle"
              aria-expanded={historyShown}
              onClick={() => (narrow ? setHistoryOpen(true) : setHistoryCollapsed((v) => !v))}
            >
              <Icon icon={History} size={16} />
              {narrow ? 'المحادثات' : historyCollapsed ? 'أظهر السجلّ' : 'أخفِ السجلّ'}
            </button>
            {(narrow || historyCollapsed) && (
              <button type="button" className="btn ghost sm" onClick={startNewConversation} disabled={replying}>
                <Icon icon={Plus} size={16} />
                محادثة جديدة
              </button>
            )}
            {gaps.data && gaps.data.length > 0 && (
              <button type="button" className="btn ghost sm ai-gaps-toggle" aria-expanded={gapsOpen} onClick={() => setGapsOpen((v) => !v)}>
                <Icon icon={AlertCircle} size={16} />
                <span>فجواتك (<bdi>{Math.min(gaps.data.length, 3)}</bdi>)</span>
              </button>
            )}
            {/* The one honest disclosure, beside the tools where it fits and
                under them where it does not. */}
            <div className="ai-toolbar-note">
              {isRealLlm && <p className="ai-privacy-line">{PRIVACY_DISCLOSURE}</p>}
              {/* r425 FS2 — the context line: what the assistant can see,
                  in one honest line (the gaps it reads, for students).
                  The remaining-quota count already rides the composer
                  (AiComposer's counter) — stating it twice would spend
                  the screen's words for no new information. */}
              {(isStudent && gaps.data && gaps.data.length > 0) && (
                <p className="ai-context-line" role="status">
                  {`يرى المساعد ${countAr(Math.min(gaps.data.length, 3), ['فجوة إتقان واحدة', 'فجوتَي إتقان', 'فجوات إتقان', 'فجوة إتقان'])} من فجواتك`}
                </p>
              )}
            </div>
          </div>
          {/* The mastery gaps stay one tap away in every state, as a single compact row. */}
          {gaps.isPending ? (
            <AiGapsSkeleton />
          ) : gaps.isError ? (
            <div className="ai-gaps" role="alert">
              <AlertRow
                color="red"
                icon={AlertCircle}
                title="تعذّر تحميل فجوات إتقانك"
                actions={(
                  <button
                    type="button"
                    className="chat-retry"
                    onClick={() => void gaps.refetch()}
                  >
                    إعادة المحاولة
                  </button>
                )}
              />
            </div>
          ) : gaps.data && gaps.data.length > 0 ? (
            <AiGaps gaps={gaps.data} busy={busy} onAsk={(concept) => { setGapsOpen(false); askAboutGap(concept); }} />
          ) : null}
          <div
            className="chat-area"
            ref={scroller}
            onScroll={handleScroll}
            role="log"
            tabIndex={0}
            aria-live={streamPhase === 'writing' ? 'off' : 'polite'}
            aria-label="سجلّ المحادثة مع المساعد"
            aria-busy={busy}
          >
            {convLoad.phase === 'loading' ? (
              <div aria-busy="true" aria-live="polite" className="flex-col gap-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="chat-msg bot" aria-hidden>
                    <span className="r305ai-role">المساعد</span>
                    <div className="chat-bubble ai-bubble-skeleton">
                      <Skeleton width={i === 1 ? '90%' : '60%'} height={12} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {cut && (
                  <p className="ai-cut-note">تظهر آخر {TRANSCRIPT_LIMIT} رسالة من هذه المحادثة.</p>
                )}
                {transcript.map((m, i) => (
                  <AiMessage
                    key={i}
                    msg={m}
                    index={i}
                    greetingOnly={greetingOnly}
                    isLastAnswer={i === lastAnswerIndex}
                    busy={busy}
                    copied={copiedIdx === i}
                    isLastRow={i === transcript.length - 1}
                    onCopy={copyAnswer}
                    onRate={rateAnswer}
                    onRegenerate={regenerateAnswer}
                    onRetry={retryExchange}
                  />
                ))}
                      {/* r405 W6 — the welcome register: while the transcript
                 * holds nothing but the greeting, the chat body carries
                 * the suggestions as real cards INSIDE the canvas (the
                 * void under a lone greeting was the screen's weakest
                 * read — the VLM critique). They vanish with the first
                 * question; the sidebar list keeps its seat either way. */}
                {greetingOnly && !busy && (
                  <div className="r405-ai-welcome" aria-label="أسئلة مقترحة للبدء">
                    <span className="r405-ai-welcome-eyebrow">ابدأ من هنا</span>
                    {suggestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="r405-ai-welcome-card"
                        onClick={() => void send(q)}
                      >
                        <Icon icon={MessageSquareText} size={16} aria-hidden />
                        <span>{q}</span>
                        <Icon icon={ArrowLeft} size={16} className="r405-ai-welcome-go" aria-hidden />
                      </button>
                    ))}
                  </div>
                )}
                {convLoad.phase === 'error' && (
                  <div className="chat-msg bot">
                    <span className="r305ai-role">المساعد</span>
                    {/* r365 (4-a · §6.4): the recoverable error rides the
                     * shared state kit (AlertRow — the sidebar's own error
                     * register) instead of the unstyled .chat-error well;
                     * role=alert + the retry verb are preserved verbatim. */}
                    <div className="chat-error" role="alert">
                      <AlertRow
                        color="red"
                        icon={AlertCircle}
                        title={convLoad.message}
                        actions={(
                          <button
                            type="button"
                            className="chat-retry"
                            onClick={() => void openConversation(convLoad.id)}
                          >
                            أعد الفتح
                          </button>
                        )}
                      />
                    </div>
                  </div>
                )}
                {(chat.isPending || streamPhase === 'connecting') && (
                  <div className="chat-msg bot">
                    <span className="r305ai-role">المساعد</span>
                    {/* Pre-stream honesty: the reply is being prepared —
                     * once tokens flow, the growing bubble is the
                     * indicator. The text keeps the moment accessible
                     * (the dots alone say nothing to AT). */}
                    {/* r365 (4-a · §4): the typing state is THREE MONO
                     * DOTS — the old dot spans carried no content and no
                     * rule (the §D pending-row CSS is comment-only), so
                     * the indicator rendered as nothing. The dots are
                     * literal mono middots now: they render in both
                     * themes with zero CSS, and the truthful status line
                     * stays for AT. */}
                    <div className="chat-typing" role="status">
                      <span className="chat-typing-dot font-mono" aria-hidden="true">·</span>
                      <span className="chat-typing-dot font-mono" aria-hidden="true">·</span>
                      <span className="chat-typing-dot font-mono" aria-hidden="true">·</span>
                      <span className="r305ai-status-text text-sm text-muted">المساعد يجهّز الردّ…</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <p className="sr-only" role="status">{announcement}</p>
          {showJump && (
            <div className="ai-jump">
              <button type="button" className="btn ghost sm" onClick={jumpToLatest}>
                <Icon icon={ArrowDown} size={16} />
                إلى أحدث رسالة
              </button>
            </div>
          )}
          <AiComposer
            busy={busy}
            streaming={streamPhase !== 'idle'}
            input={input}
            quotaLimited={quotaLimited}
            quotaRemainingLabel={quotaRemainingLabel}
            isRealLlm={isRealLlm}
            setInput={setInput}
            onSend={() => void send()}
            onStop={stopStreaming}
            onQuick={(text: string) => void send(text)}
          />
        </section>

        {narrow ? (
          <AiHistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)}>
            {sidebar}
          </AiHistoryDrawer>
        ) : historyCollapsed ? null : (
          sidebar
        )}
      </div>
    </PageFrame>
    </div>
  );
}

/* r351 AI-3 — the pure helpers stay importable from the page path
 * (the unit-test pins' import surface is frozen). */
export { transcriptFromRows, apiErrorCode };
