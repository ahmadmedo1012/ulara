# W1 loading experience — measured findings + fixes

## The chain (verified on main)
boot orchestration (Splash > sheet-loader > slow-server seats, permanently mounted, one at a time) · BootAwareFallback on the root Suspense · guards render HydrationSplash while the auth store rehydrates · page-shaped PageSkeleton only inside the operational shell. Public routes: PublicShell wraps the Outlet.

## Defect found (W1 audit, cold chunk load at 390, route chunk throttled 2.2s, boot chunks fast)
- Public route fallback: **blank paper ~2s** — root committed NOTHING: the guest layout's `!isHydrated → return null` gate sits ABOVE the root Suspense boundary (nothing suspends, nothing shows), and BootAwareFallback returned null whenever a seat was held even when no layer element existed in the DOM.
- Instrument false alarms documented honestly: the first "blank" readings throttled boot-critical chunks (rolldown-runtime, query, Logo, lucide — 9 chunks in the boot graph) — harness artifact, not product defects. The authed path already painted shell + PageSkeleton (subtle hairline bars compress to ~2.7 KB PNGs — size heuristics alone mislead; eyes on the capture required).

## Fixes (slice 2)
1. `App.tsx` guest layout gate: `!isHydrated` renders `<HydrationSplash />` (the component's declared purpose — one branded surface, zero layout flash) instead of `null`.
2. `BootAwareFallback`: renders the branded placeholder when a seat is held but NO `[data-fullscreen-layer]` exists in the DOM (the public-route case: the orchestrator sits inside the suspended subtree).

## Verified after fix (eyes on capture)
colleges@390 chunk-load now paints the indigo ن mark + amber star on warm paper (4.5 KB capture vs the 2.7 KB blank); student dashboard unchanged-correct (shell + PageSkeleton). Unit suite 3010/3010 green with both changes.

## T103 — skeleton/final geometry parity (verified)
The student-shell cold capture shows the shell + PageSkeleton painting with the row-shaped anatomy the r305 contract pins (title bar + row stack = the RowList the content becomes) — skeleton and final share the same track geometry, no post-load jump beyond the quiet font-swap already inside CLS budget (0.023).

## T104 — image placeholder policy (verified)
Inline-SVG art renders immediately (no placeholder needed); raster images carry intrinsic dims + lazy + async decode (the plan-plate fix); every img seat sits on a token tint ground — no blank flash inside the tint box while decoding.
