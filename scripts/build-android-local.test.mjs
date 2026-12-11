import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

const script = readFileSync(new URL("./build-android-local.sh", import.meta.url), "utf8");
// Exercise the actual shell assignment under the build's strict mode, without SDK or signing setup.
const resolveStep = script.match(/^RN_GP_SETTINGS=[\s\S]*?(?=^if \[ -f "\$RN_GP_SETTINGS" \])/m)?.[0];
assert.ok(resolveStep, "Gradle settings resolution step must be present");

function fixture(t) {
  const mobile = mkdtempSync(join(tmpdir(), "ulara gradle settings "));
  t.after(() => rmSync(mobile, { recursive: true, force: true }));
  function makeFile(relativePath, contents) {
    const path = join(mobile, relativePath);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
    return path;
  }
  makeFile("node_modules/react-native/package.json", '{"name":"react-native"}');
  return { mobile, makeFile };
}

function resolve(mobile) {
  const result = spawnSync("bash", ["-euo", "pipefail", "-c", [
    'die() { printf "%s\\n" "$*" >&2; exit 1; }',
    'MOBILE_DIR="$1"',
    resolveStep,
    'test -f "$RN_GP_SETTINGS"',
    'printf "%s\\n" "$RN_GP_SETTINGS"',
  ].join("\n"), "resolver-test", mobile], { encoding: "utf8", timeout: 5000 });
  assert.ifError(result.error);
  return result;
}

for (const scope of ["node_modules", "node_modules/react-native/node_modules"]) {
  test(`resolves the Gradle settings in ${scope}, with spaces in the checkout path`, (t) => {
    const { mobile, makeFile } = fixture(t);
    const plugin = `${scope}/@react-native/gradle-plugin`;
    makeFile(`${plugin}/package.json`, '{"name":"@react-native/gradle-plugin"}');
    const settings = makeFile(`${plugin}/settings.gradle.kts`, "// fixture\n");
    const result = resolve(mobile);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), settings);
  });
}

test("missing Gradle plugin fails with the underlying cause and npm ci guidance", (t) => {
  const { mobile } = fixture(t);
  const result = resolve(mobile);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /MODULE_NOT_FOUND/);
  assert.match(result.stderr, /Run npm ci in apps\/mobile/);
});
