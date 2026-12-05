/**
 * Sign-up pickers (institution, faculty) load from the API. When that fails
 * the picker used to show an empty list with no explanation, a dead end on the
 * very first screen a new user sees. This is the honest message for that case.
 */
export interface PickerQueryState {
  isError: boolean;
  isFetching: boolean;
  data?: readonly unknown[] | undefined;
}

/** Arabic error text when the list failed to load and nothing is cached; otherwise undefined. */
export function pickerLoadError(q: PickerQueryState, noun: string): string | undefined {
  if (!q.isError || q.isFetching) return undefined;
  if (q.data && q.data.length > 0) return undefined;
  return `تعذّر تحميل ${noun}. تحقّق من الاتصال ثم أعد المحاولة.`;
}
