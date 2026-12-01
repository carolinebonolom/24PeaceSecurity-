import {
  boolean, decimal, index, int, mysqlEnum, mysqlTable, text, timestamp, varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Separate workforce identity domain; never joins to Manus OAuth or Training Portal users. */
export const workforceStaff = mysqlTable("workforce_staff", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  displayName: varchar("display_name", { length: 160 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["employee", "admin", "super_admin"]).notNull().default("employee"),
  active: boolean("active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  failedLoginCount: int("failed_login_count").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  lastSignedIn: timestamp("last_signed_in"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
}, (t) => [index("workforce_staff_active_role_idx").on(t.active, t.role)]);
export type WorkforceStaff = typeof workforceStaff.$inferSelect;

export const workforceSessions = mysqlTable("workforce_sessions", {
  id: int("id").autoincrement().primaryKey(),
  staffId: int("staff_id").notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [index("workforce_sessions_staff_expiry_idx").on(t.staffId, t.expiresAt)]);

/** Unsuccessful attempts only; supplied passwords and bearer tokens are never retained. */
export const workforceLoginFailures = mysqlTable("workforce_login_failures", {
  id: int("id").autoincrement().primaryKey(),
  emailHash: varchar("email_hash", { length: 64 }).notNull(),
  ipHash: varchar("ip_hash", { length: 64 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("workforce_failures_email_time_idx").on(t.emailHash, t.createdAt),
  index("workforce_failures_ip_time_idx").on(t.ipHash, t.createdAt),
]);

export const workforceOneTimeTokens = mysqlTable("workforce_one_time_tokens", {
  id: int("id").autoincrement().primaryKey(),
  staffId: int("staff_id").notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  purpose: mysqlEnum("purpose", ["invite", "password_reset"]).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  consumedAt: timestamp("consumed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [index("workforce_one_time_staff_purpose_idx").on(t.staffId, t.purpose)]);

export const workforceSites = mysqlTable("workforce_sites", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  address: varchar("address", { length: 500 }).notNull(),
  latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
  longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
  geofenceRadiusMeters: int("geofence_radius_meters").notNull().default(150),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
}, (t) => [index("workforce_sites_active_idx").on(t.active)]);

export const workforceShifts = mysqlTable("workforce_shifts", {
  id: int("id").autoincrement().primaryKey(),
  staffId: int("staff_id"),
  siteId: int("site_id").notNull(),
  position: varchar("position", { length: 160 }).notNull(),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at").notNull(),
  breakMinutes: int("break_minutes").notNull().default(0),
  status: mysqlEnum("status", ["assigned", "open", "completed", "cancelled"]).notNull().default("open"),
  confirmationStatus: mysqlEnum("confirmation_status", ["not_required", "pending", "confirmed", "declined"]).notNull().default("pending"),
  requiredLicence: varchar("required_licence", { length: 120 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("workforce_shifts_staff_start_idx").on(t.staffId, t.startsAt),
  index("workforce_shifts_site_start_idx").on(t.siteId, t.startsAt),
  index("workforce_shifts_status_start_idx").on(t.status, t.startsAt),
]);

export const workforceShiftRequests = mysqlTable("workforce_shift_requests", {
  id: int("id").autoincrement().primaryKey(),
  staffId: int("staff_id").notNull(),
  shiftId: int("shift_id").notNull(),
  kind: mysqlEnum("kind", ["open_shift_pickup", "decline", "swap", "leave"]).notNull(),
  note: varchar("note", { length: 1000 }),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "withdrawn"]).notNull().default("pending"),
  reviewedByStaffId: int("reviewed_by_staff_id"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("workforce_shift_requests_staff_idx").on(t.staffId, t.createdAt),
  index("workforce_shift_requests_shift_idx").on(t.shiftId, t.status),
]);

export const workforceAttendance = mysqlTable("workforce_attendance", {
  id: int("id").autoincrement().primaryKey(),
  staffId: int("staff_id").notNull(),
  shiftId: int("shift_id").notNull(),
  siteId: int("site_id").notNull(),
  clockedInAt: timestamp("clocked_in_at").notNull(),
  clockInLatitude: decimal("clock_in_latitude", { precision: 10, scale: 7 }).notNull(),
  clockInLongitude: decimal("clock_in_longitude", { precision: 10, scale: 7 }).notNull(),
  clockInAccuracyMeters: decimal("clock_in_accuracy_meters", { precision: 8, scale: 2 }).notNull(),
  clockInOutsideGeofence: boolean("clock_in_outside_geofence").notNull().default(false),
  clockInReason: varchar("clock_in_reason", { length: 500 }),
  clockedOutAt: timestamp("clocked_out_at"),
  clockOutLatitude: decimal("clock_out_latitude", { precision: 10, scale: 7 }),
  clockOutLongitude: decimal("clock_out_longitude", { precision: 10, scale: 7 }),
  clockOutAccuracyMeters: decimal("clock_out_accuracy_meters", { precision: 8, scale: 2 }),
  clockOutReason: varchar("clock_out_reason", { length: 500 }),
  clockOutOutsideGeofence: boolean("clock_out_outside_geofence").notNull().default(false),
  reviewRequired: boolean("review_required").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("workforce_attendance_staff_clockin_idx").on(t.staffId, t.clockedInAt),
  index("workforce_attendance_shift_idx").on(t.shiftId),
  index("workforce_attendance_open_idx").on(t.staffId, t.clockedOutAt),
]);
