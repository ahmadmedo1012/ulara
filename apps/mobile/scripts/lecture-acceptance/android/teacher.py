#!/usr/bin/env python3
"""Teacher journey, stage A, inside the isolated runtime. Navigation is read-only apart from sign-in/out."""
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET
from pathlib import Path

import probe
from probe import APK, APP, OUT, app_crash, command, failed, png_size, require

FLOW = Path(__file__).resolve().parent / 'teacher-journey.yaml'
EMAIL = 'teacher@test.ly'
SHOTS = ('01-dashboard', '02-dashboard-courses', '03-schedule', '04-students', '05-profile', '06-signed-out')


def signed_out(nodes):
    texts = {value for node in nodes if node.get('package') == APP
             for value in (node.get('text', ''), node.get('content-desc', ''))}
    require('لوحة الأستاذ' not in texts, 'teacher dashboard is back after relaunch')
    return 'ابدأ الآن' in texts


def main():
    require(os.environ.get('GITHUB_ACTIONS') == 'true', 'this journey requires a disposable capture runner')
    require(not (OUT / 'verified.json').exists(), 'refusing a stale acceptance receipt')
    require(re.fullmatch('[0-9a-f]{40}', os.environ.get('SOURCE_SHA', '')), 'missing exact product commit')
    require(command('git', 'rev-parse', 'HEAD').decode().strip() == os.environ['SOURCE_SHA'], 'candidate checkout changed')
    lines = command('adb', 'devices').decode().splitlines()[1:]
    devices = [line.split() for line in lines if line.strip()]
    require(len(devices) == 1 and len(devices[0]) == 2 and devices[0][1] == 'device' and
            re.fullmatch(r'emulator-\d+', devices[0][0]), 'require exactly one online Android emulator')
    serial = devices[0][0]

    def adb(*args, timeout=25):
        return command('adb', '-s', serial, *args, timeout=timeout)

    phase, pid, relaunched, proof, issues = 'install', None, None, None, []
    work = Path(tempfile.mkdtemp(dir=os.environ.get('RUNNER_TEMP')))
    adb('logcat', '-b', 'all', '-c')
    try:
        require(b'Success' in adb('install', str(APK), timeout=90), 'capture APK install did not report success')
        phase = 'teacher journey flow'
        maestro = str(Path.home() / '.maestro/bin/maestro')
        probe.OPERATION = 'maestro test'
        try:
            # Maestro writes takeScreenshot files under its test output directory, not the working
            # directory. Raw tool output stays private.
            code = subprocess.run([maestro, '--device', serial, 'test', f'--test-output-dir={work}', str(FLOW),
                                   '-e', f'EMAIL={EMAIL}', '-e', 'PASSWORD=12345678'],
                                  cwd=work, capture_output=True, timeout=600).returncode
        except subprocess.TimeoutExpired:
            code = 'timeout'
        finally:
            # Keep whatever was reached; the last file name shows how far the flow got.
            for name in SHOTS:
                found = [path for path in work.rglob(f'{name}.png') if path.is_file()]
                if len(found) == 1:
                    shutil.copyfile(found[0], OUT / f'{name}.png')
        require(code == 0, f'teacher flow did not pass ({code})')
        phase = 'screenshot evidence'
        digests = {}
        for name in SHOTS:
            require((OUT / f'{name}.png').is_file(), f'missing screenshot {name}')
            data = (OUT / f'{name}.png').read_bytes()
            png_size(data)
            digests[name] = hashlib.sha256(data).hexdigest()
        require(len(set(digests.values())) == len(SHOTS), 'two journey screenshots are identical')
        phase = 'backend login record'
        login = subprocess.run(['node', 'apps/mobile/scripts/capture/verify-login.js', EMAIL],
                               env={**os.environ, 'NODE_PATH': 'tools/node_modules'}, capture_output=True, timeout=15)
        require(login.returncode == 0, 'no successful synthetic teacher login on the local backend')
        pid = adb('shell', 'pidof', APP).decode().strip()
        require(re.fullmatch(r'\d+', pid), 'cannot prove a single app process')
        phase = 'still signed out after relaunch'
        adb('shell', 'am', 'force-stop', APP)
        adb('shell', 'am', 'start', '-W', '-n', f'{APP}/.MainActivity')
        deadline = time.monotonic() + 45
        while True:
            try:
                adb('shell', 'rm', '-f', '/sdcard/teacher-relaunch.xml')
                adb('shell', 'uiautomator', 'dump', '/sdcard/teacher-relaunch.xml', timeout=30)
                raw = adb('exec-out', 'cat', '/sdcard/teacher-relaunch.xml')
                nodes = list(ET.fromstring(raw).iter('node'))
            except (probe.ProofError, ET.ParseError):
                nodes = []
            else:
                (OUT / 'relaunch.xml').write_bytes(raw)
            if nodes and signed_out(nodes):
                break
            require(time.monotonic() < deadline, 'welcome screen did not return after relaunch')
            time.sleep(2)
        relaunched = adb('shell', 'pidof', APP).decode().strip()
        require(re.fullmatch(r'\d+', relaunched), 'cannot prove a single relaunched app process')
        proof = {'journey': 'teacher', 'sourceSha': os.environ['SOURCE_SHA'], 'harnessSha': os.environ['GITHUB_SHA'],
                 'apkSha256': (APK.parent / 'SHA256SUMS.txt').read_text().split()[0],
                 'api': adb('shell', 'getprop', 'ro.build.version.sdk').decode().strip(),
                 'screenshotSha256': digests, 'signedOutAfterRelaunch': True, 'talkBackTested': False}
        require(proof['api'] == '34', 'unexpected Android runtime API')
    except Exception as error:
        issues.append(phase)
        failed(error, phase)
        # Synthetic screen at the point of failure, best effort.
        try:
            (OUT / 'failure.png').write_bytes(adb('exec-out', 'screencap', '-p'))
        except Exception:
            pass
    finally:
        shutil.rmtree(work, ignore_errors=True)
        try:
            device = adb('logcat', '-d', '-v', 'threadtime', timeout=35).decode(errors='replace')
            crash = adb('logcat', '-b', 'crash', '-d', '-v', 'threadtime', timeout=25).decode(errors='replace')
            findings = app_crash(device, crash, pid)
            if relaunched:
                again = app_crash(device, crash, relaunched)
                findings = {key: findings[key] or again[key] for key in findings}
            (OUT / 'app-crash-verdict.json').write_text(json.dumps(findings) + '\n')
            require(not any(findings.values()), 'detected an app-attributed crash, ANR or fatal JS log')
        except Exception as error:
            issues.append('app-scoped crash log collection')
            failed(error, 'app-scoped crash log collection')
    if issues:
        return 1
    require(proof is not None, 'no completed emulator evidence')
    (OUT / 'verified.json').write_text(json.dumps(proof, indent=2) + '\n')
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except Exception as error:
        failed(error, probe.PHASE)
        raise SystemExit(1) from None
