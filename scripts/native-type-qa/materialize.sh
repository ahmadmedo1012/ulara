#!/usr/bin/env bash
set -euo pipefail
QA_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:?Pass the disposable repository root}"
test -f "$TARGET/apps/mobile/app/dev-gallery.tsx"
test "${EXPO_PUBLIC_API_BASE_URL:-}" = 'http://127.0.0.1:9/api/v1'
test "${CI:-}" = true
cp "$QA_DIR/gallery.tsx" "$TARGET/apps/mobile/app/dev-gallery.tsx"
python3 - "$TARGET/apps/mobile/assets/images/native-type-qa.png" <<'I4JB'
import struct, sys, zlib
w, h = 360, 120
blue, cream = bytes((37, 64, 217)), bytes((245, 241, 232))
rows = bytearray()
for y in range(h):
    rows.append(0)
    for x in range(w):
        # Four corner markers expose crop; the middle circle exposes stretch.
        marker = min(x, w-1-x) < 17 and min(y, h-1-y) < 17
        circle = (x-w/2)**2 + (y-h/2)**2 < 40**2
        rows.extend(cream if marker or circle else blue)
def chunk(kind, content):
    return struct.pack('>I', len(content)) + kind + content + struct.pack('>I', zlib.crc32(kind+content))
with open(sys.argv[1], 'wb') as out:
    out.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>2I5B', w, h, 8, 2, 0, 0, 0)) +
              chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b''))
I4JB
