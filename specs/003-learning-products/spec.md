# Spec — Lane 3: Learning Products (Web) — world-class rebuild

## Problem
The logged-in learning experience (student + teacher + community + exams + documents) is visually rejected: old editorial "sheet" identity (cream/black/red, mono indexes, hairlines, hatches), inconsistent accents, placeholder-looking progress bars, sparse or clipped layouts, dark-mode glare, unpolished mobile. The owner wants a world-class, organised, professional, calm, modern rebuild on phones and desktops, light and dark, Arabic RTL.

## Goal
Rebuild every lane-3 surface to the WORLD CONTRACT (warm paper + deep ink + amber signal, tactile controls, one motion family, generous Arabic type) with zero visible mistakes; keep ALL behaviour working (routing, data flows, forms, exams, tests green).

## In scope (lane 3 only)
- `frontend/src/pages/{student,teacher,community,competitions,exams}/**`, `DocumentViewerPage.tsx`
- `frontend/src/components/{student,teacher,community,curriculum,account,messages,gamification,feedback,player,pdf,paper,ai,campus}/**`
- `frontend/src/styles/{student*,teacher*,player.css,pdf.css,notifications.css,training.css,research.css}`
- Print/PDF documents (certificates, transcripts, schedules)

## Out of scope
- Shell/sidebar/topbar, shared primitives internals, tokens/base/layers, admin/owner/quality/institutional pages, landing/auth/error pages, mobile app, backend/api/prisma, lockfiles, gate baseline files (→ lane 1 / integrator; deviations logged in GATE-NOTES.md).

## Functional requirements
1. F1 — Contract: `world-contract.css` byte-identical; all lane-3 CSS composes `--w-*` tokens.
2. F2 — Behaviour preserved: same routes, same data hooks, same forms/exam flows; behaviour tests green.
3. F3 — Student home: ONE clear "continue" hero + next 3 actions; academic vocabulary («نقاط الإتقان», progress) — no game words.
4. F4 — Learning surfaces: lecture/material viewer, document viewer, PDF reader, assignments with draft/saving/submitted states, grades/transcript, schedule/calendar, attendance.
5. F5 — Exam runner: calm, silent, zero decoration, clear timer/state, safe from accidental navigation.
6. F6 — Teacher surfaces: dashboard, courses/sections, uploads, assignments + grading workspace, exams builder + live monitoring, attendance, schedule, analytics (lane-1 chart components as-is), messages, profile; forms perfected; long lists legible.
7. F7 — Community & communication: messages (list + thread + composer), notifications, feed/posts, competitions, achievements as academic recognition, account/profile forms.
8. F8 — Documents: certificates/transcripts/schedules/grade reports as designed print/PDF documents (A4/Letter, RTL, embedded fonts, original seals, B&W-safe, real-data QR block).
9. F9 — States everywhere: loading skeletons (no layout jump), empty, error, offline, disabled, selected, saving — designed, using illustration components as-is.
10. F10 — Robustness: 280→2560px, light+dark, RTL, 200% text, long Arabic strings, tables→cards on phones, CLS ≤ 0.05, AA contrast, 44px targets, reduced-motion equivalents.

## Non-functional requirements
- Vite build + typecheck green at every push.
- Motion: contract easing/durations only; tactile press on all interactive elements; ≤100ms feedback.
- Original work only — no copied assets/fonts/icons from references.
- Conventional commits; push at least every 30 min; rebase hourly.

## Success criteria
- tasks.md 0 unchecked; converge = Converged.
- Two fresh-eyes vision review rounds per family ≥ 9/10.
- Measurements recorded (CLS/LCP/scroll/frame samples) in FINAL.md.
- PR opened (ready) with the required body.
