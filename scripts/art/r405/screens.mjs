/**
 * r405 — the PUBLIC atlas (Agent 2 · ember-public).
 *
 * Every route in the public/auth/system/brand lane. Guest by default;
 * `role` seeds a session for the ProtectedRoute surfaces (vision,
 * competitions — intentional signed-in entry points). `dark: true`
 * marks the top screens the dark pass covers.
 */
export const SCREENS = [
  // ── AUTH FAMILY ────────────────────────────────────────────────
  { id: 'auth-login', route: '/auth', dark: true },
  { id: 'auth-register', route: '/auth/register', dark: true },
  { id: 'auth-forgot', route: '/auth/forgot-password' },
  { id: 'auth-reset', route: '/auth/reset-password?token=e2e-invalid' },

  // ── PUBLIC INFORMATION PAGES ──────────────────────────────────
  { id: 'about', route: '/about', dark: true },
  { id: 'help', route: '/help', dark: true },
  { id: 'contact', route: '/contact' },
  { id: 'campus', route: '/campus', dark: true },
  { id: 'capabilities', route: '/capabilities', dark: true },
  { id: 'colleges-index', route: '/colleges' },
  { id: 'colleges-detail', route: '/colleges/clg_e2e_eng' },
  { id: 'colleges-leaderboard', route: '/colleges/leaderboard' },
  { id: 'app-download', route: '/app', dark: true },

  // ── LEGAL ×6 ────────────────────────────────────────────────────
  { id: 'legal-privacy', route: '/legal/privacy', dark: true },
  { id: 'legal-terms', route: '/legal/terms' },
  { id: 'legal-cookies', route: '/legal/cookies' },
  { id: 'legal-accessibility', route: '/legal/accessibility' },
  { id: 'legal-security', route: '/legal/security' },
  { id: 'legal-data', route: '/legal/data' },

  // ── AUTHED-ENTRY PUBLIC SURFACES ────────────────────────────────
  { id: 'vision-gallery', route: '/vision', role: 'STUDENT', dark: true },
  { id: 'vision-detail', route: '/vision/ai-exam-generator', role: 'STUDENT' },
  { id: 'competitions-index', route: '/competitions', role: 'STUDENT', dark: true },
  { id: 'competitions-detail', route: '/competitions/cmp_e2e_1', role: 'STUDENT' },

  // ── SYSTEM PAGES ────────────────────────────────────────────────
  { id: 'error-404', route: '/404', dark: true },
  { id: 'error-403', route: '/403' },
  { id: 'error-500', route: '/500', dark: true },
  { id: 'maintenance', route: '/maintenance' },
  { id: 'offline', route: '/offline.html', dark: true },

  // ── BRAND CHANNELS ──────────────────────────────────────────────
  { id: 'brand-guide', route: '/__brand' },
  { id: 'plates', route: '/__plates' },
];

export const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
];
