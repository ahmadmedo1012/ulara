// r381: per-endpoint profile against a LOCAL backend: Postgres statements per request (read from the
// PG log, log_statement=all) and wall time at concurrency 1 (median / p95 of N sequential requests).
// Usage: LOAD_BASE=http://localhost:4000 PG_LOG=tools/pg.log N=40 node profile-endpoints.mjs
import fs from 'node:fs';
const base = process.env.LOAD_BASE || 'http://localhost:4000';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) { console.error('refusing non-local base'); process.exit(2); }
const N = Number(process.env.N || 40); const log = process.env.PG_LOG;
const login = async (email, ip) => {
  const h = { 'content-type': 'application/json', 'x-forwarded-for': ip };
  const r = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: h, body: JSON.stringify({ email, password: '12345678' }) });
  const j = (await r.json()).data; const inst = j.user.memberships?.[0]?.institutionId;
  if (!inst) return j.accessToken;
  const r2 = await fetch(base + '/api/v1/auth/select-institution', { method: 'POST', headers: { ...h, authorization: 'Bearer ' + j.accessToken }, body: JSON.stringify({ institutionId: inst }) });
  return (await r2.json()).data?.accessToken;
};
const student = await login('student@test.ly', '10.9.0.1'); const teacher = await login('teacher@test.ly', '10.9.0.2');
const stmts = () => (log ? fs.readFileSync(log, 'utf8').split('\n').filter((l) => /LOG:\s+(execute [^:]+|statement):/.test(l)).length : -1);
const checked = async (path, headers) => { const r = await fetch(base + path, { headers }); await r.text(); if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); };
const out = [];
for (const [name, path, tok] of [['student dashboard', '/api/v1/me/dashboard', student], ['teacher dashboard', '/api/v1/teacher/dashboard', teacher], ['student results', '/api/v1/me/results', student]]) {
  const hdr = (i) => ({ authorization: 'Bearer ' + tok, 'x-forwarded-for': '10.2.' + (i >> 8 & 255) + '.' + (i & 255) });
  await checked(path, hdr(1)); // warm
  const s0 = stmts(); await checked(path, hdr(2)); await new Promise((r) => setTimeout(r, 400)); const s1 = stmts();
  const t = [];
  for (let i = 0; i < N; i++) { const a = performance.now(); await checked(path, hdr(10 + i)); t.push(performance.now() - a); }
  t.sort((a, b) => a - b);
  out.push({ name, statements: s1 - s0, median_ms: +t[Math.floor(N / 2)].toFixed(1), p95_ms: +t[Math.min(N - 1, Math.floor(N * 0.95))].toFixed(1), p99_ms: +t[Math.min(N - 1, Math.floor(N * 0.99))].toFixed(1) });
}
console.log(JSON.stringify(out, null, 1));
