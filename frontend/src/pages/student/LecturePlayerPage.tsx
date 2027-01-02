import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Captions, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, ListVideo, NotebookPen, Play, Trash2, XCircle, AlertCircle,
} from 'lucide-react';
import { Badge } from '../../components/primitives';
import { EmptyState, ErrorState, Skeleton } from '../../components/primitives/States';
/* R321 (c1 · WP-B3) — the sheet seating: PageFrame (the paper column)
 * + the §B2 kit (the mono-indexed section title bar, the honest mono
 * count, the hatched empty cell). */
import { PageFrame } from '../../components/patterns';
/* R359 (A3 · final sweep) — the sheet grammar joins the §B2 kit: the
 * side panel's boards become framed sections (registration crosses +
 * Latin mono caption + the aside count slot). The player ENGINE is
 * untouched — only the seating around it. */
import { SheetSection } from '../../components/patterns';
import { BarCount, EmptyCell, CourseBar, CompletionTick, useLectureVtTitle } from '../../components/student';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/overlays/Modal';
import { VideoPlayerChrome } from '../../components/player/VideoPlayerChrome';
import { formatCueClock, parseVttCues, type VttCue } from '../../lib/vtt';
import { checkpointAnswerKey, updateCheckpointAnswers, type CheckpointAnswerAction, type CheckpointAnswers } from '../../lib/checkpointAnswers';
import { readLectureNotes, writeLectureNotes, type LectureNote } from '../../lib/lectureNotes';
import { OfferingMaterialsCard } from '../../components/player/OfferingMaterialsCard';
import { useLecture, useOfferingLectures, useReportWatch, useAnswerCheckpoint, type LectureCheckpoint } from '../../hooks/useResources';
import { useEntityPageTitle } from '../../components/layout/AppShell';
import { useAuthStore } from '../../stores/auth.store';
/* r365 (4-a · §6.5): the ≤1024px contents anchor renders ONLY in the
 * band where the panel actually re-flows below the player (the same
 * rung .grid-2-1 folds at — no CSS band needed, the hook is the
 * SplitView/DocumentViewer precedent). */
import { useIsNarrowLayout } from '../../hooks/useIsNarrowLayout';
import { apiBaseURL } from '../../lib/api';
import { countAr, formatMmSs } from '../../lib/format';
import { normalizeArabicSearch } from '../../lib/search';
import { formatInt, formatPctValue } from '../../utils/numbers';
/* R305-A5 (the reference): the shared student vocabulary + this family's sheet.
 * The video/progress/checkpoint logic is untouched — this pass only
 * refines the surfaces around it. */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-courses.css';
/* R319 (c3-S2): the sheet system — the §B2 anatomy every converted
 * student page mounts (SectionBar/BarCount/EmptyCell + the family's
 * unlayered masthead tail precedent). */
import '../../styles/student/pages.css';
/* R321 (c1 · WP-B3): the player page's own harmonics — the .r321p-page
 * opt-in root, the retired panel wall + the inner-scale masthead
 * re-seat (the r321-exams.css contract); family-unique rules only. */
import '../../styles/student/lecture-player.css';
/* r404 W3 — the learning flow's own sheet (timer ring, map grammar, player springs). */
import '../../styles/shell/app-learn.css';
import { useTenantWords } from '../../hooks/useTenantWords';

/* fmtTime (the m:ss media clock) is lib/format.formatMmSs (13-15 fold,
 * audit 11-f P2-1) — deliberately NOT curriculumValidation.formatSec,
 * which promotes to h:mm:ss past the hour. */

/* Audit 11-f P0-1 (frontend half of the D9 rule): `durationSec` is an
   optional authoring field — 0 means "unset". A raw
   currentTime / durationSec division yields Infinity when the duration
   is unset, so the periodic reporter used to send completed:true for
   lectures that can never honestly complete. Completion requires a
   positive effective duration AND a finite share of it actually
   watched — since r165b the effective duration is resolved by
   resolveReportTotalSec (real media duration first, authored value
   fallback). */
export function isWatchComplete(currentTime: number, durationSec: number): boolean {
  if (!(durationSec > 0)) return false;
  const share = currentTime / durationSec;
  return Number.isFinite(share) && share >= 0.95;
}

/* r165b — the totalSec decision, ONE source of truth for the whole
   page. `durationSec` is a hand-authored field (the teacher's guess
   while building the lecture); the <video> element's metadata duration
   is the REAL media length. When the two disagree (45:00 authored over
   a 12:00 video), the server's completion rule (learning.routes.ts:
   watchedSec×10 ≥ min(totalSec, durationSec)×9) measures against the
   REPORTED totalSec — so the authored guess made the lecture
   permanently uncompletable: watching to the very end reported 720 of
   2700 and the bar read ~27% forever, silently. Every report path
   (10s ticker / onEnded / pagehide flush) and every progress render
   below resolves the effective total through this helper: a finite
   positive media duration WINS; NaN / Infinity / 0 falls back to the
   authored value. The backend is deliberately untouched — the server
   stays the authority on what counts as done.
   r181a (phase-9 live-journey find): the winning value is ROUNDED to
   a whole second. The wire contract is integer seconds
   (watchSchema: z.number().int()) and watchedSec was already
   Math.round'd at every report site — but the media duration rides
   as-is, and real encodings carry fractional seconds (the seeded
   lecture measures 718.4), so EVERY watch POST for such a lecture
   answered 400 «Expected integer, received float» — the student
   watched, the bar moved, and nothing ever persisted. Rounding here
   fixes all four report paths at the single source of truth; the
   sub-second loss (≤0.5s) can never flip the 95% completion share. */
export function resolveReportTotalSec(mediaDuration: number, authoredDurationSec: number): number {
  const winner =
    Number.isFinite(mediaDuration) && mediaDuration > 0 ? mediaDuration : authoredDurationSec;
  return Math.round(winner);
}

/* Audit 11-f P1-6 — resume-seek target for a returning student: the
   server-saved high-water mark, rewound 3s for context, clamped inside
   the real video duration. null = don't seek (already completed, or a
   trivial saved position not worth interrupting the start for). */
export function resumeSeekSec(savedSec: number, completed: boolean, videoDuration: number): number | null {
  if (completed || savedSec <= 5) return null;
  const target = Math.max(0, savedSec - 3);
  if (Number.isFinite(videoDuration) && videoDuration > 0) {
    return Math.min(target, Math.max(0, Math.floor(videoDuration) - 1));
  }
  return target;
}

/* `?t=SEC` — a cited moment (assistant source chips). Whole seconds only;
   anything else means «no deep link», so normal resume applies. */
export function deepLinkSec(raw: string | null, videoDuration: number): number | null {
  if (raw === null || !/^\d{1,6}$/.test(raw)) return null;
  const sec = Number(raw);
  if (Number.isFinite(videoDuration) && videoDuration > 0) {
    return Math.min(sec, Math.max(0, Math.floor(videoDuration) - 1));
  }
  return sec;
}

/* Option markers — checkpoint options are 2..6 (curriculumValidation.ts
   caps them at MAX_CHECKPOINT_OPTIONS = 6); the numeral is a fallback. */
const OPTION_MARKS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

/* Shape-matched loading skeleton: back-link chip + 16:9 video frame +
   meta lines + chapter sidebar rows (audit 0-d P2 — the page used a
   bare <LoadingState/> spinner with no .page chrome, so the layout
   jumped when data landed and the error state had no way back). */
