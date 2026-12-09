# r405 · AGENT 4 — SYSTEM (shell, navigation, interaction, data surfaces, back-office) — PLAN

Branch `feat/r405-system` · instruments: `scripts/art/r405/{voice-scan,click-audit,screen-metrics}.mjs` (r404 shoot/smoke/delta reused as-is).

## Measured BEFORE state (the gap list, from the three audits)

- **Voice (96 files, 4,554 strings):** em-dash 6.9% (313 strings — budget ≤5%), banned phrases 0 after word-boundary fix, «؟» headings 1, real exclamations 0, >140ch 13. Dash hotspots: DesignPage 69, ExamAuthorPages 36, SettingsPage 16, institutional pages 8–11 each.
- **Click (35 routes):** zero dead wiring (a), zero disabled-without-reason (c), zero unnamed icons (f). Real defects: **(b) 40–41px targets** (filter chips 40px, sidebar rows 41px visible height, «عرض كل التنبيهات» link 10px tall), blocked hit-tests 0 after clip fix. Quality: duplicate labels 0, pointer-divs 0.
- **Metrics (35 screens):** teacher/institutional surfaces carry **no card grammar** (align 0–3 vs owner 20); **button census broken** — teacher screens mostly `plain` (unstyled) with no amber primary; `institution-overview/people` have **zero buttons** (dead surfaces); `teacher-profile` has **11 h2s** (fragmentation); type scale spreads 3–9 distinct sizes/screen; institution screens 68% grid adherence (worst).

## Waves → screens → visible target

| Wave | Screens | Measurable visible target |
|---|---|---|
| **W1 nav architecture** | every role shell (35 routes + 390) | `aria-current` on every active nav item; bottom-nav ≤5+المزيد; breadcrumbs on detail pages; 44px targets everywhere (sidebar rows, chips, alerts link); focus → h1 on route change; back restores scroll; ⌘K zero dead results |
| **W2 interaction grammar** | /__design + /__design/life + every control surface | one Btn/Input/Select/Toggle/Menu/Dialog/Toast system; loading morph <100ms; disabled shows why; hit ≥44px; click-audit (b) zero on scope routes |
| **W3 data + forms** | teacher/admin/quality tables+forms, SettingsPage | one table grammar (sticky head, density, bulk bar, empty states); filter chips 44px; forms inline-validate; unsaved-changes guard |
| **W4 teacher + quality** | 13 teacher routes + 6 quality routes | card/align grammar ≥8 distinct x-edges? no: alignment = consistent column edges; one amber primary per view; h2 count ≤4/page; em-dash ≤5% |
| **W5 admin/owner/institutional + charts** | 10 admin, 7 owner, institution workspace | bento+KPI language; charts re-theme (draw-in, direct labels, empty/error states); institution dead surfaces get real actions |
| **W6 copy + parity finish** | all 35 | voice-scan: dash ≤5%, banned 0, >140ch 0; dark+reduced-motion parity; 360/390/430; 2× crops on 20 screens |

## Copy/nav tasks (the voice ledger)

- Rewrite dash strings in Topbar/BottomNav/ProtectedRoute/Notifications/SlowServerCard/FeedbackWidget/Settings/Design/ExamAuthor/institutional pages (full stop or colon instead of «—»).
- «التعلم الذكي» group label → «التعلّم والمكتبة» (the label claims intelligence; it's just courses+library).
- Buttons verb+object; toasts state result; empty/error states say what+next step.
- Term glossary: المقرر، المحاضرة، الواجب، الاختبار، الإتقان، نقاط الإتقان — one name per thing everywhere.

## Non-goals

Landing/auth (Agent 1/2), student pages (Agent 3), bundle diets, gate chasing beyond visual-delta numbers, any API/route/permission change.
