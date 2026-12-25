#!/usr/bin/env python3
"""Android player structural accessibility and runtime evidence, not TalkBack."""
import io
import json
import os
from pathlib import Path
import re
import runpy
import struct
import subprocess
import time
import xml.etree.ElementTree as ET
import zlib
from PIL import Image, ImageFile, __version__ as PILLOW_VERSION

APP = 'ly.ulara.app'
APK = Path('apps/mobile/android/app/build/outputs/apk/release/app-release.apk')
OUT = Path('lecture-acceptance-evidence')
PLAYER_SOURCE = Path('apps/mobile/app/student/lectures/[lectureId].tsx')
PLAY, PAUSE, SEEK, SPEED = 'تشغيل', 'إيقاف مؤقت', 'شريط تقدّم المحاضرة', 'سرعة التشغيل'
CLOCK = 'الوقت الحالي'
SKIP_BACK, SKIP_FORWARD = 'رجوع عشر ثوانٍ', 'تقدّم عشر ثوانٍ'
REMAINING, CAPTIONS, FULLSCREEN = 'الوقت المتبقي', 'النص المصاحب', 'ملء الشاشة'
CHROME = (PLAY, PAUSE, SEEK, SPEED, CLOCK, REMAINING, SKIP_BACK, SKIP_FORWARD, CAPTIONS, FULLSCREEN)
PHASE = 'runner preflight'
OPERATION = 'initial validation'
DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789')


class ProofError(RuntimeError):
    pass


def require(ok, message):
    if not ok:
        raise ProofError(message)


def failed(error, phase=None):
    detail = str(error) if isinstance(error, ProofError) else type(error).__name__
    msg = {'phase': phase or PHASE, 'operation': OPERATION, 'reason': detail}
    print(json.dumps(msg), flush=True)
    if OUT.is_dir() and os.environ.get('GITHUB_ACTIONS') == 'true':
        with (OUT / 'failed-phases.jsonl').open('a') as stream:
            stream.write(json.dumps(msg) + '\n')


def command(*args, timeout=25):
    global OPERATION
    OPERATION = Path(args[0]).name
    if OPERATION == 'adb' and args[1:2] == ('-s',):
        OPERATION += ' ' + (args[4] if args[3] in {'shell', 'exec-out'} else args[3])
    try:
        result = subprocess.run(args, timeout=timeout, check=False, capture_output=True)
    except subprocess.TimeoutExpired as error:
        raise ProofError('bounded command timed out') from error
    require(result.returncode == 0, f'command exited {result.returncode}')
    return result.stdout


def labels(nodes, label, prefix=False):
    return [node for node in nodes if any(value.startswith(label) if prefix else value == label
            for value in (node.get('text', ''), node.get('content-desc', '')))]


def reveal_selector(source):
    # The exact product checkout owns the accessible name; avoid pinning it in
    # the harness. Prefer a resource ID if this specific reveal Pressable has one.
    region = re.search(r'\{\s*/\* Tap layer[^*]*\*/\s*\}\s*<Pressable\b(.*?)\s*/>', source, re.S)
    require(region is not None, 'cannot identify the separate reveal Pressable in reviewed product source')
    props = region[1]
    require('accessibilityRole="button"' in props, 'reviewed reveal control is not a button')
    ids = re.findall(r'\btestID="([^"\n]+)"', props)
    if len(ids) == 1:
        return ('id', ids[0])
    names = re.findall(r'\baccessibilityLabel="([^"\n]+)"', props)
    require(len(names) == 1, 'reviewed reveal control lacks a unique stable ID or literal accessible name')
    return ('label', names[0])


