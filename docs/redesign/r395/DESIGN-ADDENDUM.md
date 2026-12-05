# r395 DESIGN-ADDENDUM — design-law additions for DESIGN.md (owner folds in)

Rows are appended as the round discovers laws that should outlive it. DESIGN.md
itself is not edited from this branch.

| law | evidence | where it applies |
|---|---|---|
| Progress fills are DATA: a value must render as a full-span fill at token ink ≥3:1 vs the ground — 100٪ reads full at a glance, 0٪ reads empty; a hairline stub for a 70–100٪ value is dishonest data | ROUND0-student-baseline.md finding cluster #1 (courses 62/100٪, dashboard 16/16 rail, profile 70٪ — all rendered as stubs) | every progress/meter/completion fill on product surfaces (web + the r396 mobile agent via HANDOFF) |
| One mastery-point NAME: «نقطة إتقان» is the single term for the 1,240-class number — never «نقطة الإنجاز»/level-speak («نقطة للمستوى التالي» is banned); milestone wording rides مسار الإتقان stations | ROUND0 finding cluster #2 (three names for one number across topbar/hero/gamification sub-copy) | all product surfaces |
| LTR runs (emails, IDs, scores, comparison operators) wear the bidi isolation utility — a bare «≥ 60%» or a Latin email inside Arabic prose reorders/breaks; every surface routes such runs through the ONE bidi path | ROUND0 finding cluster #3 (operators rendered «≥ % 60»; emails broke with stray spaces on every viewport/theme) | all product surfaces |
| Frozen-clock fixtures lie about entrance animations: a capture that waits < the settle budget reads charts as empty — settle ≥2.6s before judging, and pin chart-entrance non-layout-shift (CLS) rather than disabling the entrance | ROUND0 finding #1 closed as capture artifact (c96a2a51 live-clock proof) | every capture instrument (sweep/shoot/review probes) |
