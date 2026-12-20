export const demoCourse = {
  code: 'CS-201',
  name: 'مقدمة في الخوارزميات',
  term: '2026S',
  room: 'A2',
} as const;

export type StorySeat = 'structure' | 'admin-course' | 'admin-offering' | 'student-course' | 'student-lectures' | 'student-materials' | 'teacher-attendance' | 'student-schedule' | 'student-exams' | 'student-results' | 'teacher-grades' | 'teacher-assignments' | 'admin-reports';

// Each page is a real role surface. The labels describe access, not roles granted by this demo.
export const chapters = [
  {
    id: 'structure', icon: 'structure', short: 'الهيكل الأكاديمي', title: 'لكل مقرّر مكان في الهيكل الأكاديمي',
    text: 'تتصفح الإدارة المخوّلة شجرة الوحدات من الكلية إلى القسم. وفي سجل المقرّرات، يرتبط المقرّر بالقسم الذي يقدّمه.',
    from: 'الكلية', to: 'القسم والمقرّر', seat: 'structure',
    mediaLabel: 'شجرة الوحدات في مساحة العمل المؤسسية', context: 'مكان المقرّر في الجامعة',
  },
  {
    id: 'offering', icon: 'course', short: 'المقرّرات والشُّعب', title: 'من سجل المقرّرات إلى شُعبة للتدريس',
    text: 'من سجل المقرّرات تفتح الإدارة المخوّلة شُعبة للفصل، وتحدّد المدرّس والسعة والقاعة عند الحاجة.',
    from: 'سجل المقرّرات', to: 'شُعبة الفصل', seat: 'admin-offering',
    mediaLabel: 'مسودة فتح شُعبة في سجل المقرّرات', context: 'إعداد الشُّعبة',
  },
  {
    id: 'attendance', icon: 'attendance', short: 'الجدول والحضور', title: 'موعد في جدول الطالب، وجلسة حضور للمدرّس',
    text: 'يرى الطالب مواعيد الشُّعبة في جدوله. ويختار المدرّس الشُّعبة التي يدرّسها ويسجّل حالة حضور كل طالب في الجلسة.',
    from: 'الجدول الدراسي', to: 'جلسة الحضور', seat: 'teacher-attendance',
    mediaLabel: 'نموذج تسجيل الحضور في حساب مدرّس الشُّعبة', context: 'موعد الشُّعبة وحضورها',
  },
  {
    id: 'materials', icon: 'materials', short: 'المحاضرات والمواد', title: 'المحاضرات والمواد في صفحة المقرّر',
    text: 'يفتح الطالب المسجّل صفحة المقرّر، فيطّلع على محاضرات الشُّعبة ويصل إلى المواد المنشورة لها من المكان نفسه.',
    from: 'المحاضرات', to: 'مواد الشُّعبة', seat: 'student-lectures',
    mediaLabel: 'المحاضرات في صفحة المقرّر لدى الطالب المسجّل', context: 'صفحة المقرّر لدى الطالب',
  },
  {
    id: 'assessment', icon: 'assessment', short: 'الواجبات والاختبارات', title: 'من موعد التسليم إلى التصحيح',
    text: 'يظهر الواجب للطالب المسجّل في الشُّعبة، ويرى المدرّس الإرسالات المعلّقة للتصحيح. وعند نشر اختبار إلكتروني للشُّعبة، يظهر للمسجّلين فيها.',
    from: 'واجب أو اختبار منشور', to: 'إرسال وتقييم', seat: 'teacher-assignments',
    mediaLabel: 'تسليمات واجب المقرّر في قائمة واجبات المدرّس', context: 'متابعة التسليمات',
  },
  {
    id: 'results', icon: 'results', short: 'الدرجات والتقارير', title: 'النتيجة للطالب، ومؤشرات الشُّعبة للمخوّلين',
    text: 'لا يرى الطالب سوى نتائجه. ويراجع المدرّس درجات شُعبته وحضورها، وتطّلع فرق الجودة المخوّلة على مؤشرات المقرّرات في مؤسستها.',
    from: 'نتائج الطالب', to: 'مؤشرات الشُّعبة', seat: 'student-results',
    mediaLabel: 'نتيجة المقرّر في حساب الطالب المسجّل', context: 'قراءة النتائج في سياق الشُّعبة',
  },
] as const;

type ChapterId = (typeof chapters)[number]['id'];

