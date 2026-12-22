#!/usr/bin/env python3
"""Branch-only P9 lecture chrome characterization on hosted disposable Android."""
import base64
import binascii
import http.server
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import threading
import tempfile
import time
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[3]
OUT = Path.home() / '.maestro/tests/p9-lecture-native'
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


SNAPSHOT_APP = 'ly.ulara.ciprobe'
SNAPSHOT_COMPONENT = f'{SNAPSHOT_APP}/.Snapshot'


class CaptureError(RuntimeError):
    pass


def decode_native_snapshot(raw):
    codes = re.findall(rb'^INSTRUMENTATION_CODE: (-?\d+)\s*$', raw, re.M)
    frames = re.findall(rb'^INSTRUMENTATION_RESULT: probe_tree_b64=([A-Za-z0-9+/=]+)\r?$', raw, re.M)
    counts = re.findall(rb'^INSTRUMENTATION_RESULT: probe_nodes=(\d+)\r?$', raw, re.M)
    if codes != [b'-1'] or len(frames) != 1 or len(counts) != 1:
        raise CaptureError('No successful Android native snapshot')
    try:
        xml = base64.b64decode(frames[0], validate=True)
        tree = ET.fromstring(xml)
    except (ValueError, binascii.Error, ET.ParseError) as exc:
        raise CaptureError('Malformed Android native snapshot') from exc
    if tree.tag != 'hierarchy' or len(tree) != 1 or tree[0].get('package') != APP:
        raise CaptureError('No native lecture app root')
    nodes = list(tree.iter('node'))
    required = {'package', 'class', 'text', 'content-desc', 'clickable', 'visible-to-user', 'bounds'}
    if not nodes or len(nodes) != int(counts[0]) or len(nodes) != sum(1 for _ in tree.iter()) - 1:
        raise CaptureError('Incomplete Android native snapshot')
    if any(not required <= node.attrib.keys() or node.get('package') != APP
           or node.get('clickable') not in ('true', 'false') or node.get('visible-to-user') != 'true'
           or not re.fullmatch(r'\[-?\d+,-?\d+\]\[-?\d+,-?\d+\]', node.get('bounds', ''))
           for node in nodes):
        raise CaptureError('Incomplete or wrong-package Android native node')
    return xml, nodes


def dump(remaining, current_log):
    # Reserve cleanup time INSIDE the state budget. No subsequent sampler may
    # overlap a device request whose host client timed out.
    capture_timeout = min(2.5, remaining - 0.6)
    if capture_timeout <= 0.05:
        raise CaptureError('Not enough state deadline left to start a capture')
    try:
        raw = subprocess.check_output(['adb', 'shell', 'am', 'instrument', '-w', '-r', SNAPSHOT_COMPONENT],
                                      timeout=capture_timeout, stderr=subprocess.STDOUT)
        received = time.monotonic()
    except subprocess.TimeoutExpired as exc:
        current_log.write_bytes(exc.output or b'')
        try:
            adb('shell', 'am', 'force-stop', SNAPSHOT_APP, timeout=0.5)
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError) as stop_error:
            current_log.with_suffix('.cleanup-error.log').write_text(str(stop_error))
            raise RuntimeError('Timed-out native capture could not be stopped; no further sampling') from stop_error
        raise CaptureError('Android instrumentation exceeded its deadline') from exc
    except subprocess.CalledProcessError as exc:
        current_log.write_bytes(exc.output or b'')
        raise CaptureError('Android instrumentation failed') from exc
    try:
        xml, nodes = decode_native_snapshot(raw)
        return xml, nodes, received
    except CaptureError:
        current_log.write_bytes(raw[:4096])
        raise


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


def flush_observations():
    (OUT / 'observations.json').write_text(json.dumps(LOG, indent=2) + '\n')


def screenshot(name):
    started = time.monotonic()
    raw = adb('exec-out', 'screencap', '-p', timeout=0.9)
    ended = time.monotonic()
    # Record only device capture time; decoding is a separate integrity check.
    from PIL import Image
    try:
        with Image.open(io.BytesIO(raw), formats=['PNG']) as image:
            image.verify()
        with Image.open(io.BytesIO(raw), formats=['PNG']) as image:
            image.load()
    except (OSError, SyntaxError, ValueError) as exc:
        raise CaptureError('Android screenshot is not a complete PNG') from exc
    (OUT / f'{name}.png').write_bytes(raw)
    return started, ended


