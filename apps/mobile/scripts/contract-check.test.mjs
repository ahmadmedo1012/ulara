import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

function check(t, api, routes) {
  const root = mkdtempSync(join(tmpdir(), "ulara-contract-fixture-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function write(path, data) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
  }
  const checker = "apps/mobile/scripts/contract-check.mjs";
  mkdirSync(dirname(join(root, checker)), { recursive: true });
  copyFileSync(new URL("./contract-check.mjs", import.meta.url), join(root, checker));
  write("backend/src/app.ts", `import itemsRouter from './http/routes/items.routes.js';\napp.use('/api/v1/items', itemsRouter);`);
  write("backend/src/http/routes/items.routes.ts", routes);
  write("apps/mobile/src/auth/session.ts", 'apiGet<User>("/items/me");');
  write("apps/mobile/src/api/items.test.ts", 'getPage("/items/not-a-consumer");');
  write("apps/mobile/src/api/items.ts", api);
  const result = spawnSync(process.execPath, [join(root, checker), "--offline"], { encoding: "utf8", timeout: 5000 });
  assert.ifError(result.error);
  return result;
}

const consumers = [
  'getPage<Item>(`/items/${id}/history?cursor=${cursor}`);',
  "getPaged<Item>('/items/search/');",
  'post<Item>("/items");',
  'get("/items/info");',
].join("\n");

const routes = [
  "itemsRouter.get('/:itemId/history', handler);",
  "itemsRouter.get('/search', handler);",
  "itemsRouter.post('/', handler);",
  "itemsRouter.get('/info', handler);",
  "itemsRouter.get('/me', handler);",
].join("\n");

test("paginated helpers and aliases match mounted GET routes with normalized parameters and query", (t) => {
  const result = check(t, consumers, routes);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /consumed endpoints \(mobile src\): 5\b/);
  assert.match(result.stdout, /unmatched consumed: 0\b/);
  assert.doesNotMatch(result.stdout, /live deployed buildId/);
});

test("a missing paginated route and a paginated route registered for the wrong verb both fail", (t) => {
  const result = check(t, consumers, routes
    .replace("itemsRouter.get('/:itemId/history', handler);", "")
    .replace("itemsRouter.get('/search', handler);", "itemsRouter.post('/search', handler);"));
  assert.equal(result.status, 1);
  assert.match(result.stdout, /unmatched consumed: 2\b/);
  assert.match(result.stdout, /GET \/items\/:p\/history/);
  assert.match(result.stdout, /GET \/items\/search/);
  assert.match(result.stderr, /contract drift detected/);
});
