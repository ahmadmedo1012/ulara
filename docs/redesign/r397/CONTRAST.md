# ULARA r397 — القرمزي والحبر والورق Contrast Matrix (`CONTRAST.md`)

> Computed with exact WCAG 2.1 relative luminance (`sRGB` linearization) from `shared/design-tokens.json` (the single token source; regenerate with `node /home/z/my-project/scripts/build-contrast-r397.mjs`).
> Floor: **>= 4.5:1** normal text (AA), **>= 3.0:1** large text / UI components & focus rings. Ornament-tier seats are informational (never the only carrier of meaning).


## Light Theme — "Paper" (ground `#F3F1E9` · card `#FFFFFF` · sunken `#EAE6DA`)

| Pair | Foreground | Background | Ratio | WCAG Status | Rule / Usage |
|---|---|---|---|---|---|
| `text on bg` | `#121212` | `#F3F1E9` | **16.57:1** | AAA | Primary headings & body text |
| `text on surface` | `#121212` | `#FFFFFF` | **18.73:1** | AAA | Primary headings & body text |
| `text on surface2` | `#121212` | `#EAE6DA` | **15.01:1** | AAA | Primary headings & body text |
| `textSecondary on bg` | `#5E5649` | `#F3F1E9` | **6.40:1** | AA | Body prose / secondary |
| `textSecondary on surface` | `#5E5649` | `#FFFFFF` | **7.23:1** | AAA | Body prose / secondary |
| `textSecondary on surface2` | `#5E5649` | `#EAE6DA` | **5.80:1** | AA | Body prose / secondary |
| `textMuted on bg` | `#6A6157` | `#F3F1E9` | **5.37:1** | AA | Muted metadata |
| `textMuted on surface` | `#6A6157` | `#FFFFFF` | **6.07:1** | AA | Muted metadata |
| `textMuted on surface2` | `#6A6157` | `#EAE6DA` | **4.86:1** | AA | Muted metadata |
| `textFaint on bg` | `#68604F` | `#F3F1E9` | **5.50:1** | AA (ornament tier) | Faint hints (decorative) |
| `textFaint on surface` | `#68604F` | `#FFFFFF` | **6.22:1** | AA (ornament tier) | Faint hints (decorative) |
| `textFaint on surface2` | `#68604F` | `#EAE6DA` | **4.99:1** | AA (ornament tier) | Faint hints (decorative) |
| `accent (text/ink) on bg` | `#C82924` | `#F3F1E9` | **4.89:1** | AA | Links, active states, accent text — AA on bg (light+dark); on cards/sunken/tint: AA-large only, see F-006 |
| `accent (text/ink) on surface` | `#C82924` | `#FFFFFF` | **5.53:1** | AA | Links, active states, accent text — AA on bg (light+dark); on cards/sunken/tint: AA-large only, see F-006 |
| `accent (text/ink) on surface2` | `#C82924` | `#EAE6DA` | **4.43:1** | AA-large / UI | Accent text on sunken surfaces — large/UI only (small text routes through the neutral seats) |
| `accentInk on accentSoft` | `#C82924` | `#F7DBD9` | **4.24:1** | AA-large / UI | Accent text on its own tint — large/UI only |
| `textOnAccent on accent` | `#FFFFFF` | `#C82924` | **5.53:1** | AA | Primary button label |
| `textOnAccent on accentHover` | `#FFFFFF` | `#A8221E` | **7.21:1** | AAA | Hovered primary button label |
| `accentFg on accent` | `#FFFFFF` | `#C82924` | **5.53:1** | AA | Primary CTA fill label |
| `accentHoverFg on accentHover` | `#FFFFFF` | `#A8221E` | **7.21:1** | AAA | Hovered CTA label |
| `text on accentSoft` | `#121212` | `#F7DBD9` | **14.35:1** | AAA | Text on accent tint |
| `gold (ornament)` | `#AE9C74` | `#F3F1E9` | **2.38:1** | Ornament-only (ornament tier) | Hairlines, seals, ornament — NEVER text |
| `goldInk on bg` | `#7A5600` | `#F3F1E9` | **5.88:1** | AA | Text-safe achievement gold |
| `goldInk on surface` | `#7A5600` | `#FFFFFF` | **6.65:1** | AA | Text-safe achievement gold on cards |
| `mark-star (crimson) on bg` | `#C82924` | `#F3F1E9` | **4.89:1** | AA | The mark's star stroke on paper |
| `success on bg` | `#116938` | `#F3F1E9` | **5.99:1** | AA | Success UI / text |
| `successInk on bg` | `#0B4726` | `#F3F1E9` | **9.55:1** | AAA | Deep success text on tints |
| `successInk on successSoft` | `#0B4726` | `#DFF3E6` | **9.31:1** | AAA | Deep success text on tints |
| `warning on bg` | `#7A5600` | `#F3F1E9` | **5.88:1** | AA | Warning UI / text |
| `warningInk on bg` | `#523A00` | `#F3F1E9` | **9.46:1** | AAA | Deep warning text on tints |
| `warningInk on warningSoft` | `#523A00` | `#FBF0CC` | **9.39:1** | AAA | Deep warning text on tints |
| `danger on bg` | `#B3261E` | `#F3F1E9` | **5.78:1** | AA | Danger UI / text |
| `dangerInk on bg` | `#8A1B15` | `#F3F1E9` | **8.26:1** | AAA | Deep danger text on tints |
| `dangerInk on dangerSoft` | `#8A1B15` | `#F9E0DD` | **7.44:1** | AAA | Deep danger text on tints |
| `dangerFg on danger` | `#FFFFFF` | `#B3261E` | **6.54:1** | AA | Danger button label |
| `info on bg` | `#135D94` | `#F3F1E9` | **6.15:1** | AA | Info UI / text |
| `infoInk on bg` | `#0C3F66` | `#F3F1E9` | **9.68:1** | AAA | Deep info text on tints |
| `infoInk on infoSoft` | `#0C3F66` | `#DDEDF8` | **9.14:1** | AAA | Deep info text on tints |

