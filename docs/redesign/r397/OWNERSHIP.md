# ULARA r397 — File Ownership Matrix (`OWNERSHIP.md`)

> Rule: **One file = one owner per wave.** Any cross-lane edit requires a request in `HANDOFF.md` and Lead merge.
> Never touch `.github/workflows/`, never touch `main`, never force-push.

## Wave 1 (P1 Audit + P2 Foundations + P3 Experience)

| Lane | Worktree | Branch | Port | Owned Paths |
|---|---|---|---|---|
| **Lead (C)** | `/home/rh2011/wt/r397-integration` | `design/r397-integration` | `5397` | `docs/redesign/r397/{QUEUE,OWNERSHIP,LEDGER,FINDINGS,COVERAGE,SCORECARD,HANDOFF}.md`, `docs/redesign/r397/refs/*`, `docs/redesign/r397/spec/*`, `docs/redesign/r397/CONTRAST.md`, `shared/design-tokens.json`, `frontend/public/fonts/*`, `frontend/src/styles/{fonts,tokens/*,motion,base,layers,components,layout,world}.css`, `frontend/src/components/experience/audio/**`, `scripts/{check-bundle-size.mjs,tokens/*}`, `vercel.json`, `backend/src/app.ts` |
| **Agent A** | `/home/rh2011/wt/r397-A` | `design/r397/A` | `5398` | `docs/redesign/r397/audit-lane-a.md`, `frontend/src/components/experience/engine/**`, `frontend/tests/unit/experience-engine*.test.ts` |
| **Agent B** | `/home/rh2011/wt/r397-B` | `design/r397/B` | `5399` | `docs/redesign/r397/audit-lane-b.md`, `scripts/art/ink-world/**`, `frontend/src/components/experience/art/**`, `frontend/src/components/experience/twin/**`, `frontend/src/components/experience/copy.ts`, `frontend/tests/unit/experience-art*.test.ts`, `frontend/tests/e2e/r397-experience*.e2e.ts` |

## Wave 2 (P4 App-Wide Rollout — assigned after Experience Milestone M4)

| Lane | Owned Paths |
|---|---|
| **Lead (C)** | `frontend/src/components/layout/**`, `frontend/src/components/ui/**`, `frontend/src/pages/{Brand,Design,Plates}Page.tsx`, `frontend/src/styles/{patterns,polish,shell/*,shared/*}.css`, `backend/src/lib/mail.ts`, `frontend/public/{brand,favicon.svg,manifest.webmanifest,offline.html}`, `frontend/index.html`, `apps/mobile/**`, `DESIGN.md`, `docs/design-system.md` |
| **Agent A** | `frontend/src/pages/{auth,student,teacher,exams,community}/**`, `frontend/src/pages/{AuthPage,RegisterPage,DocumentViewerPage,SettingsPage}.tsx`, `frontend/src/styles/{student*,teacher*,player*,research*,surfaces/*}.css` |
| **Agent B** | `frontend/src/pages/{admin,owner,quality,institutional,legal,campus,capabilities,colleges,competitions,vision}/**`, `frontend/src/pages/{PublicPages,AppDownloadPage,NotFoundPage,Error403Page,Error500Page,MaintenancePage}.tsx`, `frontend/src/styles/{admin*,owner*,colleges*,errors*,legal*,vision*,institutional/*,campus-surfaces}.css` |
