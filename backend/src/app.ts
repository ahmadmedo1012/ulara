import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import { env } from './env.js';
import { logger } from './logger.js';
import { prisma } from './db.js';
import { compression } from './lib/compression.js';
import { buildIdFromEnv } from './lib/build-id.js';

import { errorHandler } from './http/middleware/errorHandler.js';
import { requestContext } from './http/middleware/requestContext.js';
import { membershipRole } from './http/middleware/currentRole.js';
import { createRouteLimiter, globalRateLimiter } from './http/middleware/rateLimit.js';

import authRoutes from './http/routes/auth.routes.js';
import usersRoutes from './http/routes/users.routes.js';
import coursesRoutes from './http/routes/courses.routes.js';
import enrollmentsRoutes from './http/routes/enrollments.routes.js';
import offeringsRoutes from './http/routes/offerings.routes.js';
import courseSessionRoutes from './http/routes/course-sessions.routes.js';
import runCertificateRoutes from './http/routes/run-certificates.routes.js';
import runApplicationsRoutes from './http/routes/run-applications.routes.js';
import providerPeopleRoutes from './http/routes/provider-people.routes.js';
import certificateVerifyRoutes from './http/routes/certificate-verify.routes.js';
import meRoutes from './http/routes/me.routes.js';
import catalogRoutes from './http/routes/catalog.routes.js';
import aiRoutes from './http/routes/ai.routes.js';
import learningRoutes from './http/routes/learning.routes.js';
import trainingRoutes from './http/routes/training.routes.js';
import teacherRoutes from './http/routes/teacher.routes.js';
import examsRoutes from './http/routes/exams.routes.js';
import socialRoutes from './http/routes/social.routes.js';
import permissionsRoutes from './http/routes/permissions.routes.js';
import searchRoutes from './http/routes/search.routes.js';
import teacherProfileRoutes from './http/routes/teacher-profile.routes.js';
import filesRoutes from './http/routes/files.routes.js';
import statusRoutes from './http/routes/status.routes.js';
import ownerRoutes from './http/routes/owner.routes.js';
import collegesRoutes from './http/routes/colleges.routes.js';
import institutionRoutes from './http/routes/institution.routes.js';
import adminExtrasRoutes from './http/routes/admin-extras.routes.js';
import jobsRoutes from './http/routes/jobs.routes.js';
import studentDashboardRoutes from './http/routes/student-dashboard.routes.js';
import teacherDashboardRoutes from './http/routes/teacher-dashboard.routes.js';
// Mounted by the submissions workstream (WS-B1). The router handles
// POST /offerings/:offeringId/assignments/:assignmentId/submit and
// POST /submissions/:id/grade under the /api/v1 prefix.
import submissionsRoutes from './http/routes/submissions.routes.js';
// Mounted by the curriculum workstream (WS-B4). TEACHER-oriented
// authoring endpoints for lectures / chapters / checkpoints under the
// /api/v1 prefix.
import curriculumRoutes from './http/routes/curriculum.routes.js';
// r323 B2.4 — live sessions (Jitsi default): schedule → in-page join →
// auto-attendance → recording link. Mounted under /api/v1 (see below).
import liveRoutes from './http/routes/live.routes.js';
// r323 B3.1 — invite codes: teacher/registrar codes + the public
// pre-submit validation + the post-registration redeem.
import inviteRoutes from './http/routes/invite.routes.js';
// r323 B3.6 — the pilot feedback loop: the floating «أبلغ عن مشكلة /
// اقتراح» + the registrar/owner inbox with the status grammar.
import feedbackRoutes from './http/routes/feedback.routes.js';
import clientErrorRoutes from './http/routes/client-error.routes.js';
import pushRoutes from './http/routes/push.routes.js';
// r352 — the institutional-core routers. Ordering mirrors the existing
// law: PUBLIC-then-narrow routers (catalogs, classification) sit BEFORE
// the broad authed mounts; the context-guarded domain routers mount at
// their own prefixes after them (no path collisions — boot-verified).
import r352CatalogRoutes from './http/routes/r352-catalog.routes.js';
import r352InstitutionRoutes from './http/routes/r352-institution.routes.js';
import r352OrgUnitsRoutes from './http/routes/r352-org-units.routes.js';
import r352PeopleRoutes from './http/routes/r352-people.routes.js';
import r352AppointmentsRoutes from './http/routes/r352-appointments.routes.js';
import r352CouncilsRoutes from './http/routes/r352-councils.routes.js';
import r352AcademicRoutes from './http/routes/r352-academic.routes.js';
import r352ComplianceRoutes from './http/routes/r352-compliance.routes.js';
import r352OperationsRoutes from './http/routes/r352-operations.routes.js';
import r352ResearchRoutes from './http/routes/r352-research.routes.js';
// r359 A4 — new routers: the Resend webhook (bounce/complaint, HMAC-gated)
// and the institution-scoped audit-log browse.
import webhooksRoutes from './http/routes/webhooks.routes.js';
import r352AuditRoutes from './http/routes/r352-audit.routes.js';
import r352UnitCapabilitiesRoutes from './http/routes/r352-unit-capabilities.routes.js';
import { themeRouter } from './modules/theme/router.js';
import { onboardingRouter } from './modules/onboarding/router.js';
import { milestonesRouter } from './modules/milestones/router.js';
import { AppError } from './lib/errors.js';

