/**
 * r431-F9 — the pure exam logic, lifted out of exams.routes.ts.
 *
 * These functions decide things (grade one answer, may this author edit,
 * which statuses block a retake, how to fold attempts) and touch no
 * database, no request and no response. They lived in the 1,983-line
 * router file, where every change to a decision meant scrolling past
 * route handlers to find it. The router re-exports all of them, so the
 * DB-free suites that import from exams.routes.ts keep working.
 */
import { AttemptStatus, ExamKind, ExamStatus, QuestionType, Role } from '@prisma/client';
import { mcqKeyIndex } from './exam-helpers.js';
import { shortAnswerMatches } from '../../lib/grading.js';

// ════════════════════════════════════════════════════════════════
//  Pure exam logic (exported for DB-free unit tests)
// ════════════════════════════════════════════════════════════════

/** Late-submit grace window past expiresAt (network latency buffer). */
export const SUBMIT_GRACE_MS = 60_000;

export type AutoGrade =
  | { kind: 'auto'; awarded: number; isCorrect: boolean }
  | { kind: 'manual' };

/**
 * Pure auto-grading for one answer. Returns 'manual' when the question
 * needs a human decision: essays, keyless short answers, and —
 * defensively for legacy rows — MCQ keys that are not valid choice
 * indexes (which previously graded every student wrong, silently).
 */
export function gradeExamAnswer(
  question: { type: QuestionType; correctAnswer: unknown; choices: unknown },
  answer: { choiceIndex: number | null; answerText: string | null },
  points: number,
): AutoGrade {
  if (question.type === 'MCQ' || question.type === 'TRUE_FALSE') {
    const choiceCount = Array.isArray(question.choices) ? question.choices.length : 0;
    const key = mcqKeyIndex(question.correctAnswer);
    if (key === null || key >= choiceCount) return { kind: 'manual' };
    // No selection is an explicit wrong answer, not a pending review —
    // objective questions are machine-gradable either way.
    const isCorrect = answer.choiceIndex !== null && answer.choiceIndex === key;
    return { kind: 'auto', awarded: isCorrect ? points : 0, isCorrect };
  }
  if (question.type === 'SHORT') {
    if (typeof question.correctAnswer !== 'string' || question.correctAnswer.trim() === '') {
      return { kind: 'manual' };
    }
    const isCorrect = shortAnswerMatches(question.correctAnswer, answer.answerText);
    return { kind: 'auto', awarded: isCorrect ? points : 0, isCorrect };
  }
  // ESSAY — needs a teacher's judgement.
  return { kind: 'manual' };
}

export type ExamStartAction = 'resume' | 'alreadyAttempted' | 'freshStart';

/**
 * What `POST /exams/templates/:id/start` must do with an existing
 * attempt:
 *  - 'resume'           — IN_PROGRESS and still inside the submit grace
 *                         window (the same deadline the submit route
 *                         enforces): hand the exam back with the saved
 *                         answers.
 *  - 'alreadyAttempted' — closed for the student (GRADED / EXPIRED, or
 *                         SUBMITTED awaiting teacher grading).
 *  - 'freshStart'       — no blocking attempt, or a finished PRACTICE
 *                         attempt (practice exams are retakeable).
 */
export function decideExamStart(
  existing: { status: AttemptStatus; expiresAt: Date } | null,
  kind: ExamKind,
  now: Date = new Date(),
): ExamStartAction {
  if (!existing) return 'freshStart';
  if (existing.status === 'IN_PROGRESS') {
    const graceDeadline = existing.expiresAt.getTime() + SUBMIT_GRACE_MS;
    if (graceDeadline >= now.getTime()) return 'resume';
    return kind === ExamKind.PRACTICE ? 'freshStart' : 'alreadyAttempted';
  }
  return kind === ExamKind.PRACTICE ? 'freshStart' : 'alreadyAttempted';
}

export type ManualGradeReconciliation =
  | { ok: true }
  | { ok: false; message: string; answerIds: string[] };

/**
 * Pure decision (r155a — audit finding 6): may this author create a
 * template scoped to NEITHER an offering NOR a faculty? The student
 * scoping on list/start/detail matches a published template on either
 * field, so an unscoped template is visible to every student
 * platform-wide — a cross-faculty reach reserved for EXAMS_MODERATE
 * holders (the same reach the facultyId guard grants moderators).
 * Exported for unit tests.
 */
