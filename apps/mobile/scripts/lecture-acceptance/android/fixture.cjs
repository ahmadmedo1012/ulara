// Disposable fixture for the Android acceptance runner, never an application endpoint.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createHash } = require('node:crypto');
const FILE = 'frontend/public/lectures/se301-03-design.mp4';
const MEDIA = '/lecture-proof.mp4';
const HASH = '2567976a9aad7483e7d1cc77ac0d84784b8206489d177e1259f7fbfc0ae93463';

function parseRange(header, size) {
  if (header === undefined) return { start: 0, end: size - 1, partial: false };
  const match = /^bytes=(\d+)-(\d*)$/.exec(header);
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start < size && start <= end && Number.isSafeInteger(start) && Number.isSafeInteger(end)
    ? { start, end, partial: true } : null;
}

async function main() {
  if (process.env.GITHUB_ACTIONS !== 'true' || process.env.DATABASE_URL !== 'postgresql://ulara@localhost:5433/ulara') {
    throw new Error('Fixture requires the capture runner and its disposable PostgreSQL URL');
  }
  const out = 'lecture-acceptance-evidence';
  const bytes = fs.readFileSync(FILE);
  if (createHash('sha256').update(bytes).digest('hex') !== HASH) throw new Error('Pinned local media hash mismatch');
  const { Client } = require(path.resolve('tools/node_modules/pg'));
  const pg = new Client({ host: '127.0.0.1', port: 5433, user: 'ulara', database: 'ulara' });
  await pg.connect();
  let lecture;
  try {
    await pg.query('BEGIN');
    const found = await pg.query(`
      SELECT l.id, l.title FROM "Lecture" l
      JOIN "CourseOffering" o ON o.id=l."offeringId"
      JOIN "Course" c ON c.id=o."courseId"
      JOIN "Institution" i ON i.id=c."institutionId"
      JOIN "Enrollment" e ON e."offeringId"=o.id
      JOIN "User" u ON u.id=e."studentId"
      WHERE i.slug='ulara-demo' AND c.code='SE301' AND l.ordinal=3
        AND l."videoUrl"=$1 AND u.email='student@test.ly' AND e.status='active'
      FOR UPDATE OF l`, [`/lectures/${path.basename(FILE)}`]);
    if (found.rowCount !== 1 || !/^[a-z0-9]+$/.test(found.rows[0].id)) throw new Error('Expected exactly one enrolled synthetic lecture');
    lecture = found.rows[0];
    const change = await pg.query('UPDATE "Lecture" SET "videoUrl"=$1 WHERE id=$2', [`http://10.0.2.2:4001${MEDIA}`, lecture.id]);
    if (change.rowCount !== 1) throw new Error('Synthetic media update did not affect exactly one row');
    await pg.query('COMMIT');
  } finally { await pg.end(); }

  const server = http.createServer((req, res) => {
    if (req.url === '/status' && req.method === 'GET') return res.writeHead(200, { 'Content-Length': 5 }).end('ready');
    if (req.url !== MEDIA || !['GET', 'HEAD'].includes(req.method)) return res.writeHead(404).end();
    const range = parseRange(req.headers.range, bytes.length);
    if (!range) return res.writeHead(416, { 'Content-Range': `bytes */${bytes.length}` }).end();
    const { start, end, partial } = range;
    const headers = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 };
    if (partial) headers['Content-Range'] = `bytes ${start}-${end}/${bytes.length}`;
    res.writeHead(partial ? 206 : 200, headers);
    if (req.method === 'GET') {
      res.once('finish', () => console.log(`media GET finished ${end - start + 1}`));
      res.end(bytes.subarray(start, end + 1));
    } else res.end();
  });
  server.once('error', error => { console.error(error.message); process.exit(1); });
  server.listen(4001, '127.0.0.1', () => {
    fs.writeFileSync(`${out}/fixture.json`, JSON.stringify({ ...lecture, mediaSha256: HASH }) + '\n', { flag: 'wx' });
    console.log('Lecture media fixture ready on the runner loopback');
  });
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exit(1); });
module.exports = { parseRange };
