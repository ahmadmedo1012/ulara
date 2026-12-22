#!/usr/bin/env python3
"""Branch-only P9 lecture chrome characterization on hosted disposable Android."""
import http.server
import json
import os
from pathlib import Path
import re
import subprocess
import threading
import time
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[3]
OUT = Path.home() / '.maestro/tests/p9-lecture-native'
OUT.mkdir(parents=True, exist_ok=True)
DB = 'postgresql://ulara@localhost:5433/ulara'
APP = 'ly.ulara.app'
TOGGLE = 'إظهار أو إخفاء أدوات التحكم'
PLAY = 'تشغيل'
PAUSE = 'إيقاف مؤقت'
CONTROLS = {'رجوع عشر ثوانٍ', 'تقدّم عشر ثوانٍ', 'ملء الشاشة', 'شريط تقدّم المحاضرة'}
SOURCE_MEDIA = ROOT / 'frontend/public/lectures/se301-02-requirements.mp4'
MEDIA = OUT / 'lecture-fixture.mp4'
LOG = []


def adb(*args, timeout=12):
    return subprocess.check_output(['adb', *args], timeout=timeout)


class MediaHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.media(True)

    def do_HEAD(self):
        self.media(False)

    def media(self, body):
        if self.path != '/lecture.mp4':
            self.send_error(404)
            return
        size = MEDIA.stat().st_size
        start, end = 0, size - 1
        rng = self.headers.get('Range')
        if rng:
            m = re.fullmatch(r'bytes=(\d+)-(\d*)', rng)
            if m is None:
                self.send_error(416)
                return
            start = int(m.group(1))
            if m.group(2):
                end = min(end, int(m.group(2)))
            if start > end:
                self.send_error(416)
                return
        self.send_response(206 if rng else 200)
        self.send_header('Content-Type', 'video/mp4')
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Length', str(end - start + 1))
        if rng:
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.end_headers()
        if body:
            with MEDIA.open('rb') as media:
                media.seek(start)
                try:
                    self.wfile.write(media.read(end - start + 1))
                except (ConnectionResetError, BrokenPipeError):
                    pass


def seed_media():
    # SAFETY: this subprocess starts only after CI, exact engine, explicit
    # workflow fixture DSN and emulator assertions. No generic URL is read.
    query = '''
      SELECT l."offeringId" FROM "Lecture" l
      INNER JOIN "Enrollment" e ON e."offeringId" = l."offeringId"
      INNER JOIN "User" u ON e."studentId" = u.id
      WHERE l."videoUrl" = '/lectures/se301-02-requirements.mp4'
      AND u.email = 'student@test.ly' AND e.status = 'active'
    '''
    result = subprocess.check_output(['node', '-e', '''
      const { Client } = require('./tools/node_modules/pg');
      (async () => {
        const c = new Client({connectionString:process.argv[1]});
        await c.connect();
        try {
          const r = await c.query(process.argv[2]);
          if (r.rowCount !== 1) throw Error(`Expected one enrolled fixture: ${r.rowCount}`);
          const id = 'p9-native-chrome-fixture';
          const u = await c.query(`INSERT INTO "Lecture"
            (id, "offeringId", title, ordinal, "durationSec", "videoUrl")
            VALUES ($1, $2, $3, $4, $5, $6)`,
            [id, r.rows[0].offeringId, 'اختبار تشغيل المحاضرة', 99, 45, 'http://10.0.2.2:4187/lecture.mp4']);
          if (u.rowCount !== 1) throw Error('Fresh fixture was not created');
          process.stdout.write(id);
        } finally { await c.end() }
      })().catch(e => { console.error(e.message); process.exitCode = 1 })
      ''', DB, query], cwd=ROOT, text=True, timeout=10).strip()
    assert re.fullmatch(r'[A-Za-z0-9_-]+', result), 'Unexpected lecture identifier'
    return result


def dump():
    raw = adb('exec-out', 'uiautomator', 'dump', '/dev/tty')
    match = re.search(rb'<hierarchy\b.*?</hierarchy>', raw, re.S)
    if match is None:
        raise RuntimeError('Android returned no accessibility hierarchy')
    return match.group(), list(ET.fromstring(match.group()).iter('node'))


def node_for(nodes, label):
    return next((n for n in nodes if label in (n.get('text'), n.get('content-desc'))), None)


def all_named(nodes, labels):
    return all(node_for(nodes, name) is not None for name in labels)


def any_named(nodes, labels):
    return any(node_for(nodes, name) is not None for name in labels)


def clock_seconds(nodes):
    n = node_for(nodes, 'الوقت الحالي')
    if n is None:
        return None
    timecode = n.get('text', '').translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))
    if not re.fullmatch(r'\d{2}:\d{2}', timecode):
        return None
    mm, ss = map(int, timecode.split(':'))
    return 60 * mm + ss


def screenshot(name):
    (OUT / f'{name}.png').write_bytes(adb('exec-out', 'screencap', '-p'))


