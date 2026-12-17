# SECURITY-FINDINGS.md — static audit r426 (offline, no network)

> Short honest list of residual security risks found by a static sweep of
> `frontend/src`, `backend/src`, `apps/mobile/src`, `vercel.json`. Findings
> only — no code changed by this audit. Method: `security-and-hardening` skill.

## Posture verified (already hardened — measured, not assumed)

- XSS: the only `dangerouslySetInnerHTML` site (`student/LibraryPage.tsx`)
  runs through `sanitizeSnippetHtml` — allowlist keeps bare `<mark>` only,
  every other `<` is escaped. AI replies are de-markdowned (`aiReplyFormat.ts`).
- SSRF: provider fetches use env config (`lib/ai.ts`, `buildTranscriptionRequest`);
  media URLs pass `lib/sanctioned-url.ts` allowlist. No `res.redirect(req…)` open redirects found.
- Injection: Prisma parameterized; `env.ts` is zod-validated at boot; PDF transfers
  capped by `lib/pdf-limits.ts`; upload guards exist (`upload-guard.test.ts`).
- Auth: bcrypt hashing; refresh rotation + change-password limiters tested;
  `errorHandler` returns 500 with no internal leak; 4xx never raise alert rows.
- Headers: strict CSP (script-src hashed), HSTS, COOP, Referrer-Policy, Permissions-Policy
  in `vercel.json` + `backend/src/app.ts`; CORS is an env allowlist (not `*`).
- Links: every `target="_blank"` carries `rel="noopener|noreferrer"`.
- Secrets: no `.env` tracked (only `.env.example`); no tokens in committed files.

## Residual findings (recorded, not fixed — each needs owner/network or a design change)

1. **Access token in client-accessible storage.** Web persists the short-TTL access
   token to `localStorage` (`stores/auth.store.ts`); the mobile static-web build mirrors
   it via AsyncStorage (`lib/tokenStorage.ts`). Mitigations already in place: short TTL,
   refresh rotation, strict CSP. Residual: an XSS could read the token. Upgrading to
   httpOnly cookies changes auth semantics — owner decision, not a safe static fix.
2. **CSP `style-src 'unsafe-inline'` — RESOLVED r441 (TD-12's completion).**
   The style axis is fully tightened in one change: the two static `<style>`
   blocks in index.html are sha256-pinned via `style-src-elem`, the attribute
   seat is closed (`style-src-attr 'none'` — every React style write rides
   CSSOM, measured by the r441 walk), Logo.tsx's per-instance `<style>`
   moved to the static sheet `src/brand/logo.css`, scrollLock's injected
   rule moved to base.css, and `check-csp-hash.sh` verifies the two style
   pins in app.ts + vercel.json like the script pins.
3. **IP-keyed rate limiters are in-memory per instance.** `rateLimit.ts` documents the
   Render topology (probe-verified). On Vercel serverless each invocation starts fresh,
   so the global/auth IP limiters may never fire across invocations. The per-USER
   limiters (token identity) are immune. A shared store (Redis/Upstash) needs network —
   owner decision.
4. **Dependency audit not run.** `npm audit` needs the registry; offline this round
   cannot triage advisories. Run it when online; never `--force`.

## Not findings (checked, clean)

- No `eval(`, no raw `.innerHTML` with user data (only `= ''` clears in PdfViewer).
- No secrets or credential files tracked; `credentials-logic.ts` is logic + tests.
- Skipped tests are opt-in harnesses (`REVEAL_PROBE`, `R397_CAPTURE_DIR`,
  `ULARA_E2E_STACK`) — not flaky disables.
- TODO/FIXME hits are LEGAL-TODO doc references, not code debt.