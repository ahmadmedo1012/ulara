/**
 * Where a seeded lecture's title card lives. The files are static assets under
 * frontend/public; tests/modules/seed-chapter-cards.test.ts checks that every
 * seeded lecture has one.
 */
export function chapterCardUrl(courseCode: string, ordinal: number): string {
  return `/media/generated/chapter-card-${courseCode.toLowerCase()}-${ordinal + 1}.mp4`;
}
