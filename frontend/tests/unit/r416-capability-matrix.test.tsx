/**
 * r416 (role-workspaces audit) — the capability matrix covers the
 * server's FULL Capability enum (29 keys), not the 17 legacy ones.
 *
 * The backend grants the 12 r352 institutional capabilities by default
 * to ADMIN, the /institution workspace gates every write on them, and
 * POST /admin/users/:id/permissions accepts any enum value — but the
 * editor rendered 17 rows: the other 12 could be held, enforced and
 * 403'd against without ever being visible or grantable from the only
 * UserPermission editor. Two pins:
 *
 * 1. A SOURCE-CONTRACT pin: every key of the Prisma `Capability` enum
 *    must appear BOTH in the AppCapability union AND in the editor's
 *    CAP_LABEL map — a future enum growth fails here until it is
 *    labelled and domained (the compile-time Record<> guarantee,
 *    extended to the runtime inventory).
 * 2. A UI pin: an effective-set carrying institutional capabilities
 *    renders their rows and their own domain section in the matrix.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('r416 — the capability inventory is the server enum (A-D1)', () => {
  const schema = readFileSync(path.join(root, '../backend/prisma/schema.prisma'), 'utf8');
  const enumBody = schema.slice(schema.indexOf('enum Capability'), schema.indexOf('}', schema.indexOf('enum Capability')));
  const enumKeys = Array.from(enumBody.matchAll(/^  ([A-Z_]+)(?= |$)/gm)).map((m) => m[1]);

  it('the backend enum has exactly the 29 capabilities this audit counted', () => {
    expect(enumKeys).toHaveLength(29);
    expect(enumKeys).toContain('ORG_STRUCTURE_MANAGE');
    expect(enumKeys).toContain('QUALITY_INTERNAL_MANAGE');
    expect(enumKeys).toContain('AUDIT_BROWSE');
  });

  it('every enum key rides the AppCapability union (hooks/resources/permissions.ts)', () => {
    const union = readFileSync(path.join(root, 'src/hooks/resources/permissions.ts'), 'utf8');
    for (const key of enumKeys) {
      expect(union, `AppCapability is missing ${key}`).toContain(`'${key}'`);
    }
  });

  it('every enum key has an Arabic label in the matrix (AdminGovernancePages CAP_LABEL)', () => {
    const source = readFileSync(path.join(root, 'src/pages/admin/AdminGovernancePages.tsx'), 'utf8');
    for (const key of enumKeys) {
      expect(source, `CAP_LABEL is missing ${key}`).toContain(`${key}:`);
    }
  });
});

/* ── The UI pin: the institutional domain renders its rows ─────────── */

const mocks = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('../../src/lib/api', () => ({
  api: { get: (...args: unknown[]) => mocks.get(...(args as [string])) },
  // The real client unwraps TWO levels (ApiResponse<{ data: T }>).
  unwrap: <T,>(promise: Promise<{ data: { data: T } }>): Promise<T> =>
    promise.then((r) => r.data.data),
}));

import { AdminPermissionsPage } from '../../src/pages/admin/AdminGovernancePages';
import { useAuthStore } from '../../src/stores/auth.store';

function renderEditor() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/admin/permissions/u9']}>
        <Routes>
          <Route path="/admin/permissions/:id" element={<AdminPermissionsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('r416 — the matrix renders the institutional domain (A-D1)', () => {
  it('an effective set carrying r352 caps shows their rows under their own domain heading', async () => {
    mocks.get.mockReset();
    mocks.get.mockImplementation(async (url: string) => {
      if (url === '/admin/users/u9/permissions') {
        return {
          data: {
            data: {
              user: {
                id: 'u9',
                email: 'registrar@test.ly',
                role: 'ADMIN',
                firstName: 'أمينة',
                lastName: 'المشرفة',
                scopeFacultyId: null,
                scopeFaculty: null,
              },
              roleDefaults: ['USERS_MANAGE', 'PEOPLE_MANAGE', 'PROGRAMS_MANAGE'],
              effective: ['USERS_MANAGE', 'PEOPLE_MANAGE', 'PROGRAMS_MANAGE', 'QUALITY_INTERNAL_MANAGE', 'AUDIT_BROWSE'],
              overrides: ['QUALITY_INTERNAL_MANAGE', 'AUDIT_BROWSE'],
            },
          },
        };
      }
      if (url === '/faculties') return { data: { data: [] } };
      return Promise.reject(new Error(`unexpected GET ${url}`));
    });
    useAuthStore.setState({
      user: { id: 'a1', email: 'admin@test.ly', firstName: 'أ', lastName: 'ب', role: 'ADMIN' },
      accessToken: 'tok',
      memberships: [],
      currentInstitution: null,
    });

    renderEditor();

    // The seventh domain exists and carries the r352 core…
    expect(await screen.findByText('الهيكل المؤسسي والحوكمية')).toBeInTheDocument();
    // …with the two explicit-grant caps rendered by their Arabic labels.
    expect(screen.getByText('إدارة التقييم الذاتي الداخلي')).toBeInTheDocument();
    expect(screen.getByText('تصفّح سجل التدقيق')).toBeInTheDocument();
    // The KPI band and the matrix now agree (5 effective, 2 overrides —
    // the old 17-row matrix rendered 3 of the 5). Scoped to the band so
    // the matrix's own group-count digits do not collide.
    const band = screen.getByRole('group', { name: 'مؤشرات' });
    await waitFor(() => {
      expect(band.textContent).toContain('5');
      expect(band.textContent).toContain('2');
    });
  });
});
