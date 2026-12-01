import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { workforceStaff } from "../drizzle/schema";
import { getDb } from "../server/db";
import { hashPassword, normalizeEmail } from "../server/workforce/auth";

async function main() {
  if (process.env.WORKFORCE_BOOTSTRAP_CONFIRM !== "I_UNDERSTAND") {
    throw new Error("Set WORKFORCE_BOOTSTRAP_CONFIRM=I_UNDERSTAND to explicitly authorize initial admin provisioning.");
  }
  const rawEmail = process.env.WORKFORCE_BOOTSTRAP_EMAIL;
  const name = process.env.WORKFORCE_BOOTSTRAP_NAME?.trim();
  const password = process.env.WORKFORCE_BOOTSTRAP_PASSWORD;
  if (!rawEmail || !name || !password || password.length < 10 || password.length > 200 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("Set a valid WORKFORCE_BOOTSTRAP_EMAIL, WORKFORCE_BOOTSTRAP_NAME and password of 10–200 characters containing an ASCII letter and a digit.");
  }
  const email = normalizeEmail(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320 || name.length > 160) throw new Error("Invalid workforce admin email or name.");
  const db = await getDb();
  if (!db) throw new Error("Database connection unavailable; no account was provisioned.");
  const existingStaff = await db.select({ id: workforceStaff.id }).from(workforceStaff).limit(1);
  if (existingStaff.length) throw new Error("Bootstrap refused: workforce accounts already exist. Use protected admin invitations instead.");
  await db.insert(workforceStaff).values({ email, displayName: name, passwordHash: await hashPassword(password), role: "super_admin", active: true, mustChangePassword: true });
  // Deliberately omit email, password, and account/session credentials from terminal output.
  console.log("Initial workforce administrator provisioned. Sign in and change the temporary password immediately.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Administrator provisioning failed.");
  process.exitCode = 1;
});
