import jwt, { type SignOptions } from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../env.js';
import { Role } from '@prisma/client';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  /**
   * r178 (multi-institution): the institution context the token was
   * minted in — the id of the SELECTED Membership's institution, or
   * null when the user has no/ambiguous institution context (client
   * must call /auth/select-institution). It is a HINT for routing
   * only: every institution-scoped middleware re-resolves the
   * membership from the DB (requireInstitution) — the claim alone
   * grants nothing.
   */
  inst: string | null;
  type: 'access';
}
export interface RefreshTokenPayload {
  sub: string;
  ver: number;
  type: 'refresh';
  /**
   * r382: mint uniqueness (see signRefreshToken). Optional in the
   * interface because verifyRefreshToken strips it — consumers only
   * ever see {sub, ver, type}; the claim exists on the wire so every
   * minted string (and its session-table hash) is a distinct token.
   */
  jti?: string;
}

// Pin the algorithm on BOTH sides. Sign defaults to HS256 for string
// secrets, but an explicit pin keeps a future edit (or a dependency
// upgrade changing the default) from silently widening it. On verify,
// an explicit allow-list is mandatory: without it jwt.verify accepts
// tokens signed with *any* algorithm the key type permits (incl. `none`
// on some runtimes), which opens algorithm-confusion downgrade.
const SIGN_ALGORITHM: SignOptions['algorithm'] = 'HS256';

/* r363 (P6) — the TTLs are env knobs (JWT_ACCESS_TTL / JWT_REFRESH_TTL,
 * ms-unit strings, schema-validated in env.ts). @types/jsonwebtoken
 * narrows expiresIn to the ms StringValue template; the knob is the
 * same unit grammar, cast once at this boundary. */
const ms = (v: string) => v as unknown as NonNullable<SignOptions['expiresIn']>;

const accessOpts: SignOptions = { algorithm: SIGN_ALGORITHM, expiresIn: ms(env.jwtAccessTtl) };
const refreshOpts: SignOptions = { algorithm: SIGN_ALGORITHM, expiresIn: ms(env.jwtRefreshTtl) };

export const signAccessToken = (userId: string, role: Role, institutionId: string | null) =>
  jwt.sign(
    { sub: userId, role, inst: institutionId, type: 'access' } satisfies AccessTokenPayload,
    env.JWT_ACCESS_SECRET,
    accessOpts,
  );

export const signRefreshToken = (userId: string, tokenVersion: number) =>
  jwt.sign(
    // r382: `jti` makes every mint unique within the same second (the
    // rest of the payload is only {sub, ver, type} with 1-second iat,
    // so same-second double logins were byte-identical → equal session
    // hashes → createSessionForToken P2002 and two devices sharing one
    // ledger row). verifyRefreshToken strips extras, so consumers never
    // see the claim — only the minted string (and its hash) changes.
    { sub: userId, ver: tokenVersion, type: 'refresh', jti: randomUUID() } satisfies RefreshTokenPayload,
    env.JWT_REFRESH_SECRET,
    refreshOpts,
  );

const VERIFY_OPTIONS: jwt.VerifyOptions = {
  algorithms: [SIGN_ALGORITHM],
  // Enforced by default; stated explicitly because expiry handling is
  // security-relevant and must not regress silently.
  ignoreExpiration: false,
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const ROLE_VALUES: readonly string[] = Object.values(Role);
const isRole = (v: unknown): v is Role => typeof v === 'string' && ROLE_VALUES.includes(v);

/**
 * r178: `inst` must be a null or a non-empty institution id. Undefined
 * (pre-r178 token) and empty strings both fail — fail closed: an access
 * token without a well-formed context claim is rejected and the client
 * re-authenticates (login/refresh mints tokens with the claim).
 */
const isInstitutionIdClaim = (v: unknown): v is string | null =>
  v === null || (typeof v === 'string' && v.length > 0);

/**
 * Verify a token's signature/expiry and return its payload as a plain
 * record, re-checking the type discriminator. A valid HS256 signature
 * only proves WE signed the token — not that the payload has the shape
 * the caller expects — so the verifier's output is runtime-validated
 * instead of blind-cast to the payload interface.
 */
const decodeVerified = (
  token: string,
  secret: string,
  type: 'access' | 'refresh',
): Record<string, unknown> => {
  const decoded: unknown = jwt.verify(token, secret, VERIFY_OPTIONS);
  if (!isRecord(decoded) || decoded.type !== type) {
    throw new Error('Wrong token type');
  }
  return decoded;
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const payload = decodeVerified(token, env.JWT_ACCESS_SECRET, 'access');
  if (
    typeof payload.sub !== 'string' ||
    !isRole(payload.role) ||
    !isInstitutionIdClaim(payload.inst)
  ) {
    throw new Error('Malformed access token payload');
  }
  return { sub: payload.sub, role: payload.role, inst: payload.inst, type: 'access' };
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  const payload = decodeVerified(token, env.JWT_REFRESH_SECRET, 'refresh');
  if (typeof payload.sub !== 'string' || typeof payload.ver !== 'number' || !Number.isInteger(payload.ver)) {
    throw new Error('Malformed refresh token payload');
  }
  return { sub: payload.sub, ver: payload.ver, type: 'refresh' };
};

/**
 * Parse the zeit/ms-style duration strings used for JWT TTLs ('15m',
 * '7d') into milliseconds. Exported so the refresh-cookie `maxAge` is
 * derived from the SAME `env.jwtRefreshTtl` string jsonwebtoken signs
 * with — the cookie and the token must expire together: a longer-lived
 * cookie keeps shipping dead tokens, a shorter-lived one strands valid
 * tokens the client can no longer send.
 */
export const parseDurationMs = (value: string): number => {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/.exec(value.trim());
  if (!match) throw new Error(`Invalid duration string: "${value}" — expected e.g. "15m" or "7d"`);
  const amount = Number(match[1]);
  switch (match[2]) {
    case 'ms':
      return amount;
    case 's':
      return amount * 1_000;
    case 'm':
      return amount * 60_000;
    case 'h':
      return amount * 3_600_000;
    case 'd':
      return amount * 86_400_000;
    default:
      // Unreachable: the regex only admits ms/s/m/h/d.
      throw new Error(`Unsupported duration unit: ${String(match[2])}`);
  }
};
