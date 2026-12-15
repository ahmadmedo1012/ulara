/**
 * r431 slice 9 (G3) — THE RoleGate CONTRACT.
 *
 * RoleGate (src/components/shell/RoleGate.tsx) carried the whole
 * guest / wrong-role / institution-restore logic with ZERO tests: the
 * render nets skip `_layout` and never mount it, so the two r430 fixes
 * (allowKey deps :48, bouncedRef one-shot per sessionEpoch:user:role
 * :49/:62) had no regression net. This suite mounts the REAL gate over
 * the REAL session store (the useSession.setState driving pattern of
 * role-session.test.tsx / session.test.ts) and the setup.ts router
 * mock (the jest.mocked(router.replace) pattern of
 * route-recovery.test.tsx:26).
 *
 * Contract as re-verified at HEAD (07bb6cc5), file:line —
 *   (a) isHydrated=false → LoadingScreen «جارٍ تهيئة الجلسة…» (:95-97),
 *       zero navigation (effect early-returns :54).
 *   (b) hydrated + user=null → router.replace("/auth") (:56) — a PLAIN
 *       string: no ?continue= / state.from is passed (the :15 doc
 *       comment is stale; the code is the contract pinned here).
 *   (c) wrong role → ONE toast.error (:66, bouncedRef-guarded per
 *       epoch:user:role) + router.replace(ROLE_HOME[user.role]) (:68)
 *       — the user's OWN role home (TEACHER → /teacher/dashboard).
 *       The r430 regression: every layout passes an inline array
 *       literal; the effect depends on allowKey (:48/:93), so a fresh
 *       array identity per render must NOT re-fire either call.
 *   (d) STUDENT, no currentInstitution, stored activeInstitutionId
 *       still an active membership → selectInstitution(id) once
 *       (:79-88, restoringRef-guarded), no picker bounce.
 *   (e) STUDENT, no institution, no stored id, active memberships →
 *       router.replace("/select-institution") (:90-92).
 *   (f) STUDENT + institution active → children paint, zero side
 *       effects (:99-103 falls through).
 *
 * Toast seam: jest.spyOn(toast, "error") — the pattern of
 * Assistant.test.tsx:74 (toast.test.tsx pins the queue behind it);
 * counting the CALL catches a queued duplicate that a visible-head
 * assertion would miss.
 */
import React from "react";
import { Text } from "react-native";
import { act, cleanup, render, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RoleGate } from "@/components/shell/RoleGate";
import { useSession, type SessionState } from "@/auth/session";
import { toast } from "@/components/ui/toast";
import type { AppRole, AuthUser } from "@/api/types";

const SENTINEL = "protected-children";
const BOUNCE_TOAST = "هذه الصفحة غير متاحة لدور حسابك — أُعيدك إلى لوحتك.";
const realSelectInstitution = useSession.getState().selectInstitution;

const replace = jest.mocked(router.replace);
const push = jest.mocked(router.push);
const back = jest.mocked(router.back);
const navigate = jest.mocked(router.navigate);

let toastError: jest.SpyInstance;

function makeUser(role: AppRole, over: Partial<AuthUser> = {}): AuthUser {
  return {
    id: "u-rolegate",
    email: `${role.toLowerCase()}@test.ly`,
    role,
    firstName: "تجربة",
    lastName: "أُلارا",
    memberships: [
      {
        institutionId: "inst-1",
        name: "الجامعة التجريبية",
        slug: "test-university",
        role,
        isActive: true,
      },
    ],
    currentInstitution: { id: "inst-1", name: "الجامعة التجريبية", slug: "test-university" },
    membershipRole: role,
    ...over,
  };
}

/** Drive the REAL store (role-session.test.tsx pattern) — full reset each time. */
function resetSession(partial: Partial<SessionState>) {
  useSession.setState({
    user: null,
    accessToken: null,
    refreshCookie: null,
    activeInstitutionId: null,
    isHydrated: true,
    sessionEpoch: 3,
    selectInstitution: realSelectInstitution,
    ...partial,
  });
}

/** A fresh allow-array identity per call — the r430 inline-literal shape. */
function tree() {
  return (
    <SafeAreaProvider>
      <RoleGate allow={["STUDENT"]}>
        <Text>{SENTINEL}</Text>
      </RoleGate>
    </SafeAreaProvider>
  );
}

function expectZeroNavigation() {
  expect(replace).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
  expect(back).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();
}