def hierarchy(raw, title, phase, selector):
    root = ET.fromstring(raw)
    require(root.tag == 'hierarchy', 'expected an Android hierarchy XML root')
    nodes = [node for node in root.iter('node') if node.get('package') == APP]
    require(labels(nodes, title), 'the exact seeded lecture title is not in the foreground hierarchy')
    require(not labels(nodes, 'تعذّر تحميل الفيديو', True), 'the player is showing a media error')
    kind, value = selector
    toggle = (labels(nodes, value) if kind == 'label' else
              [node for node in nodes if node.get('resource-id', '').split('/')[-1] == value])
    require(len(toggle) == 1 and toggle[0].get('clickable') == 'true' and toggle[0].get('enabled') == 'true',
            'no unique actionable reveal control in the native hierarchy')
    controls = (labels(nodes, PLAY), labels(nodes, PAUSE), labels(nodes, SEEK), labels(nodes, SPEED, True))
    extras = {label: labels(nodes, label) for label in CHROME[4:]}
    if phase == 'hidden':
        require(not any(controls) and not any(extras.values()), 'hidden chrome descendants remain in the Android hierarchy')
    else:
        play, pause, seek, speed = controls
        require((len(play), len(pause), len(seek), len(speed)) == ((1, 0, 1, 1) if phase == 'ready' else (0, 1, 1, 1)),
                f'{phase} player controls or expected play state missing from native hierarchy')
        require(all(len(extras[label]) == 1 for label in (CLOCK, REMAINING, SKIP_BACK, SKIP_FORWARD, FULLSCREEN)),
                f'{phase} did not establish the clock, skip and fullscreen controls as positive evidence')
    return nodes, toggle[0], controls


def clock(nodes):
    times = labels(nodes, CLOCK)
    require(len(times) == 1, 'player clock missing or ambiguous')
    value = re.sub(r'[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]', '', times[0].get('text', '')).translate(DIGITS)
    match = re.fullmatch(r'(\d{1,3}):(\d{2})', value.strip())
    require(match is not None and int(match[2]) < 60, 'native hierarchy did not expose a usable player clock')
    return int(match[1]) * 60 + int(match[2])