def wait_for(name, predicate, seconds):
    end = time.monotonic() + seconds
    errors = []
    attempts = 0
    while end - time.monotonic() > 0.65:
        attempts += 1
        try:
            raw, nodes, received = dump(end - time.monotonic(), OUT / f'{name}-capture-{attempts}.log')
        except CaptureError as exc:
            errors.append(str(exc))
            time.sleep(min(0.15, max(0, end - time.monotonic())))
            continue
        (OUT / f'{name}.xml').write_bytes(raw)
        if received <= end and predicate(nodes):
            event = {'state': name, 'tree_at_monotonic': received,
                     'attempts': attempts, 'capture_errors': len(errors)}
            LOG.append(event)
            flush_observations()
            try:
                event['pixel_started_at_monotonic'], event['pixel_ended_at_monotonic'] = screenshot(name)
            except Exception as exc:
                event['pixel_error'] = str(exc)
                flush_observations()
                raise
            flush_observations()
            return nodes, received
        time.sleep(min(0.12, max(0, end - time.monotonic())))
    LOG.append({'state': name, 'attempts': attempts, 'capture_errors': errors, 'passed': False})
    flush_observations()
    try:
        screenshot(f'{name}-unexpected')
    except Exception as exc:
        (OUT / f'{name}-screenshot-error.log').write_text(str(exc))
    raise AssertionError(f'Did not observe {name} within {seconds}s ({len(errors)} capture errors)')


def actionable_bounds(node, label, viewport):
    assert node is not None and node.get('clickable') == 'true', f'No clickable Android node for {label}'
    vals = tuple(map(int, re.findall(r'-?\d+', node.get('bounds', ''))))
    assert len(vals) == 4 and 0 <= vals[0] < vals[2] <= viewport[0] and 0 <= vals[1] < vals[3] <= viewport[1], (label, vals, viewport)
    return vals


