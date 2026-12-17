#!/usr/bin/env bash
# check-csp-hash.sh — CSP inline pin drift guard (R3-W2-5).
#
# backend/src/app.ts pins the sha256 of the THREE inline <script> blocks
# AND (r441, TD-12's completion) the TWO inline <style> blocks in
# frontend/index.html inside its helmet policy:
#   1. the theme bootstrap (attribute-less <script>) — pre-paint theme
#      resolver; a stale pin means production browsers block it and
#      dark-theme users get a light flash;
#   2. the JSON-LD structured-data block (<script type="application/
#      ld+json">) — a missing pin silently drops schema.org metadata;
#   3. the zod pre-seed (<script data-ula-zod-preseed>) — parse-time
#      jitless seed;
#   4. style-min-height (<style>html{min-height:100%}</style>) — the
#      parse-time document-height rule; a stale pin drops the rule and
#      the CLS lab's first-paint entry returns;
#   5. style-boot-plate — the boot-plate block; r441 folded the
#      noscript card's retired inline style attribute into it as
#      .ula-noscript-note. style-src-elem carries the two style pins;
#      style-src-attr is 'none'.
#
# This guard recomputes every hash from frontend/index.html exactly
# the way a browser does (the raw text between the opening and closing
# tag, leading/trailing whitespace included) and fails when any hash
# no longer appears in backend/src/app.ts. It ALSO verifies the copy of
# the policy in vercel.json (the platform serves the STATIC pages, so
# the CSP header lives in THREE places that must never drift:
# frontend/index.html — the hashed scripts/styles; backend/src/app.ts — helmet's
# pins for API responses; vercel.json — the platform header for static
# pages). Run it after ANY edit to an inline block in index.html, then
# refresh the pins in app.ts AND the vercel.json header together (see
# the recompute recipe in the comment above THEME_BOOTSTRAP_SHA256).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INDEX_HTML="$REPO_ROOT/frontend/index.html"
APP_TS="$REPO_ROOT/backend/src/app.ts"
VERCEL_JSON="$REPO_ROOT/vercel.json"
OFFLINE_HTML="$REPO_ROOT/frontend/public/offline.html"

for f in "$INDEX_HTML" "$APP_TS" "$OFFLINE_HTML"; do
  if [[ ! -f "$f" ]]; then
    echo "check-csp-hash: FAIL — expected file not found: $f" >&2
    exit 1
  fi
done

# Emit one "<label> <base64-sha256>" line per inline block (scripts
# AND styles). Node does the extraction + hashing (base64 sha256 is
# awkward in pure bash, and the byte-exact slice between the tags must
# not be re-encoded).
pins_output="$(node -e '
const fs = require("fs");
const crypto = require("crypto");
const raw = fs.readFileSync(process.argv[1], "utf8");
// Strip HTML comments FIRST: a literal tag token inside a comment (the
// r441 lesson — a poisoned match hashed comment prose + CSS together
// and shipped a dead pin) must never reach the tag walk.
const html = raw.replace(/<!--[\s\S]*?-->/g, "");
// The theme bootstrap is the only attribute-less <script> in the file.
const boot = html.match(/<script>([\s\S]*?)<\/script>/);
const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
// r441 (N7): the zod pre-seed — <script data-ula-zod-preseed>, the
// parse-time globalThis.__zod_globalConfig seed that beats every chunk
// evaluation order (the attribute is also what keeps the attribute-less
// theme-bootstrap slot above unambiguous).
const zod = html.match(/<script data-ula-zod-preseed>([\s\S]*?)<\/script>/);
if (!boot || !ld || !zod) {
  console.error(
    "check-csp-hash: could not locate the theme bootstrap, the zod pre-seed " +
    "and/or JSON-LD inline <script> block in frontend/index.html — if a block " +
    "was removed, update backend/src/app.ts script-src pins and this guard together."
  );
  process.exit(1);
}
// r441 (TD-12 completion): the two static <style> blocks — pin order
// is document order (min-height first, boot-plate second). Exactly two
// <style> elements ship in the document; more or fewer is itself a
// drift this guard must fail on.
const styleBlocks = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)];
if (styleBlocks.length !== 2) {
  console.error(
    "check-csp-hash: expected exactly 2 inline <style> blocks in " +
    "frontend/index.html, found " + styleBlocks.length + " — the " +
    "style-src-elem pins cover exactly the min-height + boot-plate " +
    "pair; reconcile the document and backend/src/app.ts together."
  );
  process.exit(1);
}
const pin = (s) => crypto.createHash("sha256").update(s).digest("base64");
console.log("theme-bootstrap " + pin(boot[1]));
console.log("json-ld " + pin(ld[1]));
console.log("zod-preseed " + pin(zod[1]));
console.log("style-min-height " + pin(styleBlocks[0][1]));
console.log("style-boot-plate " + pin(styleBlocks[1][1]));
' "$INDEX_HTML")" || exit 1

# r441 (TD-12 completion): the standalone offline plate (public/offline.html)
# ships its own self-contained <style> and retry <script> — one each, both
# hash-pinned in app.ts AND vercel.json (the script pin pre-existed in
# vercel.json only; r441 mirrors it in app.ts and puts both under this guard).
pins_output="${pins_output}
$(node -e '
const fs = require("fs");
const crypto = require("crypto");
const html = fs.readFileSync(process.argv[1], "utf8").replace(/<!--[\s\S]*?-->/g, "");
const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)];
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (styles.length !== 1 || scripts.length !== 1) {
  console.error(
    "check-csp-hash: expected exactly one <style> and one <script> block in " +
    "frontend/public/offline.html, found " + styles.length + " style(s), " +
    scripts.length + " script(s) — reconcile the plate and the CSP pins together."
  );
  process.exit(1);
}
const pin = (s) => crypto.createHash("sha256").update(s).digest("base64");
console.log("offline-style " + pin(styles[0][1]));
console.log("offline-retry-script " + pin(scripts[0][1]));
' "$OFFLINE_HTML")" || exit 1

status=0
while IFS= read -r line; do
  label="${line%% *}"
  hash="${line#* }"
  if grep -qF "$hash" "$APP_TS"; then
    echo "OK   $label: $hash is pinned in backend/src/app.ts"
  else
    echo "FAIL $label: index.html script changed — update the CSP pin in backend/src/app.ts" >&2
    echo "     expected pin: $hash" >&2
    echo "     (recompute recipe: comment above THEME_BOOTSTRAP_SHA256 in backend/src/app.ts)" >&2
    status=1
  fi
  if grep -qF "$hash" "$VERCEL_JSON"; then
    echo "OK   $label: $hash is mirrored in the vercel.json static-page CSP header"
  else
    echo "FAIL $label: the vercel.json Content-Security-Policy header is missing the pin — the static pages would block the script" >&2
    echo "     expected pin: $hash" >&2
    status=1
  fi
done <<< "$pins_output"

exit $status
