/**
 * SheetFrame / SheetGrain — the authenticated app joins the drawing-sheet
 * system (R319 · C2-G2, §C3 of the board: "the shared shell first — it
 * fixes ~80% of screens at once").
 *
 * The landing (landing.css .sheet-frame) and the guest doors (auth.css
 * .auth-frame + GuestSheetChrome) already seat the app's public faces on
 * the ds sheet: a 1px hairline frame at the 7px viewport inset (the
 * reference's measured frame constant, identical at 1440/768/390), the
 * 10×10 mono corner plus-marks, and the measured paper-grain film
 * (the R344 C-6 inline feTurbulence data-URIs — 256px multiply film-grain tile +
 * the 24px dotted micro-grid). This component carries THAT grammar to
 * every AUTHENTICATED route: the whole viewport becomes the sheet.
 *
 * Class names are the gate's contracts (scripts/r319/gate.mjs §E-12):
 * · `.sheet-frame` — material/frame reads position:fixed + 7px insets.
 * · `.sheet-grain` — material/grain matches [class*="grain"].
 *
 * Mount seat: DIRECT children of AppShell's .has-shell (never inside
 * PageTransition — polish.css's page-enter keeps a fill-both transform
 * on .content-inner that would trap fixed descendants; the
 * GuestSheetChrome portal lesson, avoided by construction).
 *
 * Decorative only: aria-hidden + pointer-transparent. No motion — the
 * grain and the frame are static texture (the RM belt has nothing to
 * collapse here). z ladder: grain 0 (under content, over the paper
 * ground) · frame 150 (above the topbar band so the sheet's edge reads
 * at every scroll seat, below popover/drawer/modal/toast — the
 * reference draws its .main-deco frame above all content too).
 */
import { RegCross } from '../patterns/RegCross';

export function SheetFrame() {
  return (
    <div className="sheet-frame" aria-hidden="true">
      {/* P3/r363 (B1): the marks draw from the ONE RegCross primitive
          (13px hollow-center crosshair, hairline ink) — the
          .sheet-mark marker class stays for the r319-shell-chrome
          e2e seat; the primitive's corner register carries the
          physical anchors + the centered-on-corner translate (the
          auth-mark RTL note lives there). The spans are EMPTY —
          the crosshair is two CSS bars, no glyph text at all. */}
      <RegCross className="sheet-mark" corner="tl" />
      <RegCross className="sheet-mark" corner="tr" />
      <RegCross className="sheet-mark" corner="bl" />
      <RegCross className="sheet-mark" corner="br" />
    </div>
  );
}
