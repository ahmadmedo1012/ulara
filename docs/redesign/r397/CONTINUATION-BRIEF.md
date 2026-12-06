# ULARA r397 — CONTINUATION BRIEF v4 — "TWO DESKS"
# For: **muse ember** (lead orchestrator) in DeepAI Code, who must now RECRUIT TWO REAL SUB-AGENTS (**ember-A**, **ember-B**)
# This brief CONTINUES the work already on `design/r397-integration`. It supersedes `REMOTE-BRIEF.md` wherever they conflict. The repo's own law files still apply. The secrets block is the LAST thing in this file (Part 11).

---

## PART 0 — WHERE WE ARE, WHAT THIS ROUND IS FOR

An external review of `origin/design/r397-integration` (last commit `eecc0b44`, 2026-12-06 12:36 UTC, 25 commits, 157 files, +8.9k/−1.2k lines vs base `aeb444dd`) found real, measurable progress **and** real gaps. This round finishes the job: **a world-class, Santioni-grade landing experience whose story is carried by two characters — a Professor and a Student — living through the real hardships of university education and resolving them with Ulara; the same identity applied to every page, state, size, theme, email, asset and the mobile app.** Quality bar: *the best Arabic edtech product on earth*, judged by measured evidence, not by claims.

You work on your own lane the whole time. You never idle. You never stop until Part 10's exit conditions hold.

### 0.1 Measured status of the branch (verify in your first hour; re-measure, don't trust)
| Area | Measured state | Approx. done |
|---|---|---|
| P0 boot, coordination docs, spec-kit, safety log | done | 100 % |
| P1 reference study of Santioni (`refs/santioni.md`) + 5 benchmarks | done | 100 % |
| P1 audits (A & B families) | done (docs) | 100 % |
| Identity — tokens, OFL fonts, contrast table | **القرمزي والحبر والورق**: light paper `#F3F1E9` · ink `#121212` · crimson `#C82924` · gold `#AE9C74` · night `#121212/#1D1D1D/#2C2C2E` (dark `--accent-ink #F06B65` 5.02–6.24:1). Fonts: Jomhuria, Reem Kufi, Amiri, IBM Plex Sans Arabic, Geist Mono. 76 contrast pairs measured | ~90 % |
| Experience engine (code) | ~4,000 lines in `components/landing/experience/**`: WebGL2 engraved scene + ink-dye scene, tier ladder T2/T1/T0, intents, scribe cursor, welcome gate, engraved scrollbar, perlin borders, hold-selection button, generative audio, procedural art, 18 chapters, 3-character bible (Student / Professor / Dean), funnel contract e2e 2/2 | ~80 % of code, **visual fidelity unverified** |
| Story content | 18 abstract chapters (papers, path, collection, gate). **No character-driven hardship→solution narrative yet** | ~15 % |
| App-wide page-by-page rollout | Token re-key re-skins the app globally, but only **3 of 52 static route rows** are marked covered in `COVERAGE.md`; 183 routes total | ~10 % |
| Brand assets, email, PWA, OG, favicon, mobile theme, `DESIGN.md` | fonts + CSP + some canon docs done; manifest/OG/email/mobile re-key **not done** | ~5 % |
| Verification | targeted sweeps only (auth 56 cells, `/__design`+library, lectures/settings); **EFI not measured; Lighthouse not measured; T2 WebGL never seen on a GPU** | ~20 % |
| **Overall (my estimate)** | | **≈ 40–45 %** |

