#!/usr/bin/env python3
"""Detect app-attributed fatal signals in the Android smoke forensics.

Existing Java/JS logcat assertions remain in mobile.yml. This is an
additional guard for libc one-liners and Android DEBUG tombstones.
"""

import argparse
import os
import re
import sys
from pathlib import Path

PACKAGE = r"ly\.ulara\.app(?::[\w.\-]+)?"
APP = re.compile(PACKAGE)
FATAL = re.compile(r"(?:Fatal signal \d+ \(SIG[A-Z0-9]+\)|signal \d+ \(SIG[A-Z0-9]+\), code\b)")
# Crash-report excerpts may preserve grep -n's `line:` / `line-` prefix.
PREFIX = r"^\s*(?:\d+[:\-]\s*)?"
TIMESTAMP = r"(?:\d{4}-)?\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d+\s+"
# Android -v brief and -v time use the same slash/PID tag (-v time adds a timestamp).
BRIEF = re.compile(
    PREFIX + rf"(?:{TIMESTAMP})?"
    + r"F/(?P<tag>libc|DEBUG)\s*\(\s*(?P<pid>\d+)\s*\)\s*:\s*(?P<message>.*)"
)
THREADTIME = re.compile(
    PREFIX + rf"(?:{TIMESTAMP}(?P<pid>\d+)\s+\d+\s+)?"
    + r"F\s+(?P<tag>libc|DEBUG)\s*:\s*(?P<message>.*)"
)
PROCESS_TAIL = re.compile(r"\bpid\s+\d+\s+\(([^()]+)\)\s*$")
PROCESS_IDENTITY = re.compile(r"(?:^Cmdline:\s*(\S+)$|^pid:\s*\d+.*>>>\s*(\S+)\s*<<<\s*$)")


def scan(lines):
    """Yield 1-based line numbers of app crashes, without echoing log text."""
    # The DEBUG header names the process before its signal. Same logger PID,
    # same tombstone only: concurrent loggers must not inherit identity.
    app_tombstones = set()
    for number, line in enumerate(lines, 1):
        entry = BRIEF.match(line) or THREADTIME.match(line)
        if not entry:
            continue
        tag, logger_pid, message = entry.group("tag", "pid", "message")
        message = message.strip()
        if tag == "libc":
            process = PROCESS_TAIL.search(message)
            if FATAL.match(message) and process and APP.fullmatch(process[1]):
                yield number
            continue
        if message.startswith("*** ***"):
            app_tombstones.discard(logger_pid)
            continue
        identity = PROCESS_IDENTITY.match(message)
        if identity:
            if APP.fullmatch(identity[1] or identity[2]):
                app_tombstones.add(logger_pid)
            else:
                app_tombstones.discard(logger_pid)
        elif logger_pid in app_tombstones and FATAL.match(message):
            yield number
            app_tombstones.discard(logger_pid)


def nested_logs(root):
    def raise_scan_error(error):
        raise error

    # os.walk with onerror propagates missing and unreadable evidence dirs.
    for directory, _, filenames in os.walk(root, onerror=raise_scan_error):
        for name in filenames:
            lower = name.lower()
            if lower.endswith(".txt") and ("logcat" in lower or lower == "crash-report.txt"):
                yield Path(directory) / name


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--crash-buffer", required=True, type=Path)
    parser.add_argument("--device-log", required=True, type=Path)
    parser.add_argument("--maestro-dir", required=True, type=Path)
    args = parser.parse_args()
    crashed = False
    incomplete = False
    files = [args.crash_buffer, args.device_log]
    try:
        files.extend(sorted(nested_logs(args.maestro_dir)))
    except OSError as error:
        print(f"Missing or unreadable Maestro evidence: {error.filename or args.maestro_dir}", file=sys.stderr)
        incomplete = True
    for path in files:
        try:
            with path.open(encoding="utf-8", errors="replace") as stream:
                if path == args.device_log and not stream.read(1):
                    print(f"Empty device log: {path}", file=sys.stderr)
                    incomplete = True
                    continue
                stream.seek(0)
                for number in scan(stream):
                    print(f"App fatal native signal: {path}:{number}")
                    crashed = True
        except OSError:
            print(f"Missing or unreadable expected log: {path}", file=sys.stderr)
            incomplete = True
    if incomplete:
        return 2
    if not crashed:
        print("No app-attributed native fatal signal found in the captured logs.")
    return 1 if crashed else 0


if __name__ == "__main__":
    sys.exit(main())
