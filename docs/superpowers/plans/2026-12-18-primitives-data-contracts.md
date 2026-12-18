# Frontend Primitives Data-Contracts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pin the data-bearing frontend primitives (Num, Sparkline, ProgressRing, PageGlyph) with DB-free unit tests so their geometry and bidi/a11y contracts cannot silently drift.

**Architecture:** One new vitest + @testing-library/react test file in `tests/unit/`. Each test renders the primitive, queries by ARIA role, and asserts the computed attribute (coordinates, dasharray, dir, aria-hidden). No component source changes — pure contract pinning.

**Tech Stack:** vitest 5.1.2, @testing-library/react 16.3.3, jsdom 31.3.0, React 18.

**Spec:** the primitives' own doc comments (r351 A2 Num bidi; R189 Ledger data atoms; r389 Q5 PageGlyph) — the plan argues from those contracts.

## Global Constraints

- Tests live in `tests/unit/` (vitest include glob `tests/**/*.{test,spec}.{ts,tsx}`).
- Match the house render style: `render` + `screen.getByRole`, attribute assertions on `container.querySelector`.
- Never modify component source; never weaken an existing gate. Additive test only.
- TZ=UTC (the repo test command sets it).

## Review Focus

- Sparkline single-point / all-equal series must render an honest FLAT line (span `|| 1`, step 0), not NaN/Infinity coords.
- ProgressRing NaN/∞/out-of-range values must clamp to an honest 0–100 (aria-valuenow + dasharray), never a fabricated arc.
- Num must render a `<bdi dir="ltr">` isolate (the r351 A2 bidi fix), not a bare span.
- PageGlyph must be `aria-hidden` (decorative), never announced.

---

### Task 1: Num — the bidi-isolate contract

**Files:**
- Create: `frontend/tests/unit/primitives-data-contracts.test.tsx`
- Test target: `frontend/src/components/primitives/Num.tsx:19-25`

**Interfaces:**
- Consumes: `Num({ children, className })` → renders `<bdi dir="ltr" className>`.
- Produces: nothing (test-only).

- [ ] **Step 1: Write the failing test** — render `<Num>80%+</Num>`, assert the element is a `<bdi>` with `dir="ltr"` and the text intact; assert an optional `className` lands on it.
- [ ] **Step 2: Run to verify it fails** — `cd frontend && npx vitest run tests/unit/primitives-data-contracts.test.tsx` → FAIL (file not yet created / assertions unmet).
- [ ] **Step 3: Implement the test body** in the new file.
- [ ] **Step 4: Run to verify it passes** — same command → PASS.
- [ ] **Step 5: Commit** — `test(r444): Num bidi-isolate contract pinned`.

### Task 2: Sparkline — the coordinate geometry

**Files:**
- Create/append: `frontend/tests/unit/primitives-data-contracts.test.tsx`
- Test target: `frontend/src/components/primitives/Ledger.tsx:109-157` (Sparkline)

**Interfaces:**
- Consumes: `Sparkline({ points, ariaLabel, tone?, width?=80, height?=20 })` → `<svg role="img">` with a `<polyline points>`.
- Produces: nothing (test-only).

**Exact math (defaults width=80, height=20):**
- `step = (width-2)/(n-1)`; `x = (1 + i*step).toFixed(1)`; `y = (height-2 - ((p-min)/span)*(height-4)).toFixed(1)`; `span = max-min || 1`.
- points `[0,10]`: step=78 → coords `"1.0,18.0 79.0,2.0"` (min at y=18 bottom, max at y=2 top).
- single point `[5]`: step=0 → `"1.0,18.0"` (flat honest line).
- all-equal `[7,7,7]`: span=1 → all y=18.0 (flat).
- `role="img"`, `aria-label` present; stroke = `var(--accent)` for default tone.

- [ ] **Step 1: Write the failing test** — render `<Sparkline points={[0,10]} ariaLabel="…"/>`, assert `role=img` + name, assert polyline `points` === `"1.0,18.0 79.0,2.0"`; render single point, assert flat `"1.0,18.0"`.
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement the test body.**
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Commit** — `test(r444): Sparkline coordinate geometry pinned`.

### Task 3: ProgressRing — clamp + dasharray

**Files:**
- Create/append: `frontend/tests/unit/primitives-data-contracts.test.tsx`
- Test target: `frontend/src/components/primitives/Ledger.tsx:160-219` (ProgressRing)

**Interfaces:**
- Consumes: `ProgressRing({ value, size?=112, thickness?=8, ariaLabel, center? })` → `<svg role="progressbar">` with aria-valuenow/min/max + a `.ring-fill` circle `strokeDasharray`.
- Produces: nothing (test-only).

**Exact math (defaults size=112, thickness=8):**
- `r=(size-thickness)/2 = 52`; `c=2πr = 326.7256…` → `c.toFixed(2)="326.73"`.
- `v = Number.isFinite(value) ? clamp(0,100,value) : 0`; `dash=(v/100*c).toFixed(2)`.
- value=50 → dash `"163.36"`, strokeDasharray `"163.36 326.73"`, aria-valuenow=50.
- value=100 → `"326.73 326.73"`.
- value=NaN / Infinity → v=0, dash `"0.00"`, aria-valuenow=0.
- value=150 → clamp 100; value=-20 → clamp 0.
- `role="progressbar"`, aria-valuemin=0, aria-valuemax=100; `<g transform="rotate(-90 56 56)">`.

- [ ] **Step 1: Write the failing test** — render `<ProgressRing value={50} ariaLabel="…"/>`, assert `role=progressbar` + aria-valuenow=50, assert `.ring-fill` strokeDasharray === `"163.36 326.73"`; render NaN, assert aria-valuenow=0 + dash `"0.00 326.73"`; render 150/-20 assert clamp.
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement the test body.**
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Commit** — `test(r444): ProgressRing clamp + dasharray pinned`.

### Task 4: PageGlyph — the decorative aria-hidden contract

**Files:**
- Create/append: `frontend/tests/unit/primitives-data-contracts.test.tsx`
- Test target: `frontend/src/components/primitives/PageGlyph.tsx:6-12`

**Interfaces:**
- Consumes: `PageGlyph({ icon })` → `<span className="page-glyph …" aria-hidden="true">`.
- Produces: nothing (test-only).

- [ ] **Step 1: Write the failing test** — render `<PageGlyph icon={<some LucideIcon>}/>`, assert the glyph span has `aria-hidden="true"` and the `page-glyph` class.
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement the test body.**
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Commit** — `test(r444): PageGlyph aria-hidden contract pinned`.

### Task 5: Whole-suite verification + ledger

- [ ] **Step 1:** `cd frontend && npx tsc -b` → exit 0.
- [ ] **Step 2:** `cd frontend && npx vitest run` → all pass (3611 + the new cases).
- [ ] **Step 3:** record the measured counts in `STATE.md` and commit `docs(r444)`.