function LectureSkeleton() {
  return (
    <div className="r321p-page">
    <PageFrame width="default" aria-busy="true" aria-live="polite">
      <Skeleton width={150} height={32} rounded="var(--r-md)" />
      {/* r365 (4-a): the mirror rides the SAME grid/flex anatomy the
          resolved page seats (see the shell note below) — the handoff
          is CLS-safe. */}
      <div className="lecture-shell grid-2-1">
        <div className="lecture-main flex flex-col gap-4">
          <div className="lecture-video-wrap">
            <Skeleton width="100%" height="100%" rounded="var(--r-xl)" />
          </div>
          <div className="flex-col gap-2">
            <Skeleton width="42%" height={20} />
            <Skeleton width="70%" height={12} />
            <Skeleton width="55%" height={12} />
          </div>
        </div>
        <div className="card glass">
          <Skeleton width={120} height={16} />
          <div className="flex-col gap-3" style={{ marginTop: 'var(--sp-4)' }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton width={44} height={24} rounded="var(--r-xs)" />
                <div className="flex-1 flex-col gap-2">
                  <Skeleton width={`${88 - i * 14}%`} height={12} />
                  <Skeleton width={`${54 - i * 10}%`} height={10} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageFrame>
    </div>
  );
}

export default function LecturePlayerPage() {
  const words = useTenantWords();
  const { lectureId } = useParams<{ lectureId: string }>();
  const [searchParams] = useSearchParams();
  const citedAt = searchParams.get('t');
  const { data, isPending, isError, error, refetch } = useLecture(lectureId);

  /* r405 W2 — the destination side of the lecture shared-element pair:
     the band's h1 answers the curriculum row's tagged title (the pair
     is symmetric — back navigations morph home too). */
  const vtTitleRef = useLectureVtTitle(data?.id ?? undefined);
  // r183-B6 (A4 P3-4): the tab names the LECTURE, not «مشغّل المحاضرة».
  useEntityPageTitle(data?.title ?? null);
  /* r365 (4-a · §6.5): the player's own narrow band — the panel re-flows
   * below the player ≤1024px (the shared .grid-2-1 fold), and only there
   * does the contents anchor chip earn its seat. */
  const panelBelowPlayer = useIsNarrowLayout(1024);
  const reportWatch = useReportWatch();
  const answerCheckpoint = useAnswerCheckpoint();
  const qc = useQueryClient();
  /* PP-X2 (audit P1-7): the offering's siblings — the prev/next bar.
   * Same cache the course cards read (['offerings', id, 'lectures']),
   * ordered by ordinal server-side; sorted again defensively. */
  const siblingsQ = useOfferingLectures(data?.offering.id);

  const videoRef = useRef<HTMLVideoElement>(null);
  /* r425 FS1: stable handle so the page-key effect (registered before
   * the early returns) can seek without a hook-order violation. */
  const seekToRef = useRef<(sec: number) => void>(() => {});
  /* r323 B2.2 — the transcript panel's cues: parsed ONCE per lecture
     from the same VTT bytes the <track> renders (lib/vtt), searched
     locally, and clicked through to the host's seekTo. */
  const [cues, setCues] = useState<VttCue[] | null>(null);
  const [cueQuery, setCueQuery] = useState('');
  /* r395 round-0b B3 — the transcript's fetch state is first-class: a
     0-cue VTT and a 404 are DIFFERENT honest seats (empty vs degraded),
     never a silent unmount of the whole panel. */
  const [transcriptError, setTranscriptError] = useState(false);
  const [transcriptRetry, setTranscriptRetry] = useState(0);
  /* r425 FS1 — «غرفة الدرس»: ONE tabbed side panel (المحتوى · النص
   * المكتوب · ملاحظاتي) replaces the three stacked boards. The tab is
   * local state (no URL) so a deep link never lands mid-panel; the
   * notes tab binds to the playhead (see addNoteAtPlayhead below). */
  type LecturePanelTab = 'outline' | 'transcript' | 'notes';
  const [panelTab, setPanelTab] = useState<LecturePanelTab>('outline');
  const [notes, setNotes] = useState<LectureNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteUndo, setNoteUndo] = useState<{ note: LectureNote; index: number } | null>(null);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  /* Notes persist per lecture on this device only (no backend notes
   * API exists — labelled honestly in the tab). Loaded on lecture
   * change; the per-lecture reset effect below re-seeds them. */
  useEffect(() => {
    if (!lectureId) return;
    setNotes(readLectureNotes(lectureId));
    setNoteDraft('');
    setNoteUndo(null);
    setPanelTab('outline');
  }, [lectureId]);
  // One-shot resume-seek guard: the saved position is applied on the
  // first loadedmetadata only — manual seeks and chapter clicks are
  // never affected (audit 11-f P1-6).
  const resumeSeekedRef = useRef(false);
  const [currentSec, setCurrentSec] = useState(0);
  /* r165b: the <video> element's real metadata duration, mirrored into
   * state so the progress surfaces can render against the media truth
   * (NaN until the first loadedmetadata — the resolveReportTotalSec
   * fallback then rides the authored durationSec, byte-identical to
   * the pre-r165b behavior). The report paths read the element's LIVE
   * duration instead (they fire outside the render cycle). */
  const [mediaDurationSec, setMediaDurationSec] = useState<number>(Number.NaN);
  const [activeCheckpoint, setActiveCheckpoint] = useState<LectureCheckpoint | null>(null);
  const [answeredCheckpointIds, setAnsweredCheckpointIds] = useState<Set<string>>(new Set());
  /* r157 (W2-F7 / audit 6A5): session-local skips — a skipped
   * checkpoint must NOT re-fire while the playhead sits past its
   * trigger (currentSec still ≥ triggerSec), or the quiz the student
   * just declined would instantly slam back open. Session-local BY
   * DESIGN: skip ≠ answer, so nothing goes to the server and an
   * unanswered checkpoint honestly re-fires in the NEXT session. */
  const [skippedCheckpointIds, setSkippedCheckpointIds] = useState<Set<string>>(new Set());
  const [answerReviews, setAnswerReviews] = useState<CheckpointAnswers>(() => new Map());
  // The ref claims an attempt synchronously, before a second click can
  // run against the same render. React renders the same immutable snapshot.
  const answerReviewsRef = useRef(answerReviews);
  const changeAnswerReviews = (action: CheckpointAnswerAction) => {
    const previous = answerReviewsRef.current;
    const next = updateCheckpointAnswers(previous, action);
    if (next === previous) return false;
    answerReviewsRef.current = next;
    setAnswerReviews(next);
    return true;
  };
  // Set when the video ENDS — drives the next-lecture pulse (below).
  const [pulseNext, setPulseNext] = useState(false);
  /* r403 (A5 · lane B) — the completion moment: one calm reward beat
   * when THIS session's watch actually lands as complete (the server
   * confirmed, the lecture refetch carried the flag back). Armed only
   * by onEnded (justEndedRef) so reopening an already-completed
   * lecture mounts its banner settled — nothing animates while the
   * student is reading; the moment belongs to the ending. */
  const justEndedRef = useRef(false);
  const [doneMoment, setDoneMoment] = useState(false);
  /* r152a (A4 P3): the onEnded report is the ONLY event that marks the
   * lecture complete — a network blip at video end used to silently
   * lose the «مكتملة» badge, XP and invalidations (the 10s ticker
   * never retries after `ended`). The failed completion payload is
   * kept here so the notice below can retry it verbatim. */
  const [failedReport, setFailedReport] = useState<{
    lectureId: string;
    watchedSec: number;
    totalSec: number;
    completed: boolean;
  } | null>(null);

  /* PP-X2: prev/next navigation changes ONLY the :lectureId param, so
   * the component instance SURVIVES the navigation — every per-lecture
   * state must reset here or it leaks across lectures (answered
   * checkpoints of the previous lecture, its resume-seek guard, the
   * end-of-video pulse…). */
  useEffect(() => {
    setCurrentSec(0);
    // r165b: the new lecture's media duration is unknown until ITS
    // loadedmetadata fires — the previous video's duration must not
    // leak into this lecture's progress math.
    setMediaDurationSec(Number.NaN);
    setActiveCheckpoint(null);
    setAnsweredCheckpointIds(new Set());
    setSkippedCheckpointIds(new Set());
    answerReviewsRef.current = new Map();
    setAnswerReviews(answerReviewsRef.current);
    setPulseNext(false);
    setFailedReport(null);
    /* r403 (A5): the moment belongs to the lecture that ended —
     * navigating prev/next resets it with every other per-lecture
     * state. */
    justEndedRef.current = false;
    setDoneMoment(false);
    resumeSeekedRef.current = false;
  }, [lectureId]);

  /* A new cited moment on the already-loaded video (same lecture). */
  useEffect(() => {
    const v = videoRef.current;
    if (!v || v.readyState < 1 || !resumeSeekedRef.current) return;
    const target = deepLinkSec(citedAt, v.duration);
    if (target !== null) v.currentTime = target;
  }, [citedAt]);

  /* r403 (A5): the completion moment fires exactly once per lecture
   * session — when the completed flag flips to true AND this session
   * ended the video (justEndedRef), i.e. the server confirmed the
   * watch we just reported. Read from the payload here (the `completed`
   * derivation lives below the early returns; effects never sit after
   * them) — the refetch that confirms the completion re-runs this. */
  useEffect(() => {
    const watchDone = (data?.watchEvents ?? []).some((e) => e.completed);
    if (watchDone && justEndedRef.current) setDoneMoment(true);
    if (!watchDone) justEndedRef.current = false;
  }, [data]);

  /* r157 (W2-F7 / audit 6A5): server answer memory seed — checkpoints
   * answered in a PREVIOUS session (CheckpointAnswer rows, projected
   * by GET /lectures/:id as answers: [{checkpointId}]) MERGE into the
   * live set so the page never re-quizzes an answered checkpoint on
   * resume (the bug that burned the r155a mastery cap: reload → re-quiz
   * → re-answer → attempts frozen). Merge, never replace: the watch
   * completion invalidation refetches this query mid-lecture, and
   * in-flight answers (answered seconds ago, POST already landed but
   * the refetch predates it) must survive the refetch. */
  useEffect(() => {
    const serverIds = (data?.checkpoints ?? [])
      .flatMap((c) => c.answers ?? [])
      .map((a) => a.checkpointId);
    if (!serverIds.length) return;
    setAnsweredCheckpointIds((prev) => {
      const next = new Set(prev);
      for (const id of serverIds) next.add(id);
      // Same-size → same set: return the old object so React skips
      // the re-render (the effect runs on every refetch).
      return next.size === prev.size ? prev : next;
    });
  }, [data]);

  // Periodic watch-event reporting (every 10 sec while playing)
  // r153b in-flight guard: on a slow network the previous POST can
  // still be pending when the next tick fires — React Query queues
  // mutations, so a stalled link piled requests. The ref reads the
  // LIVE mutation state (the interval's closure froze the render it
  // was created in; data?.id is its only legitimate dependency).
  const reportWatchRef = useRef(reportWatch);
  reportWatchRef.current = reportWatch;
  useEffect(() => {
    if (!data) return;
    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.paused || v.ended) return;
      if (reportWatchRef.current.isPending) return;
      // r165b: resolve against the element's LIVE duration — read at
      // tick time, because this interval's closure froze the render it
      // was created in (metadata may have landed long after). The
      // P0-1 guard below still applies to the resolved total: an
      // unset duration (0) can never complete — the old raw division
      // turned ÷0 into Infinity and marked every duration-less
      // lecture complete after 10 seconds.
      const total = resolveReportTotalSec(v.duration, data.durationSec);
      reportWatch.mutate({
        lectureId: data.id,
        watchedSec: Math.round(v.currentTime),
        totalSec: total,
        completed: isWatchComplete(v.currentTime, total),
      });
    }, 10_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.id]);

  /* r153b unload flush — the 10s ticker loses every session's tail:
   * closing the tab (or backgrounding the app) between ticks silently
   * dropped up to 10 seconds of watch time, and a completion that
   * happened after the last tick never reached the server until the
   * student came back. One keepalive fetch on pagehide/hidden —
   * keepalive rather than sendBeacon because /lectures/:id/watch
   * requires the Authorization header, which sendBeacon cannot carry.
   * The high-water clamp in the backend (learning.routes.ts) makes a
   * duplicate report harmless. Refs only: the listener must never
   * re-subscribe, and it reads the freshest render through the ref. */
  const flushWatchOnHide = useRef(() => {});
  flushWatchOnHide.current = () => {
    const v = videoRef.current;
    if (!data || !v || v.paused || v.ended) return;
    // r165b: same totalSec resolution as every other report path —
    // the element's live duration wins over the authored guess.
    const total = resolveReportTotalSec(v.duration, data.durationSec);
    const token = useAuthStore.getState().accessToken;
    void fetch(`${apiBaseURL}/lectures/${data.id}/watch`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        watchedSec: Math.round(v.currentTime),
        totalSec: total,
        completed: isWatchComplete(v.currentTime, total),
      }),
    }).catch(() => {
      /* page is going away — the next session's resume-seek and the
       * 10s ticker re-report from the server's high-water mark. */
    });
  };
  useEffect(() => {
    const flush = () => flushWatchOnHide.current();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Trigger a checkpoint when crossing its time, once per lecture session.
  // r157 (W2-F7): answered (server-seeded or this-session) AND skipped
  // (this-session) checkpoints both stay silent — a skip while the
  // playhead already passed the trigger must not re-fire instantly.
  useEffect(() => {
    if (!data || activeCheckpoint) return;
    const due = data.checkpoints.find(
      (c) => currentSec >= c.triggerSec
        && !answeredCheckpointIds.has(c.id)
        && !skippedCheckpointIds.has(c.id),
    );
    if (due) {
      setActiveCheckpoint(due);
      videoRef.current?.pause();
    }
  }, [currentSec, data, activeCheckpoint, answeredCheckpointIds, skippedCheckpointIds]);

  /* r323 B2.2 — pull + parse the transcript once the lecture is known.
     (Hooks-live rule: this effect sits ABOVE every early return — a
     conditional useEffect after the pending/error branches is exactly
     the rules-of-hooks violation lint caught.)
     r416 (role-workspaces audit): the serving path is an authed route
     (files.routes mounts behind `router.use(authMiddleware)` and the
     token rides the Authorization header only — the exact contract the
     pagehide flush below and PdfViewer's httpHeaders already follow).
     The bare fetch 401'd on every real teacher-uploaded transcript, so
     the panel lived on its permanent error state with a retry that
     could never succeed. The header rides the request now; the retry
     stays meaningful. */
  useEffect(() => {
    const url = data?.transcriptUrl;
    if (!url) { setCues(null); setTranscriptError(false); return; }
    let alive = true;
    setTranscriptError(false);
    const token = useAuthStore.getState().accessToken;
    fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('transcript fetch failed'))))
      .then((text) => { if (alive) setCues(parseVttCues(text)); })
      .catch(() => { if (alive) { setCues(null); setTranscriptError(true); } });
    return () => { alive = false; };
  }, [data?.transcriptUrl, transcriptRetry]);

  const saveNotes = (next: LectureNote[]) => {
    setNotes(next);
    if (lectureId) writeLectureNotes(lectureId, next);
  };

  const addNoteAtPlayhead = () => {
    const text = noteDraft.trim();
    if (!text) return;
    const note: LectureNote = {
      sec: Math.max(0, Math.floor(videoRef.current?.currentTime ?? currentSec)),
      text,
      savedAt: Date.now(),
    };
    const next = [...notes, note].sort((a, b) => a.sec - b.sec || a.savedAt - b.savedAt);
    saveNotes(next);
    setNoteDraft('');
    setNoteUndo(null);
  };

  const focusNoteInput = () => {
    setPanelTab('notes');
    queueMicrotask(() => noteInputRef.current?.focus());
  };

  const deleteNote = (note: LectureNote) => {
    const idx = notes.indexOf(note);
    if (idx < 0) return;
    saveNotes(notes.filter((_, i) => i !== idx));
    setNoteUndo({ note, index: idx });
  };

  const undoDeleteNote = () => {
    if (!noteUndo) return;
    const next = [...notes];
    next.splice(Math.min(noteUndo.index, next.length), 0, noteUndo.note);
    saveNotes(next);
    setNoteUndo(null);
  };

  /* r425 FS1 — page-level keys for the room: [ ] prev/next chapter,
   * N new note at the playhead, ? shortcut help. Guarded like the
   * chrome's own handler: never while typing in an input/textarea/
   * select, never with modifiers, never while a checkpoint is open
   * (the quiz owns the keyboard then). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (activeCheckpoint) return;
      if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
        e.preventDefault();
        const chapters = data?.chapters ?? [];
        if (!chapters.length) return;
        const cur = videoRef.current?.currentTime ?? currentSec;
        if (e.code === 'BracketRight') {
          const next = chapters.find((c) => c.startSec > cur + 0.5);
          if (next) seekToRef.current(next.startSec);
        } else {
          const prev = [...chapters].reverse().find((c) => c.startSec < cur - 0.5);
          if (prev) seekToRef.current(prev.startSec);
        }
      } else if (e.code === 'KeyN') {
        e.preventDefault();
        focusNoteInput();
      } else if (e.key === '?') {
        e.preventDefault();
        setKeysOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [activeCheckpoint, data?.chapters, currentSec]);

  // No lecture id in the URL — the route normally guarantees one; this
  // branch keeps a malformed deep link honest instead of pending forever
  // (useLecture stays `enabled: false` → isPending never resolves).
  if (!lectureId) {
    return (
      <div className="r321p-page">
      <PageFrame width="default">
        <EmptyState
          icon={ListVideo}
          title="لم يتم تحديد محاضرة"
          illustration="not-found"
          description={words.provider ? 'الرابط لا يتضمّن محاضرة. اختر محاضرة من الدورة للمتابعة.' : 'الرابط لا يتضمّن محاضرة. اختر محاضرة من المقرر للمتابعة.'}
          action={<Link className="btn ghost sm" to="/student/courses">{words.provider ? 'العودة إلى دوراتي' : 'العودة إلى مقرراتي'}</Link>}
        />
      </PageFrame>
      </div>
    );
  }
  if (isPending) return <LectureSkeleton />;
  if (isError || !data) {
    return (
      <div className="r321p-page">
      <PageFrame width="default">
        <Link to="/student/courses" className="btn ghost sm" style={{ alignSelf: 'flex-start' }}>
          <Icon icon={ChevronRight} size={16} />
          {words.provider ? 'العودة إلى دوراتي' : 'العودة إلى مقرراتي'}
        </Link>
        <ErrorState error={error} onRetry={() => refetch()} />
      </PageFrame>
      </div>
    );
  }

  const seekTo = (sec: number) => {
    const v = videoRef.current;
    if (v) {
      v.currentTime = sec;
      void v.play();
    }
  };

  seekToRef.current = seekTo;

  const activeReview = activeCheckpoint
    ? answerReviews.get(checkpointAnswerKey(data.id, activeCheckpoint.id))
    : undefined;
  const pickedIndex = activeReview && activeReview.status !== 'failed'
    ? activeReview.attempt.answerIndex
    : null;
  const revealResult = activeReview?.status === 'revealed' ? activeReview.result : null;

  const submitAnswer = async (index: number) => {
    if (!activeCheckpoint) return;
    const attempt = { lectureId: data.id, checkpointId: activeCheckpoint.id, answerIndex: index };
    if (!changeAnswerReviews({ type: 'start', attempt })) return;
    try {
      const result = await answerCheckpoint.mutateAsync(attempt);
      changeAnswerReviews({ type: 'reveal', attempt, result });
      // Refresh gaps + matrix on next focus.
      void qc.invalidateQueries({ queryKey: ['me', 'gaps'] });
      void qc.invalidateQueries({ queryKey: ['me', 'matrix'] });
    } catch {
      // Re-enable the options for this question only, including on revisit.
      changeAnswerReviews({ type: 'fail', attempt });
    }
  };

  const closeCheckpoint = () => {
    if (!activeCheckpoint || activeReview?.status !== 'revealed') return;
    changeAnswerReviews({ type: 'consume', attempt: activeReview.attempt });
    setAnsweredCheckpointIds((prev) => new Set(prev).add(activeCheckpoint.id));
    setActiveCheckpoint(null);
    void videoRef.current?.play();
  };

  /* r157 (W2-F7): honest skip — close WITHOUT counting the checkpoint
   * as answered (the «أُجيب عن N» note and the rail mark stay honest)
   * and remember the skip for THIS session (see skippedCheckpointIds)
   * so the playhead sitting past the trigger doesn't re-open the modal
   * instantly. Esc / onClose / «تخطّي» all route here; only «متابعة
   * المحاضرة» (after a real answer) counts via closeCheckpoint. */
  const skipCheckpoint = () => {
    if (!activeCheckpoint) return;
    setSkippedCheckpointIds((prev) => new Set(prev).add(activeCheckpoint.id));
    setActiveCheckpoint(null);
    void videoRef.current?.play();
  };

  /* r164d (course flow): explicit checkpoint return — from the pending
   * banner below. The session skip guard exists to stop AUTO re-fire
   * while the playhead sits past a declined trigger; an explicit
   * request un-skips that one checkpoint, seeks to its trigger and
   * opens it (the same state transition the time-based effect makes,
   * minus the auto-pause race: we pause BEFORE seeking). */
  const openCheckpoint = (cp: LectureCheckpoint) => {
    setSkippedCheckpointIds((prev) => {
      if (!prev.has(cp.id)) return prev;
      const next = new Set(prev);
      next.delete(cp.id);
      return next;
    });
    videoRef.current?.pause();
    if (videoRef.current) videoRef.current.currentTime = Math.max(0, cp.triggerSec);
    setActiveCheckpoint(cp);
  };

  /* R304 — the narrow-bandwidth jump: ≤1024px the contents panel
     re-flows BELOW the player, so the meta block carries the one-chip
     anchor that scrolls it into view (real navigation, not decoration). */
  const jumpToContents = (moveFocus: boolean) => {
    const el = document.getElementById('lecture-contents');
    if (!el) return;
    // Enter, Space and assistive activation arrive as a click without a pointer count.
    // Preserve the selected tab and let the existing jump alone position the panel.
    if (moveFocus) el.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  /* Watch progress — live position (throttled to 1 render/sec below)
   * floored by the server-saved maximum; a resumed lecture also seeks
   * the <video> itself to the saved position on first metadata load
   * (see onLoadedMetadata), so the bar and the playback agree.
   * r165b: ONE resolved total for every progress surface below — the
   * bar's live/saved shares, the m:ss clock denominator and the
   * checkpoint mark offsets all divide by the SAME effective total
   * (the real media duration once the element provides one; the
   * authored value before that). The report paths above resolve
   * through the same helper against the element's live duration. */
  const reportTotalSec = resolveReportTotalSec(mediaDurationSec, data.durationSec);
  const livePct = reportTotalSec > 0 ? Math.min(100, Math.round((currentSec / reportTotalSec) * 100)) : 0;
  const savedSec = (data.watchEvents ?? []).reduce((max, e) => Math.max(max, e.watchedSec), 0);
  const savedPct = reportTotalSec > 0 ? Math.min(100, Math.round((savedSec / reportTotalSec) * 100)) : 0;
  const completed = (data.watchEvents ?? []).some((e) => e.completed);
  const watchPct = completed ? 100 : Math.max(livePct, savedPct);
  const checkpointsTotal = data.checkpoints.length;
  const checkpointsAnswered = answeredCheckpointIds.size;
  const allCheckpointsAnswered = checkpointsTotal > 0 && checkpointsAnswered === checkpointsTotal;
  /* r164d (course flow): the completion dead-end fix — a lecture whose
   * watch is complete but whose checkpoints are still open used to end
   * at a wall («مكتملة» + a pulsing next button) with the quiz
   * unreachable without blind scrubbing. The banner re-opens the FIRST
   * unanswered checkpoint on demand (checkpoints arrive sorted by
   * triggerSec server-side). */
  const firstUnansweredCheckpoint = data.checkpoints.find((c) => !answeredCheckpointIds.has(c.id));
  const showPendingCheckpointsBanner = completed && checkpointsTotal > checkpointsAnswered;

  /* ── Prev / next lecture bar (PP-X2, audit P1-7) ─────────────────
   * The watch loop's missing link: ending a lecture used to be a dead
   * end (the training pages have a next button; the lectures didn't).
   * prev = ordinal−1 (disabled on the first), next = ordinal+1; on the
   * LAST lecture the dominant action becomes «عُد إلى المقرّر» (course
   * detail — where the assignments/materials live). */
  const siblings = [...(siblingsQ.data ?? [])].sort((a, b) => a.ordinal - b.ordinal);
  const lecIdx = siblings.findIndex((l) => l.id === data.id);
  const prevLec = lecIdx > 0 ? siblings[lecIdx - 1] : undefined;
  const nextLec = lecIdx >= 0 && lecIdx < siblings.length - 1 ? siblings[lecIdx + 1] : undefined;
  const siblingsLoading = siblingsQ.isPending;

  /* r403 (A5) — the course-bar's honest value at the moment of
   * completion: the sibling payload (the SAME cache the course cards
   * read, invalidated with the watch report) counts the student's
   * completed lectures against the offering's real total. No invented
   * data: without the payload the bar simply doesn't render. The
   * refetch that confirms THIS completion updates it — the §B2 fill
   * then extends to the new value on its own transform transition. */
  const doneSiblings = siblings.filter((l) => l.watchEvents?.some((e) => e.completed)).length;
  const courseDonePct = siblings.length > 0 ? Math.round((doneSiblings / siblings.length) * 100) : null;

  return (
    /* R321 (c1 · WP-B3) — the page joins the sheet system: ONE
     * .r321p-page opt-in root (the r321-exams.css contract) + the
     * PageFrame paper column. The player ENGINE (player.css .vpc
     * scrub/speed/fullscreen chrome, the watch-report state machine,
     * the checkpoint modal) is byte-untouched — only the SEATING
     * around it converted. */
    <div className="r321p-page">
    <PageFrame width="default">
      <Link to={`/student/courses/${data.offering.id}`} className="btn ghost sm" style={{ alignSelf: 'flex-start' }}>
        {/* ChevronRight = the RTL back direction (mirrors auth-back-home
            and DocumentViewerPage); ChevronLeft pointed "forward". */}
        <Icon icon={ChevronRight} size={16} />
        {data.offering.course.name}
      </Link>

      <div className="lecture-shell grid-2-1">
        {/* Video + meta — r365 (4-a): the shell rides the shared
            .grid-2-1 (2:1 desktop, ONE column ≤1024 — the same rung the
            panel's reflow was authored at); the column's rhythm is the
            shared flex utilities (.lecture-shell/.lecture-main's layout
            rules are comment-only on this tree). */}
        <div className="lecture-main flex flex-col gap-4">
          {/* R2-B branded chrome: native `controls` removed — the
              VideoPlayerChrome layers the أُلارا player skin over the
              SAME <video> (same ref, same reporting/checkpoint/
              resume handlers below, byte-identical). The checkpoint
              Modal portals to <body> at --z-modal, so the quiz always
              sits above this chrome. */}
          <VideoPlayerChrome
            videoRef={videoRef}
            checkpointTimes={data.checkpoints.map((c) => c.triggerSec)}
            className="lecture-video-wrap"
            /* PP-X2 (P2-12): claim the media keys on mount — Space/K/
               arrows answer from the first keypress (see the prop's
               docblock for the focus-on-body guard). */
            autoFocusOnMount
          >
            <video
              ref={videoRef}
              className="lecture-video"
              src={data.videoUrl}
              playsInline
              preload="metadata"
              aria-label={`محاضرة: ${data.title}`}
              onLoadedMetadata={(e) => {
                // r165b: mirror the REAL media length — every metadata
                // load (a src swap reloads it), not just the first.
                setMediaDurationSec(e.currentTarget.duration);
                // Resume-seek (audit 11-f P1-6): on the first metadata
                // load, continue from the server-saved position instead
                // of restarting at 0:00 — completed lectures and
                // near-start positions are skipped (see resumeSeekSec).
                if (resumeSeekedRef.current) return;
                resumeSeekedRef.current = true;
                const target =
                  deepLinkSec(citedAt, e.currentTarget.duration) ??
                  resumeSeekSec(savedSec, completed, e.currentTarget.duration);
                if (target !== null && target > 0) e.currentTarget.currentTime = target;
              }}
              onDurationChange={(e) => {
                /* r165b: streaming media can refine a placeholder
                 * non-finite duration AFTER metadata — keep the mirror
                 * fresh (the same loadedmetadata + durationchange pair
                 * VideoPlayerChrome syncs its own duration on; the
                 * non-finite guard lives in resolveReportTotalSec). */
                setMediaDurationSec(e.currentTarget.duration);
              }}
              onTimeUpdate={(e) => {
                // `timeupdate` fires ~4×/sec; the elapsed-time label,
                // chapter highlight and checkpoint triggers all work at
                // 1-second granularity, so commit state only when the
                // whole second flips. Returning the previous value makes
                // React skip the render entirely → ~1 render/sec instead
                // of ~4. Watch-report accuracy is unaffected (the 10s
                // reporter and onEnded read video.currentTime directly).
                const t = e.currentTarget.currentTime;
                setCurrentSec((prev) => (Math.floor(prev) === Math.floor(t) ? prev : Math.floor(t)));
              }}
              onEnded={(e) => {
                if (data) {
                  // Honest end-of-video report: the actually-watched
                  // amount measured against the REAL media length
                  // (r165b — the authored duration is the fallback only
                  // when the element has no finite duration). The
                  // completion flag rides the resolved total (the same
                  // condition as before, corrected input); the server
                  // stays the authority on what counts as done (D9 —
                  // an unset authored duration is still never
                  // completable server-side).
                  const watched = Math.round(e.currentTarget.currentTime);
                  const total = resolveReportTotalSec(e.currentTarget.duration, data.durationSec);
                  const payload = {
                    lectureId: data.id,
                    watchedSec: watched,
                    totalSec: total,
                    completed: total > 0,
                  };
                  reportWatch.mutate(payload, {
                    onError: () => setFailedReport(payload),
                  });
                }
                // PP-X2 (audit P1-7): the moment the lecture ends, the
                // dominant next action is the NEXT lecture — pulse it.
                setPulseNext(true);
                /* r403 (A5): arm the completion moment — the reward beat
                 * runs only once the server CONFIRMS the completion (the
                 * refetch below carries the flag back), never on the raw
                 * ended event. */
                justEndedRef.current = true;
              }}
              poster={data.posterUrl ?? undefined}
            />
            {/* Captions: the Lecture model has no captions asset yet
                (see Lecture in useResources.ts) — when the API grows a
                captionsUrl, render <track kind="captions" srcLang="ar">
                here. Data-model gap, documented per audit 0-d. */}
          </VideoPlayerChrome>

          {failedReport && (
            <div
              className="lecture-report-retry flex flex-wrap items-center justify-between gap-2"
              role="alert"
              style={{
                padding: 'var(--sp-3) var(--sp-4)',
                borderRadius: 'var(--r-md)',
                background: 'var(--danger-soft)',
                color: 'var(--danger-ink)',
                fontSize: 'var(--type-label-size)',
              }}
            >
              <span>تعذّر تسجيل اكتمال المحاضرة — قد لا يُحتسب تقدّمك للمحاضرة.</span>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  reportWatch.mutate(failedReport, {
                    onSuccess: () => setFailedReport(null),
                    // Keep the notice up on a second failure — retry stays available.
                    onError: () => undefined,
                  });
                }}
                disabled={reportWatch.isPending}
              >
                {reportWatch.isPending ? 'يُعيد المحاولة…' : 'إعادة تسجيل الاكتمال'}
              </button>
            </div>
          )}

          {/* R305 (the reference): the now-playing block — the page's ONE deep
              band. The meta under the video reads as the player chrome
              world: a dark ground in both themes, with the title and metadata
              taking their ink from the band. */}
          <div
            ref={vtTitleRef}
            className="lecture-meta r305s-band r305s-band--deep r305c-now"
            /* r365 (4-a): the band's vertical rhythm rides the shared
             * flex column (the .lecture-meta layout rules are
             * comment-only on this tree); the pinned band classes
             * (R305 re-pin) are untouched.
             * r405 W2: the ref is the lecture VT title hook's query
             * root (it tags the h1 below — display stays exactly the
             * flex band it always was). */
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}
          >
            <div className="lecture-meta-badges flex flex-wrap items-center gap-2">
              <Badge><bdi>{data.offering.course.code}</bdi></Badge>
              <span className="text-xs r305s-band-secondary lecture-meta-ordinal">المحاضرة {data.ordinal}</span>
              {completed && <Badge color="green" icon={CheckCircle2}>مكتملة</Badge>}
            </div>
            {/* R321 B3: the [01] mono gutter index rides the h1 the
                PageHeader grammar renders it in — on the band it
                inherits the band's own ink (the family sheet's §3). */}
            <h1 className="lecture-meta-title">
              {data.title}
            </h1>
            <div className="lecture-meta-sub r305s-band-secondary text-sm">
              {words.title}{data.offering.teacher.firstName} {data.offering.teacher.lastName} ·{' '}
              <bdi className="font-mono">{formatMmSs(currentSec)} / {formatMmSs(reportTotalSec)}</bdi>
              {checkpointsTotal > 0 && <> · {countAr(checkpointsTotal, ['نقطة تفاعل واحدة', 'نقطتا تفاعل', 'نقاط تفاعل', 'نقطة تفاعل'])}</>}
            </div>
          </div>

          {/* R304: the ≤1024px contents anchor — the panel re-flows below
              the player on narrow bands; the chip keeps chapters and
              checkpoints one tap away from the video. r365 (4-a): it
              renders ONLY in that band (the hook, not a lost CSS
              display rule) — on desktop the panel sits beside the
              player and the chip was a redundant control. */}
          {panelBelowPlayer && (
            <button
              type="button"
              className="btn ghost sm stu-panel-jump"
              onClick={(event) => jumpToContents(event.detail === 0)}
            >
              <Icon icon={ListVideo} size={16} />
              الفصول ونقاط التفاعل
            </button>
          )}

          {/* r365 (4-a): the watch-progress instrument re-seats on the
              §B2 hairline register — the track is a token-styled hairline
              instrument (the §2 anatomy), the fill anchors inline-start
              (RTL-correct by construction, the .progress-fill idiom),
              and the checkpoint notches keep their test-pinned
              calc() offsets (LecturePlayerPage.test r165b). */}
          <div className="lecture-progress flex flex-col gap-2">
            <div className="lecture-progress-head flex items-center justify-between gap-2">
              <span className="text-sm text-muted">تقدّم المشاهدة</span>
              <span className="lecture-progress-value font-mono">{formatPctValue(watchPct, 0)}</span>
            </div>
            <div
              className="lecture-progress-track"
              role="progressbar"
              aria-label="تقدّم مشاهدة المحاضرة"
              aria-valuenow={watchPct}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                position: 'relative',
                blockSize: 'var(--sp-2)',
                background: 'var(--surface-2)',
                borderRadius: 'var(--r-sm)',
                overflow: 'hidden',
              }}
            >
              {/* The fill anchors at inline-start (RTL-correct by
                  construction — same anatomy as .progress-track), spans
                  the FULL track and carries the value on scaleX —
                  compositor-only per the vid-up-meter precedent; the
                  spring lives in the .lecture-progress-fill class
                  seat (app-learn.css), single-authored. */}
              <span
                className="lecture-progress-fill"
                style={{
                  position: 'absolute',
                  insetBlock: 0,
                  insetInlineStart: 0,
                  inlineSize: '100%',
                  background: 'var(--accent)',
                  transform: `scaleX(${watchPct / 100})`,
                }}
              />
              {data.checkpoints.map((c) => (
                <span
                  key={c.id}
                  className={`lecture-progress-mark${answeredCheckpointIds.has(c.id) ? ' done' : ''}`}
                  style={{
                    position: 'absolute',
                    insetBlockEnd: 0,
                    inlineSize: 'var(--sp-1)',
                    blockSize: 'var(--sp-3)',
                    background: answeredCheckpointIds.has(c.id) ? 'var(--success-ink)' : 'var(--rule-strong)',
                    insetInlineStart: `calc(${reportTotalSec > 0 ? (c.triggerSec / reportTotalSec) * 100 : 0}% - 4px)`,
                  }}
                  aria-hidden
                />
              ))}
            </div>
            {checkpointsTotal > 0 && (
              <div className={`lecture-progress-note${allCheckpointsAnswered ? ' done' : ''} text-xs text-subtle`}>
                أُجيب عن {checkpointsAnswered} من {countAr(checkpointsTotal, ['نقطة تفاعل واحدة', 'نقطتا تفاعل', 'نقاط تفاعل', 'نقطة تفاعل'])}
              </div>
            )}
          </div>

          {/* r164d (course flow): checkpoint continuity — after the watch
              completes, the open checkpoints become the dominant unfinished
              loop of THIS lecture (r155a attempt caps keep them an open
              loop, never an infinite one). The banner re-opens the FIRST
              unanswered checkpoint on demand (checkpoints arrive sorted by
              triggerSec server-side). Token-styled inline banner — the
              SubmitAssignmentModal done-banner grammar, no new CSS
              classes this wave. */}
          {showPendingCheckpointsBanner && firstUnansweredCheckpoint && (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 'var(--sp-2)',
                padding: 'var(--sp-3) var(--sp-4)',
                borderRadius: 'var(--r-md)',
                background: 'var(--warning-soft)',
                color: 'var(--warning-ink)',
                fontSize: 'var(--type-label-size)',
              }}
            >
              <span>
                أنهيت المشاهدة — تبقى {countAr(checkpointsTotal - checkpointsAnswered,
                  ['نقطة تفاعل واحدة لم تُجب', 'نقطتا تفاعل لم تُجبا', 'نقاط تفاعل لم تُجب', 'نقطة تفاعل لم تُجب'])}.
              </span>
              <button
                type="button"
                className="btn primary sm"
                onClick={() => openCheckpoint(firstUnansweredCheckpoint)}
              >
                <Icon icon={AlertCircle} size={16} />
                إلى نقطة التفاعل التالية
              </button>
            </div>
          )}

          {/* R304 — the coherent DONE state: watch complete AND every
              checkpoint answered (or none exist). The completion closes
              its loop by naming the next step — the same moment the
              nav's next button pulses on `ended`. Token-styled inline
              banner (the pending banner's grammar, success key).
              r403 (A5 · lane B): the banner is the completion MOMENT —
              one calm reward beat, armed only when THIS session ended
              the video and the server confirmed (doneMoment):
              the tick draws itself (stroke-dashoffset, the LIFE
              snappy spring), the course-bar fills to the new value
              (the §B2 CourseBar, refetched truth), and the «التالي»
              next-up CTA slides in a beat behind (gentle spring).
              Without the moment (returning to a completed lecture)
              the same banner mounts settled — nothing animates while
              the student reads; reduced motion ships it drawn and in
              place (the contract tokens + the base belt). */}
          {completed && (checkpointsTotal === 0 || allCheckpointsAnswered) && (
            <div
              role="status"
              className={`lecture-done${doneMoment ? ' lecture-done--moment' : ''}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 'var(--sp-2)',
                padding: 'var(--sp-3) var(--sp-4)',
                borderRadius: 'var(--r-md)',
                background: 'var(--success-soft)',
                color: 'var(--success-ink)',
                fontSize: 'var(--type-label-size)',
              }}
            >
              <span className="flex items-center gap-2">
                <CompletionTick label="مكتملة" />
                أنهيت هذه المحاضرة{checkpointsTotal > 0 ? ' · ونقاط تفاعلها كلّها مُجابة' : ''}.
              </span>
              {courseDonePct !== null && (
                <span className="lecture-done-bar" style={{ flex: '1 1 176px', minWidth: '148px' }}>
                  <CourseBar
                    code={data.offering.course.code}
                    pct={courseDonePct}
                    ariaLabel={`تقدّم ${words.provider ? 'دورة' : 'مقرّر'} ${data.offering.course.name}: ${courseDonePct}%`}
                  />
                </span>
              )}
              {nextLec ? (
                <Link to={`/student/lectures/${nextLec.id}`} className="btn sm lecture-done-cta">
                  المحاضرة التالية · <bdi>{nextLec.ordinal}</bdi>
                  <Icon icon={ChevronLeft} size={16} />
                </Link>
              ) : (
                <Link to={`/student/courses/${data.offering.id}`} className="btn sm lecture-done-cta">
                  {words.provider ? 'عُد إلى الدورة' : 'عُد إلى المقرّر'}
                  <Icon icon={ChevronLeft} size={16} />
                </Link>
              )}
            </div>
          )}

          {/* Prev / next (PP-X2 / audit P1-7) — the watch loop's exit ramp.
              prev rides the RTL back-chevron (ChevronRight), next the
              forward one (ChevronLeft); on end, next pulses once. */}
          <nav className="lecture-nav flex flex-wrap items-center justify-between gap-2" aria-label={words.provider ? 'التنقّل بين محاضرات الدورة' : 'التنقّل بين محاضرات المقرّر'}>
            {prevLec ? (
              <Link to={`/student/lectures/${prevLec.id}`} className="btn ghost">
                <Icon icon={ChevronRight} size={16} />
                المحاضرة السابقة
              </Link>
            ) : (
              <button type="button" className="btn ghost" disabled aria-disabled="true">
                <Icon icon={ChevronRight} size={16} />
                المحاضرة السابقة
              </button>
            )}
            {nextLec ? (
              <Link
                to={`/student/lectures/${nextLec.id}`}
                className={`btn primary lecture-nav-next${pulseNext ? ' pulse' : ''}`}
                onAnimationEnd={() => setPulseNext(false)}
              >
                المحاضرة التالية · <bdi>{nextLec.ordinal}</bdi>
                <Icon icon={ChevronLeft} size={16} />
              </Link>
            ) : siblingsLoading ? (
              <button type="button" className="btn primary lecture-nav-next" disabled aria-disabled="true">
                المحاضرة التالية
                <Icon icon={ChevronLeft} size={16} />
              </button>
            ) : (
              <Link to={`/student/courses/${data.offering.id}`} className="btn primary lecture-nav-next">
                {words.provider ? 'عُد إلى الدورة' : 'عُد إلى المقرّر'}
                <Icon icon={ChevronLeft} size={16} />
              </Link>
            )}
          </nav>

          {/* R321 B3: the description Card wall is gone — the prose
              sits directly on the page paper (the frame's flex gap
              owns the breath). */}
          {data.description && (
            <p className="lecture-desc">{data.description}</p>
          )}
        </div>

        {/* r220 (4A redesign — Superlist): the lecture's attachments
            (interaction points + chapters) live in ONE calm panel beside
            the video — detail attached to the item, not a stack of
            sibling cards. ≤1024px the panel re-flows below the player.
            R321 (c1 · WP-B3): the panel WALL retires — the boards are
            §B2 title bars + hairline rows on the page paper (the
            sticky scroll-with-the-player behavior keeps its student.css
            rules verbatim); the boards carry the §B2 h2s (one h1 per
            route, sections answer with h2s — the r168a one-h1 outline
            holds, no skipped rungs). */}
        {/* r299 (final C): a labeled <section> (region), not <aside>
            (complementary) — the panel is PART of the lecture view, and
            an aside nested inside the shell's main landmark trips axe's
            landmark-complementary-is-top-level (verified at every width,
            both themes). Same class, same aria-label, same heading
            outline (h2 panel / h3 sections) — only the landmark role
            changes. */}
        <section className="lecture-aside" aria-label="محتويات المحاضرة" id="lecture-contents">
          {/* r425 FS1 — the room's side panel: ONE tabbed instrument
              (المحتوى · النص المكتوب · ملاحظاتي) instead of three
              stacked boards. Tab order follows the learner's loop:
              outline (where am I) → transcript (what was said) →
              notes (what I keep). Only ONE panel mounts at a time,
              so the sticky column tracks the video without a wall of
              cards; the keyboard legend lives behind «?» (and the
              inline strip under the panel on fine pointers). */}
          <div className="tabs lecture-tabs" role="tablist" aria-label="أقسام غرفة المحاضرة" onKeyDown={(e) => {
            const tabs: LecturePanelTab[] = data.transcriptUrl == null
              ? ['outline', 'notes']
              : ['outline', 'transcript', 'notes'];
            const idx = tabs.indexOf(panelTab);
            let target: (typeof tabs)[number] | undefined | null = null;
            if (e.key === 'ArrowLeft') target = tabs[(idx + 1) % tabs.length];
            else if (e.key === 'ArrowRight') target = tabs[(idx - 1 + tabs.length) % tabs.length];
            else if (e.key === 'Home') target = tabs[0];
            else if (e.key === 'End') target = tabs[tabs.length - 1];
            if (target) { e.preventDefault(); setPanelTab(target); document.getElementById(`lecture-tab-${target}`)?.focus(); }
          }}>
            <button type="button" role="tab" id="lecture-tab-outline" aria-controls="lecture-panel-outline" aria-selected={panelTab === 'outline'} tabIndex={panelTab === 'outline' ? 0 : -1} className="lecture-tab" onClick={() => setPanelTab('outline')}>
              <Icon icon={ListVideo} size={16} /> المحتوى
            </button>
            {data.transcriptUrl != null && (
              <button type="button" role="tab" id="lecture-tab-transcript" aria-controls="lecture-panel-transcript" aria-selected={panelTab === 'transcript'} tabIndex={panelTab === 'transcript' ? 0 : -1} className="lecture-tab" onClick={() => setPanelTab('transcript')}>
                <Icon icon={Captions} size={16} /> النص المكتوب
              </button>
            )}
            <button type="button" role="tab" id="lecture-tab-notes" aria-controls="lecture-panel-notes" aria-selected={panelTab === 'notes'} tabIndex={panelTab === 'notes' ? 0 : -1} className="lecture-tab" onClick={() => setPanelTab('notes')}>
              <Icon icon={NotebookPen} size={16} /> ملاحظاتي{notes.length > 0 ? ` (${notes.length})` : ''}
            </button>
          </div>

          {panelTab === 'outline' && (
          <div className="lecture-panel" role="tabpanel" id="lecture-panel-outline" aria-labelledby="lecture-tab-outline" tabIndex={0}>
            {data.checkpoints.length > 0 && (
              <section className="lecture-sec" aria-label="نقاط التفاعل">
                <SheetSection
                  title="نقاط التفاعل"
                  pad="none"
                  aside={<BarCount n={checkpointsTotal} srLabel={countAr(checkpointsTotal, ['نقطة تفاعل واحدة', 'نقطتا تفاعل', 'نقاط تفاعل', 'نقطة تفاعل'])} />}
                >
                  <div className="sg-pad-in">
                    <p className="lecture-sec-note">
                      أُجيب عن {formatInt(checkpointsAnswered)} من {formatInt(checkpointsTotal)}
                    </p>
                  </div>
                  <div className="cp-list flex flex-col">
                  {data.checkpoints.map((c) => {
                    const answered = answeredCheckpointIds.has(c.id);
                    // A lecture refetch may acknowledge the POST before the
                    // student has read its feedback. Keep it reopenable until Continue.
                    const hasFeedback = answerReviews.get(checkpointAnswerKey(data.id, c.id))?.status === 'revealed';
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className={`cp-row${answered ? ' done' : ''} list-row`}
                        style={{
                          textAlign: 'start',
                          borderBlockEnd: '1px solid var(--surface-divider)',
                        }}
                        onClick={() => (answered && !hasFeedback ? seekTo(c.triggerSec) : openCheckpoint(c))}
                        aria-label={answered
                          ? `راجع نقطة التفاعل عند ${formatMmSs(c.triggerSec)}: ${c.question}`
                          : `أجب عن نقطة التفاعل عند ${formatMmSs(c.triggerSec)}: ${c.question}`}
                      >
                        <span className="chapter-time r319s-chip" dir="ltr" aria-hidden="true">{formatMmSs(c.triggerSec)}</span>
                        <span className="cp-row-q list-row-body text-sm">{c.question}</span>
                        <span
                          className="chapter-state"
                          aria-hidden
                          style={{ color: answered ? 'var(--success-ink)' : 'var(--warning-ink)' }}
                        >
                          <Icon icon={answered ? CheckCircle2 : AlertCircle} size={16} />
                        </span>
                      </button>
                    );
                  })}
                  </div>
                </SheetSection>
              </section>
            )}

            <section className="lecture-sec" aria-label="فصول المحاضرة">
              <SheetSection
                title="فصول المحاضرة"
                pad="none"
                aside={<BarCount n={data.chapters.length} srLabel={countAr(data.chapters.length, ['فصل واحد', 'فصلان', 'فصول', 'فصلاً'])} />}
              >
              {data.chapters.length > 0 ? (
                <div className="chapter-list flex flex-col">
                  {data.chapters.map((ch, i) => {
                    const isActive = currentSec >= ch.startSec && currentSec < ch.endSec;
                    const isWatched = completed || currentSec >= ch.endSec;
                    return (
                      <button
                        type="button"
                        key={ch.id}
                        className={`chapter-row${isActive ? ' on' : ''}${isWatched ? ' watched' : ''} list-row`}
                        aria-current={isActive ? 'time' : undefined}
                        style={{
                          '--ch-i': i,
                          textAlign: 'start',
                          borderBlockEnd: '1px solid var(--surface-divider)',
                        } as CSSProperties}
                        onClick={() => seekTo(ch.startSec)}
                      >
                        <span className="chapter-time r319s-chip" dir="ltr">{formatMmSs(ch.startSec)}</span>
                        <span className="chapter-body list-row-body">
                          <span className="chapter-title list-row-title">{ch.title}</span>
                          {ch.concept && <span className="chapter-concept list-row-sub">{ch.concept.name}</span>}
                        </span>
                        <span
                          className="chapter-state"
                          aria-hidden
                          style={isWatched ? { color: 'var(--success-ink)' } : undefined}
                        >
                          {isWatched ? (
                            <Icon icon={CheckCircle2} size={16} />
                          ) : isActive ? (
                            <Icon icon={Play} size={16} />
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="sg-pad-in">
                  <EmptyCell label="لا فصول مقسَّمة" note="لم تُقسَّم هذه المحاضرة إلى فصول. شاهدها كاملة دون تنقّل." />
                </div>
              )}
              </SheetSection>
            </section>
          </div>
          )}

          {panelTab === 'transcript' && data.transcriptUrl != null && (
          <div className="lecture-panel" role="tabpanel" id="lecture-panel-transcript" aria-labelledby="lecture-tab-transcript" tabIndex={0}>
            <section className="lecture-sec" aria-label="النص المكتوب">
                <SheetSection
                  title="النص المكتوب"
                  pad="none"
                  aside={cues !== null && cues.length > 0
                    ? <BarCount n={cues.length} srLabel={countAr(cues.length, ['مقطع واحد', 'مقطعان', 'مقاطع', 'مقطع'])} />
                    : undefined}
                >
                {transcriptError ? (
                  <div className="sg-pad-in">
                    <EmptyCell
                      label="تعذّر تحميل النص المكتوب"
                      note="انقطع الاتصال أثناء جلب النص من الخادم."
                      action={(
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => setTranscriptRetry((n) => n + 1)}
                        >
                          إعادة المحاولة
                        </button>
                      )}
                    />
                  </div>
                ) : cues === null ? (
                  <div className="sg-pad-in">
                    <p className="lecture-sec-note" role="status">يجري تحميل النص المكتوب…</p>
                  </div>
                ) : cues.length === 0 ? (
                  <div className="sg-pad-in">
                    <EmptyCell
                      label="لا يوجد نص مكتوب لهذه المحاضرة"
                      note="لم تُرفَق نسخة نصية لمحتوى هذه المحاضرة."
                    />
                  </div>
                ) : (
                <>
                <div className="sg-pad-in">
                <div className="tr-search">
                  <input
                    type="search"
                    className="tr-search-input"
                    placeholder="ابحث في النص المكتوب…"
                    aria-label="ابحث في النص المكتوب"
                    value={cueQuery}
                    onChange={(e) => setCueQuery(e.target.value)}
                  />
                </div>
                </div>
                <div className="tr-cue-list" role="list">
                  {cues
                    .filter((c) => cueQuery.trim() === '' || normalizeArabicSearch(c.text).includes(normalizeArabicSearch(cueQuery.trim())))
                    .slice(0, 200)
                    .map((c, idx) => {
                      const isLive = currentSec >= c.start && currentSec < c.end;
                      return (
                      <button
                        key={`${c.start}-${idx}`}
                        type="button"
                        className={`tr-cue${isLive ? ' on' : ''}`}
                        role="listitem"
                        aria-current={isLive ? 'true' : undefined}
                        onClick={() => seekTo(c.start)}
                        aria-label={`انتقل إلى ${formatCueClock(c.start)}: ${c.text.slice(0, 80)}`}
                      >
                        <span className="chapter-time" dir="ltr">{formatCueClock(c.start)}</span>
                        <span className="tr-cue-text">{c.text}</span>
                      </button>
                      );
                    })}
                </div>
                {cueQuery.trim() !== '' &&
                  cues.filter((c) => normalizeArabicSearch(c.text).includes(normalizeArabicSearch(cueQuery.trim()))).length === 0 && (
                    <div className="sg-pad-in">
                      <p className="lecture-sec-note">لا نتائج مطابقة في هذا النص.</p>
                    </div>
                  )}
                </>
                )}
                </SheetSection>
              </section>
          </div>
          )}

          {panelTab === 'notes' && (
          <div className="lecture-panel" role="tabpanel" id="lecture-panel-notes" aria-labelledby="lecture-tab-notes" tabIndex={0}>
            <section className="lecture-sec" aria-label="ملاحظاتي">
              <SheetSection
                title="ملاحظاتي"
                pad="none"
                aside={notes.length > 0 ? <BarCount n={notes.length} srLabel={countAr(notes.length, ['ملاحظة واحدة', 'ملاحظتان', 'ملاحظات', 'ملاحظة'])} /> : undefined}
              >
                <div className="sg-pad-in">
                  <p className="lecture-sec-note">
                    تُحفظ على هذا الجهاز عند وقت المشاهدة — اضغط <bdi dir="ltr">N</bdi> لبدء ملاحظة جديدة.
                  </p>
                  <div className="note-form">
                    <label className="note-form-label" htmlFor="lecture-note-input">
                      ملاحظة عند <bdi dir="ltr">{formatMmSs(videoRef.current?.currentTime ?? currentSec)}</bdi>
                    </label>
                    <textarea
                      id="lecture-note-input"
                      ref={noteInputRef}
                      className="note-input"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); addNoteAtPlayhead(); }
                      }}
                      placeholder="اكتب ملاحظتك هنا…"
                      rows={2}
                    />
                    <div className="note-form-row">
                      <button type="button" className="btn primary sm" onClick={addNoteAtPlayhead} disabled={!noteDraft.trim()}>
                        حفظ عند الوقت الحالي
                      </button>
                      <span className="text-xs text-subtle" dir="ltr">Ctrl+Enter</span>
                    </div>
                  </div>
                  {noteUndo && (
                    <div className="note-undo" role="status">
                      <span>حُذفت ملاحظة.</span>
                      <button type="button" className="btn ghost sm" onClick={undoDeleteNote}>تراجع</button>
                    </div>
                  )}
                </div>
                {notes.length === 0 ? (
                  <div className="sg-pad-in">
                    <EmptyCell label="لا ملاحظات بعد" note="اكتب أول ملاحظة عند لحظة المشاهدة الحالية وستظهر هنا مرتبة حسب الوقت." />
                  </div>
                ) : (
                  <div className="note-list flex flex-col">
                    {notes.map((n, i) => (
                      <div key={`${n.savedAt}-${i}`} className="note-row">
                        <button
                          type="button"
                          className="note-seek"
                          onClick={() => seekTo(n.sec)}
                          aria-label={`انتقل إلى ${formatMmSs(n.sec)}: ${n.text.slice(0, 80)}`}
                        >
                          <span className="chapter-time r319s-chip" dir="ltr">{formatMmSs(n.sec)}</span>
                          <span className="note-text text-sm">{n.text}</span>
                        </button>
                        <button
                          type="button"
                          className="btn ghost sm note-del"
                          onClick={() => deleteNote(n)}
                          aria-label={`حذف الملاحظة عند ${formatMmSs(n.sec)}`}
                        >
                          <Icon icon={Trash2} size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </SheetSection>
            </section>
          </div>
          )}

          {/* R304 — the keyboard contract, one calm strip under the
              panel on fine pointers (the `?` sheet carries the full
              map). Kept OUT of the tab panels so it never scrolls
              away with the outline. */}
          <div className="lecture-keys flex flex-col gap-2 text-sm text-muted" aria-label="اختصارات لوحة المفاتيح">
            <span className="ind-microlabel">اختصارات لوحة المفاتيح — اضغط <bdi dir="ltr">?</bdi> أو الزر للخريطة الكاملة</span>
            <span className="lecture-keys-row flex items-center gap-2">
              <button type="button" className="btn ghost sm" onClick={() => setKeysOpen(true)}>
                خريطة المفاتيح الكاملة
              </button>
            </span>
            <span className="lecture-keys-row flex items-center gap-2">
              <kbd className="kbd" dir="ltr">Space</kbd>
              <span>تشغيل / إيقاف</span>
            </span>
            <span className="lecture-keys-row flex items-center gap-2">
              <kbd className="kbd" dir="ltr">J</kbd><kbd className="kbd" dir="ltr">L</kbd>
              <span>إرجاع / تقديم <bdi>10</bdi> ثوان</span>
            </span>
            <span className="lecture-keys-row flex items-center gap-2">
              <kbd className="kbd" dir="ltr">[</kbd><kbd className="kbd" dir="ltr">]</kbd>
              <span>الفصل السابق / التالي</span>
            </span>
            <span className="lecture-keys-row flex items-center gap-2">
              <kbd className="kbd" dir="ltr">N</kbd>
              <span>ملاحظة عند الوقت الحالي</span>
            </span>
            <span className="lecture-keys-row flex items-center gap-2">
              <kbd className="kbd" dir="ltr">F</kbd>
              <span>ملء الشاشة</span>
            </span>
          </div>

          {/* r164d (course flow): the offering's materials, one scroll
              away from the video (reads the course page's cached /full
              payload — see the component header). */}
          <OfferingMaterialsCard offeringId={data.offering.id} />
        </section>
      </div>

      {/* Checkpoint overlay — uses the shared Modal primitive so it
          gets focus trap, Esc to dismiss, body scroll lock, portal
          mount, and proper role="dialog" + aria-modal + aria-label.
          Previously this was an inline div without any of those,
          stranding keyboard / screen-reader users. */}
      <Modal
        open={!!activeCheckpoint}
        onClose={skipCheckpoint}
        ariaLabel={activeCheckpoint ? `نقطة تفاعل: ${activeCheckpoint.question}` : 'نقطة تفاعل'}
        closeOnOverlayClick={false}
      >
        <div className="checkpoint-card">
          <div className="checkpoint-eyebrow">
            <Icon icon={CircleHelp} size={16} />
            نقطة تفاعل
          </div>
          <div className="checkpoint-question">{activeCheckpoint?.question}</div>
          <div className="checkpoint-options" role="group" aria-label="خيارات الإجابة">
            {(activeCheckpoint?.options ?? []).map((opt, i) => {
              const isPicked = pickedIndex === i;
              const isCorrect = revealResult?.correctIndex === i;
              const cls = [
                'checkpoint-option',
                // pending (answer in flight) — before the server replies
                isPicked && !revealResult ? 'picked' : '',
                // revealed — correct / wrong-pick / dimmed rest
                revealResult ? (isCorrect ? 'correct' : isPicked ? 'incorrect' : '') : '',
              ].filter(Boolean).join(' ');
              return (
                <button
                  key={i}
                  type="button"
                  className={cls}
                  disabled={pickedIndex !== null}
                  onClick={() => void submitAnswer(i)}
                >
                  <span className="checkpoint-mark" aria-hidden>{OPTION_MARKS[i] ?? i + 1}</span>
                  <span className="checkpoint-option-text">{opt}</span>
                  {revealResult && isCorrect && (
                    <Icon icon={CheckCircle2} size={16} className="checkpoint-option-icon" />
                  )}
                  {revealResult && !isCorrect && isPicked && (
                    <Icon icon={XCircle} size={16} className="checkpoint-option-icon" />
                  )}
                </button>
              );
            })}
          </div>

          {activeReview?.status === 'pending' && (
            <div className="text-sm text-muted" role="status">جارٍ إرسال الإجابة…</div>
          )}

          {activeReview?.status === 'failed' && (
            <div className="checkpoint-error" role="alert">
              تعذّر إرسال الإجابة — تحقّق من اتصالك ثم أعد المحاولة.
            </div>
          )}

          {revealResult && (
            <div className={`checkpoint-result ${revealResult.correct ? 'correct' : 'incorrect'}`} role="status">
              <div className="flex items-center gap-2">
                <Icon icon={revealResult.correct ? CheckCircle2 : XCircle} size={16} />
                <strong>{revealResult.correct ? 'إجابة صحيحة.' : 'ليست الإجابة الصحيحة.'}</strong>
              </div>
              {revealResult.explanation && (
                <div className="checkpoint-result-note">{revealResult.explanation}</div>
              )}
            </div>
          )}

          <div className="checkpoint-actions">
            {/* r157 (W2-F7): «تخطّي» is ALWAYS visible — a student who
                doesn't know an answer needs an honest exit that isn't
                «guess and look wrong», and closing via Esc used to
                silently COUNT as answered (the dishonest branch). Ghost
                chip (checkpoint-skip) — the primary verb stays
                «متابعة المحاضرة» after a real answer. */}
            <button type="button" className="btn ghost sm checkpoint-skip" onClick={skipCheckpoint}>
              تخطّي
            </button>
            {revealResult && (
              <button type="button" className="btn primary" onClick={closeCheckpoint}>
                متابعة المحاضرة
              </button>
            )}
          </div>
        </div>
      </Modal>

      {/* r425 FS1 — the full keyboard map behind «?»: every shortcut
          the room and the chrome answer, in one honest sheet. The
          player chrome must hold focus for Space/K/J/L/F/M/I (its
          keys guard on the container being the event target); the
          page-level keys ([ ] N ?) work from anywhere on the page
          outside a text field. Esc closes. */}
      <Modal open={keysOpen} onClose={() => setKeysOpen(false)} ariaLabel="اختصارات لوحة المفاتيح" labelledById="lecture-keys-title">
        <div className="lecture-keys-sheet">
          <h2 id="lecture-keys-title">اختصارات لوحة المفاتيح</h2>
          <ul className="lecture-keys-map">
            <li><span><kbd dir="ltr">Space</kbd> / <kbd dir="ltr">K</kbd></span><span>تشغيل / إيقاف مؤقت</span></li>
            <li><span><kbd dir="ltr">J</kbd></span><span>إرجاع <bdi>10</bdi> ثوانٍ</span></li>
            <li><span><kbd dir="ltr">L</kbd></span><span>تقديم <bdi>10</bdi> ثوانٍ</span></li>
            <li><span><kbd dir="ltr">←</kbd><kbd dir="ltr">→</kbd></span><span>إرجاع / تقديم <bdi>10</bdi> ثوانٍ (اتجاه الواجهة)</span></li>
            <li><span><kbd dir="ltr">[</kbd> / <kbd dir="ltr">]</kbd></span><span>الفصل السابق / التالي</span></li>
            <li><span><kbd dir="ltr">N</kbd></span><span>ملاحظة جديدة عند الوقت الحالي</span></li>
            <li><span><kbd dir="ltr">F</kbd></span><span>ملء الشاشة</span></li>
            <li><span><kbd dir="ltr">M</kbd></span><span>كتم الصوت / إعادته</span></li>
            <li><span><kbd dir="ltr">I</kbd></span><span>صورة داخل صورة</span></li>
            <li><span><kbd dir="ltr">Home</kbd> / <kbd dir="ltr">End</kbd></span><span>بداية المحاضرة / نهايتها</span></li>
            <li><span><kbd dir="ltr">?</kbd></span><span>فتح هذه الخريطة / إغلاقها</span></li>
          </ul>
          <p className="lecture-keys-note">
            مفاتيح المشغّل (Space وJ وL وF وM وI) تعمل عندما يكون المشغّل
            مركّزًا؛ مفاتيح الصفحة ([ و] وN و?) تعمل من أي مكان في الصفحة
            خارج حقول الكتابة.
          </p>
          <div className="lecture-keys-actions">
            <button type="button" className="btn primary sm" onClick={() => setKeysOpen(false)}>
              إغلاق
            </button>
          </div>
        </div>
      </Modal>
    </PageFrame>
    </div>
  );
}
