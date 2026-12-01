import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { z } from "zod";
import { workforceAttendance, workforceOneTimeTokens, workforceSessions, workforceShiftRequests, workforceShifts, workforceSites, workforceStaff } from "../../drizzle/schema";
import { getDb } from "../db";
import { consumeOneTimeToken, createOneTimeToken, digest, hashPassword, isWorkforceAdmin, isWorkforceSuperAdmin, normalizeEmail, signIn, verifyPassword } from "./auth";
import { publicProcedure, router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";

const emailSchema = z.string().trim().email().max(320).transform(normalizeEmail);
const passwordSchema = z.string().min(10).max(200).refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), "Password must contain an ASCII letter and a digit.");
const idSchema = z.number().int().positive();
const reasonSchema = z.string().trim().min(1).max(500);
const coordinate = { latitude: z.number().finite().min(-90).max(90), longitude: z.number().finite().min(-180).max(180), accuracyMeters: z.number().finite().min(0).max(100000) };
const staffProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.workforceUser) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in with your OnSite workforce account." });
  return next({ ctx: { ...ctx, workforceUser: ctx.workforceUser } });
});
const activeWorkforceProcedure = staffProcedure.use(({ ctx, next }) => {
  if (ctx.workforceUser.mustChangePassword) throw new TRPCError({ code: "FORBIDDEN", message: "Change your temporary password before continuing." });
  return next();
});
const employeeProcedure = activeWorkforceProcedure.use(({ ctx, next }) => {
  if (ctx.workforceUser.role !== "employee") throw new TRPCError({ code: "FORBIDDEN", message: "Employee access is required." });
  return next();
});
const adminProcedure = activeWorkforceProcedure.use(({ ctx, next }) => {
  if (!isWorkforceAdmin(ctx.workforceUser.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Administrator access is required." });
  return next();
});
const superAdminProcedure = activeWorkforceProcedure.use(({ ctx, next }) => {
  if (!isWorkforceSuperAdmin(ctx.workforceUser.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Super-administrator access is required." });
  return next();
});
type StaffContext = TrpcContext & { workforceUser: NonNullable<TrpcContext["workforceUser"]> };
const dbOrThrow = async () => {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Workforce service is temporarily unavailable." });
  return db;
};
function haversineMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = (x: number) => x * Math.PI / 180;
  const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
function siteDistance(site: typeof workforceSites.$inferSelect, point: { latitude: number; longitude: number }) {
  return haversineMeters({ latitude: Number(site.latitude), longitude: Number(site.longitude) }, point);
}
function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : undefined;
  if (!header || typeof header !== "object") return 0;
  const values = header as { affectedRows?: number; rowsAffected?: number };
  return Number(values.affectedRows ?? values.rowsAffected ?? 0);
}
async function createStaffInvite(email: string, displayName: string, role: "employee" | "admin") {
  const db = await dbOrThrow();
  const existing = await db.select({ id: workforceStaff.id }).from(workforceStaff).where(eq(workforceStaff.email, email)).limit(1);
  if (existing.length) throw new TRPCError({ code: "CONFLICT", message: "That workforce email already exists." });
  const result = await db.insert(workforceStaff).values({ email, displayName, role, passwordHash: await hashPassword(digest(email + Date.now())), mustChangePassword: true });
  const staffId = Number(result[0].insertId);
  const token = await createOneTimeToken(staffId, "invite", new Date(Date.now() + 72 * 60 * 60 * 1000));
  return { staffId, inviteToken: token, expiresInHours: 72, delivery: "manual_secure_delivery_required" as const };
}

export const workforceRouter = router({
  auth: router({
    signIn: publicProcedure.input(z.object({ email: emailSchema, password: z.string().min(1).max(200) })).mutation(async ({ ctx, input }) => {
      try {
        const result = await signIn(input.email, input.password, ctx.req.ip);
        if (!result.ok) throw new TRPCError({ code: "UNAUTHORIZED", message: result.limited ? "Sign-in temporarily unavailable. Try again later." : "Email or password is incorrect." });
        return { token: result.token, expiresAt: result.expiresAt, user: result.identity };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Sign-in is temporarily unavailable." });
      }
    }),
    me: staffProcedure.query(({ ctx }) => ctx.workforceUser),
    signOut: staffProcedure.mutation(async ({ ctx }) => {
      const authorization = ctx.req.headers.authorization;
      const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await dbOrThrow();
      await db.update(workforceSessions).set({ revokedAt: new Date() }).where(and(eq(workforceSessions.tokenHash, digest(token)), isNull(workforceSessions.revokedAt)));
      return { success: true };
    }),
    redeemInvite: publicProcedure.input(z.object({ token: z.string().min(32).max(128), password: passwordSchema })).mutation(async ({ input }) => {
      const ok = await consumeOneTimeToken(input.token, "invite", input.password);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "This invitation is invalid or expired." });
      return { success: true };
    }),
    redeemPasswordReset: publicProcedure.input(z.object({ token: z.string().min(32).max(128), password: passwordSchema })).mutation(async ({ input }) => {
      const ok = await consumeOneTimeToken(input.token, "password_reset", input.password);
      if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "This reset link is invalid or expired." });
      return { success: true };
    }),
    changePassword: staffProcedure.input(z.object({ currentPassword: z.string().min(1).max(200), newPassword: passwordSchema })).mutation(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      const [staff] = await db.select().from(workforceStaff).where(eq(workforceStaff.id, ctx.workforceUser.id)).limit(1);
      if (!staff || !(await verifyPassword(input.currentPassword, staff.passwordHash))) throw new TRPCError({ code: "BAD_REQUEST", message: "Current password is incorrect." });
      if (input.currentPassword === input.newPassword) throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a password different from your current password." });
      await db.update(workforceStaff).set({ passwordHash: await hashPassword(input.newPassword), mustChangePassword: false, failedLoginCount: 0, lockedUntil: null }).where(eq(workforceStaff.id, staff.id));
      return { success: true };
    }),
  }),

  shifts: router({
    mine: employeeProcedure.input(z.object({ from: z.coerce.date(), to: z.coerce.date() }).refine((v) => v.to > v.from && v.to.getTime() - v.from.getTime() <= 93 * 86400000, "Date range must be at most 93 days.")).query(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      return db.select({ shift: workforceShifts, site: workforceSites }).from(workforceShifts)
        .innerJoin(workforceSites, eq(workforceShifts.siteId, workforceSites.id))
        .where(and(eq(workforceShifts.staffId, ctx.workforceUser.id), gte(workforceShifts.startsAt, input.from), lte(workforceShifts.startsAt, input.to), or(eq(workforceShifts.status, "assigned"), eq(workforceShifts.status, "completed"))))
        .orderBy(asc(workforceShifts.startsAt));
    }),
    open: employeeProcedure.input(z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }).refine((v) => !v.from || !v.to || v.to > v.from, "End must follow start.")).query(async ({ input }) => {
      const db = await dbOrThrow();
      const where = input.from && input.to ? and(eq(workforceShifts.status, "open"), gte(workforceShifts.startsAt, input.from), lte(workforceShifts.startsAt, input.to)) : eq(workforceShifts.status, "open");
      return db.select({ shift: workforceShifts, site: workforceSites }).from(workforceShifts).innerJoin(workforceSites, eq(workforceShifts.siteId, workforceSites.id)).where(where).orderBy(asc(workforceShifts.startsAt)).limit(200);
    }),
    requestPickup: employeeProcedure.input(z.object({ shiftId: idSchema })).mutation(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      const requestId = await db.transaction(async (tx) => {
        const [shift] = await tx.select().from(workforceShifts).where(and(eq(workforceShifts.id, input.shiftId), eq(workforceShifts.status, "open"), isNull(workforceShifts.staffId))).limit(1).for("update");
        if (!shift) throw new TRPCError({ code: "NOT_FOUND", message: "This open shift is no longer available." });
        const [existing] = await tx.select({ id: workforceShiftRequests.id }).from(workforceShiftRequests).where(and(eq(workforceShiftRequests.staffId, ctx.workforceUser.id), eq(workforceShiftRequests.shiftId, input.shiftId), eq(workforceShiftRequests.kind, "open_shift_pickup"), eq(workforceShiftRequests.status, "pending"))).limit(1);
        if (existing) throw new TRPCError({ code: "CONFLICT", message: "You already have a pending request for this shift." });
        const result = await tx.insert(workforceShiftRequests).values({ staffId: ctx.workforceUser.id, shiftId: input.shiftId, kind: "open_shift_pickup", status: "pending" });
        return Number(result[0].insertId);
      });
      return { requestId, status: "pending" as const, message: "Request submitted for office approval; this is not a booking." };
    }),
    requestDecline: employeeProcedure.input(z.object({ shiftId: idSchema, reason: reasonSchema })).mutation(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      const requestId = await db.transaction(async (tx) => {
        const [shift] = await tx.select({ id: workforceShifts.id }).from(workforceShifts).where(and(eq(workforceShifts.id, input.shiftId), eq(workforceShifts.staffId, ctx.workforceUser.id), eq(workforceShifts.confirmationStatus, "pending"))).limit(1).for("update");
        if (!shift) throw new TRPCError({ code: "NOT_FOUND", message: "No pending shift confirmation was found." });
        const [existing] = await tx.select({ id: workforceShiftRequests.id }).from(workforceShiftRequests).where(and(eq(workforceShiftRequests.staffId, ctx.workforceUser.id), eq(workforceShiftRequests.shiftId, input.shiftId), eq(workforceShiftRequests.kind, "decline"), eq(workforceShiftRequests.status, "pending"))).limit(1);
        if (existing) throw new TRPCError({ code: "CONFLICT", message: "You already have a pending decline request for this shift." });
        const result = await tx.insert(workforceShiftRequests).values({ staffId: ctx.workforceUser.id, shiftId: input.shiftId, kind: "decline", note: input.reason.trim(), status: "pending" });
        return Number(result[0].insertId);
      });
      return { requestId, status: "pending" as const };
    }),
  }),

  attendance: router({
    mine: employeeProcedure.input(z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }).refine((v) => !v.from || !v.to || v.to > v.from, "End must follow start.")).query(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      const clauses = [eq(workforceAttendance.staffId, ctx.workforceUser.id)];
      if (input.from) clauses.push(gte(workforceAttendance.clockedInAt, input.from));
      if (input.to) clauses.push(lte(workforceAttendance.clockedInAt, input.to));
      return db.select().from(workforceAttendance).where(and(...clauses)).orderBy(desc(workforceAttendance.clockedInAt)).limit(500);
    }),
    clockIn: employeeProcedure.input(z.object({ shiftId: idSchema, ...coordinate, reason: z.string().trim().max(500).optional() })).mutation(async () => {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Clock-in is unavailable until the server can verify uploaded uniform-photo evidence. No attendance event was created." });
    }),
    clockOut: employeeProcedure.input(z.object({ attendanceId: idSchema, latitude: coordinate.latitude.optional(), longitude: coordinate.longitude.optional(), accuracyMeters: coordinate.accuracyMeters.optional(), reason: z.string().trim().max(500).optional() }).refine((v) => (v.latitude === undefined && v.longitude === undefined && v.accuracyMeters === undefined) || (v.latitude !== undefined && v.longitude !== undefined && v.accuracyMeters !== undefined), "Provide all GPS fields or none.")).mutation(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      const [row] = await db.select({ attendance: workforceAttendance, site: workforceSites }).from(workforceAttendance).innerJoin(workforceSites, eq(workforceAttendance.siteId, workforceSites.id)).where(and(eq(workforceAttendance.id, input.attendanceId), eq(workforceAttendance.staffId, ctx.workforceUser.id), isNull(workforceAttendance.clockedOutAt))).limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No open attendance record was found." });
      const hasGps = input.latitude !== undefined;
      if (!hasGps && !input.reason?.trim()) throw new TRPCError({ code: "BAD_REQUEST", message: "A reason is required when clock-out GPS is unavailable." });
      const distance = hasGps ? siteDistance(row.site, { latitude: input.latitude!, longitude: input.longitude! }) : null;
      const outside = distance !== null && distance > row.site.geofenceRadiusMeters;
      if (outside && !input.reason?.trim()) throw new TRPCError({ code: "BAD_REQUEST", message: "A reason is required when outside the site geofence." });
      const now = new Date();
      const updated = await db.update(workforceAttendance).set({ clockedOutAt: now, clockOutLatitude: hasGps ? String(input.latitude) : null, clockOutLongitude: hasGps ? String(input.longitude) : null, clockOutAccuracyMeters: hasGps ? String(input.accuracyMeters) : null, clockOutReason: input.reason?.trim() || null, clockOutOutsideGeofence: outside, reviewRequired: row.attendance.reviewRequired || outside || !hasGps }).where(and(eq(workforceAttendance.id, input.attendanceId), eq(workforceAttendance.staffId, ctx.workforceUser.id), isNull(workforceAttendance.clockedOutAt)));
      if (affectedRows(updated) === 0) throw new TRPCError({ code: "CONFLICT", message: "This attendance record has already been clocked out." });
      return { attendanceId: row.attendance.id, serverTime: now.toISOString(), site: row.site.name, outsideGeofence: outside, gpsUnavailable: !hasGps, reviewRequired: row.attendance.reviewRequired || outside || !hasGps, hours: (now.getTime() - row.attendance.clockedInAt.getTime()) / 3600000 };
    }),
  }),

  admin: router({
    createSite: adminProcedure.input(z.object({ name: z.string().trim().min(1).max(160), address: z.string().trim().min(1).max(500), latitude: coordinate.latitude, longitude: coordinate.longitude, geofenceRadiusMeters: z.number().int().min(10).max(10000).default(150) })).mutation(async ({ input }) => {
      const db = await dbOrThrow();
      const result = await db.insert(workforceSites).values({ ...input, latitude: String(input.latitude), longitude: String(input.longitude) });
      return { id: Number(result[0].insertId) };
    }),
    setSiteActive: adminProcedure.input(z.object({ siteId: idSchema, active: z.boolean() })).mutation(async ({ input }) => {
      const db = await dbOrThrow();
      await db.update(workforceSites).set({ active: input.active }).where(eq(workforceSites.id, input.siteId));
      return { success: true };
    }),
    createShift: adminProcedure.input(z.object({ staffId: idSchema.nullable().default(null), siteId: idSchema, position: z.string().trim().min(1).max(160), startsAt: z.coerce.date(), endsAt: z.coerce.date(), breakMinutes: z.number().int().min(0).max(480).default(0), requiredLicence: z.string().trim().max(120).optional() }).refine((v) => v.endsAt > v.startsAt, "Shift end must follow start.")).mutation(async ({ input }) => {
      const db = await dbOrThrow();
      const [site] = await db.select({ id: workforceSites.id }).from(workforceSites).where(and(eq(workforceSites.id, input.siteId), eq(workforceSites.active, true))).limit(1);
      if (!site) throw new TRPCError({ code: "BAD_REQUEST", message: "Select an active site." });
      if (input.staffId) {
        const [staff] = await db.select({ id: workforceStaff.id }).from(workforceStaff).where(and(eq(workforceStaff.id, input.staffId), eq(workforceStaff.active, true), eq(workforceStaff.role, "employee"))).limit(1);
        if (!staff) throw new TRPCError({ code: "BAD_REQUEST", message: "Select an active employee." });
      }
      const result = await db.insert(workforceShifts).values({ ...input, status: input.staffId ? "assigned" : "open", confirmationStatus: input.staffId ? "pending" : "not_required", requiredLicence: input.requiredLicence ?? null });
      return { id: Number(result[0].insertId) };
    }),
    listStaff: adminProcedure.query(async ({ ctx }) => {
      const db = await dbOrThrow();
      const query = db.select({ id: workforceStaff.id, email: workforceStaff.email, displayName: workforceStaff.displayName, role: workforceStaff.role, active: workforceStaff.active, mustChangePassword: workforceStaff.mustChangePassword, lastSignedIn: workforceStaff.lastSignedIn }).from(workforceStaff);
      if (isWorkforceSuperAdmin(ctx.workforceUser.role)) return query.orderBy(asc(workforceStaff.displayName)).limit(1000);
      return query.where(eq(workforceStaff.role, "employee")).orderBy(asc(workforceStaff.displayName)).limit(1000);
    }),
    inviteEmployee: adminProcedure.input(z.object({ email: emailSchema, displayName: z.string().trim().min(1).max(160) })).mutation(({ input }) => createStaffInvite(input.email, input.displayName, "employee")),
    inviteStaff: superAdminProcedure.input(z.object({ email: emailSchema, displayName: z.string().trim().min(1).max(160), role: z.enum(["employee", "admin"]).default("employee") })).mutation(({ input }) => createStaffInvite(input.email, input.displayName, input.role)),
    issuePasswordReset: superAdminProcedure.input(z.object({ staffId: idSchema })).mutation(async ({ input }) => {
      const db = await dbOrThrow();
      const [staff] = await db.select({ id: workforceStaff.id, active: workforceStaff.active }).from(workforceStaff).where(eq(workforceStaff.id, input.staffId)).limit(1);
      if (!staff || !staff.active) throw new TRPCError({ code: "NOT_FOUND", message: "Active workforce account not found." });
      const token = await createOneTimeToken(staff.id, "password_reset", new Date(Date.now() + 60 * 60 * 1000));
      return { resetToken: token, expiresInMinutes: 60, delivery: "manual_secure_delivery_required" as const };
    }),
    setStaffActive: superAdminProcedure.input(z.object({ staffId: idSchema, active: z.boolean() })).mutation(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      if (!input.active && input.staffId === ctx.workforceUser.id) throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot deactivate your own account." });
      await db.transaction(async (tx) => {
        const [staff] = await tx.select().from(workforceStaff).where(eq(workforceStaff.id, input.staffId)).limit(1).for("update");
        if (!staff) throw new TRPCError({ code: "NOT_FOUND", message: "Workforce account not found." });
        if (!input.active && staff.role === "super_admin") {
          const activeSuperAdmins = await tx.select({ id: workforceStaff.id }).from(workforceStaff).where(and(eq(workforceStaff.role, "super_admin"), eq(workforceStaff.active, true))).for("update");
          if (activeSuperAdmins.length <= 1) throw new TRPCError({ code: "BAD_REQUEST", message: "The last active super-administrator cannot be deactivated." });
        }
        await tx.update(workforceStaff).set({ active: input.active }).where(eq(workforceStaff.id, input.staffId));
        if (!input.active) await tx.update(workforceSessions).set({ revokedAt: new Date() }).where(and(eq(workforceSessions.staffId, input.staffId), isNull(workforceSessions.revokedAt)));
      });
      return { success: true };
    }),
    listRequests: adminProcedure.input(z.object({ status: z.enum(["pending", "approved", "rejected", "withdrawn"]).default("pending") })).query(async ({ input }) => {
      const db = await dbOrThrow();
      return db.select({ request: workforceShiftRequests, staff: workforceStaff, shift: workforceShifts }).from(workforceShiftRequests)
        .innerJoin(workforceStaff, eq(workforceShiftRequests.staffId, workforceStaff.id)).innerJoin(workforceShifts, eq(workforceShiftRequests.shiftId, workforceShifts.id))
        .where(eq(workforceShiftRequests.status, input.status)).orderBy(asc(workforceShiftRequests.createdAt)).limit(500);
    }),
    reviewRequest: adminProcedure.input(z.object({ requestId: idSchema, approve: z.boolean() })).mutation(async ({ ctx, input }) => {
      const db = await dbOrThrow();
      return db.transaction(async (tx) => {
        const [request] = await tx.select().from(workforceShiftRequests).where(and(eq(workforceShiftRequests.id, input.requestId), eq(workforceShiftRequests.status, "pending"))).limit(1).for("update");
        if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "Pending request not found." });
        const [shift] = await tx.select().from(workforceShifts).where(eq(workforceShifts.id, request.shiftId)).limit(1).for("update");
        if (!shift) throw new TRPCError({ code: "NOT_FOUND", message: "Requested shift not found." });
        const now = new Date();
        if (request.kind === "open_shift_pickup" && input.approve) {
          const updatedShift = await tx.update(workforceShifts).set({ staffId: request.staffId, status: "assigned", confirmationStatus: "confirmed" }).where(and(eq(workforceShifts.id, shift.id), eq(workforceShifts.status, "open"), isNull(workforceShifts.staffId)));
          if (affectedRows(updatedShift) === 0) throw new TRPCError({ code: "CONFLICT", message: "Shift is no longer open." });
        }
        if (request.kind === "decline" && input.approve) await tx.update(workforceShifts).set({ confirmationStatus: "declined" }).where(eq(workforceShifts.id, shift.id));
        await tx.update(workforceShiftRequests).set({ status: input.approve ? "approved" : "rejected", reviewedByStaffId: ctx.workforceUser.id, reviewedAt: now }).where(and(eq(workforceShiftRequests.id, input.requestId), eq(workforceShiftRequests.status, "pending")));
        return { success: true, status: input.approve ? "approved" as const : "rejected" as const };
      });
    }),
    sites: adminProcedure.query(async () => {
      const db = await dbOrThrow();
      return db.select().from(workforceSites).orderBy(asc(workforceSites.name));
    }),
  }),
});
