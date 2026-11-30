// r380 local load test: autocannon against a LOCAL backend + embedded PG only.
// Never aimed at production (refuses non-localhost). Usage:
//   LOAD_BASE=http://localhost:4000 AUTOCANNON=/path/to/autocannon node scripts/loadtest/run.mjs
import { createRequire } from 'node:module';
const base = process.env.LOAD_BASE || 'http://localhost:4000';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) { console.error('refusing non-local base'); process.exit(2); }
const require = createRequire(process.env.AUTOCANNON_DIR ? process.env.AUTOCANNON_DIR + '/' : import.meta.url);
const autocannon = require('autocannon');
const login = async (email, ip) => {
  const h = { 'content-type': 'application/json', 'x-forwarded-for': ip };
  const r = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: h, body: JSON.stringify({ email, password: '12345678' }) });
  const j = (await r.json()).data;
  const inst = j.user.memberships?.[0]?.institutionId;
  if (!inst) return j.accessToken;
  const r2 = await fetch(base + '/api/v1/auth/select-institution', { method: 'POST', headers: { ...h, authorization: 'Bearer ' + j.accessToken }, body: JSON.stringify({ institutionId: inst }) });
  return (await r2.json()).data?.accessToken;
};
const student = await login('student@test.ly', '10.9.0.1');
const teacher = await login('teacher@test.ly', '10.9.0.2');
if (!student || !teacher) { console.error('login failed'); process.exit(3); }
const targets = [
  ['GET /status', '/api/v1/status', null],
  ['GET /courses', '/api/v1/courses', student],
  ['GET /me/dashboard (student)', '/api/v1/me/dashboard', student],
  ['GET /me/results (student)', '/api/v1/me/results', student],
  ['GET /me/notifications', '/api/v1/notifications', student],
  ['GET /teacher dashboard', '/api/v1/teacher/dashboard', teacher],
];
const out = [];
for (const [name, path, tok] of targets) {
  let n = 0;
  const res = await autocannon({
    url: base + path, connections: 20, duration: Number(process.env.LOAD_SECONDS || 8),
    requests: [{
      method: 'GET',
      setupRequest: (req) => {
        n++;
        // the global limiter is 1000 req/15 min/IP (trust proxy 1): rotate the
        // forwarded IP per request so the test measures handlers, not the limiter
        req.headers = { ...(tok ? { authorization: 'Bearer ' + tok } : {}), 'x-forwarded-for': '10.' + ((n >> 16) & 255) + '.' + ((n >> 8) & 255) + '.' + (n & 255) };
        return req;
      },
    }],
  });
  out.push({ name, rps: Math.round(res.requests.average), p50: res.latency.p50, p97_5: res.latency.p97_5, p99: res.latency.p99, max: res.latency.max, ok2xx: res['2xx'], non2xx: res.non2xx, errors: res.errors });
}
console.log(JSON.stringify(out, null, 1));
