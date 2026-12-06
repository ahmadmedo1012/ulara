/**
 * chapters.ts — the chapter rail, adapted over the Two-Desks story (story.ts).
 *
 * Every chapter is one of the STORY_BEATS, in RTL order. This module is the
 * only place that turns a beat into the chapter shape the shell consumes:
 * the WebGL2 scene reads the chapter index for its per-beat variation, the
 * chapter rail and the header menu navigate it, and the T0 twin prints its
 * title, caption and engraved panel. Acts keep their own state machine (the
 * e2e contract); chapters never change an act except when a chapter of another
 * act is chosen explicitly from the rail or the menu.
 */
import type { ExperienceAct } from './engine/types';
import { STORY_BEATS, type StoryBeat } from './story';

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

/** Engraved panel frames in INKED_PANEL_FRAMES (panels cycle 0–4). */
const PANEL_FRAME_COUNT = 5;

/** Beat → accent: the institution's beats lean crimson, the professor's track. */
function accentFor(beat: StoryBeat): ChapterMeta['accent'] {
  if (beat.role === 'institution') return 'crimson';
  if (beat.role === 'teacher') return 'track';
  return 'ink';
}

/** The one adapter: a story beat becomes a chapter. Index = beat index. */
function chapterFromBeat(beat: StoryBeat): ChapterMeta {
  return {
    index: beat.index,
    act: beat.act as ExperienceAct,
    panel: beat.index % PANEL_FRAME_COUNT,
    title: beat.title,
    caption: beat.caption,
    accent: accentFor(beat),
  };
}

export const CHAPTERS: readonly ChapterMeta[] = STORY_BEATS.map(chapterFromBeat);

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
 * chapter renders through the T2 path. */
export type T2SceneName = 'engraved' | 'dye';

export function t2SceneForAct(act: ExperienceAct): T2SceneName {
  return act <= 2 ? 'engraved' : 'dye';
}