### 0.2 Defects and risks the review found (fix in this order)
1. **Sub-agents never actually ran.** `QUEUE.md` shows A/B tasks owned by "Lead (solo)"; branches `design/r397/A` and `/B` stop at P0/P1 docs. This round you **must** recruit and run two real agents (Part 3), with commit-level proof.
2. **`main` moved: +25 commits** (the `web-appearance-total` campaign W0–W14, "design: latest-design squashed", keyboard-dock law, capture-honesty law, PR #103 with a do-not-merge guard). Our integration branch is behind. A dry-run merge-tree showed **one** textual conflict: `frontend/src/data/apk-release.generated.ts` (a generated file). **Merge `origin/main` into the integration branch first** (Part 2.3), then re-run all gates and re-baseline. Do not touch PR #103.
3. **Stale identity seats** (the old "Ink & Lapis" working name leaked): `index.html` `theme-color` metas read `#F6F0E4` / `#0B0D1A` (old lapis-era values) instead of the crimson canon; `refs/santioni.md` still says "flat lapis"; manifest, `brand.json`, OG, email, mobile theme not re-keyed. **Owner decisions taken now:** (a) crimson canon is final; (b) **F-007 is authorized**: sync every dormant pre-crimson seat (`--role-accent` table in `tokens.css`, `unified-parity.css` `--c-royal-ink` fallback, print-fallback block, `chartTheme.ts` FALLBACK and its pinned test) to the canon, updating `chartTheme.test.tsx` intentionally with a ledger entry; (c) F-006 is closed by the dark `--accent-ink` re-key.
4. **Open measured P1 cells (≈24):** `/__brand` CLS (12), `/help` CLS (1), `/institution/organization` 22×44 list button (8), `/campus` aborted lazy-chunk loads (3). Full-matrix sweep was last run **before** fixes (P0 0 · P1 116 · P2 476): re-run it fully.
5. **P2 density:** crowded 346 · bounced 78 · fonts 14 — attack in the order fonts → bounced → crowded.
6. **Bundle headroom is thin:** 871.6 / 878 KB gz (entry 46.4/92, pdf 93.5/110). The app ceiling stays closed. All new experience code/art lives in the lazy landing chunk; anything shared must be paid for by removing weight elsewhere.
7. **T2 WebGL could not be tested** ("no GPU in sandbox"). That is a solvable environment problem, not a reason to leave it unverified (Part 6.2).
8. **Production DB URL was supplied once** and correctly stripped by the previous session (`ep-icy-mode-b9d573ot` is Neon `main`, primary). Keep using the repo's hermetic mock transport (`installMockApi` / `seedSession`). Use a database **only** if the owner has supplied an isolated Neon branch below.
9. `QUEUE.md` statuses are stale versus `LEDGER.md`; `COVERAGE.md` covers 52 static rows only. Reconcile; COVERAGE must enumerate **all 183** routes from `App.tsx`.
10. `refs/` and EFI docs contain no scored fidelity board. Create it (Part 6).

---

## PART 1 — OWNER'S VISION FOR THIS ROUND (non-negotiable intent)

- **Match the craft and mechanics of Santioni Spirits "The Notturno Experience"** (Awwwards SOTD 5 Oct 2026 → Site of the Month; CSSDA WOTM Aug 2026; FWA Month Aug 2026; Active Theory + plan8) **at the highest fidelity our own code and art can reach, then beat it**: hold-to-advance comic panels, a hand/cursor that acts, path-drawing with ink flowing, portal/vortex transitions, flat saturated colour fields with monumental condensed Arabic display type, engraved/halftone/hatched ink language, adaptive original music, preloader as an event.
- **Characters, not abstractions:** a **Professor** and a **Student**, plus a **Dean** as a third, lighter thread, **go through the genuine hardships of university education and the story shows each one resolved by a real Ulara capability** (Part 5).
- **World-class on every measure** — art, motion, performance, accessibility, SEO, i18n/RTL, consistency, polish — and **the same identity everywhere** (all pages, both themes, all sizes, email, PWA, OG, mobile).
- Surpass the reference in the four agreed axes (crawlable HTML before JS; full input equivalence incl. keys/tap/scroll; static twin for reduced motion; graceful degradation on phones — the reference hard-blocks phones with a "browser not supported" gate, we deliver a real experience there).

---

## PART 2 — OPERATING CONTRACT

### 2.1 Latitude (you may do these without asking; log each in `HANDOFF.md`)
Rewrite/replace any visual, component, CSS, copy-microtext, illustration, email, asset; add dependencies **inside the lazy landing chunk or build-time tooling**; add `scripts/art/**` generators; amend CSP minimally (hashes updated together); update visual/pixel/copy-contract tests that encode the **old** design (assertion changes require a ledger line: what, why, measured); re-pin ratchets/baselines a deliberate redesign legitimately moves (reason in the file header); collapse overlapping CSS sheets after screenshot proof; create OFL-licensed self-hosted fonts and procedural assets.

### 2.2 Hard stops (never)
1. **`main`**: no commit/push/merge/rebase/reset/force; no auto-merge, no "Ready", no branch deletion. **Do not touch PR #103** or the `web-appearance` branches. Only a **Draft PR** from the integration branch. (Merging `origin/main` **into** the integration branch is required and allowed.)
2. No `--force` / `--force-with-lease`, no `amend`/`rebase` of pushed history.
3. **Secrets**: never printed, committed, logged, screenshotted, put in URLs or `.git/config` (Part 11).
4. **No production writes** (live site, prod DB, prod Vercel env/aliases/domains, prod email). Reading the live site is fine.
5. No `npm run build` at repo root (migrates + seeds). Use `npm --prefix frontend run build`. No `prisma migrate reset`/destructive SQL on any non-isolated DB. No new migrations.
6. Don't delete/skip/`.only` tests; no `continue-on-error`; no edits to `.github/workflows/`; no disabling gates. If an assertion encodes the *old* design, update it deliberately (2.1); if behaviour/a11y/security broke, fix the code.
7. No API-contract, route-path, form-field, auth/permission changes.
8. **Zero-trace**: never write the retired reference site's name in any file/commit. Naming Santioni and current award winners in `docs/redesign/r397/refs/` is fine.
9. **Original work only.** Learn the craft and mechanics; build our own code, art, characters, type, copy, sound. No reverse-engineered repo, scraped/ripped asset, shader/engine code, character, illustration, audio or text from any reference. Reference captures are **local evidence for comparison only** and never enter git.
10. **Honest copy** (brand law): no invented numbers, ratings, testimonials; demos labelled «نموذج توضيحي»; **every product claim in the story is verified in the codebase** before it is written (grep the feature, open the page); if unsure, phrase generically. Academic, calm voice; no game vocabulary (XP, unlock, levels, rewards).
11. `docs/` tracked size ≈ 99.7/102.4 MB: **no screenshots/videos/traces in git**; evidence in `~/ulara-evidence/r397/`.
12. App bundle ceilings are **not raised** (871.6/878). Weight comes out of the app, goes into the lazy chunk.

### 2.3 Git protocol (first actions, in order)
```bash
cd <your r397 integration worktree>            # the previous session used .../wt/r397-integration
git fetch origin --prune
git switch design/r397-integration && git pull --ff-only origin design/r397-integration
git merge --no-ff origin/main                   # main INTO integration; expect 1 conflict:
#   frontend/src/data/apk-release.generated.ts  → take main's version, then regenerate/verify; it is a generated file
# then: npm ci; run the full gate battery; fix whatever the merge moved; commit; push
```
- Lane branches `design/r397/A` and `design/r397/B` exist but are stale → `git switch` into each lane worktree and `git merge --no-ff design/r397-integration` (no rebase).
- Commit + push after every completed sub-step. Message: `feat|fix|chore|docs(r397): subject` (+ measurement in body). After each build: `git checkout -- frontend/src/data/apk-release.generated.ts` before committing.
- Each agent commits under its own identity: `git config user.name "ember-A"` / `"ember-B"` / `"ember-lead"` in its worktree (proof of real parallel work).
- Merge lanes into integration with `--no-ff` when their gates are green. Every 60–90 min merge fresh `origin/main` into integration (never the reverse) and re-run gates.
- Resource limits: ≈2 CPU / limited RAM → one build at a time; separate Vite ports with `--strictPort` (lead 5397, A 5398, B 5399); mobile jest and full sweeps are run by the lead alone, never in parallel with other heavy jobs (the previous session's full sweep got a worker SIGKILLed under memory pressure).

---

## PART 3 — RECRUIT AND RUN TWO REAL SUB-AGENTS

**Do not do all the work solo again.**
1. Use DeepAI Code's native sub-agent/delegate mechanism. If it has none, open two additional agent sessions/terminals, one per worktree (`../wt/r397-A`, `../wt/r397-B`), and drive them through the Task Brief below plus `QUEUE.md`/git. Record how you did it in `HANDOFF.md`.
2. **Proof of recruitment** (checked by the owner): within the first 2 hours `design/r397/A` and `/B` each contain ≥ 3 commits authored by `ember-A` / `ember-B`, `QUEUE.md` shows them as owners (never "Lead (solo)"), and `LEDGER.md` lists their evidence.
3. Whenever A or B finishes, stalls, loops, errors or loses context: within **2 minutes** commit their state, record remainders in `QUEUE.md`, and hand them the next task (restart from the last commit of their branch: "continue this branch; do not redo landed work"). If both die, you carry on with everything.

### 3.1 Lanes
- **ember-A — Experience engine & motion:** WebGL2 scenes, ink-dye simulation, rig/animation runtime for characters, camera/panel transitions, vortex/portal, scribe cursor/hand, hold-selection physics, tier ladder + degradation, SwiftShader test harness, performance profiling.
- **ember-B — Story, characters & art:** character bible → procedural engraved art (faces, hulls, props, expressions), panel compositions, Arabic copy (verified claims), T0 static comic twin, accessibility layer (alt text, live regions, reading order), art generators `scripts/art/ink-world/**`, e2e/visual tests for the story.
- **ember-lead (you):** merge/sync, identity seats (F-007, theme-color, manifest, OG, email, PWA, mobile theme, `DESIGN.md`), shell/primitives, generative audio, CSP, verification (`verify.sh`, full sweep, Lighthouse, EFI), reporting, final PR. After the story reaches its first playable milestone, A and B each take half of the app-wide rollout by role family while keeping their experience tasks alive in the queue.

### 3.2 Coordinator loop (forever)
```
every 5–10 min and on every "DONE":
 1) read QUEUE.md + git log of A/B branches (reconcile stale statuses)
 2) A idle/stalled/done? → assign the highest-value ready task whose files nobody owns (send Task Brief)
 3) same for B
 4) queue empty? → generate tasks from FINDINGS / COVERAGE / SCORECARD / fidelity-board gaps (never let it run dry before Part 10 holds)
 5) do your own lane work
 6) lane branch in "review" with green gates → merge into integration, push
 7) update COVERAGE / SCORECARD / LEDGER / fidelity board; repeat
```

### 3.3 Task Brief (send verbatim)
```
TASK <ID> — <title>        branch: design/r397/<lane>   worktree: ../wt/r397-<lane>   vite: 539N (--strictPort)
git identity in this worktree: ember-<lane>
Read first: AGENTS.md · DESIGN.md · docs/redesign/r397/{OWNERSHIP,QUEUE,HANDOFF,SCORECARD}.md · refs/*.md relevant · this brief's Parts 2, 5, 6
You own ONLY: <files>. Anything else → request in HANDOFF.md.
Deliver (measurable): <acceptance>
Steps: 1) audit/critique (ui-ux-pro-max + impeccable) → FINDINGS  2) implement  3) capture before/after (evidence outside git)
       4) run your gates  5) commit+push after every step
Hand-in: QUEUE → review; evidence paths in LEDGER (commands, outputs)
Never: touch main/PR #103, force-push, print secrets, use reference assets/code, change API contracts, delete/skip tests.
When done: "DONE <ID> sha=<sha>" and ask for the next task at once.
```

---

## PART 4 — SKILLS & TOOLS (use them for real; log which and where)

Discover what DeepAI Code actually has installed; record "unavailable" and apply the method by hand where something is missing — never invent commands.
| Tool | Use this round |
|---|---|
| **spec-kit** | A new spec `docs/redesign/r397/spec/two-desks/` (specify → clarify → plan → tasks → analyze) for the character story; re-`analyze` after each wave |
| **ui-ux-pro-max** | Hierarchy, contrast, patterns, UX checklists on every family |
| **impeccable** | `critique`/`audit` before and after each family; `polish`, `harden`, `adapt`, `typeset`, `animate`, `distill` |
| **frontend-design** | Keep a distinct, art-directed result; avoid template drift |
| **superpowers** (writing-plans, subagent-driven-development, dispatching-parallel-agents, using-git-worktrees, verification-before-completion) | Planning, real parallelism, proof before "done" |
| **Playwright + CDP** | Capture/measure; `docs/redesign/r376/sweep.mjs --matrix=full`; computed-style probes; frame-time probes; Web Vitals via PerformanceObserver |
| **axe-core, Lighthouse CI, stylelint, eslint, tsc, vitest, jest (mobile)** | Gates |
| **Vision review** (if the model/tool can read images) | After every visual milestone, look at the captures and critique them against the fidelity board (Part 6.3); iterate until each seat scores ≥ 4/5 |
| Build tools | opentype.js/fontkit, svgo, sharp, culori (contrast), seeded PRNG harness |

---

## PART 5 — THE STORY: "TWO DESKS" (الطاولتان)

### 5.1 Concept
A wordless-leaning comic told in engraved ink, read **right-to-left**. Two desks on one split page: the **Student's** at the right, the **Professor's** at the left (RTL reading order: the Student's story leads). Each lives a day of genuine university friction; panel by panel the friction is resolved by a real Ulara capability; midway their stories **touch** (the student's drawn path appears as a thread on the professor's matrix); a **Dean** appears as a calm third thread about standards and quality. Tone: empathetic, restrained, dignified — never mocking, never gamified. Palette: paper, ink, **flat crimson fields**, gold hairlines (canon). Typography: monumental condensed display lines on crimson fields (Jomhuria), Reem Kufi captions, Amiri for speech accents.

### 5.2 Character bible (extend `engine/characters.ts`; original designs only)
**الطالب/ة — the Wanderer who becomes the Master.** Student, early 20s, readable at 24 px tall. Silhouette: asymmetric satchel stuffed with loose papers (papers escape as particles), a long **ink thread** trailing from the pen that records where she has been (this becomes the path in Act III). Posture arc: slumped → searching → upright. Expression states: `lost · overwhelmed · anxious · curious · focused · relieved · proud`.
**الأستاذ المرشد — the Mentor who carries the ledger.** Tall, slightly stooped, spectacles, coat with many pockets (coloured markers), a **heavy ledger** that visibly lightens as hardships resolve, a desk lamp whose light grows. Expression states: `weary · searching · noticing · guiding · lighter · satisfied`.
**العميد/ة — the Dean who keeps standards.** Calm, upright, holds a framed "standards" plate; appears in two beats only.
Design rules: culturally respectful, modest, universal (no stereotypes), faces drawn as **parametric engraved strokes** (brow angle, eye openness, mouth curve, cheek hatching) so expressions interpolate smoothly instead of swapping atlas quadrants; consistent line-weight system (3 widths); every character has a hull silhouette for hit-testing and the T0 twin; names are optional — if used, short, original and neutral (the agent proposes, owner may rename later).
**Rig/animation:** 2D cut-out rig (limbs as Bézier hulls with joint angles), keyframed poses + procedural secondary motion (scarf/ink-thread verlet chain, satchel-paper particles, ledger sag), blink/breath idles, eye-follow toward the cursor (subtle), weight shifts. Everything procedural; no heavy models; reproducible by `scripts/art/ink-world/*`.

### 5.3 Hardship → solution map (each beat must be verifiable in the codebase before it is written)
| # | Hardship (shown) | Who | Ulara capability that resolves it (verify in code) |
|---|---|---|---|
| H1 | Materials, deadlines, links scattered across chats and sheets; no map | Student | **مسار الإتقان** — 20 stations in 4 phases (the ink thread becomes the path) |
| H2 | A deadline appears from nowhere | Student | **الانتظام الأسبوعي** + notifications/calendar |
| H3 | A weak topic discovered the night before the exam | Student | **مصفوفة الإتقان** — mastery points per goal across courses |
| H4 | A missed lecture, nobody to ask | Student | **الفصول المقلوبة** — recorded viewing + connected class discussion |
| H5 | Research: PDFs, notes and citations lost | Student | **دورة البحوث** — PDF upload, in-document annotations, research library |
| H6 | Studying alone | Student | **المجتمع الجامعي** + **التدريب الذاتي** tracks |
| T1 | A mountain of grading and no overview | Professor | **الواجبات والاختبارات** (assignments + online exams) |
| T2 | Not knowing who is stuck until it's too late | Professor | Teacher **intelligence/insight** page (`/teacher/intelligence/:offeringId`) + the mastery matrix |
| T3 | Repeating the same explanation every term | Professor | **الفصول المقلوبة** — record once, discuss in class |
| D1 | Standards without visibility | Dean | **قطاع الجودة** + governance (read-only quality board) |
Rules: no claim without a verified feature; no statistics; demos labelled «نموذج توضيحي»; the closing beat shows the **Student's thread landing on the Professor's matrix** — the product's real promise: *the learner's path and the teacher's insight are one story*.

### 5.4 Chapter plan (extend/replace the current 18 chapters; final count ≈ 24; RTL panel order; all text under `copy-lint`)
Act 0 **Opening** — ink drop on paper, the wordmark writes itself, sound opt-in, skip always visible (keep current welcome gate; polish).
Act I **Two desks** (6 panels) — Student's chaos (H1) · Professor's mountain (T1) · deadline from nowhere (H2) · "who is stuck?" (T2) · weak topic at night (H3) · the monumental three-line mantra on a flat crimson field: «اقرأ بعمق / مارس بدقّة / أتقن بثبات».
Act II **Choose your thread** — three flat fields (Student / Professor / Institution); the choice tints the story, sets the CTA label, and moves the camera's focus; the other thread keeps playing in the margin.
Act III **Draw the path** (signature) — the visitor draws the Student's thread across the 20-station map; ink flows and bleeds along it; stations touched light as gold seals; the mastery ring fills; the thread reaches the Professor's desk and blooms into the live mastery matrix (real component, demo data). Keyboard/AT path: arrows move the nib between stations, Enter lays ink, Backspace lifts it, with polite live-region narration.
Act IV **The collection** (the solutions, each a plate you can open into a real mini-demo): مصفوفة الإتقان · مسار الإتقان · الفصول المقلوبة · دورة البحوث · الواجبات والاختبارات · المجتمع. Characters react (relief, lightening ledger).
Act V **The gate** — the Dean's two-panel beat; the ink vortex; CTA «ابدأ دراستك» → `/auth/register`, «لدي حساب» → `/auth`; seamless ink-wipe into the auth page. Header **«ابدأ»** persistent; funnel contract (5 register CTAs + 5 login affordances) preserved.
Behind the experience stays the **always-mounted semantic document** (one `h1`, seven bands المهمّة · المنهج · التقدّم · التوثيق · الانتظام · المسار · معًا, FAQ, 9 legal links, structured data). Keep the D1 composition (the experience rides a fixed layer over it).

### 5.5 Interaction & feel
Intents: ADVANCE (hold ≥ 450 ms with an engraved ring, **or** tap, **or** Space/Enter/←(RTL)/PageDown, **or** wheel/swipe), BACK, SKIP_ACT, SKIP_ALL, DRAW(x,y,pressure), OPEN_PLATE(i). Hold has physical feel: the ring tightens, the panel's ink "pulls", release before threshold springs back. Cursor = the scribe's hand/nib with lag and tilt; characters notice it (eye-follow). Panel transitions: ink-wipe, halftone dissolve, camera slide **leftward** (RTL), portal iris, vortex — each with distinct timing from the fidelity board. Reduced motion → T0 static comic with identical story. Audio: adaptive generative score (muted by default; opt-in; never in tests/exams/assignments); act selects pattern, stroke velocity modulates filter, station reached → soft pluck, finale resolves to tonic.

### 5.6 The T0 twin (no JS / reduced motion / weak devices)
A real comic strip in HTML/SVG/CSS: one `<figure>` per chapter, RTL order, meaningful `alt`/`figcaption`, the path-drawing as a simple SVG station picker usable by keyboard; same copy; zero layout shift; passes axe; screenshot-diffable.

---

## PART 6 — SANTIONI-GRADE FIDELITY PROGRAM (close the gap with evidence)

### 6.1 Reference moments board (local only)
Using Playwright/CDP, capture ~30 labelled reference moments of Santioni (opening/gate, each hold-advance panel, the path/pour interaction, hand animation, collection, vortex, finale) at 1440×900 and 1920×1080 into `~/ulara-evidence/r397/refs/frames/` (never in git). For each, write a text-only **craft note** in `docs/redesign/r397/refs/fidelity-board.md`: what makes it feel premium (timing, easing, overlaps, holds, framing, line weight, grain, colour blocking, type scale), and the equivalent Ulara moment. These notes describe principles in our own words.

### 6.2 Make WebGL2 testable without a GPU (removes the "T2 blocked" excuse)
Run Chromium headless with software GL: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --enable-webgl` (plus `--disable-gpu-sandbox` if needed). Add a `?seed=&t=` deterministic freeze to capture stable frames per chapter. Un-skip `r397-t2-chapters.e2e.ts` under this configuration (it is a harness change, not a weakened assertion); frame-times under SwiftShader are **not** representative, so set budgets with CPU-side proxies (draw calls, texture bytes, JS time per frame, dye-sim grid size) and state the limitation honestly. Real-GPU numbers remain "not measured" until the owner supplies them.

### 6.3 Fidelity board (score each seat 1–5 with captured evidence; iterate until all ≥ 4, mean ≥ 4.5)
Hold-to-advance feel · panel framing & irregular ink borders · halftone/hatching/engraving language · flat colour-field blocking with monumental display type · character acting & expression · hand/cursor behaviour · path-drawing ink flow & bleed · transitions (wipe/iris/vortex) · pacing & rhythm of the first 60 s · preloader/opening event · audio adaptivity · mobile experience (360–430 px) · degradation ladder · RTL craft · accessibility parity. Record scores, captures and the fix list in `fidelity-board.md` after every milestone. Use the vision review step (Part 4) when available; otherwise inspect frames with pixel probes (palette conformance, edge density, grain presence) and say so.

### 6.4 Experience Fidelity Index (EFI) — replaces "not evaluated"
Weights: Story & characters 20 · Path-drawing/ink flow 15 · Art direction 15 · Motion/timing 15 · Interaction equivalence & a11y 10 · SEO/real HTML & T0 twin 5 · Degradation & mobile 10 · Audio 5 · Identity unity with the app 5. Each seat is scored from evidence; **where only a proxy exists, score it as a proxy and label it**. Target ≥ 90; EFI is recomputed each round in `EFI.md`.

---

## PART 7 — THE REMAINING ROLLOUT (everything else, nothing skipped)

### 7.1 Identity seats (lead) — finish the identity unification
`index.html` `theme-color` (light/dark) → canon; `manifest.webmanifest` (name, theme/background); `brand.json`; favicon (SVG+ICO) and maskable PWA icons; splash; OG/Twitter 1200×630 **generated by script from the experience's engraved art**; `offline.html` rebuilt in the identity (+ service-worker precache list); F-007 sync (2.1/§0.2.3); `DESIGN.md` + `docs/design-system.md` rewritten to the crimson canon; stale "lapis" mentions removed from refs; CSP hashes synced (`check:csp-hash`).

### 7.2 Shell & primitives (lead, first)
Topbar, side rail/bottom dock (respect main's keyboard-dock law and the "capture honesty" law merged from main), breadcrumbs, global search, notifications, account menu, theme toggle, role switcher, offline indicator, route ink-wipe (≤ 360 ms, reduced-motion-safe), skip links, focus management, scroll restoration; primitives with full state matrices (Button, Inputs, Tabs, Card, Table, Dialog/Drawer/Sheet, Toast, Banner, Skeleton as ink-wash shimmer, Empty/Error, Pagination, Charts with pattern fills and direct labels); rebuild `/__design`, `/__brand`, `/__plates` as the living guide.

### 7.3 Role families (A and B split; each family ends with impeccable critique + sweep + axe + COVERAGE update)
- **Wave A (ember-A):** auth (login/register/forgot/reset/institution picker/onboarding — continuing the story world in a light form with a low-cost ink canvas, T0 on weak devices), Student (21 pages + player/exams/training/achievements/community/colleges), Teacher (8), online exams, document/PDF viewer chrome, print stylesheet.
- **Wave B (ember-B):** public (about/help/contact/app/universities/features/vision/competitions/colleges, 6 legal pages as editorial layouts), Admin (4), Quality (1), Owner (14), Institutional (16), campus/capabilities, error pages 403/404/500/maintenance as illustrated ink-blot panels using the **same characters** (the Student lost, the Professor searching, the Dean closing a gate), empty/forbidden/offline states.
- **Lead:** email (Resend) — rebuild templates in the identity (600 px table layout, inlined CSS, `dir="rtl"`, bulletproof 44 px buttons, plain-text alternative, dark-mode-safe colours, logo lockup, legal footer; presentation only, never sending logic) and verify with ≤ 20 real test sends to `TEST_INBOX`; mobile `apps/mobile` theme tokens from the same JSON, tab bar/headers/cards/lists/forms/empty+error states with the same characters, dark mode, RTL, 44 dp targets (run jest/typecheck/contract-check one at a time).
- Every route in `App.tsx` (183) appears in `COVERAGE.md` with: role, 1440/390 × light/dark, P0/P1, axe, states, keyboard, status; ✅ requires evidence.

### 7.4 Defect burn-down
Close the ≈24 open P1 cells (0.2.4), then P2: fonts (14) → bounced (78) → crowded (302–346). Re-run the **full** matrix (`sweep.mjs --matrix=full`) after each wave and record deltas in `SCORECARD.md`.

### 7.5 Atomic checklist (apply to every page/component)
Semantics & landmarks, one `h1`, `lang="ar" dir="rtl"`, unique `<title>`; copy audit (voice, orthography, Arabic punctuation, consistent terms); tokens only (no raw hex/radius/spacing/motion), both themes; type scale and Arabic line-height floor; grid/spacing rhythm; no page-level horizontal scroll; every control in default/hover/focus-visible/active/disabled/loading/selected/invalid/read-only; targets ≥ 44 px (≥ 24 hard floor), no overlapping hit areas, hover only on hover-capable pointers; unclipped, unobscured focus ring, logical Tab order, dialog traps/return, `Esc`; touch: inputs ≥ 16 px, safe-area, keyboard-aware dock; forms (labels, `aria-describedby/invalid`, calm errors, double-submit guard, autocomplete/inputmode); states (loading skeleton with identical geometry, empty, error+retry, offline, forbidden, 0/1/many, very long Arabic strings, huge datasets, mixed RTL/LTR); motion from tokens + reduced-motion substitute; navigation (active state/`aria-current`, breadcrumbs, back, deep links, scroll restoration, route-change focus); a11y (axe, icon names, alt policy, chart summaries, colour not sole channel, forced-colors, 200–400 % zoom); performance (right-sized images, lazy, no CLS); code hygiene.
**Viewport matrix** (light + dark): 320 · 360 · 375 · 390 · 414 · 428 · 600 · 640 · 768 · 900 · 1024 · 1280 · 1366 · 1440 · 1536 · 1920 · 2560 · 3440, ±1 px around every breakpoint the CSS uses, landscape phone/tablet, short heights (480/568/600), reduced-motion, forced-colors, prefers-contrast, print, Fast-3G + 4× CPU; Chromium required, WebKit/Firefox where available (else log RESIDUAL — never invent numbers).

---

## PART 8 — GATES

Per lane before "review": lint · typecheck · `check:colors/raw-css/icons/motion-tokens` · `tokens:check` · brand/zero-trace/copy-lint/parity gates · `lint:css -w frontend` · vitest for touched files · Playwright for touched specs · `sweep.mjs` for the lane's routes.
Integration (lead, one at a time): all of the above + full `npm test` + `npm --prefix frontend run build` + `check-bundle-size` (871.6/878 must hold) + `size-gate` + `check:csp-hash` + `scripts/verify.sh` + mobile typecheck/contract/jest + full-matrix sweep + Lighthouse mobile on `/`, auth, student dashboard, a course, a lecture. Red gate = no merge: fix the cause, or if the gate encodes the old design update it deliberately (2.1).

## PART 9 — SCORECARD TARGETS
Full-matrix sweep **P0 = 0, P1 = 0**, P2 ≤ 118 (from 394 base) · axe: 0 serious/critical, AA everywhere · WCAG 2.2 AA (4.5/3 contrast, focus unobscured, targets ≥ 44, keyboard complete) · Lighthouse mobile (4G, 4× CPU): Perf ≥ 90, A11y ≥ 98, BP ≥ 95, SEO ≥ 95 (public) · LCP ≤ 2.5 s, CLS ≤ 0.05, INP ≤ 200 ms · app bundle within existing ceilings · EFI ≥ 90 with the fidelity board all ≥ 4 · one component = one look across all roles · single token source feeding web/mobile/email/PWA/OG · `COVERAGE.md` = 183/183 routes ✅ or 🟡 with written reason · no behaviour/a11y/security test regression.

## PART 10 — THE LOOP, EXIT CONDITIONS, THE DRAFT PR
Repeat: re-run sweep + axe + Lighthouse + EFI on integration → look critically at the weakest chapter/screen/frame → create 5–10 tasks → assign to A/B/lead → merge what passes → push. Status line every 30–45 min (A/B/lead progress, queue, coverage %, EFI, fidelity scores, blockers).
**Exit only when** Part 9 targets hold (or each miss is justified in writing) **and** two consecutive rounds produce no new finding above P3 **and** the fidelity board mean ≥ 4.5.
Then: write `docs/redesign/r397/OVERHAUL_REPORT.md`; open the **Draft PR** `design/r397-integration → main` via the GitHub API (`"draft": true`; no `gh`). Title: `design(r397): crimson & ink — Two Desks experience + unified identity across all surfaces`. Body: summary, lanes merged (with author proof), before/after scorecard (measured), EFI + fidelity board, every 2.1 authorization used, what remains and why, assets the owner may later commission (composed score, hand-illustrated set), risks, reviewer steps. **Never merge, never mark ready, never auto-merge, never delete branches.** Report link + SHA + evidence to the owner and wait.
Honesty: report only numbers you measured; state failures plainly; stop only the risky item (log in `HANDOFF.md`) and continue the queue.

---

## PART 11 — SECRETS & SERVICES

### 11.1 Handling
`~/.ulara-agent.env` may already exist from the previous session: reuse what is there and add only what's missing. Load with `set -a; . ~/.ulara-agent.env; set +a`. Never print (`echo`/`env`/`printenv`/`cat`), never write into the repo or logs/PR text/screenshots, never in URLs or `.git/config`. Before every commit: `git diff --cached | grep -nE '(ghp_|github_pat_|re_[A-Za-z0-9]{10,}|postgres(ql)?://[^ ]*:[^ ]*@|vcp_|VERCEL_TOKEN|MAIL_API_KEY)'` must output nothing (gitleaks runs in CI). A leak ⇒ stop, don't push, tell the owner to rotate. At the end: `unset`, delete the env file, remind the owner to **rotate all keys**.
### 11.2 GitHub
`GITHUB_TOKEN` (fine-grained, this repo only). Allowed: push `design/r397*`, create/update the **Draft PR**, read status. Not allowed: merge, force, delete branches, touch `main` or PR #103, change repo settings/secrets/workflows/protection.
`git -c http.extraheader="Authorization: Basic $(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64 -w0)" push origin <branch>`
### 11.3 Vercel
Allowed: **preview** deploys of the integration branch (`npx vercel deploy --yes`, never `--prod`), ≤ 8/day, after merged waves only, to read the live result and run Lighthouse. Forbidden: `--prod`, promote, rollback, alias, domains, any production env change, deleting deployments. Previews never migrate the DB. If a preview is protected, rely on the local build.
### 11.4 Neon
**Only an isolated branch/test project is acceptable.** Print the host only and compare with `NEON_PRODUCTION_HOST_FORBIDDEN` before any DB command; if equal/shared endpoint ⇒ strip it and continue with the hermetic mocks (as the previous session correctly did). Never seed/migrate/drop production. No schema changes this round.
### 11.5 Resend
Real sends only to verify templates, only to `TEST_INBOX` or `delivered@resend.dev`, **≤ 20 total this round** (log the count). No domain/key/webhook/DNS changes. Never reveal the key.

---

# ═══ START NOW ═══
1) Merge `origin/main` into the integration branch and re-green the gates. 2) Recruit A and B for real and prove it with commits. 3) Open `spec/two-desks`, then take your lane. 4) Build the character story and the fidelity program. 5) Finish the rollout, verify, loop. Don't ask questions unless repository access is lost. Build something the owner can show the world.

---

# ═══ SECRETS (owner fills; move to `~/.ulara-agent.env`, then delete from every other place) ═══
```
GITHUB_TOKEN=<<PASTE_HERE_OR_KEEP_EXISTING>>
VERCEL_TOKEN=<<PASTE_HERE_OR_KEEP_EXISTING>>
VERCEL_ORG_ID=<<PASTE_HERE_OR_KEEP_EXISTING>>
VERCEL_PROJECT_ID=<<PASTE_HERE_OR_KEEP_EXISTING>>
# Neon: an ISOLATED branch only — NOT production. Leave empty to keep using hermetic mocks.
DATABASE_URL=<<ISOLATED_NEON_BRANCH_URL_OR_EMPTY>>
NEON_PRODUCTION_HOST_FORBIDDEN=ep-icy-mode-b9d573ot
MAIL_PROVIDER=resend
MAIL_API_KEY=<<PASTE_HERE_OR_KEEP_EXISTING>>
MAIL_FROM=<<e.g. Ulara <no-reply@yourdomain>>>
RESEND_WEBHOOK_SECRET=<<PASTE_HERE_OR_EMPTY>>
TEST_INBOX=<<YOUR_PERSONAL_EMAIL_FOR_TEST_MESSAGES>>
```