/**
 * role-homes.test.tsx — the A4 law net (002-app-world-class, US4).
 *
 * Six role-home laws, per the A4 phase contract ("One hero, calm
 * hierarchy, skeletons not spinners"):
 *
 *   · A4-01..05 — ONE hero per home: the student hero is the «الخطوة
 *     التالية» card (the screen's single orange moment); teacher's hero
 *     is the KPI card with the attendance RingProgress (the ONE accent);
 *     admin/quality/owner carry exactly one <MetricHero>. No card grid
 *     fighting the hero.
 *   · A4-08 — PTR on every role home: LargeTitleScreen receives
 *     refreshing= + onRefresh= and the handler refetches the home's
 *     queries (the student dashboard wired this first; the other four
 *     follow).
 *   · "skeletons not spinners" — no ActivityIndicator anywhere in a role
 *     home; loading states are Skeleton/SkeletonList with real content
 *     geometry.
 *   · A4-11 — web-parity spacing: every gap/padding rides the sp scale
 *     (generated from shared/design-tokens.json) — no raw pixel literals
 *     in the home compositions.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "..", "..");
const read = (rel: string) => readFileSync(join(APP, rel), "utf8");

const HOMES = {
  STUDENT: "app/student/(tabs)/dashboard.tsx",
  TEACHER: "app/teacher/(tabs)/dashboard.tsx",
  ADMIN: "app/admin/(tabs)/dashboard.tsx",
  QUALITY: "app/quality/(tabs)/dashboard.tsx",
  OWNER: "app/owner/(tabs)/dashboard.tsx",
} as const;

/* ROLE_HOME (src/auth/session.ts) is the ONE routing law — the five
   dashboards it maps to ARE the role homes; the registrar gate rides the
   ADMIN seat (A4-03's "institution home"), so the task's six roles render
   through these five compositions. */
describe("A4 law: role homes", () => {
  test("ROLE_HOME routes every role at its dashboard", () => {
    const session = read("src/auth/session.ts");
    expect(session).toContain('STUDENT: "/student/dashboard"');
    expect(session).toContain('TEACHER: "/teacher/dashboard"');
    expect(session).toContain('ADMIN: "/admin/dashboard"');
    expect(session).toContain('QUALITY: "/quality/dashboard"');
    expect(session).toContain('OWNER: "/owner/dashboard"');
  });

  test("A4-01..05: exactly ONE hero per home", () => {
    const student = read(HOMES.STUDENT);
    expect(student).toContain("الخطوة التالية");
    expect(student).toContain("nextStep");
    // teacher's hero = the KPI card carrying the ONE accent (RingProgress)
    const teacher = read(HOMES.TEACHER);
    expect(teacher).toContain("RingProgress");
    // admin/quality/owner: exactly one MetricHero — never a grid of heroes
    for (const role of ["ADMIN", "QUALITY", "OWNER"] as const) {
      const src = read(HOMES[role]);
      expect((src.match(/<MetricHero/g) ?? []).length).toBe(1);
    }
  });

  test("A4-08: PTR wired on every role home (refreshing + onRefresh into the shell)", () => {
    for (const [role, file] of Object.entries(HOMES)) {
      const src = read(file);
      expect({ role, refreshing: src.includes("refreshing={refreshing}") }).toEqual({
        role,
        refreshing: true,
      });
      expect({ role, onRefresh: src.includes("onRefresh={onRefresh}") }).toEqual({
        role,
        onRefresh: true,
      });
    }
  });

  test("A4-08: every refresh handler refetches (no dead pulls)", () => {
    for (const [, file] of Object.entries(HOMES)) {
      const src = read(file);
      expect({ file, refetch: src.includes(".refetch()") }).toEqual({ file, refetch: true });
    }
  });

  test("skeletons not spinners: zero ActivityIndicator in the role homes", () => {
    for (const [role, file] of Object.entries(HOMES)) {
      expect({ role, spinner: read(file).includes("ActivityIndicator") }).toEqual({
        role,
        spinner: false,
      });
    }
  });

  test("A4-11: web-parity spacing — no raw gap/padding literals in the home compositions", () => {
    for (const [role, file] of Object.entries(HOMES)) {
      const raw = read(file).match(/(?:gap|padding(?:Horizontal|Vertical|Top|Bottom)?): \d+/g) ?? [];
      expect({ role, rawLiterals: raw }).toEqual({ role, rawLiterals: [] });
    }
  });

  test("calm hierarchy: every home renders inside LargeTitleScreen (one heading law)", () => {
    for (const [role, file] of Object.entries(HOMES)) {
      expect({ role, shell: read(file).includes("<LargeTitleScreen") }).toEqual({
        role,
        shell: true,
      });
    }
  });
});
