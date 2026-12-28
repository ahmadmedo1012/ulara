import { describe, expect, it } from 'vitest';
import { estimateFields, estimateSavings, initialEstimateDraft, parseEstimateField } from '../../src/components/landing/r453/sections/terminalEstimate';
import { readTerminalRegistration } from '../../src/lib/terminalRegistration';

describe('terminal estimate', () => {
  it('adds up each task from the visitor\'s own counts and times', () => {
    const result = estimateSavings(initialEstimateDraft, 1)!;
    expect(result.tasks.map(task => [task.before, task.saved, task.after])).toEqual([[168, 92, 76], [168, 67, 101], [360, 108, 252]]);
    expect(result).toMatchObject({ baseline: 696, saved: 267, after: 429, percentage: 38, teacherBefore: 87, teacherAfter: 54 });
  });
  it('lets class size drive grade entry and leaves the other tasks alone', () => {
    const base = estimateSavings(initialEstimateDraft, 1)!;
    const bigger = estimateSavings({ ...initialEstimateDraft, sectionSize: '70' }, 1)!;
    expect(bigger.tasks[1]!.before).toBe(base.tasks[1]!.before * 2);
    expect(bigger.tasks[0]).toEqual(base.tasks[0]);
    expect(bigger.tasks[2]).toEqual(base.tasks[2]);
  });
  it('keeps the term total when staff changes and shares it between teachers', () => {
    const base = estimateSavings(initialEstimateDraft, 1)!;
    const fewer = estimateSavings({ ...initialEstimateDraft, teachers: '16' }, 1)!;
    expect(fewer.saved).toBe(base.saved);
    expect(fewer.teacherBefore).toBeGreaterThan(base.teacherBefore);
    expect(estimateSavings(initialEstimateDraft, 0)!.saved).toBeLessThan(base.saved);
    expect(estimateSavings(initialEstimateDraft, 2)!.saved).toBeGreaterThan(base.saved);
    expect(estimateSavings({ ...initialEstimateDraft, sessions: '0', assessments: '0', coordinationMinutes: '0' }, 1)).toMatchObject({ baseline: 0, saved: 0, percentage: 0 });
  });
  it('accepts Arabic and Persian digits while rejecting malformed quantities and invalid ranges', () => {
    expect(parseEstimateField(estimateFields[7], '٣٫٥')).toBe(3.5);
    expect(parseEstimateField(estimateFields[0], '۱۲۰۰')).toBe(1200);
    for (const value of ['-', '', 'Infinity', '0', '10000000000', '1.5']) {
      expect(estimateSavings({ ...initialEstimateDraft, courses: value }, 2)).toBeNull();
    }
    expect(estimateSavings(initialEstimateDraft, 3)).toBeNull();
  });
});

describe('terminal landing to registration handoff', () => {
  it('prefills only name and validated email, without copying private contact details', () => {
    expect(readTerminalRegistration({ terminalRegistration: { fullName: '  سلمى نادر علي  ', email: ' person@example.test ', phone: '+000', notes: 'draft' } })).toEqual({ firstName: 'سلمى', lastName: 'نادر علي', email: 'person@example.test' });
  });
  it('keeps unrelated navigation and invalid email empty', () => {
    expect(readTerminalRegistration(null)).toEqual({ firstName: '', lastName: '', email: '' });
    expect(readTerminalRegistration({ terminalRegistration: { email: 6 } }).email).toBe('');
    expect(readTerminalRegistration({ terminalRegistration: { email: 'not-email' } }).email).toBe('');
  });
});
