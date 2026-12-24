export interface CheckpointAnswerAttempt {
  lectureId: string;
  checkpointId: string;
  answerIndex: number;
}

export interface CheckpointAnswerResult {
  correct: boolean;
  correctIndex: number;
  explanation?: string;
}

type AnswerReview =
  | { status: 'pending'; attempt: CheckpointAnswerAttempt }
  | { status: 'failed' }
  | { status: 'revealed'; attempt: CheckpointAnswerAttempt; result: CheckpointAnswerResult };

export type CheckpointAnswers = ReadonlyMap<string, AnswerReview>;

export type CheckpointAnswerAction =
  | { type: 'start'; attempt: CheckpointAnswerAttempt }
  | { type: 'fail' | 'consume'; attempt: CheckpointAnswerAttempt }
  | { type: 'reveal'; attempt: CheckpointAnswerAttempt; result: CheckpointAnswerResult };

export function checkpointAnswerKey(lectureId: string, checkpointId: string): string {
  return JSON.stringify([lectureId, checkpointId]);
}

export function updateCheckpointAnswers(reviews: CheckpointAnswers, action: CheckpointAnswerAction): CheckpointAnswers {
  const { attempt } = action;
  const key = checkpointAnswerKey(attempt.lectureId, attempt.checkpointId);
  const previous = reviews.get(key);
  if (action.type === 'consume') {
    if (previous?.status !== 'revealed' || previous.attempt !== attempt) return reviews;
    const next = new Map(reviews);
    next.delete(key);
    return next;
  }
  let next: AnswerReview;
  if (action.type === 'start') {
    if (previous && previous.status !== 'failed') return reviews;
    next = { status: 'pending', attempt };
  } else {
    // A response owns the precise attempt, not whichever question is open.
    // Ignore prior attempts or responses after the lecture session reset.
    if (previous?.status !== 'pending' || previous.attempt !== attempt) return reviews;
    next = action.type === 'reveal'
      ? { status: 'revealed', attempt, result: action.result }
      : { status: 'failed' };
  }
  return new Map(reviews).set(key, next);
}
