/**
 * chapters.ts — the eighteen-chapter story (Phase 3).
 *
 * The plan's comic arc is eighteen chapters in RTL order. Each chapter is a
 * narrative beat that belongs to one of the six interactive acts; the WebGL2
 * scene reads the chapter index for its per-beat variation, the chapter rail
 * and the header menu navigate it, and the T0 twin prints its title, caption
 * and engraved panel. Acts keep their own state machine (the e2e contract);
 * chapters never change an act except when a chapter of another act is
 * chosen explicitly from the rail or the menu.
 */
import type { ExperienceAct } from './engine/types';

export interface ChapterMeta {
  readonly index: number;
  readonly act: ExperienceAct;
  /** the engraved panel frame (index into INKED_PANEL_FRAMES) */
  readonly panel: number;
  readonly title: string;
  readonly caption: string;
  /** the accent the scene leans on for this beat */
  readonly accent: 'ink' | 'crimson' | 'track';
}

export const CHAPTERS: readonly ChapterMeta[] = [
  { index: 0, act: 0, panel: 0, accent: 'ink', title: 'الحبر والورق', caption: 'صفحة بيضاء، وقلم لم يُخطّ بعد.' },
  { index: 1, act: 0, panel: 1, accent: 'ink', title: 'الباب الأول', caption: 'بابٌ مفتوح على جامعة كاملة.' },
  { index: 2, act: 1, panel: 2, accent: 'ink', title: 'أوراقٌ متناثرة', caption: 'ثلاثة مقرّرات، وأربعة مواعيد، ولا خريطة.' },
  { index: 3, act: 1, panel: 3, accent: 'track', title: 'أول خط', caption: 'خطٌّ واحد يصل أول ورقة بآخرها.' },
  { index: 4, act: 1, panel: 4, accent: 'track', title: 'استقرار', caption: 'حين يُرسم المنهج، تستقرّ الأوراق في مواضعها.' },
  { index: 5, act: 2, panel: 0, accent: 'track', title: 'زوايا النظر', caption: 'كلّ قارئ في الجامعة يرى اللوحة من زاويته.' },
  { index: 6, act: 2, panel: 1, accent: 'crimson', title: 'اختيار المسار', caption: 'طالب، أستاذ، أو مؤسسة: المسار يلوّن الرداء.' },
  { index: 7, act: 3, panel: 2, accent: 'ink', title: 'المحطة الأولى', caption: 'القراءة أولى المحطات العشرين.' },
  { index: 8, act: 3, panel: 3, accent: 'track', title: 'خمسٌ في التأسيس', caption: 'القراءة، التلخيص، المراجعة، التدريب، التقويم.' },
  { index: 9, act: 3, panel: 4, accent: 'track', title: 'خمسٌ في التمكّن', caption: 'التطبيق، التحليل، المقارنة، الاستدلال، البرهان.' },
  { index: 10, act: 3, panel: 0, accent: 'crimson', title: 'خمسٌ في التوسّع', caption: 'التركيب، النقد، البحث، التوثيق، العرض.' },
  { index: 11, act: 3, panel: 1, accent: 'crimson', title: 'خمسٌ في الإتقان', caption: 'الإشراف، التدريس، المساهمة، الاعتماد، التخرّج.' },
  { index: 12, act: 4, panel: 2, accent: 'ink', title: 'مصفوفة الإتقان', caption: 'نقاط الإتقان عبر المقرّرات والأهداف.' },
  { index: 13, act: 4, panel: 3, accent: 'track', title: 'الفصول المقلوبة', caption: 'محاضرة مرئية، ونقاش صفّي مترابط.' },
  { index: 14, act: 4, panel: 4, accent: 'crimson', title: 'دورة البحوث', caption: 'من الفرضية إلى التحكيم والتوثيق.' },
  { index: 15, act: 5, panel: 0, accent: 'crimson', title: 'الباب مفتوح', caption: 'ما بعد الخريطة يبدأ بخطوة واحدة.' },
  { index: 16, act: 5, panel: 1, accent: 'crimson', title: 'حسابك', caption: 'أنشئ حسابك، أو ادخل إلى حسابك القائم.' },
  { index: 17, act: 5, panel: 2, accent: 'ink', title: 'الخاتمة', caption: 'الحبر يجفّ، والحكاية تبدأ من جديد.' },
];

export const CHAPTER_COUNT = CHAPTERS.length;

export function chaptersForAct(act: ExperienceAct): readonly ChapterMeta[] {
  return CHAPTERS.filter((chapter) => chapter.act === act);
}

/** The first chapter of an act — where entering that act lands. */
export function firstChapterOfAct(act: ExperienceAct): ChapterMeta {
  const found = CHAPTERS.find((chapter) => chapter.act === act);
  if (!found) throw new Error(`chapters: act ${act} has no chapter`);
  return found;
}

export function chapterAt(index: number): ChapterMeta {
  const chapter = CHAPTERS[index];
  if (!chapter) throw new Error(`chapters: ${index} out of range`);
  return chapter;
}

/** The T2 WebGL2 renderer a chapter's act runs on: the engraved scene for
 * acts 0–2, its ink-dye continuation for acts 3–5. Both are WebGL2, so every
 * one of the eighteen chapters renders through the T2 path. */
export type T2SceneName = 'engraved' | 'dye';

export function t2SceneForAct(act: ExperienceAct): T2SceneName {
  return act <= 2 ? 'engraved' : 'dye';
}
