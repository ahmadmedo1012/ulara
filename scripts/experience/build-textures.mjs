#!/usr/bin/env node
/**
 * scripts/experience/build-textures.mjs — the three ink plates, drawn in code.
 *
 * The plan budgets ≤ 45 KB per plate and forbids a CDN atlas. This script writes
 * single-channel 8-bit grayscale PNGs with Node's zlib only (no sharp, no
 * canvas, no network), deterministically: the same seed always produces the
 * same bytes, so the committed plates are reproducible and a test can assert
 * their dimensions, signature and budget.
 *
 *   npm run experience:textures
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const OUT = join(ROOT, 'frontend', 'public', 'experience', 'textures');

/* ── PNG (grayscale, 8-bit, filter 0) ──────────────────────────────── */
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function grayscalePng(width, height, pixels) {
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width + 1)] = 0;
    pixels.copy(raw, y * (width + 1) + 1, y * width, (y + 1) * width);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ── drawing helpers (255 = paper, 0 = ink) ────────────────────────── */
function canvas(width, height, value = 255) {
  const px = Buffer.alloc(width * height, value);
  return {
    width,
    height,
    px,
    set(x, y, v) {
      const xi = Math.round(x);
      const yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= width || yi >= height) return;
      px[yi * width + xi] = v;
    },
    line(x0, y0, x1, y1, v = 0, w = 1) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        for (let dx = -w; dx <= w; dx += 1) for (let dy = -w; dy <= w; dy += 1) {
          if (dx * dx + dy * dy <= w * w) this.set(x + dx, y + dy, v);
        }
      }
    },
    ellipse(cx, cy, rx, ry, v = 0, w = 1) {
      const steps = Math.max(24, Math.ceil((rx + ry) * 2));
      let prev = null;
      for (let i = 0; i <= steps; i += 1) {
        const a = (i / steps) * Math.PI * 2;
        const p = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
        if (prev) this.line(prev[0], prev[1], p[0], p[1], v, w);
        prev = p;
      }
    },
    hatch(x0, y0, x1, y1, spacing = 6, angle = 1, v = 0) {
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          const d = angle % 2 === 0 ? (x + y) % spacing : (x - y + 10000) % spacing;
          if (d === 0) this.set(x, y, v);
        }
      }
    },
  };
}

/* ── 1. the cross-hatch plate (seamless, 4 directions) ─────────────── */
function hatchPlate() {
  const c = canvas(512, 512, 255);
  for (let y = 0; y < 512; y += 1) {
    for (let x = 0; x < 512; x += 1) {
      const band = Math.floor(y / 128);
      const spacing = [6, 9, 12, 16][band];
      const d1 = (x + y) % spacing;
      const d2 = (x - y + 5120) % spacing;
      const d3 = (2 * x + y) % (spacing * 2);
      const d4 = (x + 2 * y + 5120) % (spacing * 2);
      const ink = d1 === 0 || d2 === 0 || (band >= 2 && d3 === 0) || (band === 3 && d4 === 0);
      c.px[y * 512 + x] = ink ? 18 : 255;
    }
  }
  return c;
}

/* ── 2. the paper grain (tileable value noise) ─────────────────────── */
function noisePlate() {
  const c = canvas(256, 256, 255);
  const hash = (x, y) => {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      const n = hash(x % 256, y % 256) * 0.6 + hash((x + 128) % 256, (y + 64) % 256) * 0.4;
      c.px[y * 256 + x] = 205 + Math.floor(n * 45);
    }
  }
  return c;
}

