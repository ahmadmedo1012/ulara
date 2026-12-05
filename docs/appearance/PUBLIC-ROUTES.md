# W4 — public pages: recomposition table + first/last scroll-stop (measured)

## T400 — the route-by-route table
This round's visible deltas landed on the traffic-ranked surfaces (DELTA-after.md: 66 cells, 12 perceptible — landing hero station ornament 0.6–9.0%, 404 scene fill 3.6–10.7%, week-strip legibility; CI pixel-baseline regenerated for the landing movers). The recomposition of the 10 guest routes themselves was completed by the r369 template round (T1 Article / T2 Hub / T3 Detail / T4 Showcase / T5 Focus) — this round VERIFIED each one still composes to contract (below) and touched nothing that scored green (never polish the polish).

## T401 — first/last scroll-stop per public route (390px probe, head-in-fold + footer-handoff)
| route | first viewport | last viewport |
|---|---|---|
| / | head-in-fold ✓ (h1 in-fold) | footer-hands ✓ (docH 25842 — the 6-band journey) |
| /colleges | ✓ | ✓ |
| /capabilities | ✓ | ✓ |
| /competitions | ✓ | ✓ |
| /community | ✓ | ✓ |
| /document | ✓ | ✓ |
| /help | ✓ | ✓ |
| /auth | ✓ | ✓ |
| /login | ✓ | ✓ |
| /404 | ✓ | ✓ |
10/10 — every public route opens on its composed head inside the fold and closes handing to the footer (no dead band, no orphan tail).

## T802 — command palette keyboard loop
The palette's keyboard-only loop is pinned by unit law (AppShell-onboarding-palette.test.tsx + CommandPalette-NotificationPanel.test.tsx — green in the 3013-test suite): open/close/arrow/result-nav without a pointer.

## T1102 — print/PDF chrome-free (instrument: print-media emulation + PDF render, /institution)
In print: `.bottom-nav`/`.sidebar`/`.topbar` all display:none, no footer on the sheet, content-only A4 PDF renders (87 KB). The pdf.css print layer owns the chrome-stripping; certificates/transcripts ride the same layer.