export function mayAuthorUnscopedTemplate(
  hasOfferingId: boolean,
  hasFacultyId: boolean,
  capabilities: ReadonlySet<string>,
): boolean {
  if (hasOfferingId || hasFacultyId) return true;
  return capabilities.has('EXAMS_MODERATE');
}

/* ── r170b: author-edit state machine + clone reach (pure, pinned by
 * the DB-free suite) ────────────────────────────────────────────── */

/** Outcome of consulting the edit state machine for one template
 *  status. `nextStatus: null` means the row keeps its status. */
export type TemplateEditDecision =
  | { ok: true; nextStatus: ExamStatus | null; resetsModeration: boolean }
  | { ok: false; conflictMessage: string };

/**
 * r170b — may the author edit this template, and what does the edit do
 * to the moderation state? The honest state machine:
 *
 *  - DRAFT / PENDING_REVIEW → editable, status unchanged (a
 *    PENDING_REVIEW row sits in the quality queue; the edit lands there
 *    and the moderators review the CURRENT content).
 *  - APPROVED / REJECTED    → editable, but ANY edit resets the row to
 *    PENDING_REVIEW: a moderation verdict covers specific content, so
 *    once that content changes the verdict no longer applies. For
 *    APPROVED this invalidates a green light the author would otherwise
 *    publish stale content under; for REJECTED it is the fix-and-
 *    resubmit loop (without the reset, a fixed template could never
 *    re-enter the queue — the exact dead-end r169-C1 flagged). The
 *    reset also clears moderatedById/moderationNote: the old note
 *    described the pre-edit content and would read as a live verdict.
 *  - PUBLISHED / CLOSED     → locked (409). A published exam has
 *    attempts against it; editing it mid-flight would change the exam
 *    under the students. Iterating on published content is what the
 *    clone endpoint is for.
 *
 * Exported for unit tests (the exams-logic.test.ts convention).
 */
export function decideTemplateEdit(status: ExamStatus): TemplateEditDecision {
  switch (status) {
    case ExamStatus.DRAFT:
    case ExamStatus.PENDING_REVIEW:
      return { ok: true, nextStatus: null, resetsModeration: false };
    case ExamStatus.APPROVED:
    case ExamStatus.REJECTED:
      return { ok: true, nextStatus: ExamStatus.PENDING_REVIEW, resetsModeration: true };
    case ExamStatus.PUBLISHED:
      return { ok: false, conflictMessage: 'قالبًا منشورًا لا يمكن تحريره' };
    case ExamStatus.CLOSED:
      return { ok: false, conflictMessage: 'هذا القالب مُغلق ولا يمكن تحريره' };
  }
}

/**
 * r170b — may this viewer clone the template? The gate mirrors the GET
 * detail's answer-key matrix (canSeeAnswers) EXACTLY: the source
 * author, ADMIN/OWNER oversight, QUALITY holding EXAMS_MODERATE.
 *
 * A clone hands its questions to the cloner as the copy's AUTHOR — and
 * the author of a template is served its answer key. Allowing a wider
 * reader set (e.g. any EXAMS_AUTHOR teacher, who can read another
 * author's template metadata via GET detail) would let them launder
 * the key through a clone — reopening the information-disclosure hole
 * the canSeeAnswers gate closed. Non-readers (students, teachers who
 * are not the author) get a 403 here.
 *
 * Exported for unit tests.
 */
export function decideTemplateCloneAccess(
  viewer: { id: string; role: Role },
  template: { authorId: string },
  hasExamsModerate: boolean,
): boolean {
  if (viewer.role === Role.ADMIN || viewer.role === Role.OWNER) return true;
  if (viewer.role === Role.TEACHER) return template.authorId === viewer.id;
  if (viewer.role === Role.QUALITY) return hasExamsModerate;
  return false;
}

/**
 * A manual-grading payload must grade exactly the pending answers:
 * every pending answer once, nothing the auto-grader already scored.
 */
