/**
 * Offline retrieval evaluation: the golden set against the real SQL prefilter
 * and ranker on a disposable Postgres. No model call, no credentials.
 * The printed report is the baseline to compare a change against.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { buildRagContextBlock, retrievalQuery, searchAcrossLanguages, searchKnowledge } from '../../src/modules/ai/knowledge.js';
import { db, seedInstitution, seedMembership, seedUser, truncateAll } from './helpers.js';
import { GOLDEN_CORPUS, GOLDEN_FOLLOW_UPS, GOLDEN_QUERIES, GOLDEN_TRANSLATIONS, type CorpusScope } from '../fixtures/ai-golden.js';

const LIMIT = 6;
let institutionId = '';
let studentId = '';
let teacherId = '';
const keyOf = new Map<string, string>(); // chunk id -> golden key
const lectureIds: Record<CorpusScope, string> = { os: '', net: '', other: '' };

async function seed() {
  await truncateAll(db());
  const home = await seedInstitution();
  const away = await seedInstitution();
  institutionId = home.id;
  const teacher = await seedUser({ role: 'TEACHER' });
  const student = await seedUser({ role: 'STUDENT' });
  teacherId = teacher.id;
  studentId = student.id;
  await seedMembership(teacher.id, home.id, 'TEACHER');
  await seedMembership(student.id, home.id, 'STUDENT');
  const colleague = await seedUser({ role: 'TEACHER' });
  for (const scope of ['os', 'net', 'other'] as const) {
    const institution = scope === 'other' ? away : home;
    const course = await db().course.create({ data: { institutionId: institution.id, code: `G-${scope}`, name: scope } });
    const offering = await db().courseOffering.create({
      data: { courseId: course.id, term: 't', capacity: 10, teacherId: scope === 'os' ? teacher.id : colleague.id },
    });
    if (scope === 'os') await db().enrollment.create({ data: { offeringId: offering.id, studentId: student.id } });
    const lecture = await db().lecture.create({ data: { offeringId: offering.id, title: scope, videoUrl: 'https://example.org/v.mp4' } });
    lectureIds[scope] = lecture.id;
    for (const chunk of GOLDEN_CORPUS.filter((c) => c.scope === scope)) {
      const row = await db().aiKnowledgeChunk.create({
        data: { institutionId: institution.id, sourceType: 'lecture', sourceId: lecture.id, title: chunk.title, content: chunk.content },
      });
      keyOf.set(row.id, chunk.key);
    }
  }
}

async function run(viewer: { userId: string; role: 'STUDENT' | 'TEACHER' | 'ADMIN' }) {
  return Promise.all(GOLDEN_QUERIES.map(async (q) => {
    const started = performance.now();
    const hits = await searchAcrossLanguages(db(), institutionId, q.question, viewer, async (text) => GOLDEN_TRANSLATIONS[text] ?? '', LIMIT);
    return { q, got: hits.map((h) => keyOf.get(h.id)!), ms: performance.now() - started };
  }));
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / (values.length || 1);

function score(results: Awaited<ReturnType<typeof run>>) {
  const answerable = results.filter((r) => r.q.expect.length > 0);
  const recall = mean(answerable.map((r) => r.q.expect.filter((k) => r.got.includes(k)).length / r.q.expect.length));
  const mrr = mean(answerable.map((r) => {
    const at = r.got.findIndex((k) => r.q.expect.includes(k));
    return at === -1 ? 0 : 1 / (at + 1);
  }));
  const hit1 = mean(answerable.map((r) => (r.got[0] !== undefined && r.q.expect.includes(r.got[0]) ? 1 : 0)));
  /* Binary relevance: how near the top the expected chunks are, over the best possible order. */
  const gain = (at: number) => 1 / Math.log2(at + 2);
  const ndcg = mean(answerable.map((r) =>
    r.got.reduce((sum, k, at) => sum + (r.q.expect.includes(k) ? gain(at) : 0), 0) /
    r.q.expect.reduce((sum, _, at) => sum + gain(at), 0)));
  const returned = results.flatMap((r) => r.got.map((k) => (r.q.expect.includes(k) ? 1 : 0)));
  const precision = mean(returned);
  const falseAnswers = results.filter((r) => r.q.expect.length === 0 && r.got.length > 0).map((r) => r.q.id);
  return { recall, mrr, hit1, precision, ndcg, falseAnswers };
}

