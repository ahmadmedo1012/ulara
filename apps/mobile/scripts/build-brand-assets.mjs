#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const MOBILE = join(dirname(fileURLToPath(import.meta.url)), "..");
const MARK_TS = join(MOBILE, "src", "brand", "mark.ts");
const OUT = join(MOBILE, "assets", "images");
const src = readFileSync(MARK_TS, "utf8");

function find(pattern, name) {
  const match = pattern.exec(src);
  if (!match) throw new Error(`build-brand-assets: cannot find ${name} in mark.ts`);
  return match;
}

const vessel = find(/MARK_VESSEL_PATH = '([^']+)'/, "MARK_VESSEL_PATH")[1];
const star = find(/MARK_STAR_PATH =\s*'([^']+)'/, "MARK_STAR_PATH")[1];
const vesselWidth = Number(find(/MARK_VESSEL_STROKE = (\d+)/, "MARK_VESSEL_STROKE")[1]);
const starMatch = find(/MARK_STAR = \{ x: ([\d.]+), y: ([\d.]+), rotate: (-?\d+), stroke: (\d+) \}/, "MARK_STAR");
const starSeat = starMatch.slice(1).map(Number);

const PAPER = "#F3F1E9";
const INK = "#121212";
const CRIMSON = "#C82924";

const markSvg = ({ ink = INK, gold = CRIMSON, canvas = 1024, box = 1, bg = null, stroke = vesselWidth }) => {
  const vb = 64 / box;
  const off = Number(((vb - 64) / 2).toFixed(4));
  const background = bg ? `<rect x="${-off}" y="${-off}" width="${vb}" height="${vb}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="${-off} ${-off} ${vb} ${vb}">${background}<path d="${vessel}" fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/><path d="${star}" transform="translate(${starSeat[0]} ${starSeat[1]}) rotate(${starSeat[2]})" fill="${gold}" stroke="${gold}" stroke-width="${starSeat[3]}" stroke-linejoin="round"/></svg>`;
};

const require = createRequire(join(MOBILE, "package.json"));
const sharp = require("sharp");
const assets = [
  ["icon.png", markSvg({ ink: PAPER, bg: INK, box: 0.75 })],
  ["adaptive-background.png", markSvg({ ink: INK, gold: INK, bg: INK, box: 0.01 })],
  ["adaptive-foreground.png", markSvg({ ink: PAPER, gold: CRIMSON, box: 0.55 })],
  ["adaptive-monochrome.png", markSvg({ ink: "#FFFFFF", gold: "#FFFFFF", box: 0.55 })],
  ["splash-icon.png", markSvg({ box: 0.8 })],
  ["favicon.png", markSvg({ ink: PAPER, gold: CRIMSON, bg: INK, canvas: 48, box: 0.84, stroke: 11 })],
  ["notification-icon.png", markSvg({ ink: "#FFFFFF", gold: "#FFFFFF", canvas: 96, box: 0.8, stroke: 11 })],
];

for (const [name, svg] of assets) {
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(join(OUT, name), png);
  console.log(`build-brand-assets: written ${name}`);
}
