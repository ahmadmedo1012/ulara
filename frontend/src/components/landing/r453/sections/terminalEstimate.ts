/**
 * The term estimate: manual hours come from the visitor's own counts and task
 * times; the share saved per task is an assumption and is shown as one.
 */
export const estimateFields = [
  { key: 'courses', group: 'size', label: 'عدد الشُّعب', initial: '48', min: 1, max: 10_000 },
  { key: 'sectionSize', group: 'size', label: 'متوسط الطلاب في الشُّعبة', initial: '35', min: 1, max: 1_000 },
  { key: 'teachers', group: 'size', label: 'عدد المدرّسين', initial: '32', min: 1, max: 20_000 },
  { key: 'weeks', group: 'size', label: 'أسابيع الفصل', initial: '15', min: 1, max: 52 },
  { key: 'sessions', group: 'time', label: 'المحاضرات أسبوعيًا لكل شعبة', initial: '2', min: 0, max: 14 },
  { key: 'attendanceMinutes', group: 'time', label: 'دقائق الحضور في كل محاضرة', initial: '7', min: 0, max: 60, decimal: true },
  { key: 'assessments', group: 'time', label: 'التقييمات لكل شعبة في الفصل', initial: '4', min: 0, max: 40 },
  { key: 'gradeMinutes', group: 'time', label: 'دقائق رصد الدرجة لكل طالب', initial: '1.5', min: 0, max: 30, decimal: true },
  { key: 'coordinationMinutes', group: 'time', label: 'دقائق التنسيق أسبوعيًا لكل شعبة', initial: '30', min: 0, max: 600, decimal: true },
] as const;

type EstimateField = (typeof estimateFields)[number];
export type EstimateDraft = Record<EstimateField['key'], string>;
export const initialEstimateDraft = Object.fromEntries(estimateFields.map(field => [field.key, field.initial])) as EstimateDraft;
export const latinDigits = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

export const estimateTasks = [
  { key: 'attendance', label: 'تسجيل الحضور' },
  { key: 'grades', label: 'رصد الدرجات' },
  { key: 'coordination', label: 'الجداول والتنسيق' },
] as const;

/** Assumed share of each task's manual time saved; not a measured result. */
export const estimateScenarios = [
  { label: 'محافظ', rates: [0.40, 0.25, 0.15] },
  { label: 'متوسط', rates: [0.55, 0.40, 0.30] },
  { label: 'طموح', rates: [0.70, 0.55, 0.45] },
] as const;

export const estimatePresets = [
  { label: 'معهد صغير', size: { courses: '12', sectionSize: '20', teachers: '8', weeks: '12' } },
  { label: 'كلّية', size: { courses: '48', sectionSize: '35', teachers: '32', weeks: '15' } },
  { label: 'جامعة', size: { courses: '400', sectionSize: '40', teachers: '220', weeks: '15' } },
] as const;

export function parseEstimateField(field: EstimateField, value: string) {
  const normalized = value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16)).replace(/٫/g, '.');
  const numeric = 'decimal' in field ? /^(?:\d+(?:\.\d+)?|\.\d+)$/ : /^\d+$/;
  if (!numeric.test(normalized)) return null;
  const number = Number(normalized);
  return number >= field.min && number <= field.max ? number : null;
}

export function estimateSavings(draft: EstimateDraft, scenario: number) {
  const rates = estimateScenarios[scenario]?.rates;
  const values = {} as Record<EstimateField['key'], number>;
  for (const field of estimateFields) {
    const value = parseEstimateField(field, draft[field.key]);
    if (value === null) return null;
    values[field.key] = value;
  }
  if (!rates) return null;
  const { courses, sectionSize, teachers, weeks, sessions, attendanceMinutes, assessments, gradeMinutes, coordinationMinutes } = values;
  const minutes = [
    courses * sessions * attendanceMinutes * weeks,
    courses * sectionSize * assessments * gradeMinutes,
    courses * coordinationMinutes * weeks,
  ];
  // Whole hours per task first, so the rows always add up to the totals.
  const tasks = estimateTasks.map((task, index) => {
    const before = Math.round((minutes[index] ?? 0) / 60);
    const rate = rates[index] ?? 0;
    const saved = Math.round(before * rate);
    return { ...task, before, saved, after: before - saved, rate: Math.round(rate * 100) };
  });
  const baseline = tasks.reduce((total, task) => total + task.before, 0);
  const saved = tasks.reduce((total, task) => total + task.saved, 0);
  const perTeacherWeekly = (hours: number) => Math.round(hours * 60 / teachers / weeks);
  return {
    tasks,
    baseline,
    saved,
    after: baseline - saved,
    percentage: baseline === 0 ? 0 : Math.round(saved / baseline * 100),
    teacherBefore: perTeacherWeekly(baseline),
    teacherAfter: perTeacherWeekly(baseline - saved),
  };
}