def check_adb_png_rows(data):
    # Android screencap should be a single non-interlaced RGB(A) raster. Some
    # decoders pad missing rows even when the compressed stream ends cleanly.
    require(45 <= len(data) <= 80 * 1024 * 1024 and data[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR',
            'invalid ADB PNG header or file size')
    width, height, bits, color, compression, filtering, interlace = struct.unpack_from('>IIBBBBB', data, 16)
    require(320 <= min(width, height) and max(width, height) <= 4096 and
            bits == 8 and color in {2, 6} and compression == filtering == interlace == 0,
            'unexpected ADB raster size or format')
    stride = 1 + width * (4 if color == 6 else 3)
    pixel_rows = stride * height
    stream = zlib.decompressobj()
    offset, remaining = 33, pixel_rows
    img_seen, img_ended = False, False
    while offset + 12 <= len(data):
        size, kind = struct.unpack_from('>I4s', data, offset)
        end = offset + 8 + size
        require(end + 4 <= len(data), 'truncated PNG chunk')
        if kind == b'IDAT':
            require(not img_ended, 'noncontiguous PNG pixel chunks')
            img_seen = True
            try:
                inflated = stream.decompress(memoryview(data)[offset + 8:end], remaining + 1)
            except zlib.error as error:
                raise ProofError('invalid compressed PNG pixels') from error
            require(not stream.unused_data and not stream.unconsumed_tail and len(inflated) <= remaining,
                    'unexpected extra compressed PNG pixels')
            first_filter = (remaining - pixel_rows) % stride
            require(not any(value > 4 for value in inflated[first_filter::stride]), 'invalid PNG row filter')
            remaining -= len(inflated)
        elif kind == b'IEND':
            require(size == 0 and end + 4 == len(data) and img_seen and stream.eof and remaining == 0,
                    'missing or incomplete compressed PNG rows')
            return width, height
        elif img_seen:
            img_ended = True
        offset = end + 4
    raise ProofError('PNG did not reach its complete end')


def png_size(data):
    require(PILLOW_VERSION == '12.3.0' and not ImageFile.LOAD_TRUNCATED_IMAGES, 'unsupported PNG decoder configuration')
    require(data.endswith(b'\x00\x00\x00\x00IEND\xaeB`\x82'), 'missing canonical PNG end marker')
    expected_size = check_adb_png_rows(data)
    try:
        with Image.open(io.BytesIO(data), formats=('PNG',)) as image:
            size = image.size
            require(size == expected_size and not getattr(image, 'is_animated', False),
                    'unexpected PNG dimensions or animated capture')
            image.verify()
        # verify() alone checks integrity metadata but does not decode IDAT.
        with Image.open(io.BytesIO(data), formats=('PNG',)) as image:
            image.load()
            require(image.mode in {'RGB', 'RGBA'} and bool(image.tobytes()), 'invalid decoded ADB pixels')
    except (OSError, ValueError, SyntaxError) as error:
        raise ProofError('PNG integrity or full pixel decode failed') from error
    return size


def bracket(before, picture, after, start, deadline):
    require(start <= before <= picture <= after < deadline, 'same-state PNG and hierarchy bracket missed its deadline')
    return [round(stamp - start, 3) for stamp in (before, picture, after)]


def chrome_fingerprint(nodes):
    return tuple((label, tuple(sorted(node.get('bounds', '') for node in labels(nodes, label, label == SPEED))))
                 for label in CHROME)


def app_crash(device, crash, pid):
    scan = runpy.run_path('scripts/ci/android-native-crash.py')['scan']
    require(device.strip() and re.search(r'\d\d-\d\d\s+\d\d:', device), 'device logcat absent or unreadable')
    app = r'ly\.ulara\.app(?::[\w.\-]+)?'
    native = any(next(scan(log.splitlines()), None) for log in (device, crash))
    java = any(re.search(rf'\b(?:Process: |ANR in ){app}(?:,|\s|$)', line)
               for line in (device + '\n' + crash).splitlines())
    js = pid is not None and any(re.search(rf'\s{pid}\s+\d+\s+[EF]\s+ReactNativeJS\s*:', line)
                                 for line in device.splitlines())
    return {'native': native, 'java_or_anr': java, 'app_js': js}


def main():
    global PHASE, OPERATION
    require(os.environ.get('GITHUB_ACTIONS') == 'true', 'this probe requires a disposable capture runner')
    require(not (OUT / 'verified.json').exists(), 'refusing a stale acceptance receipt')
    require(re.fullmatch('[0-9a-f]{40}', os.environ.get('SOURCE_SHA', '')), 'missing exact product commit')
    require(command('git', 'rev-parse', 'HEAD').decode().strip() == os.environ['SOURCE_SHA'], 'candidate checkout changed')
    source = PLAYER_SOURCE.read_text()
    selector = reveal_selector(source)
    require(re.search(r'const CHROME_HIDE_MS = 3200;', source), 'reviewed player auto-hide interval changed')
    fixture = json.loads((OUT / 'fixture.json').read_text())
    lecture_id, title = fixture['id'], fixture['title']
    require(re.fullmatch('[a-z0-9]+', lecture_id) and title.strip(), 'missing exact synthetic route')
    raw_devices = command('adb', 'devices').decode().splitlines()[1:]
    devices = [line.split() for line in raw_devices if line.strip()]
    require(len(devices) == 1 and len(devices[0]) == 2 and devices[0][1] == 'device' and
            re.fullmatch(r'emulator-\d+', devices[0][0]), 'require exactly one online Android emulator')
    serial = devices[0][0]

    def adb(*args, timeout=25):
        return command('adb', '-s', serial, *args, timeout=timeout)

    def focus():
        text = adb('shell', 'dumpsys', 'activity', 'activities').decode()
        top = [line.strip() for line in text.splitlines() if 'topResumedActivity=' in line]
        require(len(top) == 1 and f' {APP}/' in top[0], 'ULARA is not the top resumed activity')
        return top[0]

    def centre(node):
        dims = re.fullmatch(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds', ''))
        require(dims, 'native element has invalid touch bounds')
        x1, y1, x2, y2 = map(int, dims.groups())
        require(x2 > x1 and y2 > y1, 'native element has empty touch bounds')
        return (x1 + x2) // 2, (y1 + y2) // 2

    def tap(node):
        adb('shell', 'input', 'tap', *map(str, centre(node)))

    def snap(phase, start=None, seconds=15):
        global PHASE
        PHASE = f'{phase} XML/PNG/XML bracket'
        start = time.monotonic() if start is None else start
        deadline = start + seconds

        def bounded(*args):
            remaining = deadline - time.monotonic()
            require(remaining > 0, 'state window elapsed before snapshot completed')
            return adb(*args, timeout=remaining)

        def read_xml(side):
            name = f'/sdcard/lecture-proof-{phase}-{side}.xml'
            bounded('shell', 'rm', '-f', name)
            bounded('shell', 'uiautomator', 'dump', name)
            raw = bounded('exec-out', 'cat', name)
            stamp = time.monotonic()
            (OUT / f'{phase}-{side}.xml').write_bytes(raw)
            return raw, stamp

        xml1, first = read_xml('before')
        png = bounded('exec-out', 'screencap', '-p')
        picture = time.monotonic()
        (OUT / f'{phase}.png').write_bytes(png)
        xml2, last = read_xml('after')
        stamps = bracket(first, picture, last, start, deadline)
        before, after = hierarchy(xml1, title, phase, selector), hierarchy(xml2, title, phase, selector)
        require(chrome_fingerprint(before[0]) == chrome_fingerprint(after[0]) and
                before[1].get('bounds') == after[1].get('bounds'), 'chrome structure or bounds changed around PNG')
        return after, png_size(png), focus(), stamps

    def device_snap(phase, tap_node=None):
        # Same XML/PNG/XML bracket, run on the device so it does not wait for
        # the playing video to go idle. Timings come from the device clock.
        global PHASE
        PHASE = f'{phase} XML/PNG/XML bracket'
        args = ['shell', 'am', 'instrument', '-w', '-e', 'phase', phase]
        if tap_node is not None:
            x, y = centre(tap_node)
            args += ['-e', 'x', str(x), '-e', 'y', str(y)]
        report = adb(*args, 'ly.ulara.proof/.Bracket', timeout=40).decode(errors='replace').split()
        require(report == ['INSTRUMENTATION_RESULT:', 'bracket=ok', 'INSTRUMENTATION_CODE:', '-1'],
                'on-device bracket did not report success')

        def pulled(suffix):
            return adb('exec-out', 'run-as', 'ly.ulara.proof', 'cat', f'files/lecture-proof-{phase}{suffix}')

        times = pulled('-times.txt').decode().split()
        # Kept in evidence even when the checks below fail: milliseconds only.
        (OUT / f'{phase}-times.json').write_text(json.dumps([int(v) for v in times if v.isdigit()]))
        require(len(times) == 3 and all(v.isdigit() for v in times), 'on-device bracket timing missing')
        first, picture, last = (int(v) / 1000 for v in times)
        stamps = bracket(first, picture, last, 0, 3.0 if phase == 'restored' else 15)
        xml1 = pulled('-before.xml')
        png = pulled('.png')
        xml2 = pulled('-after.xml')
        for name, data in ((f'{phase}-before.xml', xml1), (f'{phase}.png', png), (f'{phase}-after.xml', xml2)):
            (OUT / name).write_bytes(data)
        before, after = hierarchy(xml1, title, phase, selector), hierarchy(xml2, title, phase, selector)
        require(chrome_fingerprint(before[0]) == chrome_fingerprint(after[0]) and
                before[1].get('bounds') == after[1].get('bounds'), 'chrome structure or bounds changed around PNG')
        return after, png_size(png), focus(), stamps

    proof = None
    pid = None
    adb('logcat', '-b', 'all', '-c')
    issues = []
    try:
        PHASE = 'install and synthetic login'
        require(b'Success' in adb('install', str(APK), timeout=90), 'capture APK install did not report success')
        require(b'Success' in adb('install', '-r', '-t', os.environ['LECTURE_BRACKET_APK'], timeout=60),
                'bracket helper install did not report success')
        maestro = str(Path.home() / '.maestro/bin/maestro')
        command(maestro, '--device', serial, 'test', 'apps/mobile/.maestro/shots-onboarding.yaml',
                '-e', 'EMAIL=student@test.ly', '-e', 'PASSWORD=12345678', timeout=210)
        proof_env = {**os.environ, 'NODE_PATH': 'tools/node_modules'}
        login = subprocess.run(['node', 'apps/mobile/scripts/capture/verify-login.js', 'student@test.ly'],
                               env=proof_env, capture_output=True, timeout=15)
        require(login.returncode == 0, 'no successful synthetic student login on the local backend')
        PHASE = 'lecture deep link and foreground'
        pid = adb('shell', 'pidof', APP).decode().strip()
        require(re.fullmatch(r'\d+', pid), 'cannot prove a single app process')
        launch = adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d',
                     f'ulara://student/lectures/{lecture_id}', '-p', APP).decode()
        (OUT / 'launch.txt').write_text(launch)
        require(re.search(r'^Status: ok\s*$', launch, re.M), 'lecture deep link did not report a successful launch')
        # Allow navigation to settle and expose the start control before timed playback.
        time.sleep(4)
        (start, dims_ready, win_ready, time_ready) = snap('ready')
        before = clock(start[0])
        require(before <= 1, 'fixture unexpectedly resumed from a nonzero checkpoint')
        PHASE = 'start playback and await real auto-hide'
        started = time.monotonic()
        tap(start[2][0][0])
        time.sleep(5)
        (hidden, dims_hidden, win_hidden, time_hidden) = device_snap('hidden')
        PHASE = 'touch reveal while playing'
        # One reveal tap, sent by the bracket itself; the 3 s budget starts at
        # that tap. Never pause, re-tap, change the app's timer, or treat a
        # missed window as proof.
        (restored, dims_restored, win_restored, time_restored) = device_snap('restored', hidden[1])
        PHASE = 'playback and media continuity'
        elapsed = time.monotonic() - started
        after = clock(restored[0])
        require(3 <= after - before <= elapsed + 2, 'player did not advance, or jumped past elapsed playback')
        require(adb('shell', 'pidof', APP).decode().strip() == pid, 'player process changed during acceptance')
        require(len({dims_ready, dims_hidden, dims_restored}) == 1, 'PNG dimensions changed during the flow')
        require(re.search(r'^media GET finished [1-9]\d*$', (OUT / 'media.log').read_text(), re.M),
                'the player did not retrieve the local video fixture')
        proof = {'sourceSha': os.environ['SOURCE_SHA'], 'harnessSha': os.environ['GITHUB_SHA'],
                 'apkSha256': (APK.parent / 'SHA256SUMS.txt').read_text().split()[0],
                 'emulator': serial, 'api': adb('shell', 'getprop', 'ro.build.version.sdk').decode().strip(),
                 'widthHeight': dims_ready, 'activities': [win_ready, win_hidden, win_restored],
                 'clockSeconds': [before, after], 'revealSelector': selector, 'touchReveal': True, 'talkBackTested': False,
                 'xmlPngXmlSeconds': {'ready': time_ready, 'hidden': time_hidden, 'restored': time_restored}}
        require(proof['api'] == '34', 'unexpected Android runtime API')
    except Exception as error:
        issues.append(PHASE)
        failed(error)
    finally:
        PHASE = 'app-scoped crash log collection'
        # Inspect raw logs but only emit a verdict, not possibly sensitive log contents.
        try:
            device = adb('logcat', '-d', '-v', 'threadtime', timeout=35).decode(errors='replace')
            crash = adb('logcat', '-b', 'crash', '-d', '-v', 'threadtime', timeout=25).decode(errors='replace')
            findings = app_crash(device, crash, pid)
            (OUT / 'app-crash-verdict.json').write_text(json.dumps(findings) + '\n')
            require(not any(findings.values()), 'detected an app-attributed crash, ANR or fatal JS log')
        except Exception as error:
            issues.append(PHASE)
            failed(error)
    if issues:
        return 1
    require(proof is not None, 'no completed emulator evidence')
    (OUT / 'verified.json').write_text(json.dumps(proof, indent=2) + '\n')
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except Exception as error:
        failed(error)
        raise SystemExit(1) from None
