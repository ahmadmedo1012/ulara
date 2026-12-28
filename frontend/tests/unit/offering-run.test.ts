import { describe, expect, it } from 'vitest';
import { emptyRunDraft, runDraftError, runPayload } from '../../src/lib/offering-run';

describe('provider run draft', () => {
  it('leaves blank fields out', () => {
    expect(runPayload(emptyRunDraft)).toEqual({});
  });

  it('sends whole days and millimes', () => {
    const payload = runPayload({ startDate: '2027-03-02', endDate: '2027-03-02', deliveryMode: 'HYBRID', price: '150.555' });
    expect(payload).toMatchObject({ deliveryMode: 'HYBRID', priceMillimes: 150555 });
    expect(new Date(payload.endsAt!).getTime()).toBeGreaterThan(new Date(payload.startsAt!).getTime());
  });

  it('refuses a negative price', () => {
    expect(runDraftError({ ...emptyRunDraft, price: '-1' })).not.toBeNull();
  });
});
