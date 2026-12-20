import { describe, expect, it } from 'vitest';
import { estimateFields, estimateSavings, initialEstimateDraft, parseEstimateField } from '../../src/components/landing/r453/sections/terminalEstimate';
import { readTerminalRegistration } from '../../src/lib/terminalRegistration';

describe('terminal estimate', () => {
  it('calculates the input-derived term totals and consistent rounded components', () => {
    const result = estimateSavings(initialEstimateDraft, 2);
    expect(result?.baseline).toBe(48 * 3 * 15);
    expect(result?.percentage).toBe(35);
    expect(result?.saved).toBe(756);
    expect(result?.breakdown.reduce((a, b) => a + b, 0)).toBe(result?.saved);
  });
  it('responds to course hours, staffing, enrollment, semester length and selected scenario', () => {
    const base = estimateSavings(initialEstimateDraft, 2)!.saved;
    expect(estimateSavings({ ...initialEstimateDraft, courses: '56' }, 2)!.saved).toBeGreaterThan(base);
    expect(estimateSavings({ ...initialEstimateDraft, teachers: '12' }, 2)!.saved).toBeGreaterThan(base);
    expect(estimateSavings({ ...initialEstimateDraft, students: '2400' }, 2)!.saved).toBeGreaterThan(base);
    expect(estimateSavings({ ...initialEstimateDraft, weeks: '19' }, 2)!.saved).toBeGreaterThan(base);
    expect(estimateSavings(initialEstimateDraft, 3)!.saved).toBeGreaterThan(base);
    expect(estimateSavings({ ...initialEstimateDraft, weeklyHours: '0' }, 2)).toEqual({ baseline: 0, saved: 0, percentage: 0, breakdown: [0, 0, 0] });
  });
  it('accepts Arabic and Persian digits while rejecting malformed quantities and invalid ranges', () => {
    expect(parseEstimateField(estimateFields[3], '٣٫٥')).toBe(3.5);
    expect(parseEstimateField(estimateFields[0], '۱۲۰۰')).toBe(1200);
    for (const value of ['-', '', 'Infinity', '0', '10000000000', '1.5']) {
      expect(estimateSavings({ ...initialEstimateDraft, courses: value }, 2)).toBeNull();
    }
    expect(estimateSavings(initialEstimateDraft, 7)).toBeNull();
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
