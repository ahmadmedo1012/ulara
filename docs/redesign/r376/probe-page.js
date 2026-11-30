/**
 * r376 sweep — the in-page probe. Plain JS, called as `(${src})(width)`.
 *
 * It returns, for one rendered page:
 *   overflow          px of horizontal document overflow
 *   scrollHeight      document height (the phone-length metric)
 *   textOverText[]    two visible text runs whose LINE boxes intersect
 *   covered[]         a control under a fixed layer (nav/toast/banner)
 *   small24[]         a target below WCAG 2.2 AA (24px)
 *   small44[]         a target below the round-1 floor (44px)
 *   unnamedIcon[]     an icon-only control with no accessible name
 *   crash[]           NaN / undefined / [object Object] reaching the DOM
 *   mixedNumerals[]   Arabic-Indic and Latin digits in one string
 *   percentOdd[]      %٪ doubled, orphan ٪, or «-0»
 *   headings, h1[]    the outline, so a page with none is visible
 *   fontsOk           document.fonts.status === 'loaded'
 *   cls               cumulative layout shift (hadRecentInput excluded)
 *   container         'content' (the role shell's inner .content scroller)
 *                     or 'document' (guest pages) — D05/r379: role pages
 *                     scroll inside .content, never the document, so the
 *                     document height is viewport height there and blind
 *   scrollHeight      the CONTAINER's height (the phone-length metric)
 *   docScrollHeight   the document's own height, kept for audit
 *   containerClientHeight / screens
 *   elementCountTotal / textBlockCountTotal
 *                     visible content elements / distinct text-parent
 *                     blocks in the content scope (.content-inner, else
 *                     main, else body)
 *   elementsPerScreen / textBlocksPerViewport
 *                     those totals averaged over max(1, screens)
 *   minGapPx          tightest inter-block gap in the first screen
 *                     (null when <2 blocks there), textBlocksFirstScreen
 *   crowded/crowdedReasons
 *                     the D05 lens — thresholds mirror frontend/src/lib/
 *                     density.ts (22 text / 70 elements; minGapPx is a
 *                     reported triage number, not a verdict). P2
 *                     inventory, never a gate.
 *
 * Ported from docs/redesign/r369/audit-authed.mjs (the r369 instruments are
 * the authority on what "overlap" means: leaf text LINE boxes clipped to
 * their scrollport, fixed layers only for the covering check, WCAG 2.5.8's
 * inline-text exemption for target size).
 */
