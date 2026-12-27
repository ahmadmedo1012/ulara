"""Credential-free guest HTTP probes against exact owned runner loopback ports."""
import http.server
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import threading
import time

TARGETS = ((4000, '/api/v1/status'), (4001, '/status'))


class TransportFailure(RuntimeError):
    """A fixed diagnostic code, never a remote response or process message."""

    def __init__(self, code):
        super().__init__(code)
        self.code = code


def canary(marker, ready):
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            expected = dict(TARGETS)[self.server.server_port]
            # Fixed vocabulary only: whether a request arrived, never its bytes.
            kind = 'expected' if self.path == expected else 'unexpected'
            print(f'android-infra host-canary port={self.server.server_port} request={kind}-path',
                  file=sys.stderr, flush=True)
            if self.path != expected:
                self.send_error(404)
                return
            body = f'{marker}:{self.server.server_port}'.encode()
            self.send_response(200)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    servers = [http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler) for port, _ in TARGETS]
    for server in servers:
        threading.Thread(target=server.serve_forever, daemon=True).start()
    Path(ready).touch(exist_ok=False)
    while True:
        time.sleep(30)


def output_class(raw):
    """Classify unframed exec-out output (stderr is merged in) as a fixed token."""
    low = raw[:4096].lower()
    if low.startswith(b'http/1.'):
        return 'partial-http'
    for needle, token in ((b'connection refused', 'refused'), (b'unreachable', 'unreachable'),
                          (b'timed out', 'timeout'), (b'timeout', 'timeout'),
                          (b'unknown option', 'unknown-option'), (b'not found', 'not-found'),
                          (b'permission denied', 'permission'), (b'not permitted', 'permission')):
        if needle in low:
            return token
    if low.startswith((b'nc:', b'netcat:', b'toybox:')):
        return 'other-tool-error'
    return 'unclassified'


def http_body(raw):
    if not raw:
        raise TransportFailure('guest-empty-output')
    headers, sep, body = raw.partition(b'\r\n\r\n')
    if not sep:
        raise TransportFailure(f'http-header-incomplete output={output_class(raw)}')
    if not re.match(rb'^HTTP/1\.[01] 200(?: |\r\n)', headers):
        raise TransportFailure('http-not-200')
    transfer = re.search(rb'^Transfer-Encoding:\s*([a-zA-Z-]+)\s*$', headers, re.M | re.I)
    if transfer:
        raise TransportFailure('http-unexpected-transfer-encoding')
    length = re.findall(rb'^Content-Length:\s*(\d+)\s*$', headers, re.M | re.I)
    if len(length) != 1 or int(length[0]) != len(body) or not body:
        raise TransportFailure('http-body-length-mismatch')
    return body


def guest_http(adb, port, path):
    # Fixed owned destinations; HTTP/1.0 asks Node and Express to close cleanly.
    if (port, path) not in TARGETS:
        raise RuntimeError('not an owned guest transport target')
    # Keep stdin open while the server answers. At stdin EOF toybox nc half-closes
    # the socket, and Node then drops a response it has not written yet. nc still
    # exits as soon as the server closes the connection.
    request = (f"(printf 'GET {path} HTTP/1.0\\r\\nHost: 10.0.2.2\\r\\nConnection: close\\r\\n\\r\\n'; sleep 3) "
               f"| toybox nc -w 5 10.0.2.2 {port}")
    try:
        run = subprocess.run([adb, '-s', 'emulator-5554', 'exec-out', request],
                             capture_output=True, timeout=12, check=False)
    except subprocess.TimeoutExpired:
        raise TransportFailure('adb-exec-timeout') from None
    except OSError:
        raise TransportFailure('adb-exec-unavailable') from None
    if run.returncode:
        raise TransportFailure('adb-exec-nonzero')
    return http_body(run.stdout)


