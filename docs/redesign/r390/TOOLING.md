# r390 TOOLING — how the visual instruments were made to run here

The cloud workspace has no Chrome/Chromium and no root/apt. `oil-ui`'s
`shoot.mjs` and `oil-motion-effect`'s `motion_check.mjs` both need a real
browser, so the browser was bootstrapped **without root** once and the recipe is
recorded here so every lane can rebuild it after a checkpoint/restore.

## 1. Browser binary (Playwright chromium, no `--with-deps`)

```bash
cd frontend
npx playwright install chromium          # ~200 MB, lands in ~/.cache/ms-playwright
```

`npx playwright install --with-deps chromium` fails here (`sudo: The "no new
privileges" flag is set`). That is expected — install the binary only.

## 2. Shared libraries without root

The chromium binary needs ~24 system libraries. They are extracted from the
Ubuntu 24.04 package pool into `/tmp` (nothing is installed system-wide):

```bash
# 1. package indexes into a writable location
mkdir -p /tmp/apt/lists/partial
apt-get -o Dir::State::lists=/tmp/apt/lists -o Dir::State::status=/var/lib/dpkg/status update

# 2. resolve the closure and download the .deb files (script kept outside the repo)
#    /tmp/fetch-libs.py — parses the .lz4 Packages indexes and fetches 184 packages
python3 /tmp/fetch-libs.py libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 \
  libatspi2.0-0t64 libcairo2 libcups2t64 libdbus-1-3 libdrm2 libgbm1 \
  libglib2.0-0t64 libnspr4 libnss3 libpango-1.0-0 libx11-6 libxcb1 \
  libxcomposite1 libxdamage1 libxext6 libxfixes3 libxkbcommon0 libxrandr2 \
  libxshmfence1 fonts-liberation libvulkan1 libxss1 libgtk-3-0t64 libxrender1

# 3. extract
cd /tmp/libs && for f in debs/*.deb; do dpkg-deb -x "$f" root; done
```

`/tmp/fetch-libs.py` needs `lz4` (`python3 -m venv /tmp/venv && /tmp/venv/bin/pip
install lz4`) because the apt indexes ship LZ4-compressed.

## 3. Runtime environment for every browser tool

```bash
export LD_LIBRARY_PATH=/tmp/libs/root/usr/lib/x86_64-linux-gnu:/tmp/libs/root/lib/x86_64-linux-gnu:/tmp/libs/root/usr/lib/x86_64-linux-gnu/nss
export FONTCONFIG_FILE=/tmp/fonts.conf        # dir=/tmp/libs/root/usr/share/fonts, cachedir=/tmp/fc-cache
export XDG_DATA_DIRS=/tmp/libs/root/usr/share
export CHROME_PATH=/tmp/chrome-nosandbox.sh   # wrapper: exec chrome --no-sandbox --disable-dev-shm-usage "$@"
```

Three failure modes were diagnosed and are all covered by the above:

| symptom | cause | fix |
|---|---|---|
| `浏览器启动失败` | sandbox unavailable in the container | `--no-sandbox` wrapper via `CHROME_PATH` |
| `浏览器连接出错` on navigation | chromium aborts (SIGABRT) when fontconfig has no fonts | `FONTCONFIG_FILE` + `XDG_DATA_DIRS` |
| no screenshots at all | 24 shared libraries missing | §2 |

## 4. Preview server

```bash
cd frontend && npm run build            # tsc -b && vite build
npx vite preview --port 5310 --strictPort --host 127.0.0.1
```

Then:

```bash
node .agents/skills/oil-ui/scripts/shoot.mjs http://127.0.0.1:5310/ \
  --size desktop,mobile --out /tmp/shots-r390
node .agents/skills/oil-motion-effect/scripts/motion_check.mjs http://127.0.0.1:5310/ --json
```

`shoot.mjs` takes ~60–90 s for two viewports on this 2-CPU box — run it in the
background with a log, never inside a 30 s command.

Note: `motion_check.mjs` writes its frames into `./motion-check` under the cwd;
delete that directory (never commit it).
