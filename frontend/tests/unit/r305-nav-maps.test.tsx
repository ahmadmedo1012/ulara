/** r305: role routes, icon uniqueness, rendered groups and active-state contracts. */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

vi.mock('../../src/hooks/useAuth', () => ({
  useMe: () => ({ data: undefined }),
  useLogout: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { NAV_BY_ROLE, ROLE_HOME, ROLE_LABELS, type NavGroup } from '../../src/lib/nav';
import { Sidebar } from '../../src/components/layout/Sidebar';
import { useAuthStore, type AppRole, type AuthUser } from '../../src/stores/auth.store';
import { useUiStore } from '../../src/stores/ui.store';

/* ── static App.tsx route table (nav-routes-consistency convention) ── */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const APP_SOURCE = readFileSync(path.join(root, 'src', 'App.tsx'), 'utf8');
/* R341 Y2 re-key: route paths were single-sourced to ROUTES.* refs
 * (lib/routes.ts); resolve both forms so the set stays the REAL table. */
const ROUTES_SOURCE = readFileSync(path.join(root, 'src', 'lib', 'routes.ts'), 'utf8');
const ROUTE_CONSTS = new Map(
  [...ROUTES_SOURCE.matchAll(/^\s{2}(\w+):\s*'([^']+)'/gm)].map((m) => [m[1]!, m[2]!]),
);
const ROUTE_PATHS = new Set(
  [...APP_SOURCE.matchAll(/<Route\s+path=(?:"([^"]+)"|\{ROUTES\.(\w+)\})/g)]
    .map((m) => (m[1] ? m[1] : ROUTE_CONSTS.get(m[2]!)))
    .filter((v): v is string => !!v),
);

const ROLES = Object.keys(NAV_BY_ROLE) as AppRole[];
const itemsOf = (nav: NavGroup[]) => nav.flatMap((g) => g.items);

const users = Object.fromEntries(
  ROLES.map((role, i) => [
    role,
    {
      id: `u-${role.toLowerCase()}`,
      email: `${role.toLowerCase()}@zu.edu.ly`,
      firstName: 'مستخدم',
      lastName: `تجريبي ${i + 1}`,
      role,
    },
  ]),
) as Record<AppRole, AuthUser>;

function renderSidebarAt(pathname: string, role: AppRole) {
  act(() => {
    useAuthStore.setState({ user: users[role], isHydrated: true });
    useUiStore.setState({ sidebarOpen: false, sidebarCollapsed: true });
  });
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <Sidebar />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  act(() => {
    useUiStore.setState({ sidebarOpen: false, sidebarCollapsed: true });
    useAuthStore.setState({
      user: null,
      memberships: [],
      currentInstitution: null,
      membershipRole: null,
    });
  });
});

afterEach(() => {
  act(() => {
    useUiStore.setState({ sidebarOpen: false, sidebarCollapsed: true });
    useAuthStore.setState({
      user: null,
      memberships: [],
      currentInstitution: null,
      membershipRole: null,
    });
  });
});

describe('r305 nav maps — the route tables are real (App.tsx resolvability)', () => {
  it('the extractions and map keys are non-vacuous (tripwires)', () => {
    expect(ROUTE_PATHS.size).toBeGreaterThanOrEqual(100);
    expect(ROLES).toEqual(['STUDENT', 'TEACHER', 'ADMIN', 'QUALITY', 'OWNER']);
    expect(Object.keys(ROLE_HOME)).toEqual(ROLES);
    expect(Object.keys(ROLE_LABELS)).toEqual(ROLES);
  });

  it('every sidebar destination in every role map has a matching <Route> row', () => {
    for (const role of ROLES) {
      for (const item of itemsOf(NAV_BY_ROLE[role])) {
        expect(ROUTE_PATHS.has(item.to), `${role}: ${item.to}`).toBe(true);
      }
    }
  });

  it('ROLE_HOME is each role\'s own sidebar destination (guard redirects land in-nav)', () => {
    for (const role of ROLES) {
      const dests = itemsOf(NAV_BY_ROLE[role]).map((i) => i.to);
      expect(dests, role).toContain(ROLE_HOME[role]);
      expect(ROUTE_PATHS.has(ROLE_HOME[role]), role).toBe(true);
    }
  });
});

describe('r305 nav maps — unique icons per role (A4 P3-4, all five roles)', () => {
  it('no role map repeats an icon (the admin Building2 ×2 drift is the regression shape)', () => {
    for (const role of ROLES) {
      const icons = itemsOf(NAV_BY_ROLE[role]).map((i) => i.icon);
      expect(new Set(icons).size, role).toBe(icons.length);
    }
  });

});

describe('r305 nav maps — every role map renders (NAV_BY_ROLE ↔ Sidebar DOM)', () => {
  for (const role of ROLES) {
    it(`the ${role} map renders all groups, all items and the role label`, () => {
      const nav = NAV_BY_ROLE[role];
      const { container } = renderSidebarAt('/', role);

      // R320 override (§B rename, c1-RENAME): the ADMIN group label is
      // «إدارة المؤسسة» (r352 §D7) — the SAME string as the role's account-chip
      // label (one name for the role everywhere), so getByText would
      // see two elements. The group labels are asserted as an exact
      // ordered census on their own section-label class instead.
      const sectionLabels = [...container.querySelectorAll('.nav-section-label')].map(
        (el) => el.textContent,
      );
      expect(sectionLabels, `${role}: group label census`).toEqual(nav.map((g) => g.label));
      // Icon rail state (sidebarCollapsed default true) → the accordion is
      // off and every item renders as a link. The brand mark is an <img>,
      // the footer rows are buttons — the links ARE the nav census.
      expect(screen.getAllByRole('link')).toHaveLength(itemsOf(nav).length);
      // r351 A2 (Q1a): the sidebar's account chip is RETIRED with the
      // footer identity block — the ONE identity seat is the topbar
      // user menu (its role line is pinned by Sidebar-Topbar.test.tsx).
      // The ROLE_LABELS-everywhere contract stays pinned by the
      // group-label census above (ADMIN's group label IS ROLE_LABELS).
      expect(container.querySelectorAll('.sidebar-user-role')).toHaveLength(0);
      // The r305 markup pass marks every group for the shell CSS.
      expect(container.querySelectorAll('[data-nav-group]')).toHaveLength(nav.length);
    });
  }
});

describe('r305 nav maps — the single active marker (A4: كل مسار له علامة جانبية واحدة)', () => {
  it('an exact route lights exactly one `.nav-item.on` — and never the `active` twin', () => {
    const { container } = renderSidebarAt('/student/library', 'STUDENT');
    const on = container.querySelectorAll('.nav-item.on');
    expect(on).toHaveLength(1);
    expect(on[0]!).toHaveAttribute('href', '/student/library');
    // The sidebar's active vocabulary is `on` only (nav-active-vocabulary's
    // producer rule, asserted here from the rendered DOM).
    expect(container.querySelectorAll('.nav-item.active')).toHaveLength(0);
  });

  it('a nested detail path keeps exactly one marker (the section row)', () => {
    // /colleges/leaderboard has no nav row — the /colleges section row is
    // its one sidebar marker (the NavLink prefix rule).
    const { container } = renderSidebarAt('/colleges/leaderboard', 'STUDENT');
    const on = container.querySelectorAll('.nav-item.on');
    expect(on).toHaveLength(1);
    expect(on[0]!).toHaveAttribute('href', '/colleges');
  });
});

describe('r305 nav maps — accordion state hooks (the 2-d styling surface)', () => {
  // Desktop expanded sidebar (sidebarCollapsed=false, drawer band off):
  // the accordion applies to `collapsed: true` groups. The DOM exposes the
  // derived state twice — aria-expanded on the toggle (the a11y truth) and
  // data-collapsible/data-group-open on .nav-group (r305 selector hooks).
  function renderExpandedAt(pathname: string) {
    act(() => {
      useAuthStore.setState({ user: users.STUDENT, isHydrated: true });
      useUiStore.setState({ sidebarOpen: false, sidebarCollapsed: false });
    });
    return render(
      <MemoryRouter initialEntries={[pathname]}>
        <Sidebar />
      </MemoryRouter>,
    );
  }

  it('collapsed groups render disclosure toggles with truthful aria-expanded + the data hooks', () => {
    renderExpandedAt('/');
    const toggle = screen.getByRole('button', { name: 'التطوير والتقدّم' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const group = toggle.closest('.nav-group')!;
    expect(group).toHaveAttribute('data-collapsible', 'true');
    expect(group).toHaveAttribute('data-group-open', 'false');
    // The derived default for an inactive collapsed group is closed.
    expect(screen.queryByRole('link', { name: 'التطوير الذاتي' })).toBeNull();
  });

  it('a collapsed group auto-expands while its route is the active page', () => {
    renderExpandedAt('/student/labs');
    const toggle = screen.getByRole('button', { name: 'المعامل والتقنيات' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle.closest('.nav-group')!).toHaveAttribute('data-group-open', 'true');
    // The active marker must never hide behind a collapsed header.
    expect(screen.getByRole('link', { name: 'المعامل الافتراضية' })).toHaveClass('on');
    // Sibling collapsed groups stay closed.
    expect(screen.queryByRole('link', { name: 'التطوير الذاتي' })).toBeNull();
  });

  it('a user toggle is sticky — it beats the derived default (and updates the hooks)', () => {
    renderExpandedAt('/');
    fireEvent.click(screen.getByRole('button', { name: 'التطوير والتقدّم' }));
    const toggle = screen.getByRole('button', { name: 'التطوير والتقدّم' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle.closest('.nav-group')!).toHaveAttribute('data-group-open', 'true');
    expect(screen.getByRole('link', { name: 'التطوير الذاتي' })).toBeInTheDocument();
  });
});

// Includes the fifth legacy map entries, even though the dock only
// rendered four. Keep their route and active-marker coverage after removal.
const legacyRoleRoutes: Record<AppRole, string[]> = {
  STUDENT: ['/student/dashboard', '/student/courses', '/student/ai', '/student/alerts', '/student/profile'],
  TEACHER: ['/teacher/dashboard', '/teacher/schedule', '/teacher/students', '/teacher/intelligence', '/teacher/profile'],
  ADMIN: ['/admin/dashboard', '/admin/faculties', '/admin/students', '/admin/teachers', '/admin/reports'],
  QUALITY: ['/quality/dashboard', '/quality/courses', '/quality/curriculum', '/quality/engagement', '/quality/reports'],
  OWNER: ['/owner/dashboard', '/owner/users', '/owner/realtime', '/owner/notifications', '/owner/governance'],
};

describe('legacy shortcuts keep their role routes and single drawer marker', () => {
  it('has a unique sidebar entry and live route for every former mapping', () => {
    expect(Object.keys(legacyRoleRoutes)).toEqual(ROLES);
    for (const role of ROLES) {
      const items = itemsOf(NAV_BY_ROLE[role]);
      for (const to of legacyRoleRoutes[role]) {
        expect(ROUTE_PATHS.has(to), `${role}: ${to}`).toBe(true);
        expect(items.filter(item => item.to === to), `${role}: ${to}`).toHaveLength(1);
      }
    }
  });

  for (const role of ROLES) {
    it(`${role} former shortcut marks exactly the current link`, () => {
      const to = legacyRoleRoutes[role][2]!;
      const { container } = renderSidebarAt(to, role);
      const active = container.querySelectorAll('.nav-item.on[aria-current="page"]');
      expect(active).toHaveLength(1);
      expect(active[0]).toHaveAttribute('href', to);
      expect(container.querySelectorAll('.nav-item.active')).toHaveLength(0);
      expect(screen.queryByRole('navigation', { name: 'التنقّل السريع' })).toBeNull();
    });
  }
});
