# r391 — r390 evidence PNG → WebP conversion

Reason: the r390 branch pushed `docs/` past the size gate's 100 MB cap (101.1 MB tracked). The 39 PNG evidence files it added were converted to WebP q82 (method 6), references rewritten in the 4 documents that link them, and the originals removed. No evidence was discarded: every file has a WebP twin at the same path.

| file | size |
|---|---|
| `docs/redesign/r390/EVIDENCE/B-round1/hero-1440-light-settled.webp` | 463 KB PNG → 51 KB WebP |
| `docs/redesign/r390/EVIDENCE/lead-home-after/home-1440.webp` | 457 KB PNG → 52 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/entr-1440-t2200.webp` | 456 KB PNG → 51 KB WebP |
| `docs/redesign/r390/EVIDENCE/teacher/before/desktop-dark/page-shot.webp` | 449 KB PNG → 38 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369cta-1440-dark.webp` | 432 KB PNG → 21 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369cta-1440-light.webp` | 430 KB PNG → 22 KB WebP |
| `docs/redesign/r390/EVIDENCE/teacher/before/desktop-light/page-shot.webp` | 417 KB PNG → 49 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/walk/walk-1440-06-login.webp` | 383 KB PNG → 83 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369hero-1440-dark.webp` | 347 KB PNG → 50 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369hero-1440-light.webp` | 347 KB PNG → 49 KB WebP |
| `docs/redesign/r390/EVIDENCE/teacher/before/mobile-dark/page-shot.webp` | 244 KB PNG → 18 KB WebP |
| `docs/redesign/r390/EVIDENCE/teacher/before/mobile-light/page-shot.webp` | 223 KB PNG → 21 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369hero-390-light.webp` | 176 KB PNG → 29 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/walk/walk-390-05-after-submit.webp` | 169 KB PNG → 49 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/dark-thumb-720.webp` | 163 KB PNG → 21 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/hero-390-light-settled.webp` | 160 KB PNG → 21 KB WebP |
| `docs/redesign/r390/EVIDENCE/lead-home-after/home-390.webp` | 157 KB PNG → 20 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369cta-390-light.webp` | 145 KB PNG → 13 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/walk/walk-390-02-register.webp` | 114 KB PNG → 36 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369wallet-1440-dark.webp` | 95 KB PNG → 27 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369wallet-1440-light.webp` | 92 KB PNG → 27 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/thumb-hero-480b.webp` | 85 KB PNG → 12 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369levels-1440-dark.webp` | 79 KB PNG → 23 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369levels-1440-light.webp` | 79 KB PNG → 23 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369levels-390-light.webp` | 72 KB PNG → 22 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369wallet-390-light.webp` | 66 KB PNG → 26 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369today-1440-dark.webp` | 57 KB PNG → 22 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369today-1440-light.webp` | 57 KB PNG → 22 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369today-390-light.webp` | 55 KB PNG → 21 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/thumb-masked-480.webp` | 48 KB PNG → 3 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/marquee-left-zoom.webp` | 26 KB PNG → 4 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/navbrand-zoom.webp` | 19 KB PNG → 2 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369marqueewrap-1440-dark.webp` | 11 KB PNG → 6 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369marqueewrap-1440-light.webp` | 11 KB PNG → 7 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/entr-1440-t1200.webp` | 7 KB PNG → 2 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369marqueewrap-390-light.webp` | 5 KB PNG → 2 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369navbrand-1440-dark.webp` | 3 KB PNG → 1 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369navbrand-1440-light.webp` | 3 KB PNG → 0 KB WebP |
| `docs/redesign/r390/EVIDENCE/B-round1/crops/w369navbrand-390-light.webp` | 1 KB PNG → 0 KB WebP |

Measured after: `docs/` 98,054 KB tracked — size gate GREEN (rules 1, 2, 2b, 3).
