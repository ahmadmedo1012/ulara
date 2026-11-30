#!/usr/bin/env node
/**
 * scripts/authz-matrix.mjs — r380: the role × endpoint × access MATRIX.
 *
 * `audit-routes.mjs` answers "is every route guarded?" (a number). This
 * instrument answers the next question: "WHO is allowed, and WHAT is the
 * scope?" — derived from the same source, not from a hand-maintained list.
 *
 * For every `router.<verb>(path, …)` it records:
 *   - transport: authMiddleware / service-token / public;
 *   - declared guard: the `requireRole(…)` set and the `requireCapability(…)`
 *     names (inline, router-level, or via a `const alias = require…` binding);
 *   - handler scope: an ownership guard (`assertOfferingAccess`,
 *     `assertOwns…`, `assertCapability…`) or a caller-pinned query
 *     (`req.user[…]` used in the handler);
 *   - access class: public | role | capability | authenticated (caller-scoped).
 *
 * `--json` prints the whole matrix (the test consumes it); the default
 * prints a markdown document (written to the r380 evidence file by hand —
 * the round records measured output, it does not auto-write docs).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROUTES_DIR = join(HERE, '..', 'src', 'http', 'routes');
const ROUTE_RE = /router\.(get|post|put|patch|delete)\s*\(/g;
const MUTATING = new Set(['post', 'put', 'patch', 'delete']);
const SERVICE_TOKEN_RE = /cronAuthMiddleware|serviceAuthMiddleware|requireServiceToken|requireInternalService/;
const HANDLER_GUARD_RE =
  /assertCapability|assertCapabilityIn|assertCapabilityForUnit|assertOwns[A-Z]|assertOfferingAccess|assertOfferingInCallerInstitution|requirePermission\(|assertCan[A-Z]/;

function balancedCall(text, startIndex) {
  let depth = 0;
  for (let i = startIndex; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return { call: text.slice(startIndex, i + 1), end: i + 1 };
    }
  }
  return { call: text.slice(startIndex), end: text.length };
}

/** Brace-balanced body starting at a `{` (the call/paren scanner above is
 *  not sufficient for function bodies — the first nested call closes it). */
function balancedBraces(text, startIndex) {
  let depth = 0;
  for (let i = startIndex; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return text.slice(startIndex, i + 1);
    }
  }
  return text.slice(startIndex);
}

const ROLE_RE = /Role\.([A-Z_]+)|['"]([A-Z_]+)['"]/g;
function rolesOf(text) {
  const roles = new Set();
  for (const m of text.matchAll(/requireRole\s*\(([^)]*)\)/g)) {
    for (const r of m[1].matchAll(ROLE_RE)) roles.add(r[1] ?? r[2]);
  }
  return [...roles];
}

