# better-accessibility — applied

Scope: keyboard, focus, ARIA, forms, announcements, motion, zoom (whole app).
Method: the skill's WCAG 2.2 checklist.

Findings
1. Skip-link ships in `base.css` and is parked clear of the sticky nav (`landing/r369.css`).
2. Focus: one token ring, never clipped, `scroll-padding` seats focus clear of the topbar/dock;
   forced-colors keeps a system boundary; an E2E sweep covers 6 role dashboards.
3. Forms: `FormField` injects `aria-invalid` + `aria-describedby`; errors are announced.
4. Motion: 77 reduced-motion blocks; no parallax that cannot be disabled.
5. Zoom: viewport has no `maximum-scale`, so pinch-zoom and text zoom both work.
6. Notices: axe serious/critical gate green across 24 cells (light/dark × 390/1280).

Status: applied as audit; no finding.
