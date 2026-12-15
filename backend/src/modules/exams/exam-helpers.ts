import { QuestionType } from '@prisma/client';

// Pure exam helpers extracted from exams.routes.ts (no behaviour change).

/** Parse an MCQ/TRUE_FALSE key into a non-negative integer choice
 *  index. Legacy rows may store the index as a numeric string; letter
 *  keys, booleans and null cannot be auto-graded. */
export function mcqKeyIndex(correctAnswer: unknown): number | null {
  const n =
    typeof correctAnswer === 'number'
      ? correctAnswer
      : typeof correctAnswer === 'string' && correctAnswer.trim() !== ''
        ? Number(correctAnswer)
        : Number.NaN;
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** Json choices → string[] (corrupt shapes collapse to null). */
export function reviewChoices(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((c) => typeof c === 'string') ? (value as string[]) : null;
}

/** The released key per question type — see AttemptReviewQuestion. */
export function releasedKey(type: QuestionType, correctAnswer: unknown): string | number | null {
  if (type === QuestionType.ESSAY) return null;
  if (typeof correctAnswer === 'number') return correctAnswer;
  if (typeof correctAnswer === 'string') return correctAnswer;
  return null; // keyless SHORT: parked for manual grading, nothing to release
}

/** The human-readable form of one parked answer (module-private helper
 *  of attemptListRow): the chosen option's text when the index points
 *  into the choices, the prose otherwise, null when nothing was
 *  written — never an empty string. */
export function answerTextForGrader(ans: {
  answerText: string | null;
  choiceIndex: number | null;
  question: { choices: unknown };
}): string | null {
  const choices = Array.isArray(ans.question.choices) ? ans.question.choices : null;
  if (ans.choiceIndex !== null && choices !== null && ans.choiceIndex >= 0 && ans.choiceIndex < choices.length) {
    return String(choices[ans.choiceIndex]);
  }
  return ans.answerText !== null && ans.answerText.trim() !== '' ? ans.answerText : null;
}

/** The moderation queue is the one exam list with no parent to bound it.
 *  Oldest first (review order), capped so a flood of PENDING_REVIEW
 *  templates can never produce an unbounded response; the rest appear
 *  as the older ones are reviewed. */
export const MODERATION_QUEUE_LIMIT = 500;

export function moderationQueueArgs(institutionId?: string | null) {
  return {
    where: {
      status: 'PENDING_REVIEW' as const,
      ...(institutionId
        ? {
            OR: [
              { offering: { course: { institutionId } } },
              { faculty: { institutionId } },
            ],
          }
        : {}),
    },
    include: {
      offering: { select: { course: { select: { name: true } } } },
      author: { select: { firstName: true, lastName: true } },
      _count: { select: { questions: true } },
    },
    orderBy: { createdAt: 'asc' as const },
    take: MODERATION_QUEUE_LIMIT,
  };
}
