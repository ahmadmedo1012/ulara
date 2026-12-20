# Phase 7, lane D: Registrar, Institution, and Quality

## Basis and boundaries

- Baseline: `119a5562f43b86d83295336f1a1cea1949ddcd88`. Its two diffs from product SHA `2ca7d1233b701a0668b4992022c09cbea14cb198` are Teacher tests, not product code. At the audit checkpoint after the mobile test-only `759f3eb` reached main, live `/api/v1/status` and `/api/v1/health` both still identified healthy `2ca7d1233b70`.
- One visual reference: [Terminal Industries](https://terminal-industries.com/). Its public presentation is not evidence about a private operations product, attendance, enrollment, or institutional roles. No reference assets are imported.
- Authenticated screenshots are exact-baseline Playwright Chromium, the committed loopback mock transport, isolated synthetic users, RTL, and reduced motion. UI interactions with write paths in maintained specs are handled by that transport, never the live API. The selected-institution fixture is a test-only application state; it does not verify a real institution or real permission. No production accounts or writes were used.

## Coverage and evidence

| Scope | Coverage | Outcome / limit |
|---|---|---|
| Registrar/Admin | 12 inventory paths, 390×844 and 1440×900, light/dark | 48 viewport cells; `/admin/analysis` intentionally resolves to `/admin/reports?trend=table`. |
| Institution | 21 inventory paths, same widths/themes; rerun with an explicitly selected fixture institution | 84 selected-context cells. First-pass no-membership state was expected for that fixture, not an Organization feature pass. An end-of-run Training error cleared after the preview-server run was completed in a separate capture. |
| Quality | 10 inventory paths, same widths/themes | 40 viewport cells; selected-context Dashboard and Engagement also checked separately. |
| Extended matrix | 9 core routes × 10 viewports × 2 themes | 180 screenshots; 179 settled at capture. Dark Registrar Dashboard at 320×740 caught the pending state, not a loaded check. Viewports: 320×740, 360×800, 390×844, 430×932, 768×1024, 820×1180, 1024×768, 1280×800, 1440×900, 1920×1080. |
| Reference | Terminal public operations section, same ten widths/heights | Read-only reference; site theme not mirrored from ULARA. |
| Authenticated live numbers | Not collected | Reported production Registrar/Quality values and their selected tenant IDs are unknown; no screenshots or metric equivalence asserted for them. |

The extended core routes are `/admin/dashboard`, `/admin/courses`, `/admin/students`, `/institution`, `/institution/organization`, `/institution/programs/:id`, `/quality/dashboard`, `/quality/curriculum`, and `/quality/professors`. The companion machine index records path, fixture role, theme, viewport, heading, redirect or API error observations and captured filename. A screenshot plus the absence of document overflow is not a substitute for accessibility or navigation assertions.

### Visual review samples

- At 390×844 light, the Registrar header with a selected fixture institution names the institution only in date metadata; with no selected fixture the same heading reads as platform-wide and only shows a date. The Quality header lacks the name even with the selected fixture. Moving concise scope language into the measure's own surface fixes meaning, rather than relying on the app-wide navigation selector.
- At 390×844 dark, Organization with a selected institution shows the active horizontally scrolling workspace rail and tree, not the no-membership card. At 1440×900 light, Program Detail shows the title, program code, duration/credits, missing accreditation reference and version section. Keep workspace navigation and RTL affordances; the public reference has no analogous authenticated structure.
- The 1440×900 Terminal operations frame makes the proposition, then short indexed task cards visually distinct. The transferable design lesson is hierarchy: show the context that qualifies the number before the reader has to compare it, use a light divider, and keep the action close to its data. Do not move role tasks below decorative content or clone public marketing card scale for study plans.

## Data coherence: verified source semantics

| UI / source | Baseline behavior and evidence | Wave 6 acceptance |
|---|---|---|
| Registrar `/admin/dashboard`, `GET /admin/stats` in `catalog.routes.ts` | Active memberships for student and teacher totals; `Course` rows for catalog count; `Enrollment` rows via institution-owned course offerings. Institution-wide, no faculty or term predicate. The header can replace the institution with an assigned faculty even though the metrics are institution-wide. Individual Registrar directories/actions can use narrower authorization. | Institution label in the aggregate surface; catalog clearly named; do not claim a selected term or applied faculty filter. Keep active membership scope separate from roster permissions. Preserve links and the error/loading shell. |
| `/quality/dashboard`, `GET /quality/overview` in `learning.routes.ts` | Quality has the same active-institution student definition, both catalog and offering counts, and no term predicate here. The card says active courses while using all offerings, and its drill-down loads the offering roster (`courseOffering.findMany`). The shared isolated fixture sends 342 catalog entries and 486 offerings, reproducing a real distinction without inventing a tenant mismatch. | Say `الشُّعَب الدراسية` and keep the existing offering drill-down. Preserve `قراءة فقط` and show the verified institution. Compare course catalog with course catalog only. |
| `/quality/dashboard` and `/quality/engagement`, `GET /quality/engagement` | Capped registrations / students conflates many enrollment records per person with a student rate. The shared fixture has 5,231 rows / 1,042 active student memberships and the old view displays 100%. | Render the registration-record and student-membership counts as separately named measures. A valid zero is 0. Do not imply a common cohort, unique enrollment, or a shared reporting period. |
| Dashboard and Engagement attendance, plus Dashboard research | Without records, the attendance API uses a fallback zero and exposes raw total 0. Research has no denominator when the status map has zero rows. Baseline renders the same 0%/progress treatment in population-empty and measured-zero states. | Null state has an explicit no-records message, no zero progressbar or zero-valued data table, and no danger tone. Nonzero record denominator with zero numerator remains measured 0%. Scope attendance to the available records, not a claimed term. |
| Dashboard and Engagement watch time | The `completionRate` is watched seconds / total duration for watch records of active student members, not share of completed lectures. A positive finite result establishes nonzero duration; `0` with watch records is ambiguous under the current response. `completedLectures` is actually the count of completed watch records. Dividing it by `totalLectures` mixes units and populations. | Label available watch-time shares as participant-sample measures. No fabricated 0% without denominator evidence. Render completed watch records as a count, not a distinct lecture count or percentage. No API expansion. |
| Estimates and measured values | Professors' satisfaction, response-time estimates and the weekly activity estimate have existing disclosure flags. Curriculum and roster completion are computed heuristics, not a claim that an institution verified outcomes. | Do not suppress or restyle estimated data as measured. Keep disclosures adjacent where already surfaced; pending and empty must remain distinct from error. |

The two aggregate endpoints deliberately enforce DB-verified active institution membership for institutional callers, and are role/capability gated. Lead reviewed that contract: no authorization defect was confirmed. This lane changes no permissions, fixtures, schemas, or backend aggregates. Fixture counts are demonstration evidence, not operational figures.

### Reproduction and verification plan

1. Seed the committed Admin and Quality fixtures with the same selected fixture institution. Render `/admin/dashboard`, `/quality/dashboard` and `/quality/engagement`. Keep the assigned-faculty scope distinct from the measure label. On Quality, follow the offerings KPI to the existing `/quality/courses` roster.
2. Use focused test-level response overrides for measured-positive, no denominator and measured-zero attendance/research; separately set enrollment rows above student count and include watch events with positive and ambiguous zero duration. Verify both the visual readout and AX semantics in the expanded metric ledger and chart disclosure; do not preserve an assertion for a KPI whose meaning was wrong.
3. Exercise the maintained Registrar course dialog, filter focus, unit/permission gates, program/detail, curriculum keyboard selection, roster layouts and exam review in the isolated fixture environment. Keep the existing canonical Pixel references unchanged unless lead approves and visually checks deliberate changes. Test both modes at phone and desktop widths, and verify the live build SHA separately without credentialed numbers.

### Runner prerequisite

Run the maintained PDF round-trip with a UTF-8 process locale (`LC_ALL=C.UTF-8` and `LANG=C.UTF-8`). A standalone browser control reproduced the generic download name in a POSIX locale. The unchanged isolated scenario passed both the Arabic filename and byte assertions with UTF-8. This was not attributed to a product defect.
