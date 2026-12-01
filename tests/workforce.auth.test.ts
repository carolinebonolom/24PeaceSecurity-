import { describe, expect, it } from "vitest";
import { appRouter } from "../server/routers";
import type { TrpcContext } from "../server/_core/context";
import { hashPassword, isWorkforceAdmin, isWorkforceSuperAdmin, verifyPassword } from "../server/workforce/auth";

function context(workforceUser: TrpcContext["workforceUser"], user: TrpcContext["user"] = null): TrpcContext {
  return {
    user,
    workforceUser,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("workforce auth boundary", () => {
  it("keeps Manus OAuth identity from authorizing workforce procedures", async () => {
    const caller = appRouter.createCaller(context(null, {
      id: 88,
      openId: "starter-oauth-user",
      email: "someone@example.test",
      name: "Starter User",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    }));
    await expect(caller.workforce.auth.me()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.workforce.admin.sites()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("enforces admin roles using only the workforce identity", async () => {
    const caller = appRouter.createCaller(context({
      id: 7, email: "staff@example.test", displayName: "Staff", role: "employee", mustChangePassword: false,
    }));
    await expect(caller.workforce.admin.sites()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.workforce.auth.me()).resolves.toMatchObject({ id: 7, role: "employee" });
  });

  it("keeps account administration super-admin-only", async () => {
    expect(isWorkforceAdmin("employee")).toBe(false);
    expect(isWorkforceAdmin("admin")).toBe(true);
    expect(isWorkforceAdmin("super_admin")).toBe(true);
    expect(isWorkforceSuperAdmin("admin")).toBe(false);
    expect(isWorkforceSuperAdmin("super_admin")).toBe(true);
    const caller = appRouter.createCaller(context({ id: 9, email: "admin@example.test", displayName: "Admin", role: "admin", mustChangePassword: false }));
    await expect(caller.workforce.admin.issuePasswordReset({ staffId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.workforce.admin.inviteStaff({ email: "new@example.test", displayName: "New Staff", role: "admin" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.workforce.shifts.open({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.workforce.attendance.mine({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("uses salted scrypt password hashes and rejects a wrong password", async () => {
    const one = await hashPassword("Test-password-123");
    const two = await hashPassword("Test-password-123");
    expect(one).not.toBe(two);
    expect(one).not.toContain("Test-password-123");
    await expect(verifyPassword("Test-password-123", one)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", one)).resolves.toBe(false);
  });

  it("validates login and mutation inputs before touching storage", async () => {
    const caller = appRouter.createCaller(context({
      id: 7, email: "staff@example.test", displayName: "Staff", role: "employee", mustChangePassword: false,
    }));
    await expect(caller.workforce.auth.signIn({ email: "not-an-email", password: "x" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.workforce.attendance.clockIn({ shiftId: 1, latitude: 100, longitude: 0, accuracyMeters: 1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.workforce.attendance.clockIn({ shiftId: 1, latitude: 51.5, longitude: -0.1, accuracyMeters: 5 })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(caller.workforce.auth.redeemInvite({ token: "a".repeat(32), password: "abcdefghij" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
