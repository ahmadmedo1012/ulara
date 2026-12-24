import { describe, expect, it } from 'vitest';
import { checkpointAnswerKey, updateCheckpointAnswers, type CheckpointAnswers } from '../../src/lib/checkpointAnswers';

const first = { lectureId: 'lecture-1', checkpointId: 'q1', answerIndex: 0 };
const second = { ...first, checkpointId: 'q2', answerIndex: 1 };
const otherLecture = { ...first, lectureId: 'lecture-2' };
const result = { correct: true, correctIndex: 0, explanation: 'For q1 only.' };

const read = (state: CheckpointAnswers, { lectureId, checkpointId }: typeof first) =>
  state.get(checkpointAnswerKey(lectureId, checkpointId));

describe('checkpoint answer binding', () => {
  it('keeps responses with their own question and lecture, regardless of settling order', () => {
    let state: CheckpointAnswers = new Map();
    for (const attempt of [first, second, otherLecture]) state = updateCheckpointAnswers(state, { type: 'start', attempt });
    state = updateCheckpointAnswers(state, { type: 'fail', attempt: second });
    state = updateCheckpointAnswers(state, { type: 'reveal', attempt: first, result });
    expect(read(state, first)).toEqual({ status: 'revealed', attempt: first, result });
    expect(read(state, second)).toEqual({ status: 'failed' });
    expect(read(state, otherLecture)).toEqual({ status: 'pending', attempt: otherLecture });
  });

  it('blocks repeat starts and ignores a prior attempt after retry or session reset', () => {
    const empty: CheckpointAnswers = new Map();
    const pending = updateCheckpointAnswers(empty, { type: 'start', attempt: first });
    const retry = { ...first };
    expect(updateCheckpointAnswers(pending, { type: 'start', attempt: retry })).toBe(pending);
    expect(updateCheckpointAnswers(empty, { type: 'reveal', attempt: first, result })).toBe(empty);
    const failed = updateCheckpointAnswers(pending, { type: 'fail', attempt: first });
    const retrying = updateCheckpointAnswers(failed, { type: 'start', attempt: retry });
    expect(updateCheckpointAnswers(retrying, { type: 'reveal', attempt: first, result })).toBe(retrying);
    expect(updateCheckpointAnswers(retrying, { type: 'fail', attempt: first })).toBe(retrying);
    const revealed = updateCheckpointAnswers(retrying, { type: 'reveal', attempt: retry, result });
    expect(read(revealed, first)).toEqual({ status: 'revealed', attempt: retry, result });
  });
});
