/** Database-backed storage on a one-connection pool: indexing must not need a second connection. */
import { afterAll, describe, expect, it } from 'vitest';

const before = { STORAGE_DRIVER: process.env.STORAGE_DRIVER, DATABASE_URL: process.env.DATABASE_URL };
process.env.STORAGE_DRIVER = 'postgres';
process.env.DATABASE_URL += `${process.env.DATABASE_URL?.includes('?') ? '&' : '?'}connection_limit=1&pool_timeout=3`;

const helpers = await import('./helpers.js');
const { prisma } = await import('../../src/db.js');
const { getStorage } = await import('../../src/lib/storage.js');
const { indexLecture } = await import('../../src/modules/ai/knowledge-index.js');

afterAll(async () => {
  await prisma.binaryObject.deleteMany({});
  await prisma.$disconnect();
  Object.assign(process.env, { STORAGE_DRIVER: before.STORAGE_DRIVER ?? 'local', DATABASE_URL: before.DATABASE_URL });
});

describe('knowledge indexing on a single connection', () => {
  it('reads a stored transcript inside its own transaction', async () => {
    await helpers.truncateAll(prisma);
    const institution = await helpers.seedInstitution();
    const teacher = await helpers.seedUser({ role: 'TEACHER' });
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: 'IX-P', name: 'محاسبة', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: 'خريف' } });
    const lecture = await prisma.lecture.create({
      data: { offeringId: offering.id, title: 'محاضرة', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', transcriptUrl: '/api/v1/files/lectures/pool.vtt' },
    });
    await getStorage().put('lectures/pool.vtt', Buffer.from('WEBVTT\n\n00:00:05.000 --> 00:00:09.000\nدفتر اليومية\n'));

    expect(await indexLecture(lecture.id)).toEqual({ indexed: 1, skippedTranscript: false });
  });
});
