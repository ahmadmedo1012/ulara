# ULARA Constitution — أُلارا

> Spec-Driven Development constitution for the ULARA repository.
> Binding on every spec, plan, and task in this repo. Derived from
> AGENTS.md, DESIGN.md, and the round ledger (STATE.md / CHANGELOG.md).

## Core Principles

### I. Code Wins Over Docs
On any conflict between documentation and code, the code is the truth and
the doc is fixed in the same change. Sources of truth: `backend/src/app.ts`,
`docs/api/openapi.json`, `prisma/schema.prisma`, `frontend/src/styles/tokens/`,
`vercel.json`. Never guess a contract — read it.

### II. Measurement Before Assertion (NON-NEGOTIABLE)
No claim of "done", "green", or "world-class" without a run that produced
the output in this session. Test counts, ratios, and timings are measured,
never copied from prose. A failing gate is reported, never silenced,
weakened, or converted into a success.

### III. Gates Are Law
`scripts/verify.sh` and the CI gates mirror each other. E2E and contract
tests are law: reconcile the markup, never the test. Never raise a ceiling,
lower a ratchet, weaken an assertion, or add `continue-on-error`. A ceiling
or baseline moves only with a measured reason in the commit message.

### IV. One Design Authority
`frontend/src/styles/tokens/world-contract.css` is the single visual canon
(plus `life-contract.css` for motion). No raw colors, type, radius, spacing,
or motion values outside the token sheets. Arabic-first: letter-spacing 0,
Arabic line-height floor. Icons: Lucide only via `Icon.tsx`. No competing
design systems; no ad-hoc per-component styling.

### V. Test-First For Behavior Changes
Any behavior change ships with its failing test first (red → green →
refactor). Visual-only changes ship with measured before/after evidence
(screenshots, computed styles, pixel diffs) and the affected gates re-run.

### VI. Accessibility Is a Contract, Not a Feature
WCAG 2.2 AA in both themes; keyboard and focus behavior correct; touch
targets ≥44px; contrast ≥4.5:1 text / ≥3:1 UI; reduced-motion twins for
every animation. An axe violation on a shipped surface is a defect, full stop.

### VII. Small Verified Batches
One wave = one coherent defect set with its own proofs, committed and
pushed before the next wave. Branch/worktree per task per repo policy;
commit after every completed sub-step. Never one enormous unreviewable change.

### VIII. Honesty Over Completeness
No fabricated data, no vacuous tests, no self-closed audit rows. Owner-only
decisions (token rotation, httpOnly cookie semantics, business rules) are
isolated and never invented. Degraded states are honest (outage states,
empty states, disabled actions) — never fake success.

## Governance
- This constitution supersedes ad-hoc agent instructions; specs reference it.
- Amendments require an owner word recorded in this file with date and reason.
- Complexity against this constitution must be justified in the plan's
  "Complexity Violations" section, with a written reason per deviation.

**Version**: 1.0.0 | **Ratified**: 2026-12-18 (r444 round) | **Last amendable**: —
