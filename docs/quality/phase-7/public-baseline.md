# Wave 1: public comparison (baseline, not acceptance)

[ULARA](https://ulara.vercel.app/) vs [Terminal Industries](https://terminal-industries.com/), the sole external visual reference. Exact live baseline `2ca7d1233b70`, rechecked before and after; Playwright 1.65.2 and pinned Chromium 159.0.8154.6. Browser signed out; unsafe request methods blocked; no form submission, credential or APK installation.

| Evidence | Observation | Design direction to test |
|---|---|---|
| `p7g-ref-public-home-390x844-default-initial` (later settled frame), `p7g-live-public-home-390x844-light-initial` | The reference leads with a full-bleed physical scene and a quiet header. ULARA puts a framed original academic scene, academic structures and its first text chapter above the fold. An obvious primary action survives the compact header. | Keep the information advantage at phone widths. Reserve the final static hero geometry from first paint; don't introduce a full-screen blank intro or borrow reference media. |
| `p7g-ref-public-home-1440x900-default-initial`, `p7g-live-public-home-1440x900-dark-initial` | Reference makes one wide scene the dominant visual; ULARA keeps its restrained Petrol chapter rail and legible campus diagram in a bounded frame. ULARA's Arabic geometry reads right-to-left; don't borrow reference's LTR composition unmirrored. | Use a single visual priority per chapter, purposefully size the gaps and keep the primary action distinct from the secondary pair. |
| `p7g-ref-public-home-1440x900-default-mid45`, `p7g-live-public-home-1440x900-light-mid45` | Matched viewport and normalized scroll depth, not equivalent content: the reference persistent header overlays a sparse chapter transition; ULARA already brings academic workflow copy, an original notched illustration and simple controls together in one band. In the observed ULARA frame the sticky header temporarily overlays part of the outgoing title. | Test that section jumps, keyboard focus and sticky spacing land headings below the header. The observed transit frame is not yet proof of a hidden heading in a settled in-page navigation. |
| `p7g-live-public-auth-390x844-light-initial`, `p7g-live-public-app-390x844-light-initial` | Both use the same compact public header and readable Arabic. Login uses a form-card composition and App Download uses an editorial sheet with an obvious APK action. | Keep affordances consistent without forcing different tasks into the same layout; verify touch, form errors and direct installation on their actual platforms later. |

## Captures and exclusions

- ULARA home: initial screenshots at all 12 listed viewport sizes in each theme, all reduced motion. Viewport/themed photos exist independently from Axe; later four selected Axe samples are recorded separately. Mid-depth (45%) captured at six widths and full-page exploratory captures at 390 and 1440. Full-page captures may include reveal/lazy-loading states; they are not completed visual diffs. Final pixel review sampled both initial and mid frames. This is baseline only; no baseline was promoted.
- Reference: desktop settled hero accepted at 1280, 1440 and 1920; a separate 390 capture was visually confirmed after the loader. Automated reduced-motion captures at the remaining eight widths yielded loader frames, rejected on visual review, despite HTTP 200. They remain pending a settled recapture; reference artwork is retained only as private comparative evidence, not as product artwork. Treat scroll captures of in-flight sections as transient, not proof of a design defect.
- [Public route initial captures](public-route-checks.tsv): 62 cells across 31 guest-accessible routes/aliases (390 light and 1280 dark). These include legal, app download, auth, campus, capabilities, about, help, contact, public colleges/leaderboard, system error specimen pages, wildcard and four canonical redirects. Initial RTL heading and asset/build are evidence, not success of a server-side form or confirmation that errors are sent as HTTP status rather than an SPA shell. Reset was deliberately opened without a token and showed an expired/invalid-link state; no reset was requested. A public college detail needs a real public record URL, not a guessed ID; not counted yet.
- Home visual media observed: original rendered academic illustrations and Canvas stage, not internal app screenshots. An exhaustive source/license/asset file audit is lane A scope and remains open. Home rendered light page body `rgb(255,255,255)` and dark page body `rgb(5,36,36)` with a Petrol hero in both themes. This is computation from the pinned browser, not authority to change canonical tokens.

## Accessibility

Axe 4.14.1, selected WCAG A/AA tags through WCAG 2.2, found zero automated violations in initial home DOM at 390×844 and 1280×800 in each theme. `aria-prohibited-attr` and `color-contrast` need manual examination in all four samples. First five physical keyboard Tab stops were visibly focused (`:focus-visible`, solid 2px) with RTL enabled. Phone: skip link → brand → primary action → menu → explore. Desktop: skip link → brand → Platform → Roles → Features. These are not complete keyboard, RTL or contrast acceptance. Forced colors, other widths and routes, broader manual text scale, mixed-direction text, menu paths, validation, offline and partial errors still have explicit pending coverage. Keep the existing pinned Axe/pixel gates.

After scrolling the whole home route and confirming the footer mounted, Axe again reported zero automated violations in 4/4 samples (390×844 and 1280×800, both themes, reduced motion). Contrast and ARIA manual review remains incomplete.

Normal-motion keyboard samples at 390×844 light and 1280×800 dark opened the menu with Enter and restored trigger focus with Escape. The phone first focused Close and expanded the first accordion; desktop Tab reached the first submenu. Contact navigation landed the heading below the sticky header (heading top 285px / header bottom 97px on phone; 325px / 124px on desktop). These checks do not clear other chapter anchors.

## Cold-load performance (P7-G-01)

Three fresh Chromium contexts per row, light theme, no input, service workers blocked, same exact deployed assets. Observed lab CLS window and LCP candidate through the audit window; not field data. Native, INP, browser diversity, throttled network and route-by-route chunks remain pending. Initial load transferred about 710 KB of measured same-origin resources in these samples, not a compressed bundle budget or entire site download.

| Viewport | Reduced-motion CLS | Normal-motion CLS | Finding |
|---|---:|---:|---|
| 320×740 | 0.300–0.301 | 0.034–0.047 | Hero title grid moves and the card changes before input. |
| 768×1024 | 0.484 | 0.024 | Largest shift 0.474; title grid changes while the campus scene gains a layout box. |
| 1440×900 | 0.224–0.225 | 0.016 | Largest shift about 0.218; same hero region. |

Observed LCP candidates across all 18 reads: 524–940 ms, mostly `.tl-hero-line`; do not convert this observation into an SLA. The largest entries identify `.tl-hero-titles`, `.tl-hero-card`, and `.terminal-campus-scene`; they establish the affected area, not a confirmed CSS/React cause. Preserve wave-1 baseline and repeat the 18-cell test on the integrated assets before marking the regression fixed.
