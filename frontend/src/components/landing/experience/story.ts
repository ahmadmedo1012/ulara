/**
 * story.ts — «الطاولتان» (Two Desks) narrative layer (B-lane, r397).
 *
 * Twenty-four beats across Acts 0..V, written right-to-left: the Student's
 * desk first, then the Professor's, then the Dean's two appearances. Every
 * hardship is answered by a capability that exists in the shipped app —
 * the feature labels below name real pages (verified against lib/routes.ts
 * and the semantic document) and carry the route they resolve to.
 *
 * Copy law: calm, empathetic, dignified. No invented numbers, no scores,
 * no testimonials. Every demo beat is labelled «نموذج توضيحي».
 * Characters resolve to named states in art/characters.ts.
 */
import type { CharacterKind } from './engine/geometry';
import type { ExperienceRole } from './engine/types';
import { MANTRA_LINES, MANTRA_SENTENCE } from './copy';

export const STORY_DEMO_LABEL = 'نموذج توضيحي';

export const STORY_ACT_LABELS = [
  'الانطلاق',
  'الطاولتان',
  'اختيار الخيط',
  'رسم المسار',
  'المجموعة',
  'الباب',
] as const;

export type HardshipId = 'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'H6' | 'T1' | 'T2' | 'T3' | 'D1';

export interface StoryBeat {
  readonly index: number;
  readonly act: number;
  readonly role: ExperienceRole;
  readonly hardship: HardshipId | null;
  readonly character: CharacterKind;
  readonly state: string;
  readonly title: string;
  readonly caption: string;
  /** calm speech line for the T0 figcaption */
  readonly speech: string;
  /** image alternative for the T0 figure */
  readonly alt: string;
  /** the verified capability that resolves the hardship (empty when none) */
  readonly feature: string;
  /** the route the feature resolves to (empty when none) */
  readonly route: string;
  readonly demo: boolean;
}

function beat(
  index: number,
  act: number,
  role: ExperienceRole,
  hardship: HardshipId | null,
  character: CharacterKind,
  state: string,
  title: string,
  caption: string,
  speech: string,
  alt: string,
  feature: string,
  route: string,
  demo: boolean,
): StoryBeat {
  return { index, act, role, hardship, character, state, title, caption, speech, alt, feature, route, demo };
}