def guest_output(adb, deadline, cap, *args):
    timeout = min(cap, deadline - time.monotonic())
    if timeout <= 0:
        return None
    try:
        run = subprocess.run([adb, '-s', 'emulator-5554', 'shell', *args],
                             capture_output=True, timeout=timeout, check=False)
    except (subprocess.TimeoutExpired, OSError):
        return None
    return run.stdout if run.returncode == 0 else None


def wait_for_route(adb, limit=120, reserve=10, pause=3):
    """Bounded readiness delay only: boot_completed can precede guest networking.

    One wall-clock budget of `limit` seconds covers polling and, in its last
    `reserve` seconds, the address snapshot. This never passes or fails the
    run; the canary probes remain the gate.
    """
    start = time.monotonic()
    end = start + limit
    route_end = end - reserve
    while time.monotonic() < route_end:
        route = guest_output(adb, route_end, 10, 'ip', 'route', 'get', '10.0.2.2')
        found = re.search(rb'\bdev ([A-Za-z0-9_]+)', route or b'')
        now = time.monotonic()
        if found and now <= route_end:
            name = found.group(1).decode()
            iface = name if name in ('wlan0', 'eth0') else 'other'
            print(f'android-infra guest-route result=ready iface={iface} waited_s={int(now - start)}',
                  file=sys.stderr)
            return True
        if now < route_end:
            time.sleep(min(pause, route_end - now))
    states = []
    for name in ('wlan0', 'eth0'):
        shown = guest_output(adb, end, reserve / 2, 'ip', '-4', '-o', 'addr', 'show', 'dev', name)
        state = 'unknown' if shown is None else 'ipv4' if b'inet ' in shown else 'no-ipv4'
        states.append(f'{name}={state}')
    print(f'android-infra guest-route result=deadline {" ".join(states)} '
          f'waited_s={int(time.monotonic() - start)}', file=sys.stderr)
    return False


def verify(mode, marker=''):
    adb = str(Path(os.environ['ANDROID_HOME']) / 'platform-tools/adb')
    for port, path in TARGETS:
        try:
            body = guest_http(adb, port, path)
            if mode == 'guest-canary':
                good = body == f'{marker}:{port}'.encode()
            elif port == 4000:
                try:
                    data = json.loads(body)['data']
                    good = (data.get('ok') is True and data.get('db', {}).get('ok') is True and
                            data.get('storageDriver') == 'local' and data.get('aiMode') == 'local' and
                            data.get('mailProvider') == 'none')
                except (ValueError, KeyError, TypeError, AttributeError):
                    raise TransportFailure('backend-invalid-json-envelope') from None
            else:
                good = body == b'ready'
            if not good:
                raise TransportFailure('guest-expected-body-mismatch')
        except TransportFailure as error:
            print(f'android-infra transport mode={mode} port={port} result=failed reason={error.code}', file=sys.stderr)
            raise
        print(f'android-infra transport mode={mode} port={port} result=passed', file=sys.stderr)
    print(json.dumps({'mode': mode, 'device': 'emulator-5554', 'backendLoopback': True, 'mediaLoopback': True,
                      'guestAddress': '10.0.2.2', 'credentialsUsed': False}))


if __name__ == '__main__':
    try:
        if len(sys.argv) == 4 and sys.argv[1] == 'serve' and re.fullmatch('[0-9a-f]{32}', sys.argv[2]):
            canary(sys.argv[2], sys.argv[3])
        elif len(sys.argv) == 3 and sys.argv[1] == 'guest-canary' and re.fullmatch('[0-9a-f]{32}', sys.argv[2]):
            wait_for_route(str(Path(os.environ['ANDROID_HOME']) / 'platform-tools/adb'))
            verify(sys.argv[1], sys.argv[2])
        elif sys.argv[1:] == ['guest-services']:
            verify('guest-services')
        else:
            raise RuntimeError('invalid credential-free transport mode')
    except Exception as error:
        print(f'Credential-free transport failed ({type(error).__name__})', file=sys.stderr)
        raise SystemExit(1) from None
