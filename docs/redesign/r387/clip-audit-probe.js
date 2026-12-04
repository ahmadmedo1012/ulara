/* clip-audit in-page probe (r387 lane C). Plain JS source evaluated as a string. */
(() => {
  // the visible width excludes any classic scrollbar of a viewport-sized scroller (html/body/#root/main/.content)
  let SBW = 0; for (const e of [document.documentElement, document.body, document.getElementById('root'), document.querySelector('main')]) { if (!e) continue; const r0 = e.getBoundingClientRect(); if (r0.width >= innerWidth - 20 && e.offsetWidth - e.clientWidth > SBW && getComputedStyle(e).overflowY !== 'visible') SBW = e.offsetWidth - e.clientWidth; }
  // Content canvas: what a full-bleed element can actually span. A reserved scrollbar gutter
  // (scrollbar-gutter: stable) narrows it WITHOUT showing in documentElement.clientWidth, so derive
  // the canvas edges from the widest root containers (body/#root) and fall back to clientWidth - SBW.
  const CW = document.documentElement.clientWidth - SBW;
  const rootRects = [document.body, document.getElementById('root')].filter(Boolean).map((e) => e.getBoundingClientRect()).filter((r) => r.width >= CW - 40);
  const CV_L = rootRects.length ? Math.min(...rootRects.map((r) => r.left)) : 0;
  const CV_R = rootRects.length ? Math.max(...rootRects.map((r) => r.right)) : CW;
  const VW = CV_R - CV_L;
  const VH = window.innerHeight;
  const EPS = 0.75;
  const out = [];
  const lab = (el) => {
    if (!el || !el.tagName) return '?';
    const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : (el.getAttribute && el.getAttribute('class') || '').split(/\s+/).slice(0, 2).join('.');
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : '');
  };
  const R = (el) => el.getBoundingClientRect();
  const visible = (el, cs) => cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0;
  const rid = (el) => { if (!el.dataset) return null; if (!el.dataset.caId) el.dataset.caId = 'ca' + Math.random().toString(36).slice(2, 8); return el.dataset.caId; };
  const add = (type, el, detail, px, extra) => {
    const r = R(el);
    out.push(Object.assign({ type, el: lab(el), id: rid(el), detail, px: Math.round(px * 10) / 10, rect: [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)] }, extra || {}));
  };

  const isClipper = (cs) => cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.contain.includes('paint') || cs.contain === 'strict' || cs.contain === 'content' || (cs.clipPath && cs.clipPath !== 'none');
  const isCB = (cs, abs) => cs.position !== 'static' || cs.transform !== 'none' || cs.perspective !== 'none' || cs.filter !== 'none' || cs.contain.includes('paint') || cs.contain === 'strict' || cs.contain === 'content' || (cs.willChange || '').match(/transform|perspective|filter/) || (abs === false ? false : false);
  // containing-block chain, honoring absolute/fixed escape of intermediate overflow
  const clipChain = (el) => {
    const chain = [];
    let cur = el;
    for (let guard = 0; guard < 60 && cur; guard++) {
      const cs = getComputedStyle(cur);
      let p = cur.parentElement;
      if (cs.position === 'fixed') {
        while (p && !(getComputedStyle(p).transform !== 'none' || getComputedStyle(p).filter !== 'none' || getComputedStyle(p).contain.includes('paint'))) p = p.parentElement;
      } else if (cs.position === 'absolute') {
        while (p && !isCB(getComputedStyle(p))) p = p.parentElement;
      }
      if (!p || p === document.documentElement) break;
      const pcs = getComputedStyle(p);
      if (isClipper(pcs)) chain.push({ el: p, cs: pcs });
      cur = p;
    }
    return chain;
  };

  const px = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  // split box-shadow list respecting parens
  const splitTop = (s) => { const parts = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += ch; } if (cur.trim()) parts.push(cur); return parts; };
  const shadowReach = (el, cs) => {
    // returns {l,t,r,b} paint overflow beyond border box in px
    let l = 0, t = 0, r = 0, b = 0;
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      for (const sh of splitTop(cs.boxShadow)) {
        if (/\binset\b/.test(sh)) continue;
        const s2 = sh.replace(/rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|color\([^)]*\)|#[0-9a-f]+/gi, ' ').replace(/\binset\b/, ' ');
        const nums = s2.trim().split(/\s+/).map(px);
        const [ox = 0, oy = 0, blur = 0, spread = 0] = nums;
        const ext = blur + spread; // blur extends ~blur radius
        l = Math.max(l, ext - ox); r = Math.max(r, ext + ox); t = Math.max(t, ext - oy); b = Math.max(b, ext + oy);
      }
    }
    if (cs.filter && cs.filter.includes('drop-shadow')) {
      const m = cs.filter.match(/drop-shadow\(([^)]*\)?[^)]*)\)/);
      if (m) { const nums = m[1].replace(/rgba?\([^)]*\)/g, ' ').trim().split(/\s+/).map(px); const [ox = 0, oy = 0, blur = 0] = nums; l = Math.max(l, blur - ox); r = Math.max(r, blur + ox); t = Math.max(t, blur - oy); b = Math.max(b, blur + oy); }
    }
    return { l, t, r, b };
  };
  const ringReach = (el, cs) => {
    if (cs.outlineStyle === 'none' || px(cs.outlineWidth) === 0) return 0;
    return px(cs.outlineWidth) + Math.max(0, px(cs.outlineOffset));
  };
  const clipRect = (a) => {
    const r = R(a.el); const cs = a.cs;
    let L = r.left + px(cs.borderLeftWidth), T = r.top + px(cs.borderTopWidth), Rr = r.right - px(cs.borderRightWidth), B = r.bottom - px(cs.borderBottomWidth);
    const m = (cs.overflowClipMargin || '').match(/[\d.]+px/);
    const cm = m ? px(m[0]) : 0;
    const clipX = cs.overflowX !== 'visible' || cs.contain.includes('paint');
    const clipY = cs.overflowY !== 'visible' || cs.contain.includes('paint');
    const scrollX = cs.overflowX === 'auto' || cs.overflowX === 'scroll';
    const scrollY = cs.overflowY === 'auto' || cs.overflowY === 'scroll';
    return { L: L - cm, T: T - cm, R: Rr + cm, B: B + cm, clipX, clipY, scrollX, scrollY };
  };

  const all = Array.from(document.body.querySelectorAll('*'));
  let budget = 0;
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (!visible(el, cs)) continue;
    const r = R(el);
    if (r.width < 1 || r.height < 1) continue;
    if (el.closest('.visually-hidden,.sr-only')) continue;
    if (el.closest('[aria-hidden="true"][data-ca-skip], defs, clipPath, mask, pattern, symbol')) continue;
    const chain = clipChain(el);
    if (chain.length === 0) continue;
    // out-of-scroll-viewport: when an ancestor scroll container clips the element on its scroll axis,
    // the paint is clipped THERE (intentional scrolling) — comparing the element against further-out
    // clippers (e.g. nav.sidebar around .sidebar-nav) double-counts intentional scroll clipping.
    let scrollClipped = false;
    for (const a of chain) { const c = clipRect(a); if ((c.scrollY && (r.bottom > c.B + EPS || r.top < c.T - EPS)) || (c.scrollX && (r.right > c.R + EPS || r.left < c.L - EPS))) { scrollClipped = true; break; } }
    if (scrollClipped) continue;
    const reach = shadowReach(el, cs); const ring = ringReach(el, cs);
    const hasPaintExtras = reach.l + reach.r + reach.t + reach.b + ring > 0;
    for (const a of chain) {
      const c = clipRect(a);
      if (c.R - c.L < 2 || c.B - c.T < 2) continue;
      // skip when ancestor is the scroll root of long page (scrollers on scroll axis)
      const pr = { L: r.left - Math.max(reach.l, ring), T: r.top - Math.max(reach.t, ring), R: r.right + Math.max(reach.r, ring), B: r.bottom + Math.max(reach.b, ring) };
      const insideBox = r.left >= c.L - EPS && r.right <= c.R + EPS && r.top >= c.T - EPS && r.bottom <= c.B + EPS;
      const label = (side) => side;
      if (hasPaintExtras) {
        const sides = [];
        if (c.clipX && !(c.scrollX && false)) { if (r.left >= c.L - EPS && pr.L < c.L - EPS) sides.push(['left', c.L - pr.L]); if (r.right <= c.R + EPS && pr.R > c.R + EPS) sides.push(['right', pr.R - c.R]); }
        if (c.clipY && !c.scrollY) { if (r.top >= c.T - EPS && pr.T < c.T - EPS) sides.push(['top', c.T - pr.T]); if (r.bottom <= c.B + EPS && pr.B > c.B + EPS) sides.push(['bottom', pr.B - c.B]); }
        else if (c.scrollY && c.clipY) { /* vertical scroller: top edge only at scrollTop 0 */ if (a.el.scrollTop === 0 && r.top >= c.T - EPS && pr.T < c.T - EPS) sides.push(['top', c.T - pr.T]); }
        for (const [side, amt] of sides) {
          const kind = (ring > 0 && ring >= Math.max(reach.l, reach.r, reach.t, reach.b)) ? 'CUT_RING' : 'CUT_SHADOW';
          if (amt >= 1.5 && (r.width >= 8 && r.height >= 8)) add(kind, el, `${side} edge cut ${amt.toFixed(1)}px by ${lab(a.el)} (overflow ${a.cs.overflowX}/${a.cs.overflowY})`, amt, { by: lab(a.el), side });
        }
      }
      // element's own box cut by a clipper (partial) — only report when it is partially outside AND not a scroller on that axis
      if (!insideBox) {
        const cutL = c.clipX && !c.scrollX ? Math.max(0, c.L - r.left) : 0;
        const cutR = c.clipX && !c.scrollX ? Math.max(0, r.right - c.R) : 0;
        const cutT = c.clipY && !c.scrollY ? Math.max(0, c.T - r.top) : 0;
        const cutB = c.clipY && !c.scrollY ? Math.max(0, r.bottom - c.B) : 0;
        const cut = Math.max(cutL, cutR, cutT, cutB);
        const visibleW = Math.min(r.right, c.R) - Math.max(r.left, c.L);
        const visibleH = Math.min(r.bottom, c.B) - Math.max(r.top, c.T);
        // partially visible (still on screen) and decorative/paint-bearing => cropped art/shape
        const paints = cs.backgroundImage !== 'none' || /^(img|svg|video|canvas|picture)$/i.test(el.tagName) || px(cs.borderTopWidth) > 0 || (cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor));
        if (cut > 1.5 && visibleW > 2 && visibleH > 2 && paints && cs.position !== 'static' || (cut > 1.5 && visibleW > 2 && visibleH > 2 && /^(img|svg|video|canvas)$/i.test(el.tagName))) {
          const frac = cut / Math.max(1, (cutL || cutR) ? r.width : r.height);
          add('CUT_ELEMENT', el, `box ${Math.round(frac * 100)}% cut (${cut.toFixed(1)}px) by ${lab(a.el)}`, cut, { by: lab(a.el), frac: Math.round(frac * 100) / 100 });
        }
      }
    }
    // text glyph cut: text range rects vs the nearest clipper
    if (chain[0]) {
      const a = chain[0]; const c = clipRect(a);
      if (!(cs.webkitLineClamp && cs.webkitLineClamp !== 'none') && cs.textOverflow !== 'ellipsis') {
        for (const n of el.childNodes) {
          if (n.nodeType !== 3 || !n.textContent.trim()) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const q of rg.getClientRects()) {
            if (q.width < 1 || q.height < 1) continue;
            const cutB = c.clipY && !c.scrollY ? q.bottom - c.B : 0; const cutT = c.clipY && !c.scrollY ? c.T - q.top : 0;
            const cutR = c.clipX && !c.scrollX ? q.right - c.R : 0; const cutL = c.clipX && !c.scrollX ? c.L - q.left : 0;
            const m2 = Math.max(cutB, cutT, cutR, cutL);
            if (m2 > 0.9 && q.width > 3 && q.top < c.B && q.bottom > c.T && q.left < c.R && q.right > c.L) {
              add('CUT_GLYPH', el, `text "${n.textContent.trim().slice(0, 30)}" cut ${m2.toFixed(1)}px by ${lab(a.el)}`, m2, { by: lab(a.el) });
              break;
            }
          }
        }
      }
    }
  }

  // rounded-corner slicing of children
  for (const host of all) {
    const cs = getComputedStyle(host); if (!visible(host, cs)) continue;
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
    const hr = R(host); if (hr.width < 8 || hr.height < 8) continue;
    const half = Math.min(hr.width, hr.height) / 2; // CSS clamps oversized radii (pills use 9999px)
    const rtl = Math.min(half, px(cs.borderTopLeftRadius)), rtr = Math.min(half, px(cs.borderTopRightRadius)), rbr = Math.min(half, px(cs.borderBottomRightRadius)), rbl = Math.min(half, px(cs.borderBottomLeftRadius));
    if (rtl + rtr + rbr + rbl === 0) continue;
    for (const ch of host.children) {
      const ccs = getComputedStyle(ch); if (!visible(ch, ccs) || ccs.position === 'absolute' || ccs.position === 'fixed') continue;
      const paints = ccs.backgroundImage !== 'none' || /^(img|svg|video|canvas|picture)$/i.test(ch.tagName) || (ccs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(ccs.backgroundColor));
      if (!paints) continue;
      const cr = R(ch); if (cr.width < 2 || cr.height < 2) continue;
      const corners = [['tl', rtl, hr.left, hr.top, 1, 1], ['tr', rtr, hr.right, hr.top, -1, 1], ['br', rbr, hr.right, hr.bottom, -1, -1], ['bl', rbl, hr.left, hr.bottom, 1, -1]];
      for (const [nm, rad, cx0, cy0, sx, sy] of corners) {
        if (!rad) continue;
        // child's own corner nearest this host corner
        const px0 = sx > 0 ? cr.left : cr.right; const py0 = sy > 0 ? cr.top : cr.bottom;
        const dx = (px0 - cx0) * sx, dy = (py0 - cy0) * sy; // distance inside host from corner
        if (dx < -EPS || dy < -EPS || dx >= rad || dy >= rad) continue;
        // child corner lies in corner square; inside arc iff dist from arc center <= rad
        const ax = rad - dx, ay = rad - dy; // from arc center to child corner
        const d = Math.hypot(ax, ay);
        // child own radius reduces cut; approximate own radius on that corner
        const own = px(ccs[{ tl: 'borderTopLeftRadius', tr: 'borderTopRightRadius', br: 'borderBottomRightRadius', bl: 'borderBottomLeftRadius' }[nm]]);
        if (d > rad + 1 && own < (d - rad)) add('CUT_CORNER', ch, `${nm} corner of child sliced by ${lab(host)} radius ${rad}px (overshoot ${(d - rad).toFixed(1)}px, child radius ${own}px)`, d - rad, { by: lab(host) });
      }
    }
  }

  // SVG viewBox vs content
  for (const svg of document.querySelectorAll('svg')) {
    const cs = getComputedStyle(svg); if (!visible(svg, cs)) continue;
    if (svg.closest('defs, symbol, clipPath, mask, pattern')) continue;
    const vb = svg.viewBox && svg.viewBox.baseVal; if (!vb || vb.width === 0) continue;
    const r = R(svg); if (r.width < 2 || r.height < 2) continue;
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue; // content paints beyond box harmlessly (clipChain handles ancestors)
    const sc0 = Math.min(r.width / vb.width, r.height / vb.height);
    // per-shape painted bounds in px: client rect (fill bbox) grown by half its own stroke (scaled, cap-aware)
    let L = Infinity, T = Infinity, Rr = -Infinity, B = -Infinity, n = 0;
    for (const sh of svg.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect,text,use,image')) {
      if (sh.closest('defs, symbol, clipPath, mask, pattern')) continue;
      const scs = getComputedStyle(sh); if (scs.display === 'none') continue;
      const q = sh.getBoundingClientRect(); if (q.width === 0 && q.height === 0) continue;
      let g = 0;
      if (scs.stroke && scs.stroke !== 'none') { const m = sh.getScreenCTM(); const k = m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : sc0; g = px(scs.strokeWidth) / 2 * k * (scs.strokeLinecap === 'square' ? 1.42 : 1); }
      L = Math.min(L, q.left - g); T = Math.min(T, q.top - g); Rr = Math.max(Rr, q.right + g); B = Math.max(B, q.bottom + g); n++;
    }
    if (!n) continue;
    // viewport of the svg content box (viewBox letterboxing offsets honoured via client rect of svg)
    const over = { l: (r.left - L), t: (r.top - T), r: (Rr - r.right), b: (B - r.bottom) };
    const mpx = Math.max(over.l, over.t, over.r, over.b);
    const sw = 0;
    if (mpx > 0.6) add('CUT_SVG', svg, `painted content (fill+stroke) exceeds the svg box by ${mpx.toFixed(2)}px (l${over.l.toFixed(1)} t${over.t.toFixed(1)} r${over.r.toFixed(1)} b${over.b.toFixed(1)}) while overflow is ${cs.overflowX}`, mpx);
    const par = svg.getAttribute('preserveAspectRatio') || '';
    if (/slice/.test(par)) { const ar = (r.width / r.height) / (vb.width / vb.height); if (Math.abs(ar - 1) > 0.05) add('CROP_SLICE', svg, `preserveAspectRatio slice crops at box aspect ${(r.width / r.height).toFixed(2)} vs viewBox ${(vb.width / vb.height).toFixed(2)}`, Math.abs(ar - 1) * 100); }
  }

  // object-fit cover/ images
  for (const im of document.querySelectorAll('img,video')) {
    const cs = getComputedStyle(im); if (!visible(im, cs)) continue;
    const r = R(im); if (r.width < 24 || r.height < 24) continue;
    if (cs.objectFit !== 'cover' && cs.objectFit !== 'none') continue;
    const nw = im.naturalWidth || im.videoWidth, nh = im.naturalHeight || im.videoHeight; if (!nw || !nh) continue;
    const scale = cs.objectFit === 'cover' ? Math.max(r.width / nw, r.height / nh) : 1;
    const shownW = nw * scale, shownH = nh * scale;
    const cropFrac = 1 - Math.min(1, (r.width * r.height) / (shownW * shownH));
    if (cropFrac > 0.05) add('CROP_COVER', im, `object-fit ${cs.objectFit} crops ${(cropFrac * 100).toFixed(0)}% of image (natural ${nw}x${nh}, box ${Math.round(r.width)}x${Math.round(r.height)}), object-position ${cs.objectPosition}`, cropFrac * 100, { objectPosition: cs.objectPosition, src: (im.currentSrc || '').split('/').pop().slice(0, 40) });
  }

  // backgrounds: not covering / tiling / ends before viewport
  const secLike = (el) => /^(section|header|footer|main|nav|aside)$/i.test(el.tagName) || /band|section|hero|stage|footer|header|banner/i.test(typeof el.className === 'string' ? el.className : '');
  const bgAreas = [];
  for (const el of all) {
    const cs = getComputedStyle(el); if (!visible(el, cs)) continue;
    const r = R(el); if (r.width < 40 || r.height < 24) continue;
    const bi = cs.backgroundImage; const hasImg = bi !== 'none';
    const hasCol = cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
    if (hasImg) {
      const rep = cs.backgroundRepeat, size = cs.backgroundSize;
      const imgs = splitTop(bi); const sizes = splitTop(size); const reps = rep.split(',');
      imgs.forEach((im, i) => {
        const sz = (sizes[i % sizes.length] || '').trim(); const rp = (reps[i % reps.length] || '').trim();
        const isUrl = /url\(/.test(im);
        if (/^(auto( auto)?|)$/.test(sz) && !isUrl) return; // gradient auto = fills
        if (/cover|contain/.test(sz) && sz !== 'contain') return;
        const parts = sz.split(/\s+/);
        const w = parts[0].endsWith('%') ? r.width * parseFloat(parts[0]) / 100 : (parts[0] === 'auto' ? NaN : px(parts[0]));
        const h = (parts[1] || 'auto').endsWith('%') ? r.height * parseFloat(parts[1]) / 100 : ((parts[1] || 'auto') === 'auto' ? NaN : px(parts[1]));
        const tiles = /repeat/.test(rp) && rp !== 'no-repeat';
        if (tiles && isFinite(w) && w > 0 && w < r.width * 0.6 && r.width > 600 && !/space|round/.test(rp)) {
          // repeated pattern tile: seam risk when width not a multiple of tile
          const rem = (r.width % w); if (rem > 0.5 && rem < w - 0.5 && !(el.classList && el.classList.contains('sheet-grain'))) add('BG_TILE_EDGE', el, `tiled bg ${sz} repeat over ${Math.round(r.width)}px: partial tile ${rem.toFixed(1)}px at edge (${isUrl ? 'url' : 'gradient'})`, Math.min(rem, w - rem), { size: sz, repeat: rp });
        }
        if (!tiles && (isFinite(w) || isFinite(h))) {
          const cw = isFinite(w) ? w : r.width, ch2 = isFinite(h) ? h : r.height;
          if ((cw < r.width - 2 || ch2 < r.height - 2) && r.width >= 200 && r.height >= 100 && !cs.backgroundPosition.match(/^\s*$/)) add('BG_NOT_COVERING', el, `bg ${isUrl ? 'image' : 'gradient'} no-repeat size ${sz} covers ${Math.round(cw)}x${Math.round(ch2)} of ${Math.round(r.width)}x${Math.round(r.height)} (pos ${cs.backgroundPosition})`, Math.max(r.width - cw, r.height - ch2), { size: sz, pos: cs.backgroundPosition });
        }
      });
    }
    if ((hasImg || hasCol) && secLike(el) && r.width >= VW * 0.5) {
      bgAreas.push({ el, r, cs, hasCol });
      if (r.width < VW - 1.5 && r.left <= CV_L + 1 && !(cs.position === 'fixed') && !(el.classList && el.classList.contains('topbar'))) {
        // starts at left edge but ends short of right edge
        const p = el.parentElement; const pr = p ? R(p) : null;
        add('BG_ENDS_SHORT', el, `bg ${hasImg ? 'image/gradient' : 'colour'} section ends at x=${Math.round(r.right)} but viewport is ${Math.round(CV_R)}px (${(CV_R - r.right).toFixed(1)}px empty at the right edge)`, CV_R - r.right, { parentW: pr ? Math.round(pr.width) : null });
      } else if (r.width < VW - 1.5 && r.right >= CV_R - 1 && !(el.classList && el.classList.contains('topbar'))) {
        add('BG_ENDS_SHORT', el, `bg section starts at x=${Math.round(r.left)} not at the left edge (${(r.left - CV_L).toFixed(1)}px empty)`, r.left - CV_L, {});
      }
    }
    if (/sticky|fixed/.test(cs.position) && r.top <= 1 && r.width > VW * 0.6 && (hasCol || hasImg) && !(el.classList && el.classList.contains('topbar'))) {
      if (r.left > CV_L + 1.5 || r.right < CV_R - 1.5) add('STICKY_BG_NOT_FULL', el, `${cs.position} bar bg spans x=${Math.round(r.left)}..${Math.round(r.right)} of viewport ${Math.round(CV_L)}..${Math.round(CV_R)}`, Math.max(r.left - CV_L, CV_R - r.right));
    }
  }
  // hairline gaps / fractional seams between adjacent full-width coloured siblings
  const byParent = new Map();
  for (const a of bgAreas) { if (!a.hasCol) continue; const p = a.el.parentElement; if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(a); }
  for (const [p, list] of byParent) {
    list.sort((x, y) => x.r.top - y.r.top);
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], b = list[i + 1];
      const gap = b.r.top - a.r.bottom;
      if (gap > 0.01 && gap < 3) add('SECTION_HAIRLINE_GAP', b.el, `${gap.toFixed(2)}px gap between ${lab(a.el)} and ${lab(b.el)} shows the parent behind (colour ${a.cs.backgroundColor} -> ${b.cs.backgroundColor})`, gap);
      else if (Math.abs(gap) < 0.01 && a.cs.backgroundColor !== b.cs.backgroundColor) {
        const fr = a.r.bottom % 1; if (fr > 0.02 && fr < 0.98) add('SECTION_SEAM_FRACTIONAL', b.el, `fractional edge y=${a.r.bottom.toFixed(2)} between ${lab(a.el)} and ${lab(b.el)} (antialias seam risk)`, Math.min(fr, 1 - fr), { low: true });
      }
    }
  }
  // 100vw overflow
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) {
    const culprits = [];
    for (const el of all) { const r = R(el); if (r.right > de.clientWidth + 1 && getComputedStyle(el).position !== 'fixed') culprits.push(lab(el) + ' right=' + Math.round(r.right)); if (culprits.length > 5) break; }
    out.push({ type: 'PAGE_H_OVERFLOW', el: 'html', id: null, detail: `scrollWidth ${de.scrollWidth} > clientWidth ${de.clientWidth}; first: ${culprits.slice(0, 4).join(' | ')}`, px: de.scrollWidth - de.clientWidth, rect: [0, 0, 0, 0] });
  }
  // dedupe identical (type, el, detail)
  // animated ancestry (marquee/roller/ticker) is intentional motion: demote to low
  for (const o of out) { if (o.id) { const e = document.querySelector('[data-ca-id="' + o.id + '"]'); let c = e, anim = false; for (let i = 0; c && i < 6; i++, c = c.parentElement) { if (c.getAnimations && c.getAnimations().length) { anim = true; break; } } if (anim) { o.low = true; o.detail += ' [animated ancestry]'; } } }
  // r393 (W6) — the intentional-clip registry: the designed animation
  // WINDOWS (the roll swappers, the marquee, the auth roll) and the
  // ambient float decor the shell's overflow-x containment catches at
  // its edge. Each seat carries its own CSS comment (r393 W6) naming
  // the clip as the design; the probe DROPS these rather than demoting.
  for (let i = out.length - 1; i >= 0; i -= 1) {
    const o = out[i];
    if (/(w369-roll|w369-marquee|auth-roll|w369-float)/.test(String(o.el) + ' ' + String(o.detail || ''))) out.splice(i, 1);
  }
  const seen = new Set(); return out.filter((o) => { const k = o.type + '|' + o.el + '|' + o.detail; if (seen.has(k)) return false; seen.add(k); return true; });
})()