// Resolve frontend build path from this file's location.
// Works from both backend/src/app.ts (dev) and backend/dist/app.js (prod).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST = path.resolve(__dirname, '..', '..', 'frontend', 'dist');

/**
 * CSP (decision D7) — conservative allow-list. The deliberate additions
 * to D7's raw directive list are sha256 pins for the TWO inline script
 * blocks in frontend/index.html:
 *   1. the theme bootstrap (the attribute-less <script> block): without
 *      its pin, script-src 'self' blocks the pre-paint theme resolver
 *      and dark-theme users get a light flash on every load;
 *   2. the JSON-LD structured-data block
 *      (<script type="application/ld+json">): browsers enforce
 *      script-src on it too, so without a pin the site silently loses
 *      its schema.org metadata.
 * Each hash covers the exact text between the opening and closing tag
 * (leading/trailing whitespace included — that is how browsers compute
 * it). If either block is ever edited, recompute the hash the same way:
 *
 *   const html = fs.readFileSync('frontend/index.html', 'utf8');
 *   const start = html.indexOf('<script>') + '<script>'.length;
 *   const end = html.indexOf('</script>', start);
 *   crypto.createHash('sha256').update(html.slice(start, end)).digest('base64');
 *
 * Drift guard (R3-W2-5): `bash scripts/check-csp-hash.sh` recomputes
 * both hashes from frontend/index.html and fails when either pin below
 * stops matching — after editing an inline script, refresh these pins.
 */
/* r163 (D1): pin refreshed after the theme bootstrap's persisted-session
 * probe moved from sessionStorage to localStorage — the substrate the
 * auth store actually writes (r162 pinned the sessionId-read variant).
 * r172a: pin refreshed again — the r162 (R1) landing-boot heuristic
 * (data-landing-boot + the #252A3E theme-color override) was retired
 * end-to-end with the landing's two-theme re-grounding; the bootstrap
 * now resolves the theme and syncs theme-color only.
 * r197: pin refreshed — syncThemeColor paints the r197 grounds
 * (dark #16140F / light #F3EEE4, BLUEPRINT §4); the metas moved with it.
 * r305: pin refreshed — syncThemeColor paints the ds foundation
 * grounds (dark #282828 / light #F6F8FA, the r305 reference spec);
 * the metas moved with it. */
/* r309 (§4.2): pin refreshed — the bootstrap DEFAULT flipped 'dark' → 'light',
 * aligning with the theme store's actual default (r302): the stale 'dark'
 * default painted a first-visit dark blank viewport that flashed to light
 * once React mounted (the production audit's «initially dark blank interval»). */
/* R313: pin refreshed — syncThemeColor paints the FULL-parity grounds
 * (dark #282828 / light #F6F6EE — the warm vintage paper, owner
 * decision; audits/evidence/r313/reference/digest.json); the metas and
 * the boot plate moved with it. */
