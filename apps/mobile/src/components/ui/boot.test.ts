/**
 * boot.test.ts — pins the deterministic entry handoff
 * (`resolveEntryDestination`): the ONE rule `/` (cold start with a cached
 * session) and `/auth/login` (fresh login) share.
 */
import {
  resolveEntryDestination,
  safeContinueParam,
  safeInternalPath,
  type EntryUserLike,
} from "./boot";

const ROLE_HOME: Record<string, string> = {
  STUDENT: "/student/dashboard",
  TEACHER: "/teacher/dashboard",
  ADMIN: "/admin/dashboard",
  QUALITY: "/quality/dashboard",
  OWNER: "/owner/dashboard",
};

const INST = { id: "inst-1" };
const user = (
  role: string,
  currentInstitution: { id: string } | null = INST,
): EntryUserLike => ({
  role,
  currentInstitution,
  // r359 A4: the fixture default is a COMPLETED tour (the field's
  // absence — older cached sessions — is treated as completed too).
  onboardingCompletedAt: "2026-01-01T00:00:00.000Z",
});

describe("resolveEntryDestination — the boot/login handoff rule", () => {
  test("each role lands on its role home", () => {
    for (const role of Object.keys(ROLE_HOME)) {
      // OWNER is platform-level: no institution by design, still home.
      const u: EntryUserLike = role === "OWNER" ? { role, currentInstitution: null } : user(role);
      expect(resolveEntryDestination(u, null, ROLE_HOME)).toBe(ROLE_HOME[role]);
    }
  });

  test("unknown roles fall back to the student home", () => {
    expect(resolveEntryDestination(user("GHOST"), null, ROLE_HOME)).toBe("/student/dashboard");
  });

  test("?continue= wins only when the session can honor it", () => {
    // student with an active institution → honored
    expect(resolveEntryDestination(user("STUDENT"), "%2Fstudent%2Flibrary", ROLE_HOME)).toBe(
      "/student/library",
    );
    // OWNER (platform-level, no institution) → honored
    expect(
      resolveEntryDestination({ role: "OWNER", currentInstitution: null }, "/owner/users", ROLE_HOME),
    ).toBe("/owner/users");
    // student WITHOUT an institution context → the gate wins, continue is dropped
    expect(
      resolveEntryDestination(user("STUDENT", null), "/student/library", ROLE_HOME),
    ).toBe("/select-institution");
  });

  test("non-OWNER roles without an institution context hit the institution gate", () => {
    expect(resolveEntryDestination(user("STUDENT", null), null, ROLE_HOME)).toBe("/select-institution");
    expect(resolveEntryDestination(user("TEACHER", null), null, ROLE_HOME)).toBe("/select-institution");
    // OWNER never gates (platform-level by design)
    expect(resolveEntryDestination({ role: "OWNER", currentInstitution: null }, null, ROLE_HOME)).toBe(
      "/owner/dashboard",
    );
  });

  test("ADMIN without a context goes to its role home (RoleGate re-gates, no dead end)", () => {
    expect(resolveEntryDestination(user("ADMIN", null), null, ROLE_HOME)).toBe("/admin/dashboard");
  });

  // ── r359 A4 (M2): the first-run tour gate ──────────────────────────
  test("an EXPLICITLY null onboardingCompletedAt routes to /onboarding before anything else", () => {
    // with an institution context (would otherwise be the role home)
    expect(
      resolveEntryDestination({ ...user("STUDENT"), onboardingCompletedAt: null }, null, ROLE_HOME),
    ).toBe("/onboarding");
    // without one (would otherwise be /select-institution — the tour
    // needs no institution, it comes FIRST)
    expect(
      resolveEntryDestination(
        { ...user("STUDENT", null), onboardingCompletedAt: null },
        null,
        ROLE_HOME,
      ),
    ).toBe("/onboarding");
    // every role, OWNER included
    expect(
      resolveEntryDestination(
        { role: "OWNER", currentInstitution: null, onboardingCompletedAt: null },
        null,
        ROLE_HOME,
      ),
    ).toBe("/onboarding");
  });

  test("?continue= still wins over the tour when the session can honor it", () => {
    expect(
      resolveEntryDestination(
        { ...user("STUDENT"), onboardingCompletedAt: null },
        "%2Fstudent%2Flibrary",
        ROLE_HOME,
      ),
    ).toBe("/student/library");
  });

  test("a MISSING onboardingCompletedAt (older cached session) is treated as completed — no re-tour", () => {
    const legacy: EntryUserLike = { role: "STUDENT", currentInstitution: INST };
    expect(resolveEntryDestination(legacy, null, ROLE_HOME)).toBe(ROLE_HOME.STUDENT);
  });

  test("a blank continue param is ignored", () => {
    expect(resolveEntryDestination(user("STUDENT"), "", ROLE_HOME)).toBe("/student/dashboard");
  });

  // ── r430 B2: the continue param is untrusted input ─────────────────
  test("a MALFORMED percent escape never throws — it reads as no intent", () => {
    expect(() => safeContinueParam("%E0%A4%A")).not.toThrow();
    expect(safeContinueParam("%E0%A4%A")).toBeNull();
    expect(resolveEntryDestination(user("STUDENT"), "%E0%A4%A", ROLE_HOME)).toBe(
      "/student/dashboard",
    );
  });

  test("external / protocol-relative / backslash continues are dropped (no open redirect)", () => {
    expect(safeContinueParam("https://evil.example/phish")).toBeNull();
    expect(safeContinueParam("%2F%2Fevil.example%2Fphish")).toBeNull();
    expect(safeContinueParam("/\\evil.example")).toBeNull();
    expect(safeContinueParam("javascript:alert(1)")).toBeNull();
    expect(
      resolveEntryDestination(user("STUDENT"), "https://evil.example/phish", ROLE_HOME),
    ).toBe("/student/dashboard");
  });

  test("an internal absolute path survives, encoded or plain", () => {
    expect(safeContinueParam("/student/library")).toBe("/student/library");
    expect(safeContinueParam("%2Fstudent%2Flibrary")).toBe("/student/library");
    expect(safeContinueParam("")).toBeNull();
    expect(safeContinueParam(null)).toBeNull();
    expect(safeContinueParam(undefined)).toBeNull();
    expect(safeContinueParam("/student/my courses")).toBeNull();
  });

  // ── r431 slice 13 (boot gap G5): the continue TARGET is vetted too ──
  // Every route below exists in the tree at HEAD (apps/mobile/app/**):
  // index.tsx `/`, auth/index.tsx `/auth`, auth/{login,register,
  // forgot-password,reset-password}.tsx, onboarding.tsx,
  // select-institution.tsx, dev-gallery.tsx (developer-only specimen
  // sheet — renders «غير متاح» in production: a soft trap, never a
  // legitimate post-auth destination, trapped with the rest).
  const TRAP_PATHS = [
    "/",
    "/auth",
    "/auth/login",
    "/auth/register",
    "/auth/forgot-password",
    "/auth/reset-password",
    "/onboarding",
    "/select-institution",
    "/dev-gallery",
  ];

  test("every trap target reads as no intent and resolve falls back to the role home", () => {
    for (const trap of TRAP_PATHS) {
      expect(safeContinueParam(trap)).toBeNull();
      expect(resolveEntryDestination(user("STUDENT"), trap, ROLE_HOME)).toBe(
        "/student/dashboard",
      );
    }
    // OWNER (platform-level, no institution) traps identically
    expect(
      resolveEntryDestination(
        { role: "OWNER", currentInstitution: null },
        "/auth/login",
        ROLE_HOME,
      ),
    ).toBe("/owner/dashboard");
  });

  test("trap matching: pathname-only, trailing-slash normalized, exact + case-sensitive", () => {
    // trailing slash / query / fragment / encoded / repeated-slash variants all trap
    expect(safeContinueParam("/auth/login/")).toBeNull();
    expect(safeContinueParam("/auth/login?x=1")).toBeNull();
    expect(safeContinueParam("/onboarding/?x=1")).toBeNull();
    expect(safeContinueParam("/?x=1")).toBeNull();
    expect(safeContinueParam("/auth/login#frag")).toBeNull();
    expect(safeContinueParam("/auth//login")).toBeNull();
    expect(safeContinueParam("%2Fauth%2Flogin")).toBeNull();
    expect(
      resolveEntryDestination(user("STUDENT"), "/auth/login?next=/student/library", ROLE_HOME),
    ).toBe("/student/dashboard");
    // exact + case-sensitive (expo-router routes are case-sensitive):
    // a different-case or longer pathname is NOT a trap match
    expect(safeContinueParam("/AUTH/LOGIN")).toBe("/AUTH/LOGIN");
    expect(safeContinueParam("/auth/login-history")).toBe("/auth/login-history");
  });

  test("a trapped continue still falls through the tour / institution gates", () => {
    expect(
      resolveEntryDestination(user("STUDENT", null), "/auth/login", ROLE_HOME),
    ).toBe("/select-institution");
    expect(
      resolveEntryDestination(
        { ...user("STUDENT"), onboardingCompletedAt: null },
        "/auth/login",
        ROLE_HOME,
      ),
    ).toBe("/onboarding");
  });

  test("non-string continues (repeated ?continue= → string[]) read as no intent", () => {
    expect(safeContinueParam(["/student/library"])).toBeNull();
    expect(safeContinueParam(["/a", "/b"])).toBeNull();
    expect(safeContinueParam({})).toBeNull();
    expect(safeContinueParam(42)).toBeNull();
    expect(resolveEntryDestination(user("STUDENT"), ["/a", "/b"], ROLE_HOME)).toBe(
      "/student/dashboard",
    );
  });

  test("legitimate deep continues keep working unchanged (incl. query)", () => {
    expect(safeContinueParam("/student/courses/course-1")).toBe("/student/courses/course-1");
    expect(safeContinueParam("/student/online-exams/template-9")).toBe(
      "/student/online-exams/template-9",
    );
    expect(safeContinueParam("/teacher/exams/template-3?tab=grades")).toBe(
      "/teacher/exams/template-3?tab=grades",
    );
    expect(
      resolveEntryDestination(user("STUDENT"), "/student/courses/course-1", ROLE_HOME),
    ).toBe("/student/courses/course-1");
    expect(
      resolveEntryDestination(user("TEACHER"), "/teacher/exams/template-3?tab=grades", ROLE_HOME),
    ).toBe("/teacher/exams/template-3?tab=grades");
  });

  // ── r431 slice 14 (boot gap G7): ONE shared safe-internal-path reader ──
  // The SAME hostile/benign table is pinned for `safeDeepLink`
  // (useNotifications.test.tsx) — both readers must agree, always.
  test("shared hostile table: external, malformed, control and non-string inputs read as no intent", () => {
    const hostile: unknown[] = [
      "//evil.com",
      "https://evil.com",
      "/\\evil",
      "/path with space",
      "/student/co\nurses",
      "/a\tb",
      "/\u0001x",
      "/a\u007fb",
      "%E0%A4%A",
      ["/a", "/b"],
      42,
      null,
      "",
      "/auth/login",
    ];
    for (const h of hostile) expect(safeContinueParam(h)).toBeNull();
    expect(() => safeContinueParam("%E0%A4%A")).not.toThrow();
  });

  test("shared benign table: legitimate internal paths pass unchanged", () => {
    expect(safeContinueParam("/student/courses/c1")).toBe("/student/courses/c1");
    expect(safeContinueParam("/teacher/exams/t3?tab=grades")).toBe("/teacher/exams/t3?tab=grades");
    expect(safeContinueParam("/about")).toBe("/about");
  });

  test("safeInternalPath is the same reader (alias, not a second implementation)", () => {
    expect(safeInternalPath).toBe(safeContinueParam);
    expect(safeInternalPath("/student/courses/c1")).toBe("/student/courses/c1");
    expect(safeInternalPath("//evil.com")).toBeNull();
    expect(safeInternalPath("/auth/login")).toBeNull();
    expect(safeInternalPath(42)).toBeNull();
  });
});
