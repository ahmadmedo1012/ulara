# Checklist — Public Site + Brand (Lane 2)

## Contract compliance
- [ ] `world-contract.css` byte-identical (re-diff against brief before final commit)
- [ ] All colors via `--w-*` tokens; amber never small text on paper; royal = links/info
- [ ] Radii/spacing/type/motion only from `--w-*`; no letter-spacing on Arabic
- [ ] Tactile press on every button/link/card/chip/tab/row/toggle/nav item (≤100 ms)
- [ ] Every state change animates on contract easing; reduced-motion = instant

## Behaviour
- [ ] `vite build` green at every push
- [ ] Funnel test (rewritten): 5 register doors + 5 login doors + menu sections-only +
      404 way-back + warm-up both auth boundaries — green
- [ ] Login/register forms submit; routing intact; no console errors

## Robustness
- [ ] 280→2560 no horizontal scroll/overlap; 200 % text; long Arabic strings
- [ ] Light + dark AA contrast; one focus ring visible everywhere
- [ ] CLS ≤ 0.05; LCP ≤ 2.5 s mobile; p95 frame ≤ 24 ms @4× CPU + touch swipe
- [ ] Native scroll on touch; sticky bars respect safe areas; dvh/svh

## Honesty
- [ ] No copied assets; no fake logos/testimonials; numbers from fixtures or marked
- [ ] Placeholder scan clean (XXX/TODO/待补充/【】)
