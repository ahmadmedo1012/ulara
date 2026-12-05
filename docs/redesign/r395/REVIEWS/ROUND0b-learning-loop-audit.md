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

## 2. BREAK table — break-audit states (widget · broken-by · what I see · priority · fix direction)

| # | Widget / state | Broken by | What I see (capture) | P | Fix direction |
|---|---|---|---|---|---|
| B1 | Transcript rows (`section[aria-label="النص المكتوب"]`) | **Long Arabic cue strings** (~300-char cues, `brk-transcript-longcue.png` + `crop-transcript-longcue.png`) | Rows 00:04–00:28 render as **overlapping ink**: consecutive cues are drawn on top of each other, glyphs colliding into an unreadable mass. Row 00:00 (short) is fine — the break is a fixed row height that multi-line cues overflow. | **P1** | Give each row auto/min-content height (CSS grid or `min-height` derived from line count), never a fixed clipped row; long cues wrap within their own row. Re-shoot with the same 8×300-char VTT fixture (`EVIDENCE/round0b/fix-transcript2.mjs`). |
| B2 | Course/lecture row title block — **phone 390** (`student/phone-*-course-detail.png`, `surfaces/phone-light-courses.png`) | Narrow title column at 390px | Lecture titles collapse into overlapping runs: «تحليل / المحاضرة01—التعقيد / الزمني» with the em-dash orphaned on its own line (light AND dark). Same family on courses rows: «مقدمة في / الخوارزميات» collides with the row glyph and the meta truncates raggedly to «د. ليلى الفي… .. ·». | **P1** | The title/meta columns must own real flow boxes (no absolute overlap): min-width for the title, meta on its own line with a clean ellipsis, row glyph aligned outside the text block. One shared row-title component fixes both routes. |
| B3 | Transcript panel — **0 cues / VTT 404** (`brk-transcript-0rows.png`, `brk-transcript-404.png`) | Silent unmount | With 0 cues or a 404 the entire «النص المكتوب» section vanishes — no empty state, no error note; both captures render identically to the plain player. Code confirms mount-only-when-transcript-exists (`LecturePlayerPage.tsx` ~1052). An intentional hide is defensible for a lecture that genuinely has no transcript, but a **fetch 404** is a content failure the student cannot distinguish from "none". | **P2** | When `transcriptUrl` exists, mount the panel with an empty state («لا يوجد نص مكتوب لهذه المحاضرة») and a degraded note on fetch failure — error states are first-class. |
| B4 | Lecture title + ordinal bidi | LTR run glued to RTL | «الخوارزميات الجشعة[01]» — the `[01]` ordinal renders glued to the title with no space (and mid-string in the long-title fixture: «…عرض به[01]هذا نصٌّ»). | **P3** | Protected span + explicit spacing around the ordinal. |
| B5 | Player title plate in dark | Paper plate in both themes | The lecture title card renders cream in dark (large warm block on the dark page). It carries ink-on-paper text and matches the light theme, so it reads deliberate — but it is the same pattern round-0 flagged on the profile banner (#45). | **P3** | Keep as a declared paper plate, or design the dark variant — decide once, apply the same ruling to profile. |
| B6 | Checkpoint API-fail recovery copy | Error copy vs affordance | `brk-checkpoint-api-fail.png`: red inline error «تعذّر إرسال الإجابة — تحقّق من اتصالك ثم أعد المحاولة.» The options re-enable on failure (code: catch resets `pickedIndex`; capture shows re-enabled options) — the retry IS re-clicking an option — but the copy never says the answer row is the retry control. | **P3** | Reword to name the action («أعد اختيار إجابة لإرسالها مجددًا»). |

**Break states that PASS (recorded so round 1 does not re-litigate):**

| State | Evidence | Why it passes |
|---|---|---|
| Lecture fetch 500 | `brk-lecture-500.png` | Mascot error state (mascot law: error = mascot ✓), «تعذّر تحميل هذا القسم» + sub-line + working «إعادة المحاولة» + back-link. Honest, recoverable. |
| Slow network | `brk-slow-network-loading.png` / `-after.png` | Warm-beige skeletons hold the exact final geometry (playlist/video/title) — no skeleton→content jump visible in this pair; content pops in without reflow. |
| 200-row transcript | `brk-transcript-200rows.png` + phone | Uniform rows, search box, desk and phone both clean; short cues prove the row model is sound (B1 is a long-cue-only break). |
| 200% zoom | `brk-zoom200-course-detail.png` / `-player.png` | Layout reflows: sidebar/text scale, playlist segments wrap to 3 legible lines, player controls intact, **no horizontal scroll** (probe badge X:0000PX on both). |
| Long title/description on desk | `brk-course-long-strings.png`, `diag-player-plain.png` fixture | H1 wraps to 5 lines without overflow; breadcrumb wraps; chip code token stays one unbroken LTR run. (See B4 for the ordinal spacing nit.) |
| Checkpoint happy path | `brk-checkpoint-long.png` → `brk-checkpoint-answered.png` | Question and 4 options (أ/ب/ج/د) render fully inside the modal at any length; correct answer reveals mint state + «إجابة صحيحة!» + «متابعة المحاضرة»; long strings wrap to 3 lines without clipping. |
