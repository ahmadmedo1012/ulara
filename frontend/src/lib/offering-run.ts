/** The provider's course-run fields as the form holds them, and as the API takes them. */
export interface RunDraft {
  startDate: string;
  endDate: string;
  deliveryMode: '' | 'IN_PERSON' | 'ONLINE' | 'HYBRID';
  price: string;
}

export const emptyRunDraft: RunDraft = { startDate: '', endDate: '', deliveryMode: '', price: '' };

const MAX_PRICE_DINARS = 1_000_000;

/** A sentence to show, or null when the draft can be sent. */
export function runDraftError(run: RunDraft): string | null {
  if (run.startDate && run.endDate && run.endDate < run.startDate) return 'تاريخ النهاية يسبق تاريخ البداية';
  const price = Number(run.price);
  if (run.price && !(price >= 0 && price <= MAX_PRICE_DINARS)) return 'السعر غير صالح';
  return null;
}

/** Blank fields are left out. Dates cover the whole local day; dinars go as millimes. */
export function runPayload(run: RunDraft) {
  return {
    ...(run.startDate ? { startsAt: new Date(`${run.startDate}T00:00:00`).toISOString() } : {}),
    ...(run.endDate ? { endsAt: new Date(`${run.endDate}T23:59:59`).toISOString() } : {}),
    ...(run.deliveryMode ? { deliveryMode: run.deliveryMode } : {}),
    ...(run.price ? { priceMillimes: Math.round(Number(run.price) * 1000) } : {}),
  };
}