beforeEach(() => {
  replace.mockClear();
  push.mockClear();
  back.mockClear();
  navigate.mockClear();
  toast.hideAll();
  toastError = jest.spyOn(toast, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  await cleanup();
  toastError.mockRestore();
  toast.hideAll();
  resetSession({ isHydrated: false, sessionEpoch: 0 });
});

describe("RoleGate — boot / guest / wrong-role / institution contract (r431 G3)", () => {
  it("(a) not hydrated → «جارٍ تهيئة الجلسة…» paints, ZERO navigation or toast", async () => {
    resetSession({ isHydrated: false, user: null });
    const view = await render(tree());
    expect(view.getByText("جارٍ تهيئة الجلسة…")).toBeTruthy();
    expect(view.queryByText(SENTINEL)).toBeNull();
    expectZeroNavigation();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("(b) hydrated guest → router.replace(\"/auth\") exactly once, plain-string shape (no continue/state.from)", async () => {
    resetSession({ isHydrated: true, user: null });
    const view = await render(tree());
    expect(view.queryByText(SENTINEL)).toBeNull();
    expect(replace).toHaveBeenCalledTimes(1);
    // Exactly one argument, exactly "/auth" — the :56 contract; the
    // stale :15 doc comment's ?continue= intent is NOT implemented.
    expect(replace.mock.calls[0]).toEqual(["/auth"]);
    expect(push).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("(c) TEACHER in a STUDENT gate → one toast + one replace to the TEACHER home; 5 fresh-array rerenders re-fire NEITHER (r430)", async () => {
    resetSession({ isHydrated: true, user: makeUser("TEACHER") });
    const view = await render(tree());
    expect(view.queryByText(SENTINEL)).toBeNull();
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith(BOUNCE_TOAST);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/teacher/dashboard");

    // The r430 regression shape: a NEW array literal identity per
    // render (every _layout does `allow={["STUDENT"]}`). allowKey
    // (:48) keeps the effect deps stable, and bouncedRef (:62) makes
    // even a re-fire toast-free — replace must stay at exactly one.
    for (let i = 0; i < 5; i++) {
      // Awaited per the repo rerender pattern (data.test.tsx:278) —
      // this RNTL rerender opens an async act scope; a sync call
      // leaves it overlapping and corrupts the NEXT test's mount.
      await view.rerender(tree());
    }
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace.mock.calls[0]).toEqual(["/teacher/dashboard"]);
  });

  it("(d) STUDENT without institution + stored id still an active membership → selectInstitution(id) exactly once, no picker bounce", async () => {
    const restored = makeUser("STUDENT");
    const selectInstitution = jest.fn(async (_id: string): Promise<AuthUser> => restored);
    resetSession({
      isHydrated: true,
      user: makeUser("STUDENT", { currentInstitution: null }),
      activeInstitutionId: "inst-1",
      selectInstitution,
    });
    await render(tree());
    await waitFor(() => expect(selectInstitution).toHaveBeenCalledTimes(1));
    expect(selectInstitution).toHaveBeenCalledWith("inst-1");
    // Microtask flush: the .then settles (restoringRef clears) — the
    // picker bounce lives only in .catch (:87-88) and must not fire.
    await act(async () => {
      await Promise.resolve();
    });
    expect(selectInstitution).toHaveBeenCalledTimes(1);
    expectZeroNavigation();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("(e) STUDENT without institution, no stored id, active memberships → replace(\"/select-institution\") exactly once", async () => {
    const selectInstitution = jest.fn(async (_id: string): Promise<AuthUser> => makeUser("STUDENT"));
    resetSession({
      isHydrated: true,
      user: makeUser("STUDENT", { currentInstitution: null }),
      activeInstitutionId: null,
      selectInstitution,
    });
    await render(tree());
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace.mock.calls[0]).toEqual(["/select-institution"]);
    expect(selectInstitution).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("(f) happy path: STUDENT + active institution → children paint, zero navigation/toast/restore", async () => {
    const selectInstitution = jest.fn(async (_id: string): Promise<AuthUser> => makeUser("STUDENT"));
    resetSession({
      isHydrated: true,
      user: makeUser("STUDENT"),
      activeInstitutionId: "inst-1",
      selectInstitution,
    });
    const view = await render(tree());
    expect(view.getByText(SENTINEL)).toBeTruthy();
    expectZeroNavigation();
    expect(selectInstitution).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });
});
