# Tasks — Spec 004 (Lane 4) — checked items carry their commit SHA

## P0 Foundations
- [x] Branch + first push — e01aef2d
- [x] world.ts contract mirror (palette/radius/spacing/type/shadows/motion/press/ring/targets) — d27a8a05
- [x] design/tokens.ts re-key (ds, statusTones, type, motion, radius, sp; additive world seats) — d27a8a05
- [x] type.ts typeStyles + ui/text.tsx typeRungs on the world ladder + leading — d27a8a05
- [x] motion/presets.ts re-key (durations/easings/springs/pressFeedback) — d27a8a05
- [x] Spec Kit artifacts committed; .specify/ + agent folders excluded — 07b0ffb4

## P1 Tactile system
- [x] Tactile Button (press recipe, 2dp travel, spring release, states) — d27a8a05
- [x] Card radius lg + world shadow-1; art grammar palette re-key — d27a8a05
- [x] Badge chips take the pill; legacy modal family takes the world radii — 9c0eaf05 / 51c223dd

## P2 First frame + brand
- [x] app.config grounds + notification tint re-key — d27a8a05
- [x] Dark splash mark regenerated (amber star on night paper) — d27a8a05
- [x] Logo renderer rides the world inks + amber star on every tone — d27a8a05
- [x] Root icon script grounds — handed to lane 1 via REQUESTS.md (R1; the script is outside the lane)

## P3 Tests
- [x] contrast.test.ts AA re-pinned + the amber tier law — d27a8a05 / 9c0eaf05
- [x] design-law allowlists (world.ts, tokens.ts licensed) — d27a8a05
- [x] web-parity split (generated baseline + forward mirror check) — d27a8a05
- [x] Old-look pins rewritten: presets, semantic, type, text, RingProgress, boot, Logo, onboarding — d27a8a05
- [x] Full suite green on the final code: 88 suites / 2295 tests — 1733707d

## P4 Capture + review
- [x] QA APK dispatched + green (android-apk.yml lane=qa, run 47971316453, 43.7MB artifact)
- [x] Capture quick matrix dispatched twice; pixel_5 leg GREEN after the auth fix (run 47981083258) — size matrix incl. 320/360 f2.0 combos
- [x] CENSUS.md written (route groups ranked by gap) — 12ed667e
- [x] Fresh-eyes vision review round 1 (student home, auth welcome/login, search, vision, campus, community, about, tablet welcome/vision) — findings in FINAL.md
- [x] Fix round 1 (tiles register, softened drops, centered auth + placeholders, royal links, silent exam haptics, icon-tier amber) — 19c82763 / dcf05d60 / 9c0eaf05 / 51c223dd / 0506966f / 1733707d
- [x] Robustness regression (login at 320×568×200%) caught by the rig AND fixed (auth chrome 1.4x cap + footer wrap) — 3cf56760, verified green by run 47981083258
- [x] Role-journey flake root-caused to a PRE-EXISTING rig race (return-key auto-submit beats the flow's tap; 6 identical failures on main's Dec 5 run 47570711617) — documented in FINAL.md/GATE-NOTES.md (not this lane's regression; the rig flows predate the lane)

## P5 Pipeline proof
- [x] Capture matrix: pixel_5 leg green end-to-end on the branch (run 47981083258)
- [x] SideStore unsigned IPA green on the branch (run 47971322274)
- [x] Measurements recorded (cold start 2189ms, APK 43.7MB, bundles 7.9MB/7.9MB ≤ 8MB budget, jest 2295) — FINAL.md

## P6 Docs + PR
- [x] GATE-NOTES.md — every moved gate + pre-existing-on-main proof — 07b0ffb4
- [x] REQUESTS.md — cross-lane needs (4 items) — 07b0ffb4
- [x] REFERENCE-NOTES.md — measured/published references → tokens, honest method — 07b0ffb4
- [x] BENCHMARK-2.md — extends B1-BENCHMARK with the 2026 study (cited) — 07b0ffb4
- [x] FINAL.md — WORLD-LANE4-FINAL, per-surface scores, measurements, empty NOT-done list
- [x] Ready PR world/4-mobile-app → main with the required body
