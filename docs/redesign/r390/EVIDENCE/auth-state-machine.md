# auth family — state-machine + walkthrough evidence (r390, §4.3)

Method: `shoot.mjs --steps` state walk against the local build (5390 → :4000
API with the seeded `@test.ly` accounts), desktop 1440 + mobile 390, light.
States modeled per stateful widget; every state reachable and styled.

## Login (`/auth`) — widget: identifier + password form
| state | how reached | evidence | verdict |
|---|---|---|---|
| pristine | load | `/tmp/r390-shots/pub3/auth` | clean lint |
| filled | fill inputs | same run | inputs 44px+, labels visible |
| error (bad credentials) | submit wrong creds (401) | `/tmp/r390-shots/auth-states/page-login-error-1440x900.png` | honest Arabic error state |
| success | submit `student@test.ly` / `12345678` | `/tmp/r390-shots/auth-states/page-login-ok-1440x900.png` (redirect → student dashboard, session established) | save→read-back OK |
| authed-guard | revisit /auth while authed | second pass redirected (GuestRoute) — form hidden by design | matches r157 contract |

## Register (`/auth/register`) — widget: 2-step wizard
| state | how reached | evidence | verdict |
|---|---|---|---|
| step 1 (role chooser) | load | `REVIEWS/B-round0/home-register-step1-rolepicker.jpg` + un-box fix re-shoot | role rows tinted, un-boxed |
| step 2 (form) | click «طالب» | `/tmp/r390-shots/register-states/page-register-step2-{1440,390}.png` | clean lint both widths |
| validation error | weak password `123` submit | `/tmp/r390-shots/register-states/page-register-invalid-{1440,390}.png` | field-level error state styled |

## Forgot (`/auth/forgot-password`) — widget: recovery request
| state | how reached | evidence | verdict |
|---|---|---|---|
| pristine | load | pre-submit caveat present ONCE (gold-soft tint) | fixed: the pre/post note duplication removed |
| sent | submit `student@test.ly` | `/tmp/r390-shots/forgot-fix/page-forgot-sent-1440x900.png` | generic no-enumeration copy + honest caveat + dev-inbox (test mode) |
| failure (rate limit) | repeated submits (429) | `/tmp/r390-shots/forgot-fix/page-forgot-sent-390x844.png` | calm specific Arabic error («طلبات استعادة كثيرة… انتظر قليلاً ثم أعد المحاولة») |

## Fixes produced by this pass
- sent-state caveat duplicated (pre-submit note + sent note) → pre-submit note
  renders only before submit (state composition).
- `.fp-mail-note` / `.fp-sent` / `.fp-dev-inbox` / `.fp-dev-inbox-link` un-boxed
  (gold-soft tint + underline link); link lh floored to max(lh-snug,1.35).

## Residual
- reset (`/auth/reset-password`) full token round-trip needs a mail token — the
  dev-inbox link IS the token path (test mode); deep-link state covered by the
  page's own validation states (invalid-token message) — re-verified in M6 cycle.
