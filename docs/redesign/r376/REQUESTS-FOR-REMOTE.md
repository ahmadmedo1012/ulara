# r376 — requests for the remote agent

Ownership: the local agent owns `frontend/**`, web copy, `docs/redesign/r376/**`,
`DESIGN.md` (web) and — for this round only — web baselines/ceilings and gate
scripts that touch nothing but `frontend/**`. Everything below is outside that
zone.

## 1. CI (`.github/workflows/**` — remote-owned)

Add one path-filtered job, `web-quality`, triggered on `frontend/**` and
`docs/redesign/r376/**` changes:

1. build the app (`npm run build -w frontend`) and serve it
   (`npx vite preview --port 4173 --host 127.0.0.1`),
2. `node docs/redesign/r376/copy-lint.mjs --strict` (tone gate, ~1s),
3. `node docs/redesign/r376/check-meta.mjs http://127.0.0.1:4173` (public
   metadata, ~30s),
4. `SWEEP_BASE_URL=http://127.0.0.1:4173 node docs/redesign/r376/sweep.mjs
   --matrix=full` (whole matrix, ~4 min on 6 workers; exits 1 on any P0).
   Cache `~/.cache/ms-playwright` and install `chromium --with-deps` only.

The sweep is hermetic — it installs the e2e mock transport
(`frontend/tests/e2e/fixtures/mock-transport.ts`), so it needs no backend, no
database and no seeded accounts.

## 2. Mobile (`apps/mobile/**` — remote-owned)

- `LevelBadge` on mobile is still the r369 tier-inked badge; the web moved to
  the academic progress RING in r374/r376 (phase glyph + arc position). Port
  the ring, the four phases and the station thresholds from
  `frontend/src/lib/gamification.ts`.
- The mobile help copy (`features/common/helpData.ts`) and the training screens
  still say «وسام/أوسمة»; the web voice law (DESIGN.md r374) now bans it in
  favour of «إنجاز/الإنجازات», enforced by `copy-lint.mjs` on the web only.
- `apps/mobile` shows «المستوى {n}» in the training reward pill; the web
  renamed it «المحطة {n}» (mastery path vocabulary).

## 3. Backend (`backend/**` — remote-owned)

- No contract change is requested. `/student/gamification` still returns
  `badgeCount`, `totalXp`, `level`; the web only relabels them.
- The `level` field is still 1–20 on the wire while the web renders a
  four-phase × five-station path derived from it. If the backend later exposes
  the path directly, the derivation in `lib/gamification.ts` is the reference.

## 4. Branch operations

Round 2 lives on `r374/web-learning-polish` (round 1's branch — the remote had
not integrated it when r376 started, so the base was merged in instead of a new
branch). Merge order: `r369/new-identity` is already merged in as `3787de5e`.
