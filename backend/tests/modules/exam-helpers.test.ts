import { QuestionType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { MODERATION_QUEUE_LIMIT, moderationQueueArgs, answerTextForGrader, mcqKeyIndex, releasedKey, reviewChoices } from '../../src/modules/exams/exam-helpers.js';

describe('exam-helpers (extracted, behaviour pinned)', () => {
  it('mcqKeyIndex', () => {
    expect(mcqKeyIndex(2)).toBe(2);
    expect(mcqKeyIndex('3')).toBe(3);
    expect(mcqKeyIndex(' ')).toBeNull();
    expect(mcqKeyIndex('B')).toBeNull();
    expect(mcqKeyIndex(-1)).toBeNull();
    expect(mcqKeyIndex(1.5)).toBeNull();
    expect(mcqKeyIndex(true)).toBeNull();
    expect(mcqKeyIndex(null)).toBeNull();
  });
  it('reviewChoices', () => {
    expect(reviewChoices(['a', 'b'])).toEqual(['a', 'b']);
    expect(reviewChoices(['a', 1])).toBeNull();
    expect(reviewChoices('x')).toBeNull();
  });
  it('releasedKey', () => {
    expect(releasedKey(QuestionType.ESSAY, 'x')).toBeNull();
    expect(releasedKey(QuestionType.MCQ, 1)).toBe(1);
    expect(releasedKey(QuestionType.SHORT, 'cat')).toBe('cat');
    expect(releasedKey(QuestionType.SHORT, null)).toBeNull();
  });
  it('answerTextForGrader', () => {
    const q = { choices: ['x', 'y'] };
    expect(answerTextForGrader({ answerText: null, choiceIndex: 1, question: q })).toBe('y');
    expect(answerTextForGrader({ answerText: 'hi', choiceIndex: 9, question: q })).toBe('hi');
    expect(answerTextForGrader({ answerText: '  ', choiceIndex: null, question: q })).toBeNull();
    expect(answerTextForGrader({ answerText: null, choiceIndex: 0, question: { choices: null } })).toBeNull();
  });
});

describe('moderationQueueArgs', () => {
  it('same filter, include and oldest-first order as before, plus one bound', () => {
    const a = moderationQueueArgs();
    expect(a.where).toEqual({ status: 'PENDING_REVIEW' });
    expect(a.orderBy).toEqual({ createdAt: 'asc' });
    expect(Object.keys(a.include).sort()).toEqual(['_count', 'author', 'offering']);
    expect(a.take).toBe(MODERATION_QUEUE_LIMIT);
    expect(MODERATION_QUEUE_LIMIT).toBe(500);
  });
});