(function r376Probe(width) {
  const out = {
    overflow: 0,
    scrollHeight: 0,
    docScrollHeight: 0,
    container: 'document',
    containerScrollHeight: 0,
    containerClientHeight: 0,
    screens: 1,
    elementCountTotal: 0,
    textBlockCountTotal: 0,
    elementsPerScreen: 0,
    textBlocksPerViewport: 0,
    minGapPx: null,
    textBlocksFirstScreen: 0,
    crowded: false,
    crowdedReasons: [],
    textOverText: [],
    covered: [],
    small24: [],
    small44: [],
    unnamedIcon: [],
    crash: [],
    mixedNumerals: [],
    percentOdd: [],
    headings: 0,
    h1: [],
    fontsOk: true,
    cls: 0,
  };
  out.cls = Number((window.__r376cls || 0).toFixed(4));
  /* D05 (r379): the real scroller. AppShell bounds .has-shell to 100dvh so
     .content is the page for signed-in roles; guest pages scroll the
     document. Reading the document height on a role page returns the
     viewport, so every crowding metric was blind. The choice mirrors
     frontend/src/lib/density.ts resolveContainerGeometry. */
  var shellEl = document.querySelector('.has-shell .content') || document.querySelector('.content');
  out.docScrollHeight = document.documentElement.scrollHeight;
  if (shellEl && shellEl.scrollHeight > 0 && shellEl.clientHeight > 0) {
    out.container = 'content';
    out.containerScrollHeight = shellEl.scrollHeight;
    out.containerClientHeight = shellEl.clientHeight;
  } else {
    out.container = 'document';
    out.containerScrollHeight = out.docScrollHeight;
    out.containerClientHeight = window.innerHeight;
  }
  out.scrollHeight = out.containerScrollHeight;
  var screensRaw = out.containerScrollHeight / Math.max(1, out.containerClientHeight);
  out.screens = Math.round(screensRaw * 100) / 100;
  var screensEff = Math.max(1, out.screens);
  out.overflow = Math.max(0, document.documentElement.scrollWidth - width);

  const area = (a, b) =>
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

  /* ── text nodes, clipped to their scrollport, as LINE boxes ───── */
  const text = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let guard = 0;
  while (walker.nextNode() && guard < 2500) {
    guard += 1;
    const node = walker.currentNode;
    const t = (node.textContent || '').trim();
    if (t.length < 3) continue;
    const el = node.parentElement;
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    if (el.closest('.visually-hidden, [aria-hidden="true"], .sr-only, script, style')) continue;
    /* r376 — the app CHROME is not content: a sidebar label and a table
       header can share a pixel band under a stacked drawer without any
       reader ever seeing two texts collide. Overlap is measured between
       content runs only. */
    if (el.closest('nav, .sidebar, .bottom-nav, [role="navigation"], .topbar, .topbar-actions, .search-dropdown, .notif-panel-list')) continue;
    const closed = el.closest('details:not([open])');
    if (closed && !el.closest('summary')) continue;
    let r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    let sc = el.parentElement;
    while (sc) {
      const ov = getComputedStyle(sc).overflowY;
      if (ov === 'auto' || ov === 'scroll') {
        const sr = sc.getBoundingClientRect();
        r = new DOMRect(
          Math.max(r.left, sr.left),
          Math.max(r.top, sr.top),
          Math.max(0, Math.min(r.right, sr.right) - Math.max(r.left, sr.left)),
          Math.max(0, Math.min(r.bottom, sr.bottom) - Math.max(r.top, sr.top)),
        );
        break;
      }
      sc = sc.parentElement;
    }
    if (r.width < 8 || r.height < 8) continue;
    /* off-canvas chrome (the phone sidebar parked outside the viewport)
       cannot overlap what the reader sees — measure only paint that is
       inside the viewport's horizontal band. */
    if (r.left > window.innerWidth || r.right < 0) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rawLines = Array.from(range.getClientRects()).filter((q) => q.width >= 2 && q.height >= 2);
    const lines = rawLines.map(
      (q) =>
        new DOMRect(
          Math.max(q.left, r.left),
          Math.max(q.top, r.top),
          Math.max(0, Math.min(q.right, r.right) - Math.max(q.left, r.left)),
          Math.max(0, Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top)),
        ),
    );
    /* rawLines (unclipped) feed the D05 density ink-gap below. */
    text.push({ el: el, r: r, lines: lines, rawLines: rawLines, t: t.slice(0, 28) });
  }

  for (let i = 0; i < text.length && out.textOverText.length < 6; i += 1) {
    const a = text[i];
    if (a.r.bottom < 0 || a.r.top > window.innerHeight * 4) continue;
    for (let j = i + 1; j < text.length; j += 1) {
      const b = text[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (b.r.bottom < 0 || b.r.top > window.innerHeight * 4) continue;
      let hit = false;
      for (const la of a.lines) {
        for (const lb of b.lines) {
          const ov = area(la, lb);
          const min = Math.min(la.width * la.height, lb.width * lb.height);
          if (min > 0 && ov / min > 0.35) hit = true;
        }
      }
      if (hit) {
        out.textOverText.push(a.t + ' ∩ ' + b.t);
        break;
      }
    }
  }

  /* ── a fixed layer covering a control ─────────────────────────── */
  /* r376 — the app's own CHROME is not an obstruction: the topbar and the
   * mobile bottom dock are the frame the content scrolls inside, and the
   * shell reserves their band at the end of every page (base.css 78px +
   * safe-area). A toast, a consent banner or a dialog floating over a
   * control IS a defect; a navigation dock is how the product works. */
  const isChrome = (el) =>
    el.tagName === 'NAV' ||
    el.getAttribute('role') === 'navigation' ||
    /(^|\s)(bottom-nav|topbar|app-header|shell-topbar)(\s|$)/.test(String(el.className));
  const fixed = Array.from(document.querySelectorAll('body *')).filter((el) => {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed') return false;
    if (cs.pointerEvents === 'none' || cs.visibility === 'hidden') return false;
    if (isChrome(el)) return false;
    const r = el.getBoundingClientRect();
    return r.height > 20 && r.width > 40;
  });
  const controls = Array.from(document.querySelectorAll('a, button, [role="button"]'));
  for (const layer of fixed) {
    const lr = layer.getBoundingClientRect();
    for (const ctl of controls) {
      if (layer.contains(ctl) || ctl.contains(layer)) continue;
      const cr = ctl.getBoundingClientRect();
      if (cr.width === 0 || cr.height === 0) continue;
      if (cr.bottom < 0 || cr.top > window.innerHeight) continue;
      if (area(lr, cr) / (cr.width * cr.height) > 0.25) {
        out.covered.push(
          String(ctl.textContent || ctl.className)
            .trim()
            .slice(0, 20) + ' under ' + String(layer.className).slice(0, 26),
        );
      }
    }
  }

  /* ── target size (WCAG 2.2 AA 24px; round-1 floor 44px as P2) ─── */
  for (const ctl of controls) {
    const r = ctl.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(ctl);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (ctl.closest('p, li, .visually-hidden, [aria-hidden="true"]')) continue;
    const label = (ctl.getAttribute('aria-label') || ctl.textContent || '').trim();
    if (!label && !ctl.querySelector('svg,img')) continue;
    if (!label) out.unnamedIcon.push(String(ctl.className).slice(0, 30) || ctl.tagName);
    const inline = cs.display === 'inline' && ctl.closest('p, li, td');
    if (inline) continue;
    const name = label.slice(0, 18) || ctl.tagName;
    if (r.height < 24 || r.width < 24) out.small24.push(name + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    else if (r.height < 44 || (r.width < 44 && !label)) out.small44.push(name + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
  }

  /* ── headings + numerals ──────────────────────────────────────── */
  out.headings = document.querySelectorAll('h1,h2,h3,h4,h5,h6').length;
  out.h1 = Array.from(document.querySelectorAll('h1')).map((h) => (h.textContent || '').trim().slice(0, 40));

  const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/;
  const LATIN_DIGIT = /[0-9]/;
  const CRASH = /\b(NaN|Infinity|undefined|\[object Object\])\b/;
  const seenText = new Set();
  for (const item of text) {
    const t = (item.el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!t || seenText.has(t) || t.length > 160) continue;
    seenText.add(t);
    if (CRASH.test(t)) out.crash.push(t.slice(0, 60));
    if (ARABIC_DIGITS.test(t) && LATIN_DIGIT.test(t)) out.mixedNumerals.push(t.slice(0, 60));
    if (/٪٪|٪%|%٪/.test(t) || /(^|\s)٪/.test(t) || /(^|[^\d])-0(\s|$|٪|%)/.test(t)) {
      out.percentOdd.push(t.slice(0, 60));
    }
  }

  /* ── D05 density:visible content elements + text blocks per screen.
     Scope is .content-inner (else main, else body) so sidebar/topbar/dock
     never inflate a page's numbers. Thresholds mirror
     frontend/src/lib/density.ts (CROWD_* constants). P2 lens only. */
  var scopeEl = document.querySelector('.content-inner') || document.querySelector('main') || document.body;
  var elCount = 0;
  if (scopeEl) {
    var cand = Array.from(scopeEl.querySelectorAll('*'));
    for (var ei = 0; ei < cand.length; ei += 1) {
      var eEl = cand[ei];
      var er = eEl.getBoundingClientRect();
      if (er.width < 8 || er.height < 8) continue;
      var ecs = getComputedStyle(eEl);
      if (ecs.display === 'none' || ecs.visibility === 'hidden' || Number(ecs.opacity) === 0) continue;
      if (eEl.closest('script, style, noscript, template, [hidden]')) continue;
      elCount += 1;
    }
  }
  /* Ink unions, not box rects: the gap between stacked LIST rows reads
     0 by box (adjacent li boxes) but the real text-to-text spacing is the
     rows' padding. The union of a block's (unclipped) text lines is the
     air a reader actually sees. */
  var blockParents = new Set();
  var firstRects = [];
  var vh = window.innerHeight;
  for (var bi = 0; bi < text.length; bi += 1) {
    var bEl = text[bi].el;
    if (blockParents.has(bEl)) continue;
    blockParents.add(bEl);
    var inkTop = Infinity;
    var inkBottom = -Infinity;
    for (var li2 = 0; li2 < text[bi].rawLines.length; li2 += 1) {
      if (text[bi].rawLines[li2].top < inkTop) inkTop = text[bi].rawLines[li2].top;
      if (text[bi].rawLines[li2].bottom > inkBottom) inkBottom = text[bi].rawLines[li2].bottom;
    }
    if (inkBottom === -Infinity) continue;
    if (inkBottom - inkTop < 2) continue;
    if (inkBottom > 0 && inkTop < vh) firstRects.push({ top: inkTop, bottom: inkBottom });
  }
  out.elementCountTotal = elCount;
  out.textBlockCountTotal = blockParents.size;
  firstRects.sort(function (a, b) { return a.top - b.top; });
  out.textBlocksFirstScreen = firstRects.length;
  /* Cursor walk (mirrors density.ts minGapFromRects): only non-negative
     gaps count — a text parent nested inside a block is not an air gap. */
  if (firstRects.length >= 2) {
    var best = Infinity;
    var cursor = -Infinity;
    for (var gi = 0; gi < firstRects.length; gi += 1) {
      var gap = firstRects[gi].top - cursor;
      if (cursor !== -Infinity && gap >= 0 && gap < best) best = gap;
      if (firstRects[gi].bottom > cursor) cursor = firstRects[gi].bottom;
    }
    out.minGapPx = best === Infinity ? null : Math.round(best);
  } else {
    out.minGapPx = null;
  }
  var epsRaw = elCount / screensEff;
  var tbpRaw = blockParents.size / screensEff;
  out.elementsPerScreen = Math.round(epsRaw);
  out.textBlocksPerViewport = Math.round(tbpRaw * 10) / 10;
  /* minGapPx is a reported triage number only (KPI number-over-label
     stacks read 0px by design); crowded means the averages (mirror
     frontend/src/lib/density.ts). */
  var reasons = [];
  if (tbpRaw >= 22) reasons.push('text ' + tbpRaw.toFixed(1) + '/viewport ≥ 22');
  if (epsRaw >= 70) reasons.push('elements ' + epsRaw.toFixed(1) + '/screen ≥ 70');
  out.crowded = reasons.length > 0;
  out.crowdedReasons = reasons;

  out.fontsOk = document.fonts.status === 'loaded';
  return out;
})
