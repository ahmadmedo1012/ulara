#!/usr/bin/env python3
"""check-orientation.py <portrait|landscape> <dir>: fail on any PNG of the wrong shape."""
import pathlib
import struct
import sys

want, folder = sys.argv[1], pathlib.Path(sys.argv[2])
shots = sorted(folder.glob("*.png"))
bad = []
for shot in shots:
    head = shot.read_bytes()[:24]
    if len(head) < 24 or head[:8] != b"\x89PNG\r\n\x1a\n":
        bad.append(f"{shot.name} unreadable")
        continue
    width, height = struct.unpack(">II", head[16:24])
    if (width > height) != (want == "landscape"):
        bad.append(f"{shot.name} {width}x{height}")
if not shots:
    bad.append("no shots")
if bad:
    print(f"::error::{folder}: not {want}: {len(bad)} of {len(shots)}, e.g. {', '.join(bad[:3])}")
    sys.exit(1)
