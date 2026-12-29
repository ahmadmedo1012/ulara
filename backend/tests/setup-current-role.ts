import { vi } from 'vitest';

// These suites have no database. The membership lookup ahead of the routers is
// covered by tests/http/current-role.test.ts and the integration suite.
vi.mock('../src/http/middleware/currentRole.js', () => ({
  membershipRole: (_req: unknown, _res: unknown, next: () => void) => next(),
}));