const THEME_BOOTSTRAP_SHA256 = 'R2hVHzJqBGC8pGg9wV2cEqk5ksJFPyAIS9IQpPDqVkA='; /* r397 — the boot plate and the theme-color metas re-keyed to the engraved paper ground (#FBF6EC light · #141126 dark) — r401 world re-key; the gate logic is unchanged */
/* r188: pin refreshed — the JSON-LD block now describes the INDEPENDENT
 * platform alone (WebSite node; the retired pre-ULARA university
 * `about` node is gone — the only demo-data story is the labeled neutral
 * workspace «مساحة عمل أُلارا», clearly marked as demo data,
 * never as affiliation). Verified by check-csp-hash.sh. */
// Phase Ω: pin refreshed — the JSON-LD description now names the demo
// WORKSPACE (مساحة عمل أُلارا) instead of the retired
// fictional-university tenant.
// r436: pin refreshed — the description carries the one quiet «عيّنة»
// wording (owner C1 copy round).
const JSON_LD_SHA256 = 'A2zES8a+fkfPcUFptiSkitbnce8yjkkqvmFQOzuMIEA=';

/* r441 (N7) — the zod pre-seed (frontend/index.html, <script
 * data-ula-zod-preseed>): seeds globalThis.__zod_globalConfig with
 * jitless BEFORE any module chunk evaluates, so zod 4.6.7's
 * allowsEval probe (`new Function("")`) never runs under the page's
 * script-src CSP — Chrome's inspector reports the swallowed throw as
 * a ContentSecurityPolicy issue and Lighthouse 13 scores
 * best-practices 0.96 on every route (measured, run 50044393072).
 * The attribute distinguishes the block from the attribute-less theme
 * bootstrap in check-csp-hash.sh's slot logic. */
const ZOD_PRESEED_SHA256 = 'Lg147uA4k+8xczO7T8+lSR4XCfnGx68rwvBDnA55vig=';

/* r441 (TD-12's completion) — style-src 'unsafe-inline' RETIRED. The
 * directive splits into its CSP3 seats:
 *   · style-src-elem 'self' + the sha256 pins of the TWO static
 *     <style> blocks in frontend/index.html (the min-height rule and
 *     the boot-plate/noscript block — every route doc and spa.html
 *     carry them byte-identical, so one pin set covers the fleet);
 *   · style-src-attr 'none' — the r441 walk measured every style=
 *     prop going through CSSOM (React writes never hit the attribute
 *     gate), and the noscript card's inline attribute moved into the
 *     hashed block as a class.
 * The other two 'unsafe-inline' seats retired in the same change:
 * Logo.tsx's per-instance <style> (useId-random keyframes — unhash-
 * able) moved to the static sheet frontend/src/brand/logo.css, and
 * scrollLock's injected one-rule element moved to base.css.
 * check-csp-hash.sh recomputes and verifies both style pins below
 * exactly like the script pins (edit a block → refresh the pin). */
const STYLE_MIN_HEIGHT_SHA256 = 'm7XuwwyLQQDxRFWcI/oNLBvZg/d9X3SfwO6O3yp34Js=';
const STYLE_BOOT_PLATE_SHA256 = '32qHEk4rnI0ykVJ6NkT9ae3nEqopPVuJq8n3IbhmbvA=';
/* The standalone offline plate (frontend/public/offline.html) ships its
 * own self-contained <style> (the sheet must survive when the app
 * stylesheet, JS and network are all gone) and its own retry <script>
 * (r424-a: the onclick form never ran under CSP). Both blocks ride the
 * pins — the script pin existed in vercel.json only; r441 mirrors it
 * here so the backend-served copy works too, and the style pin joins
 * the same change that retired 'unsafe-inline' (the offline plate's
 * entire look rode it until now). */
const STYLE_OFFLINE_PLATE_SHA256 = '1lJ+COLUT2jUmW6aExXN17ukLkNhXWFHyAaKvGogLDM=';
const OFFLINE_RETRY_SHA256 = 'V/CZZviT/YLo6Cbm0kLTKCh9OOiSmzAk2LJlqhyPGNg=';

