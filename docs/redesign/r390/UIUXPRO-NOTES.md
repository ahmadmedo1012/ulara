# r390 UIUXPRO-NOTES — what the database was asked, and what was kept

`ui-ux-pro-max` is a database to consult, never an authority over ULARA's
tokens. Every query below was actually run from the repo root.

## Queries run

| # | command | output kept |
|---|---|---|
| 1 | `python3 .agents/skills/ui-ux-pro-max/scripts/search.py "university learning platform dashboard" --design-system` | pattern **Product Demo + Features**; style **AI-Native UI** |
| 2 | `… "calm academic university" --domain style --rtl` | **Fluent 2** (calm, rounded, tokenized, cross-platform) |

## Adopted

- **Product Demo + Features** validates the hero decision already taken: an
  interactive demo only when it explains value better than static media, with
  captions, visible play/pause, a non-video fallback, no autoplay under reduced
  motion, and pause when offscreen. The home page already satisfies the fallback
  and reduced-motion parts (the phone mock is static markup, the tour dialog is
  opt-in); the "pause when hidden" rule is still to be verified for the marquee
  and ambient loops.
- **Fluent 2's accessibility envelope** — `contrast-text-4.5`, `keyboard`,
  `visible-focus`, `reduced-motion` — matches the repo's existing contracts; it
  is recorded as confirmation, not as a new rule.
- **Standardized corners + semantic tokens** — already the law here
  (`--r-*`, `--st-r-*`, token gates).

## Rejected (with reason)

| suggestion | why rejected |
|---|---|
| style **AI-Native UI** as the direction | ULARA's identity is warm paper + indigo ink + amber signal, an academic institution — an AI-native look would overwrite `DESIGN.md`; the tokens win |
| Fluent 2 as a *visual* system | platform-adaptive Microsoft grammar conflicts with the Baloo Bhaijaan 2 / 22px / duotone identity; only its accessibility envelope is useful |
| palette / font suggestions from the style rows | never applied — colour and type come from `shared/design-tokens.json` |

## Correction to remember

`--rtl` is only valid with `--domain style` or `--domain product`; with `--domain
ux` the script errors out. Use `--rtl` on style/product and `--domain ux`
separately.
