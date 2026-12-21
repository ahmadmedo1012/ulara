import type { OwnerAlertsFeed } from '../../hooks/useOwner';
import { formatNum } from '../../utils/numbers';

/** The legacy rows are a bounded sample, not a statement of platform health. */
export function alertCountLabel(feed: OwnerAlertsFeed | undefined, includePriority = true): string {
  if (!feed?.meta) {
    if (!feed?.data.length) return 'لا توجد تنبيهات في القائمة المعروضة. الإجمالي غير متاح';
    return `التنبيهات في القائمة المعروضة: ${formatNum(feed.data.length)}. الإجمالي غير متاح`;
  }
  if (feed.meta.total === 0) return 'لا توجد تنبيهات مفتوحة';
  const total = `التنبيهات المفتوحة: ${formatNum(feed.meta.total)}`;
  return includePriority
    ? `${total} · أولوية عالية (حرج أو خطأ): ${formatNum(feed.meta.critical)}`
    : total;
}