export function reconcileManualGrades(
  submitted: ReadonlyArray<{ answerId: string }>,
  pendingAnswerIds: readonly string[],
): ManualGradeReconciliation {
  const pending = new Set(pendingAnswerIds);
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const s of submitted) {
    if (seen.has(s.answerId)) duplicates.push(s.answerId);
    seen.add(s.answerId);
  }
  if (duplicates.length > 0) {
    return { ok: false, message: 'إجابات مكرّرة في طلب التصحيح', answerIds: duplicates };
  }
  const notPending = submitted.map((s) => s.answerId).filter((id) => !pending.has(id));
  if (notPending.length > 0) {
    return { ok: false, message: 'بعض الإجابات المرسلة ليست بانتظار التصحيح اليدوي', answerIds: notPending };
  }
  const missing = pendingAnswerIds.filter((id) => !seen.has(id));
  if (missing.length > 0) {
    return { ok: false, message: 'يجب تصحيح كل الإجابات المعلّقة قبل إنهاء المحاولة', answerIds: missing };
  }
  return { ok: true };
}

/**
 * Which attempt statuses block starting a new attempt on a template
 * of this kind. One attempt per exam — EXPIRED included: a student who
 * has seen every question must not get a fresh retake. PRACTICE exams
 * are retakeable, so only a live attempt blocks them. Returns a fresh
 * array per call (callers build Prisma `in` filters from it).
 */
export function attemptBlockingStatuses(kind: ExamKind): AttemptStatus[] {
  return kind === ExamKind.PRACTICE
    ? ['IN_PROGRESS']
    : ['IN_PROGRESS', 'SUBMITTED', 'GRADED', 'EXPIRED'];
}

/**
 * The LATEST attempt per template (5-D3 — 5-B3 hand-off #2).
 * /exams/me collapses a student's attempts to one myAttempt row; the
 * old un-ordered findMany + Map last-wins made that pick depend on the
 * DB's return order. Folding by (startedAt, id) is order-independent —
 * whichever row arrives last, the newest attempt wins. `id` breaks
 * exact-ms ties (cuids are unique, so the order is total).
 */
export function latestAttemptPerTemplate<
  T extends { templateId: string; startedAt: Date; id: string },
>(attempts: ReadonlyArray<T>): Map<string, T> {
  const latest = new Map<string, T>();
  for (const a of attempts) {
    const cur = latest.get(a.templateId);
    if (
      !cur ||
      a.startedAt.getTime() > cur.startedAt.getTime() ||
      (a.startedAt.getTime() === cur.startedAt.getTime() && a.id > cur.id)
    ) {
      latest.set(a.templateId, a);
    }
  }
  return latest;
}

/**
 * Total gradeable points of a template's question set — a per-template
 * pointsOverride wins over the question's default points.
 */
export function templateMaxScore(
  questions: ReadonlyArray<{ pointsOverride: number | null; question: { points: number } }>,
): number {
  return questions.reduce((sum, eq) => sum + (eq.pointsOverride ?? eq.question.points), 0);
}

/**
 * Fisher-Yates shuffle returning a copy — `sort()` with a random
 * comparator is biased and not a uniform shuffle. The `rng` parameter
 * exists so unit tests can pin the exact permutation; production calls
 * use `Math.random`. The input array is never mutated.
 */
export function shuffleQuestions<T>(rows: readonly T[], rng: () => number = Math.random): T[] {
  const out = rows.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

/** The write performed by one answer save — only the dimension(s) the
 *  request actually carries. */
export type AnswerPatch = { answerText?: string; choiceIndex?: number };

/**
 * Dimension-aware validation + patch for one answer save. The save must
 * carry the field this question type is graded on — an MCQ answer with
 * only text (or an essay with only an index) would silently grade as
 * unanswered. The patch contains only the provided dimension, so a
 * text-only retry never erases a previously saved choiceIndex (and
 * vice versa). Returns the missing-dimension error instead of a usable
 * patch when validation fails.
 */
export function answerPatchFor(
  type: QuestionType,
  body: { answerText?: string; choiceIndex?: number },
): { patch: AnswerPatch; error: string | null } {
  if ((type === 'MCQ' || type === 'TRUE_FALSE') && body.choiceIndex === undefined) {
    return { patch: {}, error: 'يُجاب على هذا السؤال باختيار أحد الخيارات' };
  }
  if ((type === 'SHORT' || type === 'ESSAY') && body.answerText === undefined) {
    return { patch: {}, error: 'يُجاب على هذا السؤال بكتابة نص الإجابة' };
  }
  const patch: AnswerPatch = {};
  if (body.answerText !== undefined) patch.answerText = body.answerText;
  if (body.choiceIndex !== undefined) patch.choiceIndex = body.choiceIndex;
  return { patch, error: null };
}
