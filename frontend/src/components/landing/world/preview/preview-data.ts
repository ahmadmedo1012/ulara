/**
 * preview-data.ts — the product-window preview dataset (lane 2).
 *
 * Values are mirrored 1:1 from the hermetic e2e fixtures
 * (frontend/tests/e2e/fixtures/api-fixtures.ts — STUDENT_DASHBOARD,
 * ENROLLMENTS, MY_EXAMS, TEACHER_*, ADMIN_STATS, PUBLIC_INSTITUTIONS_*),
 * so the landing's "real ULARA screens" show exactly what the
 * DB-less demo environment shows: never invented, never drifted.
 * The UI marks the whole preview «بيانات تجريبية» (sample data).
 */

export interface PreviewClass {
  course: string;
  code: string;
  time: string;
  room: string;
  tomorrow?: boolean;
}

export interface PreviewLecture {
  n: number;
  title: string;
  minutes: number;
  done: boolean;
  current?: boolean;
}

export interface PreviewSubmissionRow {
  student: string;
  id: string;
  grade: number;
  of: number;
  status: 'published' | 'pending';
}

export const PREVIEW_STUDENT: {
  name: string;
  initials: string;
  universityId: string;
  year: number;
  gpa: number;
  faculty: string;
  department: string;
  term: string;
  termProgressPct: number;
  kpi: { courses: number; attendancePct: number; pendingAssignments: number; rank: number; cohort: number };
  today: PreviewClass[];
  assignment: { title: string; course: string; dueInDays: number };
} = {
  name: 'أحمد الزاوي',
  initials: 'أز',
  universityId: '2023-11045',
  year: 3,
  gpa: 3.42,
  faculty: 'كلية الهندسة',
  department: 'قسم علوم الحاسوب',
  term: 'الفصل 2026S',
  termProgressPct: 45,
  kpi: { courses: 4, attendancePct: 87, pendingAssignments: 2, rank: 12, cohort: 180 },
  today: [
    { course: 'مقدمة في الخوارزميات', code: 'CS-201', time: '09:00 – 10:30', room: 'قاعة A2' },
    { course: 'قواعد البيانات المتقدمة', code: 'CS-310', time: '11:00 – 12:30', room: 'قاعة B1', tomorrow: true },
  ],
  assignment: { title: 'واجب الأسبوع الثالث', course: 'مقدمة في الخوارزميات', dueInDays: 3 },
};

export const PREVIEW_COURSE: {
  code: string;
  title: string;
  progressPct: number;
  lectures: PreviewLecture[];
} = {
  code: 'CS-201',
  title: 'مقدمة في الخوارزميات',
  progressPct: 62,
  lectures: [
    { n: 1, title: 'التحليل المقارب للخوارزميات', minutes: 42, done: true },
    { n: 2, title: 'الفرز بالقسمة: Quicksort', minutes: 51, done: true },
    { n: 3, title: 'البرمجة الطماعية: Greedy', minutes: 38, done: false, current: true },
    { n: 4, title: 'البرمجة الديناميكية: من الفكرة إلى الجدول', minutes: 47, done: false },
  ],
};

export const PREVIEW_EXAM = {
  course: 'مقدمة في الخوارزميات',
  title: 'الاختبار القصير الثالث',
  question: {
    n: 4,
    of: 12,
    text: 'ما التعقيد الزمني الأدقّ لخوارزمية الفرز بالقسمة (Quicksort) في الحالة المتوسطة؟',
    options: ['O(n²)', 'O(n log n)', 'O(n)', 'O(log n)'],
    answerIndex: 1,
  },
} as const;

export const PREVIEW_GRADING: {
  teacher: string;
  course: string;
  rows: PreviewSubmissionRow[];
} = {
  teacher: 'ليلى الفيتوري',
  course: 'مقدمة في الخوارزميات',
  rows: [
    { student: 'أحمد الزاوي', id: '2023-11045', grade: 18.5, of: 20, status: 'published' },
    { student: 'مروان العبيدي', id: '2023-11038', grade: 16, of: 20, status: 'published' },
    { student: 'سلمى بن عامر', id: '2023-11052', grade: 14.5, of: 20, status: 'pending' },
  ],
} as const;

export const PREVIEW_ADMIN = {
  stats: [
    { label: 'الطلاب', value: 1042 },
    { label: 'المدرّسون', value: 137 },
    { label: 'المقررات', value: 342 },
    { label: 'التسجيلات', value: 5231 },
  ],
  faculty: 'كلية الهندسة',
} as const;

export interface PreviewInstitution {
  name: string;
  slug: string;
  note: string;
  about: string;
}

export const PREVIEW_INSTITUTIONS: PreviewInstitution[] = [
  { name: 'جامعة الأفق النموذجية', slug: 'ufuq', note: 'نموذج عرض كامل', about: 'كليات ومقررات واختبارات كاملة للتجربة من مقعد الطالب.' },
  { name: 'جامعة المتوسط التقنية', slug: 'muttawasit', note: 'نموذج تقني', about: 'مسارات تقنية ومختبرات لعرض بيئة الشعب العملية.' },
  { name: 'كلية الرافدين', slug: 'rafidayn', note: 'نموذج كلية', about: 'كلية واحدة بسيطة لعرض تشغيل مؤسسةٍ أصغر حجمًا.' },
];

/** The public-surface numeral formatter — platform-wide law
 *  (utils/numbers.ts formatNum: Latin digits, WESTERN separators — the
 *  «one-numeral-system» law). The landing preview's earlier «keep the
 *  Arabic decimal mark» ruling printed mixed-convention numerals
 *  («3٫42»: Latin digits + Arabic separator) that the real product
 *  never prints — the P4 product sweep lists them as the
 *  NUMBER_ARABIC_SEPARATORS finding. The demo skin now matches the
 *  real convention («3.42»); ٪ stays (the platform idiom: 78.4٪ —
 *  the sweep's policy exempts a ٪ glued to its digits). */
export function arDigits(n: number | string): string {
  const s = typeof n === 'number' ? String(n) : n;
  return s.replace('٫', '.');
}

export function arPct(n: number): string {
  return `${arDigits(n)}٪`;
}
