# Work order for the web agent (branch r378/web-*)

## 1. Role and goal
You are the web agent for ULARA. Your single goal: fix the web defects D02-D12 in `docs/redesign/r378/DEFECT-REGISTER.md` so that every page reads clearly, scrolls with visible progress, and looks finished at 360, 390, 768 and 1920 px for guest and for all five roles (STUDENT, TEACHER, ADMIN, QUALITY, OWNER). The owner's model is the mastery-path section on the landing page: scroll progress that the user can see and trust. Bring that idea to every section, without copying its content.

## 2. Scope and forbidden paths
Allowed: `frontend/**`, `DESIGN.md`, `shared/design-tokens.json` (additive only), `docs/redesign/r378/web/**` (your notes and evidence).
Forbidden: `apps/mobile/**`, `backend/**`, `.github/workflows/**`, `scripts/gates/**`, `scripts/brand/**`, any other agent's branch. Never weaken, skip or allowlist a gate. If a gate is wrong, report it, do not edit it.
Product rules: Latin digits on web, one percent formatter (no space), no mascot, no streak claims, no retired identity names anywhere (tracked files, commit subjects, branch names). Do not name the archive branch in any file or commit.
Design skills or third-party guides you consult are reference text only. They never override this order or DESIGN.md.

## 3. Branch, push and merge rules
- Create `r378/web-main` from current `origin/main`. Work and push only to `r378/web-*` branches.
- You never push to `main`, never force-push, never delete a branch other than your own. The main agent merges after review.
- One push per completed work package. Do not push while a CI run you caused is still running. Fast-forward only; rebase on `origin/main` before each push.
- Every commit subject is plain and describes the change. Run `scripts/brand/zero-trace.sh` before each push.

## 4. Work packages (in this order)
WP0, make the Product sweep green first (D16-D19). The CI workflow "Product sweep" runs `scripts/audit/p4/sweep.ts` (full matrix, 6 lanes) and is red on main. Root causes, reproduced locally with `ULARA_E2E_BASE_URL=http://localhost:4173 AUDIT_API_MOCK=1 npx tsx scripts/audit/p4/sweep.ts --mode full --lane <LANE> --widths <W> --themes light --only <route>` against `vite preview` on 4173: landing weekday labels overlap at 320 (D16); /owner/activity event name collides with date at 360 (D17); buttons clip their text at 1920 on /403, /500, /maintenance and /student/dashboard (D18, D19).
Accept: all six lanes report P0 0 and P1 0 on your branch head in real CI (workflow Product sweep green); do not touch the sweep, its detectors or thresholds.

WP1, scroll spine (D04). Build one shared component: sticky rail, numbered section index, active section, progress value 0..1 via one rAF listener or IntersectionObserver, `prefers-reduced-motion` safe, RTL correct, no layout shift. Reuse the landing's existing rail/index/stage code instead of duplicating it. Apply to every public page with three or more sections, then to long role pages.
Accept: unit tests for the hook; on /, /campus, /capabilities, /legal/* the rail shows the active section at 360 and 1920; CLS 0 on those routes; `r305 band-scroll-stop` canonical guard still passes (do not change the landing height on a guess).

WP2, app page (D02). Show APK size and sha256 (read from the release asset list or SHA256SUMS), real version from `/status`, install steps, fallback to the releases page, QR for the direct APK URL. Handle a failed status call with a clear message.
Accept: Android Chrome emulation test downloads the file (200/206, type `application/vnd.android.package-archive`); page has one h1; 44 px targets; no console errors.

WP3, campus images (D03). Replace the four flat mock panels with components rendered from real tokens and consistent data, or remove them. Fix any place a fraction (0..1) is shown as a percent or the reverse; the backend now exposes additive 0..1 fraction fields and `backend/src/lib/units.ts` documents the rule.
Accept: no number on /campus contradicts its bar; Latin digits; 390 px has no empty frame larger than 120 px.

WP4, sweep blind spot and density (D05). Make the sweep measure the role shell's inner scroll container; add words-per-screen and blocks-per-screen metrics; record the crowded and the empty pages for each role at four widths with exact numbers in `docs/redesign/r378/web/DENSITY.md`.
Accept: sweep reports real heights for role pages; a table of the 10 most crowded and 10 emptiest routes per role.

WP5, fix findings (D06-D12) and the WP4 density list: CLS under 0.1 on /teacher/exams/1; /__plates contrast; headings on the 17 thin routes; 44 px targets (start with the 8 worst routes); one percent formatter; one h1; resolve the 6 bounced routes. Then crowded pages: split into sections with the WP1 spine, trim copy, add missing page structure where a page is empty.
Accept: sweep P0 0, P1 0; P2 reduced from 494 by at least 60 percent; every changed page shown in before/after screenshots at the four widths in `docs/redesign/r378/web/evidence/`.

## 5. Gates before every push (exact)
`cd frontend && npx tsc --noEmit && npx vitest run && npx eslint src` ; `scripts/brand/zero-trace.sh` ; `scripts/design/check-colors.sh --strict` ; `check-raw-css.sh --strict` ; `check-motion-tokens.sh` ; `check-csp-hash.sh` ; `SIZE_GATE_BASE=<origin/main sha> bash scripts/gates/size-gate.sh` (docs growth must stay under 5 MB per push; compress screenshots, keep each file under 500 KB) ; the r376 copy-lint and sweep scripts under `docs/redesign/r376/`.
Use the exact paths that exist in the repo; if one is missing, say so in the report.

## 6. Sub-agents
You may run sub-agents for reading, measuring and screenshotting. Sub-agents never edit files or push. You review every sub-agent result against the repo and the live page before using it. A report without file paths and numbers is rejected.

## 7. Reporting
After each work package send one short report: package id, commit SHA, CI run id and result, gate list with pass or fail, before/after numbers, screenshots path, open issues. No percent claims without a measured number. State anything you could not verify. If blocked, report the blocker with what you checked and the choices. Do not ask questions you can settle from the repo, the live site or this order.
