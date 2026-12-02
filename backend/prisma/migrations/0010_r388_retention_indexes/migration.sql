-- r388 — indexes for the daily auth-artifact retention sweep.
--
-- The scheduler now deletes (a) PasswordResetToken rows whose 30-minute
-- expiry has passed, (b) EmailVerifyToken rows whose 48-hour expiry has
-- passed, and (c) UserSession rows revoked more than 30 days ago.
-- Each predicate needs its own index; before this migration every sweep
-- was a sequential scan of a table that only grows.
--
-- ADDITIVE ONLY: indexes, no column/table changes. Idempotent
-- (IF NOT EXISTS) so a partially applied environment converges.
--
-- Reversal (safe, no data change):
--   DROP INDEX IF EXISTS "PasswordResetToken_expiresAt_idx";
--   DROP INDEX IF EXISTS "EmailVerifyToken_expiresAt_idx";
--   DROP INDEX IF EXISTS "UserSession_revokedAt_idx";

CREATE INDEX IF NOT EXISTS "PasswordResetToken_expiresAt_idx"
  ON "PasswordResetToken" ("expiresAt");

CREATE INDEX IF NOT EXISTS "EmailVerifyToken_expiresAt_idx"
  ON "EmailVerifyToken" ("expiresAt");

CREATE INDEX IF NOT EXISTS "UserSession_revokedAt_idx"
  ON "UserSession" ("revokedAt");
