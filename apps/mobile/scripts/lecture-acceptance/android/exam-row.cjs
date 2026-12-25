#!/usr/bin/env node
// Prints the one seeded faculty exam template from the disposable database. Run from the product
// root with NODE_PATH=tools/node_modules. Timestamps stay text so no runner timezone applies.
const { Client } = require("pg");

(async () => {
  const c = new Client({ host: "127.0.0.1", port: 5433, user: "ulara", database: "ulara" });
  await c.connect();
  const stamp = (column) => `to_char("${column}", 'YYYY-MM-DD"T"HH24:MI:SS') AS "${column}"`;
  const r = await c.query(
    `SELECT id, title, status::text AS status, "durationMin", "passingScore", randomized,
            ${stamp("openAt")}, ${stamp("closeAt")}, "updatedAt"::text AS "updatedAt"
       FROM "ExamTemplate" WHERE title LIKE $1`,
    ["اختبار موحد — أساسيات%"],
  );
  await c.end();
  if (r.rows.length !== 1) process.exit(1);
  process.stdout.write(JSON.stringify(r.rows[0]));
})().catch(() => process.exit(1));