/** r370 — does THIS request need its raw bytes kept?
 *
 * Only the HMAC-verified provider webhooks compute a signature over the
 * exact body bytes. Everything else must not pay for a copy it will never
 * read (see the note at the JSON parser below). Matched on the path with
 * the query string stripped and a trailing slash tolerated, so
 * `/api/v1/webhooks/resend?x=1` and `/api/v1/webhooks/resend/` both count.
 */
export const RAW_BODY_PREFIXES = ['/api/v1/webhooks/'] as const;

export function shouldCaptureRawBody(req: {
  path?: string;
  originalUrl?: string;
  url?: string;
}): boolean {
  const candidate = req.path || req.originalUrl || req.url || '';
  const pathOnly = (candidate.split('?')[0] ?? '').replace(/\/+$/, '');
  return RAW_BODY_PREFIXES.some((prefix) => `${pathOnly}/`.startsWith(prefix));
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // r388 — correlation id + structured access log + API no-store. Mounted
  // FIRST so every response (including helmet/CORS/body-parser rejects)
  // carries X-Request-Id and every API response is non-cacheable.
  app.use(requestContext);

  app.use(
    helmet({
      contentSecurityPolicy: {
        // useDefaults: false → the policy below is the COMPLETE policy
        // (helmet's other defaults are intentionally opted out
        // of so the emitted header matches D7 verbatim and stays
        // smoke-testable).
        useDefaults: false,
        directives: {
          'default-src': ["'self'"],
          'script-src': [
            "'self'",
            `'sha256-${THEME_BOOTSTRAP_SHA256}'`,
            `'sha256-${JSON_LD_SHA256}'`,
            `'sha256-${ZOD_PRESEED_SHA256}'`,
            `'sha256-${OFFLINE_RETRY_SHA256}'`,
          ],
          /* r441 (TD-12's completion): 'unsafe-inline' is gone from the
             style axis — elements are sheet-served or hash-pinned, the
             attribute seat is closed (CSSOM-only writes). See the pin
             comments above for the full map. */
          'style-src-elem': [
            "'self'",
            `'sha256-${STYLE_MIN_HEIGHT_SHA256}'`,
            `'sha256-${STYLE_BOOT_PLATE_SHA256}'`,
            `'sha256-${STYLE_OFFLINE_PLATE_SHA256}'`,
          ],
          'style-src-attr': ["'none'"],
          'img-src': ["'self'", 'data:', 'blob:'],
          'font-src': ["'self'"],
          'connect-src': ["'self'"],
          'worker-src': ["'self'", 'blob:'],
          'object-src': ["'none'"],
          'base-uri': ["'self'"],
          'frame-ancestors': ["'self'"],
          'form-action': ["'self'"],
          /* Phase Ω (identity purity): the official-university video
             embeds (youtube-nocookie, mounted after a click via the
             retired VideoCard) are gone with the real-university media
             programme — the platform embeds nothing external anymore.
             frame-src collapses to 'self'; media-src stays unset
             (falls back to 'self'), img-src stays self-only. */
          'frame-src': ["'self'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        // Reject with cb(null, false) — passing an Error to cb makes the
        // cors middleware THROW, which the error handler turns into a 500
        // (leaky + noisy). cb(null, false) answers without CORS headers,
        // which the browser reports as a normal blocked cross-origin call.
        if (!origin || env.corsOrigins.includes(origin)) cb(null, true);
        else cb(null, false);
      },
      credentials: true,
      // r388 — let an allowed cross-origin client read the correlation id
      // (same-origin clients can read it without this; the mobile app does
      // not use CORS at all).
      exposedHeaders: ['X-Request-Id'],
    }),
  );
  // Response compression (D10) — mounted before every body-producing
  // middleware and route (static assets + API JSON). Applies
  // `Vary: Accept-Encoding` to all responses and gzips compressible
  // MIME types ≥ 1 KB; HEAD and already-encoded responses pass through.
  app.use(compression());

  // 1 MB request-body cap for JSON + urlencoded. Body-parser rejections
  // (entity.parse.failed / entity.too.large) are mapped to 400/413 by the
  // error handler (wave 12-5) — coordinate here if the limit ever changes.
  //
  // r359 A4 — capture the RAW body for HMAC-verified webhooks (Resend
  // bounce/complaint): the signature is computed over the exact bytes, so
  // the parsed JSON alone cannot verify it. r370 — two corrections:
  //   1. the capture is GATED to the webhook prefix (see
  //      `shouldCaptureRawBody`): before this, every request on the
  //      service retained a second copy of its body for its whole
  //      lifetime for a byte string only `POST /webhooks/resend` reads;
  //   2. the value is the parser's OWN buffer (`buf`), not
  //      `Buffer.from(buf)` — no second allocation, the bytes are already
  //      read-only by contract (nothing mutates the body after verify).
  // MEASURED HONESTLY: the copy was NOT a throughput problem —
  // scripts/measure-rawbody.mjs (400 × 1 MiB bodies, keep-alive) reports
  // 394 ms with the copy vs 394 ms without, i.e. inside run-to-run noise.
  // The win is memory retention: 400 MiB of copies eliminated per 400
  // requests, and no 1 MiB-per-request retention on routes that never
  // read it.
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        if (shouldCaptureRawBody(req)) {
          // No copy: buf IS the body the parser will read (r370).
          (req as { rawBody?: Buffer }).rawBody = buf;
        }
      },
    }),
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // ── Health (no auth; scoped rate limit) ──────────────────────
  // buildId is DERIVED from the platform's deployed-commit env var
  // (Render injects RENDER_GIT_COMMIT on every git-connected build) —
  // never a hand-bumped constant. Curl /api/v1/health and compare the
  // sha with `git rev-parse origin/main` to know exactly which commit
  // is serving. (r184: the old constant said 'r180-product-completion'
  // while production was actually serving r183 — a rot the derived id
  // makes structurally impossible. See lib/build-id.ts.)
  const BUILD_ID = buildIdFromEnv(env.RENDER_GIT_COMMIT ?? env.VERCEL_GIT_COMMIT_SHA ?? env.GIT_SHA);
  // r341 (INV-3 t07): 30 req / 60 s / IP, mounted on THIS route only
  // (the createRouteLimiter factory, lib pattern of rateLimit.ts —
  // its per-user-then-IP keying degrades to pure per-IP here: no auth
  // middleware runs before this route). The ping is an UNAUTHENTICATED
  // DB round trip that used to sit entirely OUTSIDE the global API
  // limit (mounted below), so a /health flood was a free way to keep
  // a cold Neon awake. Every request counts — the SELECT 1 itself is
  // the expensive action — and 30/min still absorbs every honest
  // prober: the deploy-smoke workflow (1 req), platform healthchecks,
  // and the settings/admin pages' 30s-stale probes.
  const healthRateLimiter = createRouteLimiter({ limit: 30, windowMs: 60_000 });
  app.get('/api/v1/health', healthRateLimiter, async (_req, res) => {
    const start = Date.now();
    // Race the DB ping against a 5s timeout so a sleepy Neon
    // (cold-start wake-up can take 2-4s) doesn't cause Render to
    // mark the service unhealthy and forcibly restart it. If the
    // DB doesn't respond within 5s we surface 503 — but Render's
    // healthcheck default is 60s with 5 retries, so a 5s blip is
    // absorbed without restart.
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        prisma.$queryRaw`SELECT 1`,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('healthcheck timeout')), 5_000);
        }),
      ]);
      // r341 (INV-3 t07): answer in the platform's standard envelope —
      // `{ data: … }` — like every other success on this service. The
      // legacy TOP-LEVEL keys ride ALONGSIDE (additive-only) because
      // real consumers still read them raw and the committed contract
      // snapshot pins them:
      //   · scripts/smoke-deploy.mjs checkHealth — body.ok /
      //     dbLatencyMs / env (the ops smoke tool, outside this fix)
      //   · frontend AdminSettingsPage — raw body read
      //     (`api.get('/health')` → res.data.ok — the web «البنية
      //     التشغيليّة» card)
      //   · tests/contract/snapshot.json — additive-only: REMOVING
      //     top-level fields fails the contract suite
      // Envelope parsers are unaffected either way: the mobile client
      // (apps/mobile/src/api/client.ts parseEnvelope) unwraps by
      // "data"-key PRESENCE and resolves the same payload, and the
      // deploy-smoke workflow's `grep '"ok":true'` still matches the
      // top-level copy. Once the two legacy readers migrate to `data`,
      // the top-level keys can retire.
      const payload = {
        ok: true,
        dbLatencyMs: Date.now() - start,
        env: env.NODE_ENV,
        buildId: BUILD_ID,
      };
      res.json({ ...payload, data: payload });
    } catch (err) {
      logger.error({ err, latencyMs: Date.now() - start }, 'Healthcheck DB failure');
      // Use the global error shape so clients can parse uniformly.
      // Render will retry before restarting the service. DB_UNAVAILABLE
      // is a first-class ErrorCode (lib/errors.ts, r341) — no client
      // needs to special-case health anymore.
      res.status(503).json({
        error: {
          code: 'DB_UNAVAILABLE',
          message: 'Database unavailable',
          details: { latencyMs: Date.now() - start },
        },
      });
    } finally {
      // Clear the race timer whichever side won — otherwise every fast
      // healthcheck leaks a pending 5s timer (keeps the event loop hot
      // and skews any timer-based metrics).
      if (timer) clearTimeout(timer);
    }
  });

  // ── Global rate limit on the API surface ─────────────────
  app.use('/api/v1', globalRateLimiter);
  app.use('/api/v1', membershipRole);

  // r323 B5/B6 + r342 t08 — the public status surface, AFTER the global
  // limiter (its 1000 req / 15 min / IP budget applies — honest against
  // the source; the routes' own docblocks say the same) and BEFORE the
  // auth routers (no router-level session gate shadows them). Two jobs:
  // `/ping` — DB-free liveness, the mobile NetInfo probe's target — and
  // `/status` — the DB-pinging health + mode/metadata read for the
  // keep-warm cron and the pilot's «حالة المنصة» card. Probe traffic is
  // change-driven, not timed, so the shared budget is ample.
  app.use('/api/v1', statusRoutes);
  app.use('/api/v1/certificates/verify', certificateVerifyRoutes);

  // r359 A4 — provider webhooks (Resend bounce/complaint). Carries its
  // own fail-closed HMAC gate; mounted before the auth routers so no
  // session middleware shadows it (same law as statusRoutes).
  app.use('/api/v1/webhooks', webhooksRoutes);

  // Scheduled-jobs surface (serverless deployments): vercel.json's cron
  // invokes GET /api/v1/jobs/daily once a day with the Bearer CRON secret
  // — the same two jobs the in-process ticker runs on the long-process
  // entry. Mounted BEFORE the authenticated routers (it carries its own
  // fail-closed service-token guard, the milestones contract) so no
  // router-level session gate shadows it.
  app.use('/api/v1/jobs', jobsRoutes);

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/courses', coursesRoutes);
  app.use('/api/v1/enrollments', enrollmentsRoutes);
  app.use('/api/v1/applications', runApplicationsRoutes);
  // Sessions first: it authenticates per route, so other /offerings paths pass straight through.
  app.use('/api/v1/offerings', courseSessionRoutes);
  app.use('/api/v1/offerings', runCertificateRoutes);
  app.use('/api/v1/offerings', providerPeopleRoutes);
  app.use('/api/v1/offerings', offeringsRoutes);
  // r323 B2.4 — live sessions: /live/sessions (list/create), lifecycle,
  // and the student join hook (auto-attendance).
  app.use('/api/v1', liveRoutes);
  // r323 B3.1 — invite codes.
  app.use('/api/v1', inviteRoutes);
  // r323 B3.6 — the pilot feedback loop.
  app.use('/api/v1', feedbackRoutes);
  // r326 M1.1 — native client-error telemetry (POST public + OWNER inbox).
  // No router-level auth (per-route middleware only) — safe before the
  // public routers.
  app.use('/api/v1', clientErrorRoutes);
  // ── PUBLIC routers — must be registered BEFORE any router that
  //    uses `router.use(authMiddleware)` and mounts at the broad
  //    `/api/v1` prefix. Otherwise their global middleware fires
  //    for /api/v1/colleges and 401s the request before reaching
  //    the (now-public) GET /colleges handler. ────────────────
  app.use('/api/v1', collegesRoutes);
  // r178 (multi-institution): public GET /institutions + the OWNER
  // institution console (/owner/institutions*). MUST sit BEFORE
  // catalogRoutes: catalog's router-level authMiddleware gate would
  // otherwise 401 anonymous /institutions requests that fall through
  // it (router.use fires for unmatched paths too — the same ordering
  // lesson as the public /faculties route above). Also registered
  // BEFORE ownerRoutes so the /owner/institutions* subpaths match
  // here first — ownerRoutes (at /api/v1/owner) declares no
  // /institutions children, so nothing collides (boot-verified). The
  // /owner/* paths carry their own requireRole(OWNER) gate.
  app.use('/api/v1', institutionRoutes);
  // r352 — institution classification (GET /institutions/me/profile is
  // context-guarded internally; the OWNER classification PATCH carries
  // its own requireRole(OWNER) gate). Sits beside institutionRoutes,
  // before the broad authed mounts — same ordering law.
  app.use('/api/v1', r352InstitutionRoutes);
  // r359 A4 — institution-scoped audit-log browsing (AUDIT_BROWSE).
  app.use('/api/v1/institutional', r352AuditRoutes);
  // r352 — public reference catalogs (Bearer, no institution context).
  app.use('/api/v1/catalog', r352CatalogRoutes);
  // r342 t13 (2026-11-19): syncRoutes (/admin/sync, /admin/sync/trigger,
  // /university/facts) was RETIRED with the zu-sync system — the shared
  // production database dropped its SyncRun/UniversityFact tables
  // upstream, so the whole route family failed with P2021 (the public
  // /university/facts answered HTTP 500). No other router declares any
  // of these paths, so removing the mount introduces no collision.
  // catalogRoutes mounts here (before meRoutes) for the same reason:
  // its GET /faculties is a PUBLIC route declared above the router's
  // own auth gate (audit 4-A13 P0-1 — the register funnel). Any
  // broad-mount authed router mounted earlier (meRoutes) would 401
  // anonymous /faculties requests before catalogRoutes ever runs.
  // Catalog's remaining routes sit below its internal gate, so their
  // auth semantics are unchanged by this position; no catalog path
  // collides with a meRoutes path.
  app.use('/api/v1', catalogRoutes);
  app.use('/api/v1', meRoutes);
  // r326 M2.6 — push device registration (proposal contract). MUST sit
  // after the public routers above (same ordering lesson as meRoutes:
  // router-level authMiddleware would otherwise 401 anonymous public
  // paths that fall through it).
  app.use('/api/v1', pushRoutes);
  app.use('/api/v1', learningRoutes); // /lectures, /me/matrix, /me/gaps, /research, /quality
  app.use('/api/v1', trainingRoutes); // /training/* (catalog, lessons, badges, certificates, leaderboard)
  app.use('/api/v1', teacherRoutes);  // /teacher/* (offerings, students, risks, attendance, curriculum)
  app.use('/api/v1', examsRoutes);    // /exams/*, /question-bank/*
  app.use('/api/v1', socialRoutes);   // /announcements/*, /competitions/*, /events/*
  app.use('/api/v1', permissionsRoutes); // /me/permissions, /admin/users/*
  app.use('/api/v1', searchRoutes);   // /search/global
  app.use('/api/v1', teacherProfileRoutes); // /me/teacher-profile, /live/sessions/*
  app.use('/api/v1/ai', aiRoutes);
  app.use('/api/v1/files', filesRoutes);
  app.use('/api/v1/owner', ownerRoutes);
  // r352 unit-capabilities mounts BEFORE /admin (admin-extras' prefix
  // gate requireRole(ADMIN, OWNER) would otherwise swallow its
  // scope-aware grant routes for legitimately-delegated non-admin
  // actors — the router carries its own capability gates).
  app.use('/api/v1', r352UnitCapabilitiesRoutes);
  app.use('/api/v1/admin', adminExtrasRoutes);
  app.use('/api/v1', studentDashboardRoutes);
  app.use('/api/v1/teacher', teacherDashboardRoutes);
  app.use('/api/v1', submissionsRoutes); // /offerings/:id/assignments/:id/submit, /submissions/:id/grade (WS-B1)
  app.use('/api/v1', curriculumRoutes); // /offerings/:id/lectures, /lectures/:id[/chapters|/checkpoints], /chapters/:id, /checkpoints/:id (WS-B4)
  app.use('/api/v1/me/theme', themeRouter);
  app.use('/api/v1/me/onboarding', onboardingRouter);
  app.use('/api/v1/me/milestones', milestonesRouter);
  // r352 — institutional-core domain routers (all internally guarded by
  // authMiddleware + requireInstitution; writes carry capability gates
  // and in-transaction audit rows). People and appointments share the
  // /institutional prefix; unit-capabilities mounts at the root for its /me
  // and /admin subpaths; research declares /research-projects +
  // /research-outputs.
  app.use('/api/v1/institutional', r352OrgUnitsRoutes);
  app.use('/api/v1/institutional', r352PeopleRoutes);
  app.use('/api/v1/institutional', r352AppointmentsRoutes);
  app.use('/api/v1/governance', r352CouncilsRoutes);
  app.use('/api/v1/academic', r352AcademicRoutes);
  app.use('/api/v1/compliance', r352ComplianceRoutes);
  app.use('/api/v1/operations', r352OperationsRoutes);
  app.use('/api/v1', r352ResearchRoutes);

  // 404 for unknown API paths — ANY /api/* path that fell through the
  // routers (including /api/v2/… and /api/ghost) gets the standard JSON
  // error envelope, never Express's default HTML error page (11-a P2-12).
  app.use('/api', (_req, _res, next) => next(AppError.notFound('المسار المطلوب غير موجود')));

  // ── Static frontend + SPA fallback (single-service mode) ──
  if (env.serveStatic) {
    if (!existsSync(FRONTEND_DIST)) {
      logger.warn({ FRONTEND_DIST }, 'Frontend build missing — did you run `npm run build`?');
    } else {
      logger.info({ FRONTEND_DIST }, 'Serving frontend');
      // Cache policy (11-a P1-1 / 11-g P0-1):
      //  (1) /assets/** — Vite content-hashes these filenames, so a
      //      content change always means a new URL → safe for the
      //      full year-long immutable treatment.
      app.use(
        '/assets',
        express.static(path.join(FRONTEND_DIST, 'assets'), {
          index: false,
          maxAge: '1y',
          immutable: true,
        }),
      );
      //  (2) Everything else in dist/ is NOT hashed (fonts, pdfjs cmaps
      //      + standard fonts, brand imagery, favicon, hero photo).
      //      `immutable, 1y` here would hide any update from returning
      //      visitors for up to a year — serve with ETag revalidation
      //      and a short max-age so changes reach users within an hour.
      //      setHeaders runs after send()'s own defaults, so these
      //      values are final.
      app.use(
        express.static(FRONTEND_DIST, {
          index: false,
          etag: true,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
              // The SPA entry document must always revalidate: it
              // references hashed chunks that are DELETED on every
              // deploy — a stale copy renders a white screen.
              res.setHeader('Cache-Control', 'no-cache');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
            }
          },
        }),
      );
      //  (3) SPA fallback — the canonical entry (GET / and every client
      //      route) must never be served stale after a deploy. send()
      //      only writes Cache-Control when none is set, so the explicit
      //      header below survives sendFile. `no-cache` (revalidate,
      //      ETag 304 on no-change) beats `no-store` because unchanged
      //      deploys cost a 304 instead of a full document refetch.
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
      });
    }
  }

  app.use(errorHandler);
  return app;
}
