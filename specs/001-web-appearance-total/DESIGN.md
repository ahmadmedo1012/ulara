
## Session 2-3 additions (r397 web lane)
- **Keyboard dock law**: a phone dock fixed to the layout viewport must dock away while the software keyboard is open (visualViewport delta >150px), and content clearance relaxes to the safe-area rung — the dock never floats above the keyboard (useKeyboardDockHide + `.has-keyboard-open`).
- **Capture honesty law**: headless Chromium pauses composited (transform/opacity) animations for offscreen elements at t=0 — capture instruments must scroll-through + settle before screenshotting, and reviewers must not read that state as a contrast defect.
- **AT-mirror pattern**: the 1px-width tables that overflow-detectors flag are the visually-hidden screen-reader mirrors of card/list views (the honest-data pattern) — auditors whitelist them.
- **Empty-state placeholder strips are user-visible copy**: Arabic-first everywhere (the NO INSTITUTION → «لا مؤسسة» fix).
