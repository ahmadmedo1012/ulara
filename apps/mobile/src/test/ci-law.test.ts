/**
 * 002-app-world-class — THE CI LAW, ENFORCED IN CODE (A1-06/09/10/15 nets).
 *
 * The world-class lane made five promises about its GitHub Actions rig
 * (see apps/mobile/docs/world-class/{VERSIONING,REPRODUCIBILITY}.md and
 * specs/002-app-world-class/):
 *
 *   · installs are lockfile-exact (`npm ci`, never `npm install`),
 *   · every hard failure names its gate (`::error::gate=…`),
 *   · the QA APK / IPA size budgets exist and are named,
 *   · Hermes-on is a hard artifact gate,
 *   · the version-code bases documented in VERSIONING.md are the ones the
 *     arithmetic actually uses (doc/impl parity — the doc is not allowed
 *     to drift from scripts/version-code.cjs).
 *
 * A static scan, same spirit as design-law.test.ts: a reviewer cannot
 * re-grep five workflows per PR; this net fails the PR instead.
 */
import { describe, expect, test } from "@jest/globals";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const REPO = join(__dirname, "..", "..", "..", "..");
const WF = (name: string): string =>
  readFileSync(join(REPO, ".github", "workflows", name), "utf8");

const MOBILE_WORKFLOWS = [
  "mobile.yml",
  "android-apk.yml",
  "build-ios-sidestore.yml",
  "mobile-capture-r366.yml",
  "mobile-soak.yml",
] as const;

/** Strip YAML comments (a `#` that starts the line or follows whitespace). */
function stripComments(yaml: string): string {
  return yaml
    .split("\n")
    .map((line) => line.replace(/(^|\s)#.*$/, "$1"))
    .join("\n");
}

describe("ci law: lockfile-exact installs", () => {
  test("no mobile workflow runs bare `npm install`", () => {
    const offenders = MOBILE_WORKFLOWS.filter((name) =>
      /(^|[^-\w])npm install(\s|$)/m.test(stripComments(WF(name))),
    );
    expect(offenders).toEqual([]);
  });

  test("every mobile workflow installs with `npm ci`", () => {
    for (const name of MOBILE_WORKFLOWS) {
      expect(WF(name)).toMatch(/npm ci /);
    }
  });

  test("tools/ ships a package-lock.json so `cd tools && npm ci` is exact", () => {
    expect(() =>
      readFileSync(join(REPO, "tools", "package-lock.json"), "utf8"),
    ).not.toThrow();
  });
});

describe("ci law: named failure gates", () => {
  test("every `::error::` in the mobile workflows names its gate", () => {
    const offenders: string[] = [];
    for (const name of MOBILE_WORKFLOWS) {
      for (const line of WF(name).split("\n")) {
        if (line.includes("::error::") && !line.includes("gate=")) {
          offenders.push(`${name}: ${line.trim().slice(0, 120)}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("ci law: size budgets + Hermes hard gate", () => {
  test("QA APK budget gate exists with its name", () => {
    expect(WF("android-apk.yml")).toContain("size-budget:qa-apk");
    expect(WF("android-apk.yml")).toContain("QA_BUDGET=129400000");
  });

  test("IPA budget gate exists with its name", () => {
    expect(WF("build-ios-sidestore.yml")).toContain("size-budget:ipa");
    expect(WF("build-ios-sidestore.yml")).toContain("IPA_BUDGET=26214400");
  });

  test("Hermes-on is asserted on the QA artifact (hard, not a log line)", () => {
    expect(WF("android-apk.yml")).toContain("libhermesvm.so missing from the APK");
  });
});

describe("ci law: capture rig covers the route tree", () => {
  // A1-16 (002-app-world-class): the deeplink sweeps are data-driven from
  // routes-<ROLE>.txt — the lists must cover every static route of the
  // expo-router tree. Param routes ride the role-conditional DETAILS
  // resolution in capture-deeplinks.sh (documented exceptions below).
  test("every non-param route appears in a capture list", () => {
    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const { join: pjoin } = require("node:path") as typeof import("node:path");
    const appDir = pjoin(__dirname, "..", "..", "app");
    const walk = (dir: string, prefix: string): string[] => {
      const out: string[] = [];
      for (const f of readdirSync(dir)) {
        const full = pjoin(dir, f);
        if (statSync(full).isDirectory()) {
          out.push(...walk(full, `${prefix}${f}/`));
        } else if (f.endsWith(".tsx") && f !== "_layout.tsx") {
          out.push(`${prefix}${f.slice(0, -4)}`);
        }
      }
      return out;
    };
    const toPath = (r: string): string =>
      r
        .replace(/\(tabs\)\//g, "")
        .replace(/^\([^)]*\)\//, "")
        .replace(/\/index$/, "")
        .replace(/^index$/, "");
    const routes = walk(appDir, "").map(toPath);
    const listed = new Set<string>();
    const capDir = pjoin(__dirname, "..", "..", "scripts", "capture");
    for (const f of readdirSync(capDir)) {
      if (f.startsWith("routes-") && f.endsWith(".txt")) {
        for (const line of readFileSync(pjoin(capDir, f), "utf8").split("\n")) {
          const t = line.trim();
          if (t && !t.startsWith("#")) listed.add(t.split("|")[1].trim());
        }
      }
    }
    // Documented exceptions (CAPTURE-SPEC.md): the root facade alias, the
    // dev-guarded gallery, and routes with no seeded entity (documents
    // ride the uploads dir; vision renders contentless data). not-found
    // is exercised via the artificial this-route-does-not-exist path.
    const EXCLUDED = new Set([
      "",
      "dev-gallery",
      "document/[filename]",
      "vision/[slug]",
      "+not-found",
    ]);
    const missing = routes.filter(
      (r) => !r.includes("[") && !EXCLUDED.has(r) && !listed.has(r),
    );
    expect(missing).toEqual([]);
  });
});

describe("ci law: versioning doc/impl parity", () => {
  const versionCode = require(join(__dirname, "..", "..", "scripts", "version-code.cjs"));

  test("CHANNEL_BASE matches the documented bases", () => {
    expect(versionCode.CHANNEL_BASE).toEqual({
      release: 1000000,
      qa: 2000000,
      devclient: 3000000,
    });
  });

  test("VERSIONING.md documents exactly those bases (and the budgets)", () => {
    const doc = readFileSync(
      join(__dirname, "..", "..", "docs", "world-class", "VERSIONING.md"),
      "utf8",
    );
    expect(doc).toContain("1,000,000");
    expect(doc).toContain("2,000,000");
    expect(doc).toContain("3,000,000");
    const repro = readFileSync(
      join(__dirname, "..", "..", "docs", "world-class", "REPRODUCIBILITY.md"),
      "utf8",
    );
    expect(repro).toContain("size-budget:qa-apk");
    expect(repro).toContain("size-budget:ipa");
  });

  test("release base can never be outranked by qa/devclient of the same run", () => {
    expect(versionCode.CHANNEL_BASE.release).toBeLessThan(
      versionCode.CHANNEL_BASE.qa,
    );
    expect(versionCode.CHANNEL_BASE.qa).toBeLessThan(
      versionCode.CHANNEL_BASE.devclient,
    );
    // ...while remaining a legal Android versionCode for the foreseeable
    // future (run numbers stay far below the 2.1B ceiling).
    expect(versionCode.CHANNEL_BASE.devclient).toBeLessThan(2100000000);
  });
});
