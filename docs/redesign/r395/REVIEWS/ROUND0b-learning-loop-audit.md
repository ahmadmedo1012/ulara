# ROUND 0b — Learning-loop audit (course detail → lecture player → checkpoint answer)

Reviewer: sub-agent B (independent reviewer — never edits product code). This round closes
the round-0 evidence gap: the core learning loop was uncaptured in
`ROUND0-student-baseline.md` (§3 walk stopped at `/student/courses`).

Evidence: `/tmp/r395-reviews/round0b/` — `student/` (loop surfaces, desk 1440×900 + phone
390×844, light+dark, top+bottom scrolls), `a11y/` (keyboard-focus captures + `a11y.json`
instrument dump for both routes × both viewports × both themes), `break/` (break-audit
states), `diag-player-plain.png`, and the capture instruments themselves committed as
scripts under `EVIDENCE/round0b/` (probe.mjs, probe-checkpoint-retry.mjs, diag1–5,
fix-player-shots, fix-transcript*, email-crop, fill-crop + manifests; PNGs never committed).

Rubric: WCAG 2.2 AA both themes + the r393 laws (warm paper / indigo ink / ONE amber /
royal info-links only / Baloo+Readex / 22px / 44px / no h-scroll at 280 / honest data).
Method boundary stated per finding. All numbers below are measured from the captures or
the instrument JSON — nothing self-reported.

## 1. WCAG 2.2 AA findings — course-detail + lecture-player

**What passes (measured, `a11y.json` + focus captures):**

| # | Check | Evidence | Verdict |
|---|---|---|---|
| W1 | Named controls | `unnamedControls: []` and `unlabeled: []` on BOTH routes across all 4 viewport/theme combos. The icon-only player transport is fully named: «تشغيل المحاضرة», «شريط تقدّم المحاضرة» (seek), «إرجاع 10 ثوانٍ», «تشغيل», «تقديم 10 ثوانٍ», «سرعة التشغيل 1×», «كتم الصوت», «نافذة معزولة», «ملء الشاشة»; phone adds «الفصول ونقاط التفاعل». Topbar/notification controls named («إشعاران غير مقروءان — 2», «ملف المستخدم: أز أحمد»). | **PASS** |
| W2 | 44px targets | `smallTargets: []` everywhere; recorded control heights 44px (transport, sidebar, prev/next), 48px (checkpoint options), 64px (play overlay). | **PASS** |
| W3 | Focus visibility both themes | Every recorded stop carries `outline: solid 3px` — ink `rgb(30,26,60)` in light, cream `rgb(239,233,255)` in dark; visible in the focus captures (sidebar «بحوثي العلمية» desk; «عُد إلى المقرّر» phone). Focus is theme-swapped, not token-broken. | **PASS** |
| W4 | Heading outline | course-detail: H1 «مقدمة في الخوارزميات» + 5 H2s (مؤشرات المقرّر، المحاضرات، المواد المرفقة، الجدول الأسبوعي، الواجبات) — ordered, no skips. Player: H1 lecture title + 3 H2s (نقاط التفاعل، فصول المحاضرة، مواد المقرّر). | **PASS** |
| W5 | Checkpoint-answer form | Shared Modal: `role="dialog"` + `aria-modal` + question-bound `aria-label` («نقطة تفاعل: …»), options are buttons inside `role="group" aria-label="خيارات الإجابة"`, each named by its own answer text; error state uses `role="alert"`; result uses `role="status"`. Inline trigger button named «أجب عن نقطة التفاعل عند 05:00:». | **PASS** |
| W6 | Live-text contrast | The instrument recorded **no live-text AA failures** on either route in either theme. Visual check agrees: ink-on-paper title plate, cream transport icons on the near-black video box, playlist states distinct. | **PASS** |

**Residuals / verify items (not failures — gaps in the instrument):**

| # | Check | What I see | Why not closed |
|---|---|---|---|
| R1 | Skip link on-focus state | `a11y.json` records «تخطَّ إلى المحتوى الرئيسي» at contrast **1.12:1** — but at `y: −18…−27`, i.e. measured in its hidden off-screen state (translated above the viewport). That ratio is an artifact of the hidden state, not a live AA fail. The on-focus in-viewport rendering was never captured. | Capture the skip link focused-and-visible; assert ≥4.5:1 vs the topbar it slides over, both themes. |
| R2 | Focus obscured by sticky bars | Probe recorded `sticky: none` for both routes — but that is a **static** check (no scroll-through-tab walk). Both routes ship a sticky topbar; whether a focused control scrolls underneath it unobserved. | Tab-walk with scroll at desk+phone; screenshot each stop under the sticky bar. |
| R3 | «تخطّي» ghost button in the checkpoint modal | Renders visibly smaller than the 48px option rows in `brk-checkpoint-*.png`. | Measure its hit area; bring to 44px or give it a padded seat. |
| R4 | Muted meta line | «أُجيب عن 0 من نقطة تفاعل واحدة» under the watched-progress bar is mid-grey on cream — reads close to the AA floor at phone size, unmeasured. | Instrument-measure this seat both themes. |

Signal-law note (pass): the unanswered checkpoint in the playlist carries the ONE amber
dot — that is a declared signal, lawful. No amber misuse on either route.