type CaptureChoice = { name: string; seat: StorySeat; mediaLabel: string };
export const chapterCaptures: Partial<Record<ChapterId, readonly CaptureChoice[]>> = {
  attendance: [
    { name: 'الحضور', seat: 'teacher-attendance', mediaLabel: 'نموذج تسجيل الحضور في حساب مدرّس الشُّعبة' },
    { name: 'الجدول', seat: 'student-schedule', mediaLabel: 'موعد الشُّعبة في الجدول الدراسي للطالب' },
  ],
  materials: [
    { name: 'المحاضرات', seat: 'student-lectures', mediaLabel: 'المحاضرات في صفحة المقرّر لدى الطالب المسجّل' },
    { name: 'المواد', seat: 'student-materials', mediaLabel: 'المواد المنشورة في صفحة المقرّر لدى الطالب' },
  ],
  assessment: [
    { name: 'الواجبات', seat: 'teacher-assignments', mediaLabel: 'تسليمات واجب المقرّر في قائمة واجبات المدرّس' },
    { name: 'الاختبارات', seat: 'student-exams', mediaLabel: 'اختبار منشور للشُّعبة في حساب الطالب' },
  ],
  results: [
    { name: 'نتيجة الطالب', seat: 'student-results', mediaLabel: 'نتيجة المقرّر في حساب الطالب المسجّل' },
    { name: 'درجات الشُّعبة', seat: 'teacher-grades', mediaLabel: 'متوسّط الدرجات والحضور في واجهة المدرّس' },
    { name: 'التقرير', seat: 'admin-reports', mediaLabel: 'صف المقرّر في تقرير التسجيل لدى الإدارة المخوّلة' },
  ],
};

export const perspectives = [
  {
    id: 'student', title: 'الطالب', short: 'يتابع المقرّر', seat: 'student-course',
    heading: 'يفتح مقرّره ويعرف ما عليه',
    text: 'يرى الطالب المسجّل شُعبته ومحاضراتها وموادّها. ويتابع واجباته ونتائجه من حسابه، من دون الاطّلاع على درجات زملائه أو سجلاتهم.',
    facts: ['المقرّر الذي التحق به', 'محاضرات الشُّعبة وموادّها', 'نتائجه وحده'],
    mediaLabel: 'صفحة المقرّر في حساب الطالب المسجّل',
  },
  {
    id: 'teacher', title: 'المدرّس', short: 'يدير شُعبته', seat: 'teacher-attendance',
    heading: 'يسجّل الحضور للشُّعبة التي يدرّسها',
    text: 'يرى المدرّس قائمة طلاب شُعبته ويحدّد حالة حضورهم في الجلسة. وتبقى واجبات الشُّعبة ودرجاتها في نطاق التدريس المكلّف به.',
    facts: ['قائمة الطلاب في شُعبته', 'تسجيل حضور الجلسة', 'التسليمات والدرجات'],
    mediaLabel: 'نموذج حضور الشُّعبة في حساب المدرّس',
  },
  {
    id: 'admin', title: 'إدارة الجامعة', short: 'تنظّم تقديم المقرّر', seat: 'admin-course',
    heading: 'تدير سجل المقرّرات في مؤسستها',
    text: 'تراجع الإدارة المخوّلة المقرّر والقسم في سجل مؤسستها، وتفتح الشُّعبة وتعيّن مدرّسها من هناك. تبيّن هذه الشاشة مكان المقرّر في سجلّ المؤسّسة.',
    facts: ['المقرّر والقسم', 'فتح الشُّعبة للفصل', 'تعيين المدرّس والسعة'],
    mediaLabel: 'المقرّر نفسه في سجل مقرّرات الإدارة المخوّلة',
  },
] as const;

export const resultPerspectives = [
  {
    seat: 'student-results', heading: 'يرى الطالب نتيجته في المقرّر',
    text: 'تظهر نتيجة الطالب نفسه في حسابه. في هذا المثال، نتيجته في مقدّمة في الخوارزميات 88%، ولا يرى درجات بقية الشُّعبة.',
    facts: ['نتيجة المقرّر المسجّل', 'الدرجة تخصّ صاحب الحساب'],
    mediaLabel: 'نتيجة المقرّر في حساب الطالب المسجّل',
  },
  {
    seat: 'teacher-grades', heading: 'يرى المدرّس الدرجات في سياق شُعبته',
    text: 'يظهر متوسط 88% للطالب نفسه في كشف درجات الشُّعبة التي يدرّسها. ويعرض الكشف متوسّط كل طالب ونسبة حضوره.',
    facts: ['كشف الشُّعبة التي يدرّسها', 'متوسّط الدرجات والحضور'],
    mediaLabel: 'كشف الدرجات والحضور في حساب المدرّس',
  },
  {
    seat: 'admin-reports', heading: 'تتابع الإدارة التسجيل على مستوى المقرّر',
    text: 'في تقرير التسجيل يظهر المقرّر نفسه مع عدد المسجّلين والمحاضرات. هذا التقرير تجميعي ولا يعرض كشف درجات الطلاب.',
    facts: ['المقرّر في تقرير التسجيل', 'مؤشّرات على مستوى المقرّر'],
    mediaLabel: 'صف المقرّر في تقرير التسجيل لدى الإدارة المخوّلة',
  },
] as const;

export function chapterAt(progress: number, total = chapters.length) {
  return Math.max(0, Math.min(total - 1, Math.floor(progress * total)));
}

export function chapterPosition(index: number) {
  return (index + .5) / chapters.length;
}