def wait_for(name, predicate, seconds):
    end = time.monotonic() + seconds
    while True:
        raw, nodes = dump()
        (OUT / f'{name}.xml').write_bytes(raw)
        if predicate(nodes):
            screenshot(name)
            LOG.append({'state': name, 't_monotonic': time.monotonic()})
            (OUT / 'observations.json').write_text(json.dumps(LOG, indent=2) + '\n')
            return nodes
        if time.monotonic() >= end:
            screenshot(f'{name}-unexpected')
            raise AssertionError(f'Did not observe {name} within {seconds}s')


def tap(nodes, label):
    node = node_for(nodes, label)
    assert node is not None and node.get('clickable') == 'true', f'No clickable Android node for {label}'
    vals = list(map(int, re.findall(r'\d+', node.get('bounds', ''))))
    assert len(vals) == 4 and vals[0] < vals[2] and vals[1] < vals[3], f'No actionable bounds for {label}'
    adb('shell', 'input', 'tap', str((vals[0] + vals[2]) // 2), str((vals[1] + vals[3]) // 2))


def sample_paint(nodes):
    from collections import Counter
    from PIL import Image

    image = Image.open(OUT / '01-paused-chrome-visible.png').convert('RGB')

    def luminance(rgb):
        def to_linear(c):
            c /= 255
            return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        return sum(w * to_linear(v) for w, v in zip((0.2126, 0.7152, 0.0722), rgb))

    def counts(label):
        node = node_for(nodes, label)
        assert node is not None, f'Missing native node: {label}'
        x1, y1, x2, y2 = map(int, re.findall(r'\d+', node.get('bounds', '')))
        assert x2 - x1 > 35 and y2 - y1 > 35
        return Counter(image.crop((x1, y1, x2, y2)).getdata())

    result = {}
    for label in ('ملء الشاشة', 'رجوع عشر ثوانٍ', 'تقدّم عشر ثوانٍ'):
        pixels = counts(label)
        glyph = (255, 255, 255)
        assert pixels[glyph] >= 40, f'No solid paper glyph pixels for {label}'
        scrim = pixels.most_common(1)[0][0]
        assert pixels[scrim] >= 100
        a, b = sorted((luminance(glyph), luminance(scrim)))
        ratio = (b + .05) / (a + .05)
        result[label] = {'glyph': glyph, 'scrim': scrim, 'ratio': ratio, 'solid_glyph_pixels': pixels[glyph]}
    primary = counts(PLAY)
    result['primary play'] = {'lime_pixels': primary[(171, 255, 2)], 'petrol_glyph_pixels': primary[(5, 36, 36)]}
    (OUT / 'pixel-contrast.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    assert all(result[label]['ratio'] >= 4.5 for label in ('ملء الشاشة', 'رجوع عشر ثوانٍ', 'تقدّم عشر ثوانٍ'))
    assert primary[(171, 255, 2)] >= 500 and primary[(5, 36, 36)] >= 40


def main():
    assert os.environ.get('CI') == 'true' and os.environ.get('GITHUB_ACTIONS') == 'true'
    assert os.environ.get('DATABASE_URL') == DB
    assert adb('get-serialno').decode().strip().startswith('emulator-')
    assert adb('shell', 'getprop', 'ro.kernel.qemu').decode().strip() == '1'
    assert adb('shell', 'getprop', 'ro.build.version.sdk').decode().strip() == '34'
    meta = {
        'sha': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
        'target': {k: adb('shell', 'getprop', k).decode().strip() for k in (
            'ro.build.version.sdk', 'ro.build.version.release', 'ro.product.model',
            'ro.product.cpu.abi', 'ro.build.fingerprint')},
        'size': adb('shell', 'wm', 'size').decode().strip(),
        'density': adb('shell', 'wm', 'density').decode().strip(),
        'accessibility_services': adb('shell', 'settings', 'get', 'secure',
                                      'enabled_accessibility_services').decode().strip(),
    }
    (OUT / 'target.json').write_text(json.dumps(meta, indent=2) + '\n')
    assert SOURCE_MEDIA.is_file() and SOURCE_MEDIA.stat().st_size > 0
    # Seed media is H.264 4:4:4. A compatibility-limited Android decoder
    # should not confound this controls probe. Use a bounded yuv420p clip
    # served only on the runner, and do not claim stock-asset playback.
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(SOURCE_MEDIA),
                    '-t', '45', '-vf', 'scale=640:-2', '-an', '-c:v', 'libx264',
                    '-profile:v', 'baseline', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                    str(MEDIA)], check=True, timeout=40)
    lecture = seed_media()
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 4187), MediaHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d',
            f'ulara://student/lectures/{lecture}', APP)
        before = wait_for('01-paused-chrome-visible', lambda ns: all_named(ns, CONTROLS | {PLAY})
                          and clock_seconds(ns) == 0, 40)
        sample_paint(before)
        print('P9 Android emulator: verified paper secondary glyphs against scrim and unchanged Lime primary')
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