/* ── 3. the four-quadrant face/hand atlas ──────────────────────────── */
function atlasPlate() {
  const c = canvas(1024, 512, 255);
  const q = (index) => ({ ox: (index % 2) * 512, oy: Math.floor(index / 2) * 256 });

  // Q0 — the weary student: slanted brows, half-closed eyes, a down mouth
  {
    const { ox, oy } = q(0);
    c.ellipse(ox + 256, oy + 128, 96, 118, 0, 1);
    c.line(ox + 178, oy + 96, ox + 232, oy + 82, 0, 1);
    c.line(ox + 280, oy + 82, ox + 334, oy + 96, 0, 1);
    c.line(ox + 180, oy + 120, ox + 232, oy + 126, 0, 1);
    c.line(ox + 280, oy + 126, ox + 332, oy + 120, 0, 1);
    c.ellipse(ox + 206, oy + 132, 18, 8, 0, 1);
    c.ellipse(ox + 306, oy + 132, 18, 8, 0, 1);
    c.line(ox + 256, oy + 140, ox + 248, oy + 176, 0, 1);
    c.line(ox + 226, oy + 198, ox + 256, oy + 192, 0, 1);
    c.line(ox + 256, oy + 192, ox + 286, oy + 198, 0, 1);
    c.hatch(ox + 150, oy + 150, ox + 200, oy + 214, 7, 1, 0);
  }
  // Q1 — the focused student: straight brows, open eyes
  {
    const { ox, oy } = q(1);
    c.ellipse(ox + 256, oy + 128, 96, 118, 0, 1);
    c.line(ox + 178, oy + 88, ox + 232, oy + 88, 0, 1);
    c.line(ox + 280, oy + 88, ox + 334, oy + 88, 0, 1);
    c.ellipse(ox + 206, oy + 128, 18, 18, 0, 1);
    c.ellipse(ox + 306, oy + 128, 18, 18, 0, 1);
    c.ellipse(ox + 206, oy + 128, 6, 6, 0, 0);
    c.ellipse(ox + 306, oy + 128, 6, 6, 0, 0);
    c.line(ox + 256, oy + 140, ox + 252, oy + 178, 0, 1);
    c.line(ox + 226, oy + 200, ox + 286, oy + 200, 0, 1);
    c.hatch(ox + 310, oy + 150, ox + 360, oy + 214, 8, 0, 0);
  }
  // Q2 — the professor: glasses, a beard
  {
    const { ox, oy } = q(2);
    c.ellipse(ox + 256, oy + 124, 92, 116, 0, 1);
    c.ellipse(ox + 210, oy + 120, 28, 24, 0, 1);
    c.ellipse(ox + 302, oy + 120, 28, 24, 0, 1);
    c.line(ox + 238, oy + 120, ox + 274, oy + 120, 0, 1);
    c.line(ox + 256, oy + 144, ox + 250, oy + 176, 0, 1);
    c.hatch(ox + 186, oy + 176, ox + 326, oy + 222, 6, 1, 0);
    c.hatch(ox + 186, oy + 176, ox + 326, oy + 222, 9, 0, 0);
  }
  // Q3 — the hand with the pen and the ruler
  {
    const { ox, oy } = q(3);
    c.line(ox + 120, oy + 200, ox + 300, oy + 60, 0, 2); // the pen
    c.line(ox + 300, oy + 60, ox + 320, oy + 44, 0, 1);
    c.ellipse(ox + 190, oy + 168, 54, 38, 0, 1); // the palm
    c.line(ox + 150, oy + 150, ox + 120, oy + 120, 0, 1);
    c.line(ox + 172, oy + 140, ox + 156, oy + 104, 0, 1);
    c.line(ox + 200, oy + 136, ox + 194, oy + 96, 0, 1);
    c.line(ox + 230, oy + 142, ox + 238, oy + 104, 0, 1);
    c.line(ox + 340, oy + 200, ox + 460, oy + 200, 0, 1); // the ruler
    for (let i = 0; i < 10; i += 1) c.line(ox + 340 + i * 12, oy + 200, ox + 340 + i * 12, oy + 188, 0, 0);
  }
  return c;
}

mkdirSync(OUT, { recursive: true });
const plates = [
  ['tex_lines_hatch.png', hatchPlate()],
  ['tex_blue_noise.png', noisePlate()],
  ['tex_atlas_faces.png', atlasPlate()],
];
for (const [name, plate] of plates) {
  const png = grayscalePng(plate.width, plate.height, plate.px);
  writeFileSync(join(OUT, name), png);
  const kb = (png.length / 1024).toFixed(1);
  console.log(`${png.length <= 45 * 1024 ? '✓' : '✖'} ${name} — ${plate.width}×${plate.height} · ${kb} KB`);
  if (png.length > 45 * 1024) process.exitCode = 1;
}
