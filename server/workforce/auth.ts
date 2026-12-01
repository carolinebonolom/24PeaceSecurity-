import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { workforceLoginFailures, workforceOneTimeTokens, workforceSessions, workforceStaff } from "../../drizzle/schema";
import { getDb } from "../db";

const scrypt = promisify(scryptCb);
const FIFTEEN_MINUTES = 15 * 60 * 1000;
const SESSION_LIFETIME = 30 * 24 * 60 * 60 * 1000;
export type WorkforceRole = "employee" | "admin" | "super_admin";
export const isWorkforceAdmin = (role: WorkforceRole) => role === "admin" || role === "super_admin";
export const isWorkforceSuperAdmin = (role: WorkforceRole) => role === "super_admin";
export type WorkforceIdentity = { id: number; email: string; displayName: string; role: WorkforceRole; mustChangePassword: boolean };
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}
export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [scheme, salt, expectedHex] = encoded.split("$");
  if (scheme !== "scrypt" || !salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = (await scrypt(password, salt, expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function clientIp(ip: string | undefined) {
  return ip?.slice(0, 128) || "unknown";
}
export function toIdentity(staff: typeof workforceStaff.$inferSelect): WorkforceIdentity {
  return { id: staff.id, email: staff.email, displayName: staff.displayName, role: staff.role, mustChangePassword: staff.mustChangePassword };
}
export async function authenticateWorkforceToken(token: string | undefined): Promise<WorkforceIdentity | null> {
  if (!token || token.length > 512) return null;
  const db = await getDb();
  if (!db) return null;
  const [session] = await db.select({ staff: workforceStaff }).from(workforceSessions)
    .innerJoin(workforceStaff, eq(workforceSessions.staffId, workforceStaff.id))
    .where(and(eq(workforceSessions.tokenHash, digest(token)), isNull(workforceSessions.revokedAt), gt(workforceSessions.expiresAt, new Date()), eq(workforceStaff.active, true))).limit(1);
  return session ? toIdentity(session.staff) : null;
}
export async function issueSession(staffId: number) {
  const db = await getDb();
  if (!db) throw new Error("Workforce database unavailable");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME);
  await db.insert(workforceSessions).values({ staffId, tokenHash: digest(token), expiresAt });
  return { token, expiresAt };
}

export async function signIn(emailInput: string, password: string, ipInput?: string) {
  const db = await getDb();
  if (!db) throw new Error("Workforce service unavailable");
  const emailHash = digest(normalizeEmail(emailInput));
  const ipHash = digest(clientIp(ipInput));
  const windowStart = new Date(Date.now() - FIFTEEN_MINUTES);
  const ipRows = await db.select({ count: sql<number>`count(*)` }).from(workforceLoginFailures).where(and(eq(workforceLoginFailures.ipHash, ipHash), gt(workforceLoginFailures.createdAt, windowStart)));
  const emailRows = await db.select({ count: sql<number>`count(*)` }).from(workforceLoginFailures).where(and(eq(workforceLoginFailures.emailHash, emailHash), gt(workforceLoginFailures.createdAt, windowStart)));
  if (Number(ipRows[0]?.count ?? 0) >= 30 || Number(emailRows[0]?.count ?? 0) >= 10) return { ok: false as const, limited: true as const };

  const [staff] = await db.select().from(workforceStaff).where(eq(workforceStaff.email, normalizeEmail(emailInput))).limit(1);
  const now = new Date();
  const accountLocked = staff?.lockedUntil && staff.lockedUntil > now;
  let valid = false;
  if (staff && staff.active && !accountLocked) valid = await verifyPassword(password, staff.passwordHash);
  if (!valid) {
    await db.insert(workforceLoginFailures).values({ emailHash, ipHash });
    if (staff && staff.active && !accountLocked) {
      const failedCount = staff.failedLoginCount + 1;
      await db.update(workforceStaff).set({ failedLoginCount: failedCount, lockedUntil: failedCount >= 8 ? new Date(now.getTime() + FIFTEEN_MINUTES) : null }).where(eq(workforceStaff.id, staff.id));
    }
    return { ok: false as const, limited: false as const };
  }
  await db.update(workforceStaff).set({ failedLoginCount: 0, lockedUntil: null, lastSignedIn: now }).where(eq(workforceStaff.id, staff.id));
  const session = await issueSession(staff.id);
  return { ok: true as const, identity: toIdentity({ ...staff, lastSignedIn: now, failedLoginCount: 0, lockedUntil: null }), ...session };
}

export async function createOneTimeToken(staffId: number, purpose: "invite" | "password_reset", expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Workforce database unavailable");
  const token = randomBytes(32).toString("base64url");
  await db.insert(workforceOneTimeTokens).values({ staffId, purpose, tokenHash: digest(token), expiresAt });
  return token;
}
export async function consumeOneTimeToken(token: string, purpose: "invite" | "password_reset", password: string) {
  const db = await getDb();
  if (!db) throw new Error("Workforce database unavailable");
  const now = new Date();
  const hash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const [record] = await tx.select().from(workforceOneTimeTokens).where(and(eq(workforceOneTimeTokens.tokenHash, digest(token)), eq(workforceOneTimeTokens.purpose, purpose), isNull(workforceOneTimeTokens.consumedAt), gt(workforceOneTimeTokens.expiresAt, now))).limit(1).for("update");
    if (!record) return false;
    await tx.update(workforceOneTimeTokens).set({ consumedAt: now }).where(eq(workforceOneTimeTokens.id, record.id));
    await tx.update(workforceStaff).set({ passwordHash: hash, mustChangePassword: false, failedLoginCount: 0, lockedUntil: null }).where(eq(workforceStaff.id, record.staffId));
    await tx.update(workforceSessions).set({ revokedAt: now }).where(and(eq(workforceSessions.staffId, record.staffId), isNull(workforceSessions.revokedAt)));
    return true;
  });
}