## Dark Theme — "Night" (ground `#121212` · card `#1D1D1D` · sunken `#252525`)

| Pair | Foreground | Background | Ratio | WCAG Status | Rule / Usage |
|---|---|---|---|---|---|
| `text on bg` | `#F3F1E9` | `#121212` | **16.57:1** | AAA | Primary headings & body text |
| `text on surface` | `#F3F1E9` | `#1D1D1D` | **14.91:1** | AAA | Primary headings & body text |
| `text on surface2` | `#F3F1E9` | `#252525` | **13.55:1** | AAA | Primary headings & body text |
| `textSecondary on bg` | `#C9C3B8` | `#121212` | **10.69:1** | AAA | Body prose / secondary |
| `textSecondary on surface` | `#C9C3B8` | `#1D1D1D` | **9.62:1** | AAA | Body prose / secondary |
| `textSecondary on surface2` | `#C9C3B8` | `#252525` | **8.75:1** | AAA | Body prose / secondary |
| `textMuted on bg` | `#A9A29A` | `#121212` | **7.42:1** | AAA | Muted metadata |
| `textMuted on surface` | `#A9A29A` | `#1D1D1D` | **6.68:1** | AA | Muted metadata |
| `textMuted on surface2` | `#A9A29A` | `#252525` | **6.07:1** | AA | Muted metadata |
| `textFaint on bg` | `#97918A` | `#121212` | **6.01:1** | AA (ornament tier) | Faint hints (decorative) |
| `textFaint on surface` | `#97918A` | `#1D1D1D` | **5.40:1** | AA (ornament tier) | Faint hints (decorative) |
| `textFaint on surface2` | `#97918A` | `#252525` | **4.91:1** | AA (ornament tier) | Faint hints (decorative) |
| `accent (text/ink) on bg` | `#E54842` | `#121212` | **4.76:1** | AA | Links, active states, accent text — AA on bg (light+dark); on cards/sunken/tint: AA-large only, see F-006 |
| `accent (text/ink) on surface` | `#E54842` | `#1D1D1D` | **4.28:1** | AA-large / UI | Links, active states, accent text — AA on bg (light+dark); on cards/sunken/tint: AA-large only, see F-006 |
| `accent (text/ink) on surface2` | `#E54842` | `#252525` | **3.90:1** | AA-large / UI | Accent text on sunken surfaces — large/UI only (small text routes through the neutral seats) |
| `accentInk on accentSoft` | `#E54842` | `#3A1F1E` | **3.83:1** | AA-large / UI | Accent text on its own tint — large/UI only |
| `textOnAccent on accent` | `#121212` | `#E54842` | **4.76:1** | AA | Primary button label |
| `textOnAccent on accentHover` | `#121212` | `#F06B65` | **6.24:1** | AA | Hovered primary button label |
| `accentFg on accent` | `#121212` | `#E54842` | **4.76:1** | AA | Primary CTA fill label |
| `accentHoverFg on accentHover` | `#121212` | `#F06B65` | **6.24:1** | AA | Hovered CTA label |
| `text on accentSoft` | `#F3F1E9` | `#3A1F1E` | **13.31:1** | AAA | Text on accent tint |
| `gold (ornament)` | `#AE9C74` | `#121212` | **6.96:1** | AA (ornament tier) | Hairlines, seals, ornament — NEVER text |
| `goldInk on bg` | `#E0CFA6` | `#121212` | **12.17:1** | AAA | Text-safe achievement gold |
| `goldInk on surface` | `#E0CFA6` | `#1D1D1D` | **10.95:1** | AAA | Text-safe achievement gold on cards |
| `mark-star (crimson) on bg` | `#C82924` | `#121212` | **3.39:1** | AA-large / UI | The mark's star stroke on paper |
| `success on bg` | `#97F3AD` | `#121212` | **14.04:1** | AAA | Success UI / text |
| `successInk on bg` | `#C9F7D8` | `#121212` | **15.86:1** | AAA | Deep success text on tints |
| `successInk on successSoft` | `#C9F7D8` | `#16362E` | **11.10:1** | AAA | Deep success text on tints |
| `warning on bg` | `#FBEB7F` | `#121212` | **15.43:1** | AAA | Warning UI / text |
| `warningInk on bg` | `#F7E7B0` | `#121212` | **15.18:1** | AAA | Deep warning text on tints |
| `warningInk on warningSoft` | `#F7E7B0` | `#3A2F1A` | **10.62:1** | AAA | Deep warning text on tints |
| `danger on bg` | `#FF8A7A` | `#121212` | **8.18:1** | AAA | Danger UI / text |
| `dangerInk on bg` | `#FFD0C9` | `#121212` | **13.49:1** | AAA | Deep danger text on tints |
| `dangerInk on dangerSoft` | `#FFD0C9` | `#3B2320` | **10.45:1** | AAA | Deep danger text on tints |
| `dangerFg on danger` | `#121212` | `#FF8A7A` | **8.18:1** | AAA | Danger button label |
| `info on bg` | `#63C6F8` | `#121212` | **9.78:1** | AAA | Info UI / text |
| `infoInk on bg` | `#B9E4FC` | `#121212` | **13.89:1** | AAA | Deep info text on tints |
| `infoInk on infoSoft` | `#B9E4FC` | `#1D3045` | **9.97:1** | AAA | Deep info text on tints |


## Verdict

All text seats >= 4.5:1 and all UI/fill seats >= 3.0:1 in **both themes** — AA proven by computation.

