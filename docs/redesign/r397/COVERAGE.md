# ULARA r397 — Route Coverage (`COVERAGE.md`)

> Rows = every `<Route>` in `frontend/src/App.tsx` (52 paths + 106 dynamic-path routes).
> Sweep status column reflects this session's measured runs (targeted sweeps; the full-matrix run is in progress at delivery). Evidence lives outside git in `~/ulara-evidence/r397/`.

| # | المسار | الدور | الفئة | 1440 فاتح/داكن | 390 فاتح/داكن | P0/P1 | الحالة |
|---|---|---|---|---|---|---|---|
| 1 | `/auth/forgot-password` | guest | Public | ✔ | ✔ | 0 | مُغطى (sweep مستهدف) |
| 2 | `/auth/reset-password` | guest | Public | ✔ | ✔ | 0 | مُغطى (sweep مستهدف) |
| 3 | `/register` | Shared | Shared | — | — | — | قيد التغطية |
| 4 | `/universities` | Shared | Shared | — | — | — | قيد التغطية |
| 5 | `/features` | Shared | Shared | — | — | — | قيد التغطية |
| 6 | `/__brand` | Design system | Design system | — | — | — | قيد التغطية |
| 7 | `/__design` | Design system | Design system | ✔ | ✔ | 0 | مُغطى (sweep مستهدف) |
| 8 | `/__plates` | Design system | Design system | — | — | — | قيد التغطية |
| 9 | `/student/courses/:offeringId` | Student | Student | — | — | — | قيد التغطية |
| 10 | `/student/lectures/:lectureId` | Student | Student | — | — | — | قيد التغطية |
| 11 | `/student/exams` | Student | Student | — | — | — | قيد التغطية |
| 12 | `/student/training` | Student | Student | — | — | — | قيد التغطية |
| 13 | `/student/training/:slug` | Student | Student | — | — | — | قيد التغطية |
| 14 | `/student/training/:slug/lesson/:lessonId` | Student | Student | — | — | — | قيد التغطية |
| 15 | `/student/achievements` | Student | Student | — | — | — | قيد التغطية |
| 16 | `/student/community` | Student | Student | — | — | — | قيد التغطية |
| 17 | `/student/colleges` | Student | Student | — | — | — | قيد التغطية |
| 18 | `/training/:slug` | Shared | Shared | — | — | — | قيد التغطية |
| 19 | `/training/:slug/lesson/:lessonId` | Shared | Shared | — | — | — | قيد التغطية |
| 20 | `/student/online-exams/:id` | Student | Student | — | — | — | قيد التغطية |
| 21 | `/teacher/exams/:templateId` | Teacher | Teacher | — | — | — | قيد التغطية |
| 22 | `/teacher/intelligence/:offeringId` | Teacher | Teacher | — | — | — | قيد التغطية |
| 23 | `/admin/permissions/:id` | Admin | Admin | — | — | — | قيد التغطية |
| 24 | `/admin/analysis` | Admin | Admin | — | — | — | قيد التغطية |
| 25 | `/owner/institutions/:slug` | Owner | Owner | — | — | — | قيد التغطية |
| 26 | `/institution/people/:id` | Institutional | Institutional | — | — | — | قيد التغطية |
| 27 | `/institution/councils/:id` | Institutional | Institutional | — | — | — | قيد التغطية |
| 28 | `/institution/councils/:id/meetings/:meetingId` | Institutional | Institutional | — | — | — | قيد التغطية |
| 29 | `/institution/programs/:id` | Institutional | Institutional | — | — | — | قيد التغطية |
| 30 | `/institution/facilities/:id` | Institutional | Institutional | — | — | — | قيد التغطية |
| 31 | `/institution/research/:id` | Institutional | Institutional | — | — | — | قيد التغطية |
| 32 | `/colleges/leaderboard` | guest | Public | — | — | — | قيد التغطية |
| 33 | `/colleges/:id` | guest | Public | — | — | — | قيد التغطية |
| 34 | `/campus` | Shared | Shared | — | — | — | قيد التغطية |
| 35 | `/legal/privacy` | guest | Public | — | — | — | قيد التغطية |
| 36 | `/legal/terms` | guest | Public | — | — | — | قيد التغطية |
| 37 | `/legal/cookies` | guest | Public | — | — | — | قيد التغطية |
| 38 | `/legal/accessibility` | guest | Public | — | — | — | قيد التغطية |
| 39 | `/legal/security` | guest | Public | — | — | — | قيد التغطية |
| 40 | `/legal/data` | guest | Public | — | — | — | قيد التغطية |
| 41 | `/about` | guest | Public | — | — | — | قيد التغطية |
| 42 | `/help` | guest | Public | — | — | — | قيد التغطية |
| 43 | `/contact` | guest | Public | — | — | — | قيد التغطية |
| 44 | `/app` | guest | Public | — | — | — | قيد التغطية |
| 45 | `/vision/:slug` | guest | Public | — | — | — | قيد التغطية |
| 46 | `/document/:filename` | Shared | Shared | — | — | — | قيد التغطية |
| 47 | `/competitions/:id` | guest | Public | — | — | — | قيد التغطية |
| 48 | `/404` | Shared | Shared | — | — | — | قيد التغطية |
| 49 | `/500` | Shared | Shared | — | — | — | قيد التغطية |
| 50 | `/403` | Shared | Shared | — | — | — | قيد التغطية |
| 51 | `/maintenance` | Shared | Shared | — | — | — | قيد التغطية |
| 52 | `*` | Shared | Shared | — | — | — | قيد التغطية |

> **ملاحظة مؤرَّخة — P5-VERIFY (2026-12-07):** انجراف تغطية مقيس بلا تعديل صفوف: إعادة توليد الجدول آليًا من جدول `App.tsx` الفعلي (`node docs/redesign/r397/gen-coverage.mjs` على `e27d4cfb`) تُنتج **158 مسارًا موجَّهًا** بينما الجدول أعلاه يُجسِّد **52 صفًّا فقط** — أي **106 مسارات بلا صفوف تغطية** (الترويسة نفسها تعدّ «52 paths + 106 dynamic-path routes» لكن الـ 106 لم تُجسَّد أبدًا). صفر صفوف يتيمة (كل صف في الجدول ما زال موجودًا في `App.tsx`). توزيع الـ 106 (مقيس): student 27 · teacher 19 · institution 15 · owner 13 · admin 10 · quality 10 · auth 2 · عشرة مسارات عامة (`/login` `/settings` `/achievements` `/capabilities` `/colleges` `/community` `/competitions` `/training` `/vision` `/`). القائمة الكاملة: `~/ulara-evidence/r397/p5-coverage-missing.txt`. الجدول الكامل المولَّد: `~/ulara-evidence/r397/p5-coverage-fresh.md`.