function capabilitiesOf(text) {
  const caps = new Set();
  for (const m of text.matchAll(/requireCapability\s*\(([^)]*)\)/g)) {
    for (const c of m[1].matchAll(/['"]([A-Z_]+)['"]/g)) caps.add(c[1]);
  }
  return [...caps];
}

const files = readdirSync(ROUTES_DIR)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .sort();

const rows = [];

for (const file of files) {
  const text = readFileSync(join(ROUTES_DIR, file), 'utf8');

  // Aliases: `const canX = requireCapability('X')`, `const adminOnly = requireRole(…)`.
  const aliasCaps = new Map();
  for (const m of text.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*requireCapability\s*\(([^)]*)\)/g)) {
    aliasCaps.set(m[1], capabilitiesOf(`requireCapability(${m[2]})`));
  }
  const aliasRoles = new Map();
  for (const m of text.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*requireRole\s*\(([^)]*)\)/g)) {
    aliasRoles.set(m[1], rolesOf(`requireRole(${m[2]})`));
  }

  const routerUseText = [...text.matchAll(/router\.use\s*\(/g)]
    .map((m) => balancedCall(text, m.index + m[0].length - 1).call)
    .join('\n');
  const routerAuth = /authMiddleware/.test(routerUseText) || SERVICE_TOKEN_RE.test(routerUseText);
  const routerService = SERVICE_TOKEN_RE.test(routerUseText);
  const routerRoles = rolesOf(routerUseText);
  const routerCaps = capabilitiesOf(routerUseText);

  // File-local guard helpers — e.g. `assertCouncilsManageForUnit(…)` wraps
  // `assertCapabilityForUnit`/`assertCapabilityIn`. A route that calls such a
  // helper IS handler-guarded even though the capability name never appears in
  // the route call itself. Derive the helper set from the source, never a list.
  const localGuardHelpers = new Set();
  for (const fn of text.matchAll(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
    // Skip the parameter list first — an inline object TYPE (`user: { id… }`)
    // contains braces that are not the function body.
    const params = balancedCall(text, fn.index + fn[0].length - 1);
    const bodyStart = text.indexOf('{', params.end);
    if (bodyStart === -1) continue;
    const body = balancedBraces(text, bodyStart);
    if (/assertCapability|assertOwns/.test(body)) localGuardHelpers.add(fn[1]);
  }

  ROUTE_RE.lastIndex = 0;
  let m;
  while ((m = ROUTE_RE.exec(text)) !== null) {
    const method = m[1];
    const { call, end } = balancedCall(text, m.index + m[0].length - 1);
    const pathMatch = call.match(/^\s*\(\s*(['"`])(.*?)\1/);
    if (!pathMatch) {
      ROUTE_RE.lastIndex = end;
      continue;
    }
    const path = pathMatch[2];

    const inlineAuth = /authMiddleware/.test(call) || SERVICE_TOKEN_RE.test(call);
    const roles = new Set([...rolesOf(call), ...routerRoles]);
    for (const [alias, aliasRoleNames] of aliasRoles) {
      if (new RegExp(`\\b${alias}\\b`).test(call)) for (const r of aliasRoleNames) roles.add(r);
    }
    const caps = new Set([...capabilitiesOf(call), ...routerCaps]);
    for (const [alias, aliasCapNames] of aliasCaps) {
      if (new RegExp(`\\b${alias}\\b`).test(call)) for (const c of aliasCapNames) caps.add(c);
    }
    const handlerGuard =
      HANDLER_GUARD_RE.test(call) ||
      [...localGuardHelpers].some((name) => new RegExp(`\\b${name}\\s*\\(`).test(call));
    const callerScoped = /\breq\.user\b|\breq\.user!\.|\bcurrentUser\b/.test(call) ||
      /assertOwns|assertOfferingAccess|assertOfferingInCallerInstitution/.test(call);

    const auth = routerAuth || inlineAuth;
    let access;
    if (!auth) access = 'public';
    else if (roles.size > 0) access = `role:${[...roles].sort().join('|')}`;
    else if (caps.size > 0 || handlerGuard) access = 'capability';
    else access = 'authenticated';

    rows.push({
      file,
      method: method.toUpperCase(),
      path,
      mutation: MUTATING.has(method),
      auth,
      serviceToken: routerService || SERVICE_TOKEN_RE.test(call),
      roles: [...roles].sort(),
      capabilities: [...caps].sort(),
      handlerGuard,
      callerScoped,
      access,
    });
    ROUTE_RE.lastIndex = end;
  }
}

const byAccess = rows.reduce((acc, r) => {
  acc[r.access] = (acc[r.access] ?? 0) + 1;
  return acc;
}, {});

const summary = {
  files: files.length,
  routes: rows.length,
  mutations: rows.filter((r) => r.mutation).length,
  public: rows.filter((r) => r.access === 'public').length,
  roleGated: rows.filter((r) => r.access.startsWith('role:')).length,
  capabilityGated: rows.filter((r) => r.access === 'capability').length,
  authenticated: rows.filter((r) => r.access === 'authenticated').length,
  byAccess,
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ summary, rows }, null, 2));
  process.exit(0);
}

const esc = (s) => String(s).replace(/\|/g, '\\|');
const fmtRoles = (r) => (r.roles.length ? r.roles.join(', ') : r.access === 'capability' ? '— (capability)' : '—');
const fmtCaps = (r) => (r.capabilities.length ? r.capabilities.join(', ') : r.handlerGuard ? 'handler guard' : '—');

console.log('# r380 — Authorization matrix (generated from the router)\n');
console.log(`Routes: **${summary.routes}** in ${summary.files} files · mutations: **${summary.mutations}**\n`);
console.log('| access class | routes |\n|---|---:|');
for (const [k, v] of Object.entries(byAccess).sort((a, b) => b[1] - a[1])) {
  console.log(`| \`${esc(k)}\` | ${v} |`);
}
console.log('\n## Full inventory\n');
console.log('| file | method | path | auth | roles | capability | handler scope |');
console.log('|---|---|---|---|---|---|---|');
for (const r of rows) {
  console.log(
    `| ${r.file} | ${r.method} | \`${esc(r.path)}\` | ${
      r.serviceToken ? 'service-token' : r.auth ? 'bearer' : '**public**'
    } | ${fmtRoles(r)} | ${fmtCaps(r)} | ${
      r.callerScoped ? 'caller-pinned' : r.handlerGuard ? 'guard' : '—'
    } |`,
  );
}
