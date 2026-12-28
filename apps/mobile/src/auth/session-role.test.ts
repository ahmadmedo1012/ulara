import { withSessionRole } from "./session";
import type { AppRole } from "@/api/types";

/** Mirrors backend/src/lib/effective-role.ts. */
const at = (role: AppRole, membershipRole: AppRole) =>
  withSessionRole({ role }, { currentInstitution: { id: "b" }, membershipRole }).role;

describe("session role", () => {
  it("lets a membership lower an account, never raise it", () => {
    expect(at("ADMIN", "STUDENT")).toBe("STUDENT");
    expect(at("ADMIN", "TEACHER")).toBe("TEACHER");
    expect(at("STUDENT", "ADMIN")).toBe("STUDENT");
    expect(at("TEACHER", "ADMIN")).toBe("STUDENT");
    expect(at("ADMIN", "OWNER")).toBe("STUDENT");
    expect(at("OWNER", "STUDENT")).toBe("OWNER");
  });
});
