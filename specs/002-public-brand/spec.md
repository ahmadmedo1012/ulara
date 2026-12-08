# Spec — Public Site + Brand (Lane 2, World Rebuild)

## Problem
The current public surface (andrew.grammar clone, r398) is rejected: it imitates one
reference too literally, its look is not the world ULARA needs, and the other public
pages (campus, capabilities, colleges, vision, legal, app download, brand, auth, errors)
are inconsistent with each other. The owner wants an organised, professional, calm,
modern, world-class Arabic-first public face in light and dark.

## Goal
Rebuild every lane-2 surface to the WORLD CONTRACT: one continuous warm-paper ground,
tactile controls, original flat-shape art, real product previews, question-led IA,
flawless RTL responsive behaviour, and brand assets (OG images, favicons, logo lockups).

## User Stories

**US1 — Visitor understands ULARA in one scroll (P1)**
As a visitor on `/`, I see one confident Arabic statement, one primary tactile CTA,
real product windows (student dashboard, course, exam, teacher grading, admin) built
from hermetic fixture data, a three-pillar model, a journey story, programme cards,
an honest credibility block, a question-led FAQ, and a closing CTA — on one continuous
ground, in light and dark, on phone and desktop.

**US2 — Every public page feels like the same product (P3)**
As a visitor on /campus, /capabilities, /colleges, /vision, /legal/*, /about, /help,
/contact, /app, /__brand, /__plates, I get the same templates (Article, Hub, Detail,
Showcase, Focus), the same header/footer grammar, real loading/empty/error states.

**US3 — Joining is calm and flawless (P4)**
As a new user on /auth and /auth/register I get perfected forms: labels, help text,
inline error placement, autofill, ≥16 px inputs, password-manager-friendly markup,
keyboard never covering fields, illustrated side panel on desktop, focus states.

**US4 — Lost moments are designed (P5)**
As a user hitting 404/403/500/maintenance/offline I get an illustrated, helpful page
with one clear action.

**US5 — The brand travels well (P6)**
OG/social images per page family, favicons and app icon sources, light image weights
(AVIF/WebP + srcset), logo lockups — all original.

## Non-goals
Touching shared primitives' internals, back-office pages, learning-product pages,
mobile app, backend, gates/baselines (documented instead in GATE-NOTES.md).

## Acceptance criteria
- `vite build` green; behaviour tests green (funnel test rewritten to new surface,
  keeping all behavioural assertions).
- Lighthouse mobile ≥ 90 on `/`, LCP ≤ 2.5 s, CLS ≤ 0.05.
- Sweep 280→2560, light+dark, 200 % text, no horizontal scroll, no overlap.
- Two fresh-eyes review rounds scoring every surface family ≥ 9/10.
- `docs/world/lane2/{REFERENCE-NOTES,CENSUS,GATE-NOTES,REQUESTS,FINAL}.md` exist.
