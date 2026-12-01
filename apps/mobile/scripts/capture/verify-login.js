#!/usr/bin/env node
/**
 * verify-login.js <email> — r383 capture-rig gate.
 *
 * A capture shot is only interior evidence when the leg's backend actually
 * recorded the login. Run 46589277363's six legs all reported SUCCESS with
 * zero interior shots: the tap-to-focus on login-password never moved
 * focus, the login never fired, and the flows' own assertions were too
 * weak to notice. The seeded backend writes a best-effort LoginEvent row
 * per attempt (auth.service.ts writeLoginEvent); require at least one
 * SUCCESSFUL row for this email in the last 10 minutes.
 *
 * Env: the capture workflow's per-leg Postgres (tools/boot-pg.sh) listens
 * on 127.0.0.1:5433, user ulara, database ulara. Run from the repo root
 * with NODE_PATH=tools/node_modules (the pg client lives there).
 */
const { Client } = require("pg");

(async () => {
  const email = process.argv[2];
  if (!email) {
    console.error("usage: verify-login.js <email>");
    process.exit(1);
  }
  const c = new Client({ host: "127.0.0.1", port: 5433, user: "ulara", database: "ulara" });
  await c.connect();
  const r = await c.query(
    'SELECT count(*)::int AS n FROM "LoginEvent" WHERE email = $1 AND success = true AND "createdAt" > now() - interval \'10 minutes\'',
    [email],
  );
  await c.end();
  const n = r.rows[0].n;
  if (n > 0) {
    console.log(`login verified: ${n} successful LoginEvent row(s) for ${email} in the last 10 min`);
    return;
  }
  console.error(`::error::NO successful LoginEvent for ${email} in the last 10 min — the shots from this leg are NOT interior evidence`);
  process.exit(1);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
