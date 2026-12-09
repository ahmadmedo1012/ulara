/**
 * r405 public-screens — the landing atlas map (agent 1 · ember-landing).
 *
 * One route (`/`), eight bands. `id` is the capture file stem; `sel`
 * is the scroll target. The atlas viewports extend the r404 pair with
 * the W6 finishing set (360 → 1920).
 */
export const SECTIONS = [
  { id: 'hero', sel: '#top' },
  { id: 'product', sel: '#product' },
  { id: 'pillars', sel: '#pillars .r4-bento-grid', selM: '#pillars .r4-bento-grid' },
  /* the story band is a SCRUB: the section top shows its rest state,
     but the state a scroller LIVES in is mid-travel — the frame where
     the notes are aligned and the product skin is rising. */
  { id: 'journey', sel: '#journey', selM: '.w2-story-stage', scroll: 0.45 },
  { id: 'institutions', sel: '#institutions' },
  { id: 'principles', sel: '.w2-principles-list', selM: '.w2-principles-list' },
  { id: 'faq', sel: '.w2-faq-list', selM: '.w2-faq-list' },
  { id: 'footer', sel: '.w2-footer-cta', selM: '.w2-footer-cta' },
]

export const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
]

/** The W6 finishing pass adds these to the two standing viewports. */
export const ATLAS_VIEWPORTS = [
  { name: '360', width: 360, height: 780 },
  { name: '430', width: 430, height: 932 },
  { name: '768', width: 768, height: 1024 },
  { name: '1024', width: 1024, height: 768 },
  { name: '1920', width: 1920, height: 1080 },
]