describe('AI retrieval: golden set', () => {
  beforeAll(seed);

  it('keeps recall and precision on the golden set', async () => {
    const results = await run({ userId: studentId, role: 'STUDENT' });
    const s = score(results);
    const report = {
      ...s,
      msP95: [...results.map((r) => r.ms)].sort((a, b) => a - b)[Math.floor(results.length * 0.95)],
      failures: results
        .filter((r) => r.q.expect.some((k) => !r.got.includes(k)) || (r.q.expect.length === 0 && r.got.length > 0))
        .map((r) => ({ id: r.q.id, kind: r.q.kind, expect: r.q.expect, got: r.got })),
    };
    console.log('AI_RETRIEVAL_REPORT', JSON.stringify(report));
    const outside = results.flatMap((r) => r.got).filter((k) => GOLDEN_CORPUS.find((c) => c.key === k)!.scope !== 'os');
    expect(outside).toEqual([]);
    expect(s.recall).toBeGreaterThanOrEqual(0.9);
    expect(s.mrr).toBeGreaterThanOrEqual(0.85);
    expect(s.precision).toBeGreaterThanOrEqual(0.55);
    expect(s.ndcg).toBeGreaterThanOrEqual(0.85);
    expect(s.falseAnswers).toEqual([]);
  });

  it('finds the right source for follow-up turns and none for a change to an unknown subject', async () => {
    const got = await Promise.all(GOLDEN_FOLLOW_UPS.map(async (f) => {
      const history = f.earlier.map((content) => ({ role: 'user', content }));
      const hits = await searchKnowledge(db(), institutionId, retrievalQuery(f.question, history), { userId: studentId, role: 'STUDENT' });
      return { id: f.id, first: hits[0] ? keyOf.get(hits[0].id)! : null };
    }));
    expect(got).toEqual(GOLDEN_FOLLOW_UPS.map((f) => ({ id: f.id, first: f.expect[0] ?? null })));
  });

  it('numbers every citation as its line in the prompt, quoting that source', async () => {
    for (const q of GOLDEN_QUERIES) {
      const hits = await searchKnowledge(db(), institutionId, q.question, { userId: studentId, role: 'STUDENT' }, LIMIT);
      const { block, citations } = buildRagContextBlock(hits);
      const lines = block.split('\n').slice(1);
      expect(citations.map((c) => c.index)).toEqual(lines.map((_, i) => i + 1));
      citations.forEach((c, i) => {
        const source = GOLDEN_CORPUS.find((g) => g.key === keyOf.get(hits[i]!.id))!;
        expect(lines[i]).toContain(`[${c.index}] ${source.title}`);
        expect(source.content).toContain(c.snippet.replace(/…/g, '').trim());
      });
    }
  });

  it('handles staff roles', async () => {
    const tcp = async (userId: string, role: 'TEACHER' | 'ADMIN') =>
      (await searchKnowledge(db(), institutionId, 'المصافحة الثلاثية TCP', { userId, role })).map((h) => keyOf.get(h.id));
    expect(await tcp(teacherId, 'TEACHER')).not.toContain('tcp');
    expect(await tcp(teacherId, 'ADMIN')).toContain('tcp');
    expect(await tcp(teacherId, 'ADMIN')).not.toContain('foreign');
  });

  it('translates only when nothing matched and the material is in the other language', async () => {
    const asked: string[] = [];
    const ask = (question: string, userId = studentId, institution = institutionId) =>
      searchAcrossLanguages(db(), institution, question, { userId, role: 'STUDENT' }, async (_text, to) => {
        asked.push(to);
        return 'المصافحة الثلاثية TCP';
      });
    expect((await ask('ما هي الذاكرة الافتراضية')).length).toBeGreaterThan(0); // matched: no translation
    expect(await ask('هل يمكن أن تساعدني')).toEqual([]); // no topic words
    expect(await ask('three way handshake', (await seedUser({ role: 'STUDENT' })).id)).toEqual([]); // sees no material
    expect(asked).toEqual([]);
    // The translation is searched inside the same scope: the course he is not in stays closed.
    expect((await ask('three way handshake')).map((h) => keyOf.get(h.id))).toEqual([]);
    expect(asked).toEqual(['ar']);
  });

  it('handles checkpoint chunks', async () => {
    const cp = await db().lectureCheckpoint.create({
      data: { lectureId: lectureIds.os, triggerSec: 5, question: 'سؤال', options: ['أ', 'ب'], correctIndex: 1 },
    });
    await db().aiKnowledgeChunk.create({
      data: { institutionId, sourceType: 'checkpoint', sourceId: cp.id, title: 'نقطة', content: 'ما ناتج قسمة الزمكان؟ الشرح: الجواب هو الزمكان.' },
    });
    const ask = () => searchKnowledge(db(), institutionId, 'قسمة الزمكان', { userId: studentId, role: 'STUDENT' });
    expect(await ask()).toEqual([]);
    await db().checkpointAnswer.create({ data: { checkpointId: cp.id, studentId, answerIndex: 1, correct: true } });
    expect(await ask()).toHaveLength(1);
  });
});
