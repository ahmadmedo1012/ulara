export const estimateFields = [
  { key: 'students', label: 'عدد الطلاب', initial: '1200', min: 1, max: 200_000 },
  { key: 'courses', label: 'عدد المقررات', initial: '48', min: 1, max: 10_000 },
  { key: 'teachers', label: 'عدد المدرّسين', initial: '32', min: 1, max: 20_000 },
  { key: 'weeklyHours', label: 'ساعات المتابعة اليدوية أسبوعيًا لكل مقرر', initial: '3', min: 0, max: 40, decimal: true },
  { key: 'weeks', label: 'أسابيع الفصل', initial: '15', min: 1, max: 52 },
] as const;

export type EstimateField = (typeof estimateFields)[number];
export type EstimateDraft = Record<EstimateField['key'], string>;
export const initialEstimateDraft = Object.fromEntries(estimateFields.map(field => [field.key, field.initial])) as EstimateDraft;
export const latinDigits = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
export const intensityLabels = ['محدود', 'منخفض', 'متوسط', 'مرتفع', 'مرتفع جدًا'] as const;
const scenarioRates = [0.16, 0.24, 0.32, 0.40, 0.48];

export function parseEstimateField(field: EstimateField, value: string) {
  const normalized = value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16)).replace(/٫/g, '.');
  const numeric = 'decimal' in field ? /^(?:\d+(?:\.\d+)?|\.\d+)$/ : /^\d+$/;
  if (!numeric.test(normalized)) return null;
  const number = Number(normalized);
  return number >= field.min && number <= field.max ? number : null;
}

export function estimateSavings(draft: EstimateDraft, intensity: number) {
  const parsed = estimateFields.map(field => parseEstimateField(field, draft[field.key]));
  if (parsed.some(value => value === null) || !Number.isInteger(intensity) || intensity < 0 || intensity > 4) return null;
  const [students, courses, teachers, weeklyHours, weeks] = parsed as [number, number, number, number, number];
  const perCourse = Math.min(1, students / courses / 100);
  const perTeacher = Math.min(1, courses / teachers / 6);
  const rate = (scenarioRates[intensity] ?? 0) + perCourse * 0.07 + perTeacher * 0.05;
  const baseline = courses * weeklyHours * weeks;
  const saved = Math.min(Math.round(baseline), Math.round(baseline * rate));
  const weights = [0.40 + perCourse * 0.10, 0.35, 0.25 + perTeacher * 0.10];
  const sum = weights.reduce((total, weight) => total + weight, 0);
  const shares = weights.map(weight => saved * weight / sum);
  const breakdown = shares.map(Math.floor);
  const byRemainder = shares.map((value, index) => ({ index, value: value % 1 })).sort((a, b) => b.value - a.value);
  const pending = saved - breakdown.reduce((total, value) => total + value, 0);
  for (const { index } of byRemainder.slice(0, pending)) breakdown[index] = (breakdown[index] ?? 0) + 1;
  return { baseline, saved, percentage: baseline === 0 ? 0 : Math.round(rate * 100), breakdown };
}
