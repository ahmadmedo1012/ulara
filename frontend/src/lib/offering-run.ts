/** The provider's course-run fields as the form holds them, and as the API takes them. */
export interface RunDraft {
  startDate: string;
  endDate: string;
  deliveryMode: '' | 'IN_PERSON' | 'ONLINE' | 'HYBRID';
  price: string;
}

export const emptyRunDraft: RunDraft = { startDate: '', endDate: '', deliveryMode: '', price: '' };

const MAX_PRICE_DINARS = 1_000_000;

export function capacityError(capacity: string): string | null {
  const n = Number(capacity);
  return Number.isInteger(n) && n >= 1 && n <= 10000 ? null : 'السعة عدد صحيح من 1 إلى 10000';
}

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

export type RunStatusValue = 'DRAFT' | 'OPEN' | 'CLOSED' | 'CANCELLED';

export type RunVisibilityValue = 'PRIVATE' | 'UNLISTED' | 'PUBLIC';

export interface RunValues {
  startsAt: string | null;
  endsAt: string | null;
  deliveryMode: 'IN_PERSON' | 'ONLINE' | 'HYBRID' | null;
  priceMillimes: number | null;
  runStatus: RunStatusValue | null;
  capacity?: number;
  visibility?: RunVisibilityValue;
}

interface RunEditDraft extends RunDraft {
  status: RunStatusValue | '';
  capacity: string;
  visibility: RunVisibilityValue;
}

export const RUN_STATUS_LABEL: Record<RunStatusValue, string> = {
  DRAFT: 'مسودة',
  OPEN: 'مفتوحة',
  CLOSED: 'التسجيل مغلق',
  CANCELLED: 'ملغاة',
};

const localDate = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

export function runEditDraft(run: RunValues): RunEditDraft {
  return {
    startDate: localDate(run.startsAt),
    endDate: localDate(run.endsAt),
    deliveryMode: run.deliveryMode ?? '',
    price: run.priceMillimes === null ? '' : String(run.priceMillimes / 1000),
    status: run.runStatus ?? '',
    visibility: run.visibility ?? 'PRIVATE',
    capacity: run.capacity === undefined ? '' : String(run.capacity),
  };
}

/** Only what the user changed, so untouched times are not rewritten. A cleared field is null. */
export function runChanges(before: RunEditDraft, after: RunEditDraft) {
  const full = runPayload(after);
  return {
    ...(after.startDate !== before.startDate ? { startsAt: full.startsAt ?? null } : {}),
    ...(after.endDate !== before.endDate ? { endsAt: full.endsAt ?? null } : {}),
    ...(after.deliveryMode !== before.deliveryMode ? { deliveryMode: full.deliveryMode ?? null } : {}),
    ...(after.price !== before.price ? { priceMillimes: full.priceMillimes ?? null } : {}),
    ...(after.status !== before.status ? { runStatus: after.status || null } : {}),
    ...(after.visibility !== before.visibility ? { visibility: after.visibility } : {}),
    ...(after.capacity !== before.capacity ? { capacity: Number(after.capacity) } : {}),
  };
}
