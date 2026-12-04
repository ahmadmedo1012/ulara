# teacher — better-interface ranked report (BEFORE, r390 baseline)

Scope: `/teacher/dashboard` («لوحة الأستاذ») at 1440×900 and 390×844, light +
dark. Evidence: `EVIDENCE/teacher/before/` (4 shots + per-cell `report.json`
lint). Method note: `EVIDENCE/NOTES-A.md`. Code inspected:
`pages/teacher/TeacherDashboardPage.tsx`, `styles/teacher/ds-core.css`,
`components/patterns` registers, `components/layout/*` (shell).
This is the pre-pass baseline; the AFTER report re-runs the same scope.

## Ranked findings

1. **[layout · high] Dead vertical space below the analytics disclosure**
   (`TeacherDashboardPage.tsx:385` `details.dash-disclosure` + trailing
   margins). At 390 the «الأداء والمتابعات» closed row is followed by a blank
   band down to the bottom nav — the first screen ends on nothing; at 1440 the
   area left of «طابور التصحيح» (the collapsed «جدول المحاضرات» rail, line 370)
   is empty while the section header row holds a lone «◀» affordance. The work
   board should end each screen on content, and closed disclosures should not
   reserve dead height.
2. **[hierarchy · medium] Title cluster is unbalanced on mobile**
   (`TeacherDashboardPage.tsx:283–310`): the «متابعة» chip + the lone icon
   button sit opposite the title, and the `[nn]` index chip (`.w11-idx`) lands
   alone at the far edge at 390 — three loose islands around one heading. The
   protagonist (KPI band) is one scroll below the fold on mobile; the header
   row should carry the date/next-commitment line and let the KPIs be the first
   content row.
3. **[a11y · medium] skip-link measured contrast 1.12:1** (every cell's
   `report.json` → `contrastLow`, `a.skip-link`). If it is clipped until focus
   this is an exempt inactive control (WCAG 1.4.3) and the seat should still be
   token-pinned so the focused state passes; if it is partly visible it fails
   AA now. To verify at the source (`AppShell`) and pin the focus state.
4. **[motion · medium] Not yet measured** — pending
   `motion_check.mjs` on the dashboard (this report is the BEFORE floor; the
   AFTER report carries the measured rows).
5. **[state · low] Keep — honest empties** («متوسط الأداء — / لا تقييمات»,
   «لا انتظار — كل التسليمات مُقيَّمة» + «مكتمل» chip):
   good academic tone, no fake zeros. Keep as-is.
6. **[colour · low] Amber discipline is correct** (one signal: the follow-up
   chip dot + «بانتظارك»); dark cells show the same discipline. Keep.

## Cross-lane (not mine to fix — routed in HANDOFF)
- Auth page demo-hint panel is boxes-in-boxes (12 bordered rows inside a
  bordered panel) — shoot lint flags it on every login cell; the auth family is
  the lead's lane.