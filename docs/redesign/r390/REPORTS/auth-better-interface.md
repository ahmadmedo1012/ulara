# better-interface — auth `/auth`, `/auth/register`, forgot, reset (r390)
## Before (measured)
1. **moderate · UI polish** — `boxedGroups`: register `auth-card` held 3 boxed blocks (2 role cards + invitation note); `/auth` portal card held 12 boxed demo pills.
2. **moderate · colour (identity)** — «نسيت كلمة المرور؟» rode `--gold-ink` (amber) — links are not the amber signal's role (B0 deviation row).
3. **minor · writing** — English placeholder `example@email.com` ×4 across the auth family.
## After (verified re-shoot `/tmp/r390-shots/pub3/{auth,auth_register}`)
- Role cards → tinted rows (states deepen the tint), invitation note → tint callout, demo pills → quiet row actions; lint clean.
- Forgot link now rides `--accent-ink` (the product's text-safe link ink, same as every other link — verified computed rgb(30,26,60)); amber returns to its one signal role (the eyebrow).
- Placeholders → `name@university.ly` (house `@test.ly` market, Latin-as-format like `••••`).
- Numerals: verified all-Latin, consistent on the stepper (B's mixed-numerals note not reproducible at head).
## Pending (next slice): state-machine walk of the 4 flows + `break` stress (long Arabic names, network failure, 200% text) — LEDGER-lead NEXT.
