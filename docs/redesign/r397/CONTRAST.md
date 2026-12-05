# ULARA r397 — Ink & Lapis Contrast Matrix (`CONTRAST.md`)

> Computed with exact WCAG 2.1 relative luminance (`sRGB` linearization).
> Floor: **>= 4.5:1** normal text (AA), **>= 3.0:1** large text / UI components & hairlines.

## Light Theme — "Paper" (`#F6F0E4` / `#EFE7D6` / `#E6DCC6`)

| Pair | Foreground | Background | Ratio | WCAG Status | Rule / Usage |
|---|---|---|---|---|---|
| `ink-900` on `paper-0` | `#0E1020` | `#F6F0E4` | **16.61:1** | AAA | Primary headings & body text |
| `ink-700` on `paper-0` | `#23263D` | `#F6F0E4` | **13.07:1** | AAA | Body prose |
| `ink-500` on `paper-0` | `#51556B` | `#F6F0E4` | **6.47:1** | AA | Secondary text |
| `ink-500` on `paper-2` | `#51556B` | `#E6DCC6` | **5.39:1** | AA | Secondary text on sunken inputs |
| `ink-400` on `paper-0` | `#5B5F75` | `#F6F0E4` | **5.54:1** | AA | Calibrated muted text (from `#646880` which was 4.45:1 on `paper-1`) |
| `ink-400` on `paper-1` | `#5B5F75` | `#EFE7D6` | **5.11:1** | AA | Muted text on cards |
| `lapis-600` on `paper-0` | `#1E3FD0` | `#F6F0E4` | **6.91:1** | AA | Links & brand accent text |
| `lapis-600` on `paper-1` | `#1E3FD0` | `#EFE7D6` | **6.38:1** | AA | Links on cards |
| `paper-0` on `lapis-600` | `#F6F0E4` | `#1E3FD0` | **6.91:1** | AA | Primary CTA button & flat lapis fields |
| `paper-0` on `lapis-700` | `#F6F0E4` | `#1631A8` | **9.08:1** | AAA | Primary button hover |
| `paper-0` on `lapis-800` | `#F6F0E4` | `#0F2378` | **12.08:1** | AAA | Deep lapis panels |
| `ink-900` on `lapis-100` | `#0E1020` | `#DCE3FB` | **14.75:1** | AAA | Selected / tint chips |
| `lapis-700` on `lapis-100` | `#1631A8` | `#DCE3FB` | **8.06:1** | AAA | Deep text on lapis tint |
| `gold-700` on `paper-0` | `#7A5A12` | `#F6F0E4` | **5.61:1** | AA | Text-safe gold |
| `gold-700` on `paper-1` | `#7A5A12` | `#EFE7D6` | **5.18:1** | AA | Text-safe gold on cards |
| `gold-500` on `paper-0` | `#C9A24B` | `#F6F0E4` | **2.11:1** | Ornament-only | **NEVER text** — hairlines, seals, ornament only |
| `gold-500` on `lapis-600` | `#C9A24B` | `#1E3FD0` | **3.27:1** | AA-large / UI | Hairlines & seals on lapis fields |
| `cinnabar-600` on `paper-0` | `#C23B22` | `#F6F0E4` | **4.69:1** | AA | Cinnabar seal / danger on paper-0 |
| `cinnabar-700` on `paper-1/2` | `#B2321B` | `#EFE7D6` / `#E6DCC6` | **5.07:1 / 4.58:1** | AA | Calibrated `dangerInk` for all paper surfaces |
| `paper-0` on `cinnabar-600` | `#F6F0E4` | `#C23B22` | **4.69:1** | AA | Destructive button label |
| `success` on `paper-0` | `#1F7A55` | `#F6F0E4` | **4.66:1** | AA | Success UI / text (`successInk` `#175E41` = 5.68:1 on `paper-2`) |
| `warning-ink` on `paper-0/1` | `#875A08` | `#F6F0E4` / `#EFE7D6` | **5.29:1 / 4.88:1** | AA | Calibrated `warningInk` (from `#9A6A12` which was 4.16:1) |

## Dark Theme — "Night Ink" (`#0B0D1A` / `#11142A` / `#181C38`)

| Pair | Foreground | Background | Ratio | WCAG Status | Rule / Usage |
|---|---|---|---|---|---|
| `text` on `night-0` | `#F1EADB` | `#0B0D1A` | **16.13:1** | AAA | Primary headings & body |
| `text` on `night-1` | `#F1EADB` | `#11142A` | **15.15:1** | AAA | Text on cards |
| `text` on `night-2` | `#F1EADB` | `#181C38` | **13.89:1** | AAA | Text on raised/inputs |
| `text-sec` on `night-0/2` | `#B8B6C6` | `#0B0D1A` / `#181C38` | **9.70:1 / 8.36:1** | AAA | Secondary & muted text |
| `lapis-night` on `night-0/1` | `#6F8DFF` | `#0B0D1A` / `#11142A` | **6.38:1 / 5.99:1** | AA | Links & focus rings |
| `night-0` on `lapis-night` | `#0B0D1A` | `#6F8DFF` | **6.38:1** | AA | Primary CTA on dark |
| `paper-0` on `lapis-field` | `#F6F0E4` | `#2742C9` | **6.83:1** | AA | Flat lapis hero/story fields |
| `gold` on `night-0` | `#D8B65A` | `#0B0D1A` | **9.90:1** | AAA | Gold hairlines & ornament |
| `cinnabar` on `night-0` | `#FF6B4F` | `#0B0D1A` | **6.87:1** | AA | Cinnabar seal / danger text |
| `night-0` on `cinnabar` | `#0B0D1A` | `#FF6B4F` | **6.87:1** | AA | Destructive button label |