export const STORY_BEATS: readonly StoryBeat[] = [
  // ── Act 0 · الانطلاق ──────────────────────────────────────────────
  beat(0, 0, 'student', null, 'student', 'curious', 'نقطة حبر على ورق', 'صفحة بيضاء، وقلم لم يكتب بعد.', 'كل حكاية تبدأ بنقطة.', 'نقطة حبر سوداء على ورق بيج.', '', '', false),
  beat(1, 0, 'student', null, 'student', 'lost', 'باب الصفحة الأول', 'باب مفتوح على جامعة كاملة، وطاولة تنتظر.', 'هنا تبدأ الحكاية.', 'صفحة كتاب مفتوحة، وباب يدعو للدخول.', '', '', false),
  // ── Act I · الطاولتان ─────────────────────────────────────────────
  beat(2, 1, 'student', 'H1', 'student', 'lost', 'أوراق بلا خريطة', 'مقرّراتها وروابطها ومواعيدها في جهات متفرّقة؛ لا خيط يجمعها.', 'أبحث عن أول الطريق.', 'أوراق متفرّقة، وخيط حبر ينقطع قبل أن يرسم خريطة.', 'مسار الإتقان', '/student/matrix', false),
  beat(3, 1, 'teacher', 'T1', 'professor', 'weary', 'جبل التصحيح', 'كومة من الواجبات والاختبارات بلا نظرة شاملة على الصف.', 'متى ينتهي هذا.', 'سجل ثقيل يكاد يلامس الأرض في يد أستاذ متعب.', 'الواجبات والاختبارات', '/teacher/assignments', false),
  beat(4, 1, 'student', 'H2', 'student', 'anxious', 'موعد من لا مكان', 'موعد نهائي يظهر فجأة، ولا شيء في الأفق يعلن عنه.', 'فاتني الموعد.', 'تقويم فارغ ينبض فيه موعد واحد كبير.', 'الانتظام الأسبوعي', '/student/calendar', false),
  beat(5, 1, 'teacher', 'T2', 'professor', 'searching', 'من المتعثر', 'لا أحد يعرف من تعثّر في الصف حتى فات الأوان.', 'من يحتاجني.', 'نظرة بحث طويلة فوق مصفوفة لم تضئ بعد.', 'ذكاء الأستاذ مع مصفوفة الإتقان', '/teacher/intelligence', false),
  beat(6, 1, 'student', 'H3', 'student', 'overwhelmed', 'موضوع ضعيف ليلة الاختبار', 'في الليلة السابقة للامتحان يظهر موضوع لم يتقن بعد.', 'ما الذي نسيته.', 'نافذة ليلية مضاءة، وموضوع وحيد يلمع كثغرة.', 'مصفوفة الإتقان', '/student/matrix', false),
  beat(7, 1, 'student', null, 'student', 'curious', 'عهد الطريق', 'ثلاثة أسطر تحفظ الإيقاع حين تضطرب التفاصيل.', MANTRA_SENTENCE, 'ثلاثة أسطر حبرية تختم لوحة قرمزية.', '', '', false),
  // ── Act II · اختيار الخيط ─────────────────────────────────────────
  beat(8, 2, 'student', null, 'student', 'curious', 'خيط الطالبة', 'من يجلس إلى الطاولة يختار خيطه، ويبقى الخيط الآخر حيًا في الهامش.', 'هذه حكايتي.', 'طالبة فضولية تمسك بخيط أحمر.', '', '', false),
  beat(9, 2, 'teacher', null, 'professor', 'noticing', 'خيط الأستاذ', 'الحكاية نفسها من الكرسي المقابل، بنفس الورق والمصباح.', 'أرى الصورة الآن.', 'أستاذ منتبه ينظر إلى خيط أزرق.', '', '', false),
  beat(10, 2, 'institution', null, 'dean', 'calm', 'خيط المؤسسة', 'ومن بعيد تنظر المؤسسة إلى الطاولتين معًا.', 'المعايير ثابتة.', 'عميد هادئ يحمل لوح معايير مؤطر.', '', '', false),
  // ── Act III · رسم المسار ──────────────────────────────────────────
  beat(11, 3, 'student', null, 'student', 'focused', 'التأسيس', 'تبدأ القراءة، ثم التلخيص، ثم المراجعة، ثم التدريب، ثم تقويم ذاتي.', 'خطوة في كل مرة.', 'الخط يرسم أول خمس محطات متتالية.', 'مسار الإتقان', '/student/matrix', true),
  beat(12, 3, 'student', null, 'student', 'focused', 'التمكّن', 'التطبيق، ثم التحليل، ثم المقارنة، ثم الاستدلال، ثم البرهان.', 'الفهم يعمق.', 'الخط يتابعه نحو خمس محطات أعمق.', 'مسار الإتقان', '/student/matrix', true),
  beat(13, 3, 'student', null, 'student', 'focused', 'التوسّع', 'التركيب، ثم النقد، ثم البحث، ثم التوثيق، ثم العرض.', 'الأفق يكبر.', 'الخط يصعد نحو خمس محطات أوسع.', 'مسار الإتقان', '/student/matrix', true),
  beat(14, 3, 'student', null, 'student', 'proud', 'الإتقان', 'الإشراف، ثم التدريس، ثم المساهمة، ثم الاعتماد، ثم التخرج.', 'وصلت.', 'الخط يختم المحطات الخمس الأخيرة بلون ذهبي.', 'مسار الإتقان', '/student/matrix', true),
  beat(15, 3, 'teacher', null, 'professor', 'satisfied', 'الخيط على الطاولة', 'يصل خيط الطالبة إلى طاولة الأستاذ، وتتفتح منه مصفوفة حقيقية ببيانات للعرض.', 'مسارها ظاهر أمامي.', 'الخيط الأحمر يزهر في مصفوفة مضاءة على طاولة الأستاذ.', 'مصفوفة الإتقان', '/student/matrix', true),
  // ── Act IV · المجموعة ─────────────────────────────────────────────
  beat(16, 4, 'student', 'H3', 'student', 'focused', 'مصفوفة الإتقان', 'نقاط الإتقان على كل مقرر وهدف تعليمي، في مكان واحد.', 'أرى أين أقف.', 'شبكة نقاط مرتبة عبر مقررات وأهداف.', 'مصفوفة الإتقان', '/student/matrix', true),
  beat(17, 4, 'student', 'H1', 'student', 'relieved', 'مسار الإتقان', 'عشرون محطة في أربع مراحل، وانتظام أسبوعي يذكّر بلطف.', 'الطريق أمامي.', 'أربع مراحل، وكل مرحلة خمس محطات موصولة.', 'مسار الإتقان', '/student/matrix', true),
  beat(18, 4, 'student', 'H4', 'student', 'curious', 'الفصول المقلوبة', 'تسجيل مرة واحدة، ونقاش صفّي بعده، فلا يضيع شرح.', 'سؤال جاهز قبل اللقاء.', 'شاشة مشاهدة، وتحتها ثلاثة أسئلة للنقاش.', 'الفصول المقلوبة', '/student/courses', true),
  beat(19, 4, 'student', 'H5', 'student', 'focused', 'دورة البحوث', 'رفع ملفات وملاحظات داخل النص، ومكتبة أبحاث مرتبة.', 'مصادري قريبة.', 'وثيقة تحيط بها ملاحظات بخط اليد.', 'دورة البحوث', '/student/research', true),
  beat(20, 4, 'teacher', 'T1', 'professor', 'guiding', 'الواجبات والاختبارات', 'تسليم وتصحيح ومتابعة من مكان واحد، بلا أوراق متناثرة.', 'أرى الصف كله.', 'مجلد واجبات مفتوح، وبجانبه سجل مصحح.', 'الواجبات والاختبارات', '/teacher/assignments', true),
  beat(21, 4, 'student', 'H6', 'student', 'relieved', 'المجتمع والتدريب', 'زملاء في مجتمع جامعي، ومسارات تدريب ذاتي مفتوحة.', 'لست وحدي.', 'مجموعة أشخاص يتبادلون الأوراق والأسئلة.', 'المجتمع الجامعي مع التدريب الذاتي', '/community', true),
  // ── Act V · الباب ─────────────────────────────────────────────────
  beat(22, 5, 'institution', 'D1', 'dean', 'calm', 'لوح المعايير', 'معايير تظهر بوضوح لأصحاب القرار قبل أن تتحوّل إلى قرار.', 'الجودة مرئية.', 'العميد يقف أمام لوح المعايير المؤطر.', 'قطاع الجودة', '/quality/dashboard', false),
  beat(23, 5, 'student', null, 'student', 'proud', 'الباب مفتوح', 'عتبة واحدة تفصل الطريق عن خطوتك التالية: ابدأ الدراسة أو ادخل إلى حسابك.', 'البداية عندك.', 'باب جامعي مفتوح، تتقدّمه درجات ويعبره خيط حبر.', '', '', false),
];

export const STORY_COUNT = STORY_BEATS.length;
export const MANTRA = MANTRA_LINES;

export function beatAt(index: number): StoryBeat {
  const found = STORY_BEATS[index];
  if (!found) throw new Error(`story: beat ${index} out of range`);
  return found;
}

export function beatsForAct(act: number): readonly StoryBeat[] {
  return STORY_BEATS.filter((b) => b.act === act);
}

export function beatByHardship(id: HardshipId): StoryBeat {
  const found = STORY_BEATS.find((b) => b.hardship === id);
  if (!found) throw new Error(`story: hardship ${id} has no beat`);
  return found;
}

/**
 * Where each hardship is RESOLVED in the story (beat index). T3 shares
 * beat 18 with H4 — the Flipped Chapters plate resolves both the missed
 * lecture (H4) and the repeated explanation (T3). H2, T2 resolve on their
 * hardship beats, which already carry the resolving feature.
 */
export const RESOLUTION: Readonly<Record<HardshipId, number>> = {
  H1: 17,
  H2: 4,
  H3: 16,
  H4: 18,
  H5: 19,
  H6: 21,
  T1: 20,
  T2: 5,
  T3: 18,
  D1: 22,
};
