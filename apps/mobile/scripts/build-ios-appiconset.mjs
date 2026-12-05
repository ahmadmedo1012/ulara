#!/usr/bin/env node
/**
 * apps/mobile/scripts/build-ios-appiconset.mjs — the OWNED, deterministic
 * AppIconSet writer (A2-08, 002-app-world-class).
 *
 * WHY THIS EXISTS: expo's iOS icon mod behaved differently between the
 * linux dev rig (emits light+dark+tinted with appearance declarations) and
 * the darwin runner (emits the light icon only — observed in runs
 * 47560586795 / 47561866317 where Contents.json carried ONE universal
 * entry). Same lockfile, same config, same assets — so instead of guessing
 * at the upstream difference, the pipeline OWNS this step: run AFTER
 * `expo prebuild`, this script writes the three 1024 assets + the
 * appearance declarations from the repo's own byte-verified files
 * (icon.png / icon-dark.png / icon-tinted.png — all 1024×1024, no
 * resizing, no re-encoding). The gate that follows in the workflow
 * verifies the contract on the real output.
 *
 * Usage: node scripts/build-ios-appiconset.mjs <ios-project-root>
 *        (default: ./ios — the prebuild output)
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";

const MOBILE = dirname(dirname(new URL(import.meta.url).pathname.replace(/^\/(?!\/)/, "/")));
const IMG = join(MOBILE, "assets", "images");

const ROOT = process.argv[2] ?? join(MOBILE, "ios");
// find the appiconset prebuild generated (project name may vary)
import { readdirSync, existsSync } from "node:fs";
let SET = null;
for (const d of readdirSync(ROOT)) {
  const candidate = join(ROOT, d, "Images.xcassets", "AppIcon.appiconset");
  if (existsSync(candidate)) {
    SET = candidate;
    break;
  }
}
if (!SET) {
  console.error(`build-ios-appiconset: ✖ no AppIcon.appiconset under ${ROOT} — run expo prebuild first.`);
  process.exit(1);
}

/* The one-mark assets (byte-verified in tokens:check — never re-encoded here). */
const VARIANTS = [
  { file: "App-Icon-1024x1024@1x.png", src: join(IMG, "icon.png"), appearances: null },
  {
    file: "App-Icon-dark-1024x1024@1x.png",
    src: join(IMG, "icon-dark.png"),
    appearances: [{ appearance: "luminosity", value: "dark" }],
  },
  {
    file: "App-Icon-tinted-1024x1024@1x.png",
    src: join(IMG, "icon-tinted.png"),
    appearances: [{ appearance: "luminosity", value: "tinted" }],
  },
];

for (const v of VARIANTS) {
  copyFileSync(v.src, join(SET, v.file));
}

const contents = {
  images: VARIANTS.map((v) => ({
    filename: v.file,
    idiom: "universal",
    platform: "ios",
    size: "1024x1024",
    ...(v.appearances ? { appearances: v.appearances } : {}),
  })),
  info: { author: "xcode", version: 1 },
};
mkdirSync(dirname(SET), { recursive: true });
writeFileSync(join(SET, "Contents.json"), `${JSON.stringify(contents, null, 2)}\n`);

console.log(`build-ios-appiconset: wrote ${VARIANTS.length} icon images + appearance declarations → ${SET}`);
for (const v of VARIANTS) console.log(`  ✔ ${v.file} ← ${v.src.replace(MOBILE + "/", "")}`);
