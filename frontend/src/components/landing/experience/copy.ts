import type { ExperienceRole } from './engine/types';

export interface StationMeta {
  readonly index: number;
  readonly phaseIndex: number;
  readonly phaseName: string;
  readonly name: string;
  /** Normalized map coordinates (0..1000 x 0..500, RTL right-to-left) */
  readonly x: number;
  readonly y: number;
}

export const PHASES = [
  'التأسيس',
  'التمكّن',
  'التوسّع',
  'الإتقان',
] as const;

export const STATION_NAMES = [
  // Phase 1: التأسيس
  'القراءة', 'التلخيص', 'المراجعة', 'التدريب', 'التقويم الذاتي',
  // Phase 2: التمكّن
  'التطبيق', 'التحليل', 'المقارنة', 'الاستدلال', 'البرهان',
  // Phase 3: التوسّع
  'التركيب', 'النقد', 'البحث', 'التوثيق', 'العرض',
  // Phase 4: الإتقان
  'الإشراف', 'التدريس', 'المساهمة', 'الاعتماد', 'التخرّج',
] as const;

/** RTL winding path from right (x=920) to left (x=80) across 4 phases */
export const STATIONS: readonly StationMeta[] = STATION_NAMES.map((name, i) => {
  const phaseIndex = Math.floor(i / 5);
  const t = i / 19;
  const x = Math.round(920 - t * 840);
  const y = Math.round(250 + Math.sin(t * Math.PI * 3.2) * 115);
  return {
    index: i,
    phaseIndex,
    phaseName: PHASES[phaseIndex]!,
    name,
    x,
    y,
  };
});

export const MANTRA_LINES = ['اقرأ بعمق', 'مارس بدقّة', 'أتقن بثبات'] as const;
export const MANTRA_SENTENCE = 'أقرأ بعمق، وأمارس بدقّة، وأتقن بثبات.';

export const ROLE_CHOICES: ReadonlyArray<{
  id: ExperienceRole;
  title: string;
  subtitle: string;
  tone: 'lapis' | 'ink' | 'paper';
  ctaLabel: string;
}> = [
  {
    id: 'student',
    title: 'طالب',
    subtitle: 'مقرّراتك، مسار إتقانك، وبحوثك في دفتر واحد منظّم.',
    tone: 'lapis',
    ctaLabel: 'ابدأ دراستك',
  },
  {
    id: 'teacher',
    title: 'أستاذ',
    subtitle: 'فصولك المقلوبة، تقييماتك، وإشرافك الأكاديمي بدقّة.',
    tone: 'ink',
    ctaLabel: 'ابدأ التدريس',
  },
  {
    id: 'institution',
    title: 'مؤسسة',
    subtitle: 'الكليات، الجودة، والاعتماد الأكاديمي في نظام موحّد.',
    tone: 'paper',
    ctaLabel: 'اطلب مساحة مؤسستك',
  },
];

export const EXPERIENCE_COPY = {
  act0: {
    audioPrompt: 'تشغيل الصوت؟',
    audioYes: 'نعم',
    audioNo: 'لا',
    skip: 'تخطّي',
    enterHint: 'اضغط أو مرّر لبدء الحكاية',
  },
  act1: {
    title: 'ما قبل الخريطة',
    caption: 'ثلاثة مقرّرات. أربعة مواعيد. ولا طريق واضح.',
    settledCaption: 'حين يُرسم المنهج، تستقرّ الأوراق في مواضعها.',
    holdHint: 'اضغط مطوّلاً أو انقر أو اضغط مسافة لتنظيم المسار',
  },
  act2: {
    title: 'اختر موقعك من الحكاية',
    caption: 'كلّ قارئ في الجامعة يرى اللوحة من زاويته.',
  },
  act3: {
    title: 'ارسم طريقك إلى الإتقان',
    caption: 'اسحب القلم من «الآن» إلى «التخرّج» ليختم الحبر المحطات العشرين.',
    keyboardHint: 'لوحة المفاتيح: الأسهم للتنقّل، Enter للختم، Backspace للتراجع.',
    demoLabel: 'نموذج توضيحي',
    startLabel: 'الآن',
    endLabel: 'التخرّج',
  },
  act4: {
    title: 'مجموعة أُلارا',
    caption: 'أربع لوحات عمل حقيقية تُفتح بالنقر أو التثبيت.',
    plates: [
      { id: 'matrix', title: 'مصفوفة الإتقان', desc: 'توزيع نقاط الإتقان عبر المقرّرات والأهداف التعليمية.' },
      { id: 'path', title: 'مسار الإتقان', desc: 'عشرون محطة أكاديمية من القراءة حتى التخرّج.' },
      { id: 'flipped', title: 'الفصول المقلوبة', desc: 'محاضرات مرئية ونقاشات صفّية مترابطة.' },
      { id: 'research', title: 'دورة البحوث', desc: 'من صياغة الفرضية حتى التحكيم والتوثيق.' },
    ],
  },
  act5: {
    title: 'الباب مفتوح',
    caption: 'ما بعد الخريطة يبدأ بخطوة واحدة في نظام واضح.',
    register: 'ابدأ دراستك',
    login: 'لدي حساب',
  },
} as const;
