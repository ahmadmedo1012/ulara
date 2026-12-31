/**
 * components/ai/chat.ts — the AI chat surface's shared vocabulary
 * (r351 AI-3, extracted from the 1,376-line AiAssistantPage so the
 * page is orchestration only).
 *
 *  · ChatMsg — one transcript row (optimistic turns, failed exchanges,
 *    streaming bubbles, per-turn engine attribution).
 *  · transcriptFromRows / apiErrorCode — the pure helpers the page
 *    exported before (unit-test pin targets keep importing the page —
 *    they re-export from here).
 *  · the copy tables — SHORT by design (r351's content law): one
 *    greeting line, three suggestions, two local-honest quick chips.
 */
import type { AiMessageRow } from '../../hooks/resources/ai';
import type { AiCitation } from '../../lib/ai-stream';

export interface ChatMsg {
  role: 'bot' | 'user';
  text: string;
  /** Failed exchange — renders as a recoverable error row with retry. */
  error?: boolean;
  /** The user text to re-send when retrying a failed exchange. */
  retryText?: string;
  /** The unfinished turn was an asked-again one, so a re-send is too. */
  regenerate?: true;
  /** The backend envelope's own support code (UPPER_SNAKE), verbatim. */
  code?: string;
  /** Per-turn engine attribution (the honest provider label). */
  engine?: string;
  /** Per-RESPONSE model attribution (the provider's own `model` field). */
  model?: string;
  /** The retrieved materials this answer cited — renders as the
   * source chips under the bubble (the referent of the reply's inline
   * «المصدر: [رقم]»; mobile parity). */
  citations?: AiCitation[];
  /** A stored reply the server marked as having no course source. */
  unsourced?: boolean;
  /** The honest degraded-turn notice (quota spent → local composer). */
  notice?: string;
  /** A partial answer that will never finish (user stop or failure). */
  interrupted?: 'stopped' | 'failed';
  /** Marks the bubble tokens are arriving into. */
  streaming?: boolean;
  /** The persisted assistant row's id (arms the feedback buttons). */
  messageId?: string;
  /** The optimistic thumbs state (±1; reverted if the write fails). */
  rating?: 1 | -1;
}

/* The greetings — ONE short line each (the old three-line intros
 * explained the engine twice; the header badge already carries the
 * mode). Honest in both directions, per the standing contract. */
export const LOCAL_GREETING_STUDENT =
  'مرحبًا! أحلّل إتقانك محليًّا وأقترح خطة مذاكرة لفجواتك. كيف أساعدك؟';
export const LOCAL_GREETING_OTHER =
  'مرحبًا! مساعد تحليليّ محليّ لأسئلة التدريس والتقييم. كيف أساعدك؟';
export const REAL_GREETING_STUDENT =
  'مرحبًا! أرى إتقانك ومقرّراتك لأجيب بما يناسب مستواك. كيف أساعدك؟';
export const REAL_GREETING_OTHER =
  'مرحبًا! أساعدك في التدريس والتقييم وتنظيم المقرّرات. كيف أساعدك؟';

/* r351: ≤3 suggested prompts (the old five-card wall was noise). */
export const STUDENT_SUGGESTIONS = [
  'ما المفاهيم التي أحتاج إلى مراجعتها؟',
  'اقترح خطة مذاكرة لفجواتي',
  'اختبرني في أضعف مفاهيمي',
] as const;
export const OTHER_SUGGESTIONS = [
  'اقترح طريقة لتقييم فهم الطلاب بعد المحاضرة',
  'كيف أصوغ أسئلة تقيس الفهم لا الحفظ؟',
  'اقترح أنشطة تفاعلية للمحاضرة',
] as const;

/* The honest privacy disclosure — ONE line, real-engine mode only. */
export const PRIVACY_DISCLOSURE =
  'تُرسَل رسائلك وبيانات إتقانك إلى مزوّد الذكاء الخارجيّ لتوليد الردّ.';

/* The daily-quota card's fallback note (the server's own rejection
 * copy wins when one arrived). */
export const DAILY_QUOTA_FALLBACK_NOTE =
  'انتهت حصّتك اليوميّة من الأسئلة. عُد غدًا.';
/** The streamed-turn quota sentinel: `done.remaining` omitted = unknown. */
export const QUOTA_UNKNOWN = -1;

/**
 * Map stored conversation rows to the transcript shape. SYSTEM rows
 * are dropped defensively; an empty result degrades to the welcome
 * bubble. Pure (DB-free pin target).
 */
export function transcriptFromRows(rows: readonly AiMessageRow[], greeting: string): ChatMsg[] {
  const mapped = rows
    .filter((r) => r.role !== 'SYSTEM')
    .map((r): ChatMsg => {
      if (r.role === 'USER') return { role: 'user', text: r.content };
      return {
        role: 'bot',
        text: r.content,
        ...(r.model ? { model: r.model } : {}),
        ...(r.citations?.length ? { citations: r.citations } : {}),
        ...(r.unsourced ? { unsourced: true } : {}),
        /* A `rating` key marks a backend whose stored rows take feedback. */
        ...(r.rating !== undefined ? { messageId: r.id } : {}),
        ...(r.rating ? { rating: r.rating } : {}),
      };
    });
  return mapped.length > 0 ? mapped : [{ role: 'bot', text: greeting }];
}

/**
 * The backend error envelope's own support code, verbatim — the code
 * is UPPER_SNAKE support data, never visible copy (r431: it rides as
 * `data-support-code` on the error row); absent → null.
 */
export function apiErrorCode(error: unknown): string | null {
  const code = (error as { response?: { data?: { error?: { code?: unknown } } } })
    ?.response?.data?.error?.code;
  return typeof code === 'string' && code.length > 0 && code.length < 64 ? code : null;
}

/* The player is `/student/lectures/ID?t=SEC`, reachable by students only.
 * Older stored citations use `/student/lectures?lecture=ID&t=SEC`, which is
 * not a web route. */
const LECTURE_CITATION = /^\/student\/lectures(?:\?lecture=([\w-]+)&|\/([\w-]+)\?)t=(\d+)$/;

export function citationHref(url: string | null, role: string | undefined): string | null {
  if (!url) return null;
  const lecture = LECTURE_CITATION.exec(url);
  if (!lecture) return url;
  if (role !== undefined && role !== 'STUDENT') return null;
  return `/student/lectures/${lecture[1] ?? lecture[2]}?t=${lecture[3]}`;
}