def tap(nodes, label, viewport, by=None):
    x1, y1, x2, y2 = actionable_bounds(node_for(nodes, label), label, viewport)
    started = time.monotonic()
    available = 1.0 if by is None else min(1.0, by - started)
    assert available > 0, f'Native {label} bounds are stale; no tap issued'
    adb('shell', 'input', 'tap', str((x1+x2)//2), str((y1+y2)//2), timeout=available)
    return started


def paused_parity(nodes, viewport):
    raw = adb('exec-out', 'uiautomator', 'dump', '/dev/tty')
    (OUT / '01-paused-stock-command.log').write_bytes(raw)
    match = re.search(rb'<hierarchy\b.*?</hierarchy>', raw, re.S)
    assert match, 'No stock native hierarchy for settled paused parity'
    (OUT / '01-paused-stock.xml').write_bytes(match.group())
    stock = [n for n in ET.fromstring(match.group()).iter('node') if n.get('package') == APP]
    evidence = {}
    for label in (PLAY, TOGGLE):
        old, new = node_for(stock, label), node_for(nodes, label)
        a, b = actionable_bounds(old, label, viewport), actionable_bounds(new, label, viewport)
        assert all(old.get(k) == new.get(k) for k in ('text', 'content-desc', 'clickable')), label
        assert all(abs(x-y) <= 2 for x, y in zip(a, b)), (label, a, b)
        evidence[label] = {'stock': a, 'snapshot': b}
    assert clock_seconds(stock) == clock_seconds(nodes) == 0
    (OUT / '01-paused-coordinate-parity.json').write_text(json.dumps(evidence, ensure_ascii=False, indent=2)+'\n')


def helper_present():
    packages = adb('shell', 'pm', 'list', 'packages', SNAPSHOT_APP, timeout=6).decode()
    return f'package:{SNAPSHOT_APP}' in packages.splitlines()


def run_with_helper(snapshot, viewport):
    # The exact package was absent on the pinned disposable emulator before the install.
    assert not helper_present(), 'Refusing to replace a pre-existing capture package'
    installed = False
    try:
        result = adb('install', '--no-streaming', str(snapshot), timeout=35).decode().strip()
        assert result.splitlines()[-1:] == ['Success'], result
        installed = True
        characterize_lecture(viewport)
    finally:
        primary = sys.exc_info()[0]
        failure = None
        record = {'install_confirmed': installed, 'absence_verified': False}
        try:
            was_present = False
            for _ in range(1 if installed else 2):
                if not installed:
                    time.sleep(1)
                if helper_present():
                    was_present = True
                    removed = adb('uninstall', SNAPSHOT_APP, timeout=15).decode().strip()
                    assert removed == 'Success', removed
            record['present_after_install_attempt'] = was_present
            assert not helper_present(), 'Snapshot helper is still installed after cleanup'
            record['absence_verified'] = True
        except Exception as cleanup:
            failure = cleanup
            record['cleanup_error'] = str(cleanup)
        try:
            (OUT / 'snapshot-cleanup.json').write_text(json.dumps(record)+'\n')
        except OSError as evidence_error:
            if failure is None:
                failure = evidence_error
            print(f'Could not write snapshot cleanup evidence: {evidence_error}; {record!r}', file=sys.stderr)
        if failure is not None:
            if primary is None:
                raise failure
            print(f'Separate snapshot cleanup failure: {failure}', file=sys.stderr)


def main():
    assert os.environ.get('CI') == 'true' and os.environ.get('GITHUB_ACTIONS') == 'true'
    assert os.environ.get('DATABASE_URL') == DB
    serial = adb('get-serialno').decode().strip()
    assert re.fullmatch(r'emulator-\d+', serial), serial
    os.environ['ANDROID_SERIAL'] = serial
    assert adb('shell', 'getprop', 'ro.kernel.qemu').decode().strip() == '1'
    assert adb('shell', 'getprop', 'ro.build.version.sdk').decode().strip() == '34'
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {
        'hierarchy_backend': 'Android UiAutomation active-window snapshot (visible nodes, no idle wait)',
        'sha': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
        'target': {k: adb('shell', 'getprop', k).decode().strip() for k in (
            'ro.build.version.sdk', 'ro.build.version.release', 'ro.product.model',
            'ro.product.cpu.abi', 'ro.build.fingerprint')},
        'serial': serial,
        'size': adb('shell', 'wm', 'size').decode().strip(),
        'density': adb('shell', 'wm', 'density').decode().strip(),
        'accessibility_services': adb('shell', 'settings', 'get', 'secure',
                                      'enabled_accessibility_services').decode().strip(),
    }
    (OUT / 'target.json').write_text(json.dumps(meta, indent=2) + '\n')
    with tempfile.TemporaryDirectory(prefix='ulara-ci-snapshot-') as work:
        snapshot = Path(work) / 'snapshot.apk'
        subprocess.run(['bash', str(Path(__file__).with_name('p9-lecture-snapshot') / 'build-snapshot.sh'),
                        str(snapshot)], check=True, timeout=100)
        sizes = re.findall(r'(\d+)x(\d+)', meta['size'])
        assert sizes, meta['size']
        run_with_helper(snapshot, tuple(map(int, sizes[-1])))


def characterize_lecture(viewport):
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
        before, _ = wait_for('01-paused-chrome-visible', lambda ns: all_named(ns, CONTROLS | {PLAY})
                          and clock_seconds(ns) == 0, 40)
        paused_parity(before, viewport)
        started = tap(before, PLAY, viewport)
        hidden, _ = wait_for('02-playing-chrome-hidden', lambda ns: all_named(ns, {TOGGLE})
                          and not any_named(ns, CONTROLS | {PLAY, PAUSE}), 18)
        reveal_started = tap(hidden, TOGGLE, viewport)
        revealed, reveal_tree_at = wait_for('03-playing-chrome-revealed', lambda ns: all_named(ns, CONTROLS | {PAUSE})
                            and clock_seconds(ns) is not None, 4)
        elapsed = reveal_tree_at - started
        position = clock_seconds(revealed)
        # A single tap should restore chrome without a +/-10s seek or pause.
        # Allow first decode, hierarchy and display rounding overhead.
        LOG.append({'state': 'reveal-playhead', 'position_s': position, 'elapsed_s': elapsed})
        (OUT / 'observations.json').write_text(json.dumps(LOG, indent=2) + '\n')
        assert 2 <= position <= elapsed + 2, (position, elapsed)
        tap(revealed, PAUSE, viewport, by=reveal_started + 3.2)
        wait_for('04-paused-after-reveal', lambda ns: all_named(ns, CONTROLS | {PLAY}), 8)
        print('P9 Android native UI tree: hidden controls absent, reveal available, playing controls restored, pause works')
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
