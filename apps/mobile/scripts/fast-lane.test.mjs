import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "ulara-fast-lane-fixture-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const scripts = join(root, "apps/mobile/scripts");
  const bin = join(root, "bin");
  const schema = join(root, "apps/mobile/src/api/schema.generated.ts");
  mkdirSync(scripts, { recursive: true });
  mkdirSync(bin);
  mkdirSync(join(root, "apps/mobile/src/api"), { recursive: true });
  mkdirSync(join(root, "logs"));
  writeFileSync(schema, "contract fixture\n");
  copyFileSync(new URL("./fast-lane.sh", import.meta.url), join(scripts, "fast-lane.sh"));
  const git = (...args) => execFileSync("git", args, { cwd: root });
  git("init", "-q");
  git("add", "apps/mobile/src/api/schema.generated.ts");
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "Test fixture");
  writeFileSync(join(bin, "npm"), "#!/bin/bash\nexit 0\n", { mode: 0o700 });
  writeFileSync(join(bin, "node"), "#!/bin/bash\nexit 0\n", { mode: 0o700 });
  writeFileSync(join(bin, "npx"), `#!/bin/bash
case "$*" in
  *openapi-typescript*) printf 'contract fixture\\n' > "\${@: -1}" ;;
  *'expo export'*)
    platform=$4
    dir="\${@: -1}/_expo/static/js/$platform"
    mkdir -p "$dir"
    truncate -s "\${CHUNK_SIZE:-1}" "$dir/index.hbc" ;;
esac
`, { mode: 0o700 });
  return {
    schema,
    run(args = [], extra = {}) {
      const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, TMPDIR: join(root, "logs"), SKIP_EXPORT: "0", ...extra };
      const result = spawnSync("bash", [join(scripts, "fast-lane.sh"), ...args], { encoding: "utf8", env, timeout: 7000 });
      assert.ifError(result.error);
      return result;
    },
  };
}

test("source-only checks detect a worktree types mismatch without rewriting it", (t) => {
  const f = fixture(t);
  writeFileSync(f.schema, "uncommitted edits\n");
  const result = f.run([], { SKIP_EXPORT: "1" });
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stdout, /FAIL\s+api-types-drift/);
  assert.equal(readFileSync(f.schema, "utf8"), "uncommitted edits\n");
});

test("selected checks never print the full pass verdict", (t) => {
  const f = fixture(t);
  for (const [args, env] of [[[], { SKIP_EXPORT: "1" }], [["--tests"], {}], [["--exports"], {}]]) {
    const result = f.run(args, env);
    assert.equal(result.status, 0, result.stdout);
    assert.match(result.stdout, /FAST LANE PARTIAL PASS/);
    assert.doesNotMatch(result.stdout, /FAST LANE PASS/);
  }
});

test("one byte beyond 8 MiB fails on both platforms even if display rounding would hide it", (t) => {
  const f = fixture(t);
  const edge = f.run(["--exports"], { CHUNK_SIZE: "8388608" });
  assert.equal(edge.status, 0, edge.stdout);
  const over = f.run(["--exports"], { CHUNK_SIZE: "8388609" });
  assert.equal(over.status, 1, over.stdout);
  assert.match(over.stdout, /FAST LANE FAIL .*bundle-android bundle-ios/);
});
