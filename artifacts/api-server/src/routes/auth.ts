import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db, usersTable, storesTable } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import { signToken, requireAuth, msUntilMidnight } from "../middleware/auth";
import { sendWelcomeEmail, sendStaffInviteEmail, sendPasswordResetEmail, sendEmailVerificationCode, sendNewSignupNotification } from "../lib/email";
import { sql, lt } from "drizzle-orm";

const router = Router();

const VALID_BUSINESS_TYPES = ["supermarket", "fashion", "ready_to_wear", "food", "salon", "tailor"];

function generateReferralCode(storeName: string): string {
  const initials = storeName
    .split(/\s+/)
    .filter(w => w.length > 0)
    .map(w => w[0].toUpperCase())
    .join("")
    .replace(/[^A-Z]/g, "")
    .slice(0, 3) || "RP";
  const digits = String(1000 + Math.floor(Math.random() * 9000));
  return `${initials}${digits}`;
}

export const ALL_PERMISSIONS = [
  "dashboard", "pos", "sales", "inventory", "purchases", "expenses",
  "reports", "staff", "customers", "suppliers", "returns",
  "accounting", "settings", "attendance", "checklists", "brands",
  "sms", "payment_hub",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

function resolvePermissions(role: string, stored: string | null | undefined): string[] {
  if (role === "admin" || role === "superadmin") return [...ALL_PERMISSIONS];
  if (!stored) {
    // Default permissions for manager vs staff
    if (role === "manager") {
      return ALL_PERMISSIONS.filter(p => p !== "settings" && p !== "staff");
    }
    // Default staff: pos, sales, inventory view
    return ["dashboard", "pos", "sales", "inventory"];
  }
  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter(p => ALL_PERMISSIONS.includes(p as Permission)) : [...ALL_PERMISSIONS];
  } catch {
    return ["dashboard", "pos", "sales", "inventory"];
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: msUntilMidnight(),
    path: "/",
  };
}

function setTokenCookie(res: Response, token: string) {
  res.cookie("token", token, cookieOptions());
}

// POST /api/auth/send-otp — send email verification code before signup
router.post("/send-otp", async (req, res) => {
  const { email, name } = req.body;
  if (!email || !name) return res.status(400).json({ error: "Email and name are required" });

  const existing = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
  if (existing.length > 0) {
    return res.status(409).json({ error: "Email already registered. Please log in instead." });
  }

  // Clean up old OTPs for this email
  await db.execute(sql`DELETE FROM email_otps WHERE email = ${email.toLowerCase()} OR expires_at < NOW()`);

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await db.execute(sql`
    INSERT INTO email_otps (email, code, expires_at)
    VALUES (${email.toLowerCase()}, ${code}, ${expiresAt})
  `);

  await sendEmailVerificationCode({ name: name.trim(), email: email.toLowerCase(), code });

  req.log.info({ email }, "OTP sent");
  return res.status(200).json({ ok: true });
});

// POST /api/auth/verify-otp — verify before completing signup
router.post("/verify-otp", async (req, res) => {
  const { email, code } = req.body;
  if (!email || !code) return res.status(400).json({ error: "Email and code are required" });

  const rows = await db.execute(sql`
    SELECT id, used, expires_at FROM email_otps
    WHERE email = ${email.toLowerCase()} AND code = ${code.trim()}
    ORDER BY created_at DESC LIMIT 1
  `);

  const row = rows.rows?.[0] as { id: number; used: boolean; expires_at: Date } | undefined;

  if (!row) return res.status(400).json({ error: "Incorrect code. Please check and try again." });
  if (row.used) return res.status(400).json({ error: "This code has already been used. Request a new one." });
  if (new Date(row.expires_at) < new Date()) return res.status(400).json({ error: "Code expired. Please request a new one." });

  await db.execute(sql`UPDATE email_otps SET used = TRUE WHERE id = ${row.id}`);

  return res.status(200).json({ ok: true, verified: true });
});

// POST /api/auth/signup
router.post("/signup", async (req, res) => {
  const { storeName, name, email, password, businessType, referralCode: usedReferralCode } = req.body;
  if (!storeName || !name || !email || !password) {
    return res.status(400).json({ error: "All fields are required" });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }
  if (businessType && !VALID_BUSINESS_TYPES.includes(businessType)) {
    return res.status(400).json({ error: "Invalid business type" });
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
  if (existing.length > 0) {
    return res.status(409).json({ error: "Email already registered" });
  }

  // Validate referral code if provided
  let referrerStore: typeof storesTable.$inferSelect | null = null;
  if (usedReferralCode && typeof usedReferralCode === "string") {
    const [found] = await db.select().from(storesTable).where(eq(storesTable.referralCode, usedReferralCode.toUpperCase().trim()));
    if (!found) {
      return res.status(400).json({ error: "Invalid referral code. Please check and try again." });
    }
    referrerStore = found;
  }

  const trialEndsAt = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const passwordHash = await bcrypt.hash(password, 12);

  // Generate a unique referral code for the new store (initials + 4 digits)
  let newReferralCode = generateReferralCode(storeName);
  // Retry until unique (extremely rare collision)
  while (true) {
    const [clash] = await db.select({ id: storesTable.id }).from(storesTable).where(eq(storesTable.referralCode, newReferralCode));
    if (!clash) break;
    newReferralCode = generateReferralCode(storeName);
  }

  const [store] = await db.insert(storesTable).values({
    name: storeName,
    email: email.toLowerCase(),
    plan: "trial",
    subscriptionStatus: "trial",
    trialEndsAt,
    referralCode: newReferralCode,
    referredBy: referrerStore ? usedReferralCode.toUpperCase().trim() : null,
  }).returning();

  const [user] = await db.insert(usersTable).values({
    storeId: store.id,
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: "admin",
    businessType: businessType || null,
  }).returning();

  // Reward referrer: extend their trial by 10 days
  if (referrerStore) {
    const currentEnds = referrerStore.trialEndsAt > new Date() ? referrerStore.trialEndsAt : new Date();
    const newEnds = new Date(currentEnds.getTime() + 10 * 24 * 60 * 60 * 1000);
    await db.update(storesTable).set({ trialEndsAt: newEnds }).where(eq(storesTable.id, referrerStore.id));
    req.log.info({ referrerId: referrerStore.id, newTrialEnd: newEnds }, "Referral bonus applied");
  }

  sendWelcomeEmail({ name, email: email.toLowerCase(), storeName, password }).catch(() => {});
  sendNewSignupNotification({ storeName, ownerName: name, ownerEmail: email.toLowerCase(), businessType: businessType || null, trialEndsAt }).catch(() => {});

  const token = signToken({
    userId: user.id,
    storeId: store.id,
    role: user.role,
    email: user.email,
    name: user.name,
    businessType: user.businessType ?? undefined,
  });
  setTokenCookie(res, token);

  return res.status(201).json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, businessType: user.businessType },
    store: { id: store.id, name: store.name, plan: store.plan, subscriptionStatus: store.subscriptionStatus, trialEndsAt: store.trialEndsAt.toISOString(), referralCode: store.referralCode },
  });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
  if (!user) return res.status(401).json({ error: "Invalid email or password" });
  if (!user.isActive) return res.status(401).json({ error: "Account deactivated" });

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return res.status(401).json({ error: "Invalid email or password" });

  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, user.storeId));

  const token = signToken({
    userId: user.id,
    storeId: user.storeId,
    role: user.role,
    email: user.email,
    name: user.name,
    businessType: user.businessType ?? undefined,
  });
  setTokenCookie(res, token);

  return res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, businessType: user.businessType },
    store: { id: store.id, name: store.name, plan: store.plan, subscriptionStatus: store.subscriptionStatus, trialEndsAt: store.trialEndsAt.toISOString() },
  });
});

// POST /api/auth/forgot-password
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email is required" });

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
  // Always respond with success to prevent email enumeration
  if (!user || !user.isActive) {
    return res.json({ message: "If that email is registered, a reset link has been sent." });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db.update(usersTable)
    .set({ resetToken: token, resetTokenExpiresAt: expiresAt })
    .where(eq(usersTable.id, user.id));

  const appUrl = process.env.APP_URL || "https://retailpulsepos.com";
  const resetLink = `${appUrl}/reset-password?token=${token}`;

  const sent = await sendPasswordResetEmail({ name: user.name, email: user.email, resetLink });

  if (!sent) {
    req.log.warn({ userId: user.id }, "SMTP not configured — password reset link generated but not sent");
  }

  return res.json({ message: "If that email is registered, a reset link has been sent." });
});

// GET /api/auth/verify-reset-token
router.get("/verify-reset-token", async (req, res) => {
  const token = req.query.token as string;
  if (!token) return res.status(400).json({ error: "Token required" });

  const [user] = await db.select().from(usersTable).where(
    and(eq(usersTable.resetToken, token), gt(usersTable.resetTokenExpiresAt, new Date()))
  );
  if (!user) return res.status(400).json({ error: "Invalid or expired token" });
  return res.json({ valid: true });
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) return res.status(400).json({ error: "Token and password are required" });
  if (typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const [user] = await db.select().from(usersTable).where(
    and(eq(usersTable.resetToken, token), gt(usersTable.resetTokenExpiresAt, new Date()))
  );
  if (!user) return res.status(400).json({ error: "Invalid or expired reset link" });

  const passwordHash = await bcrypt.hash(password, 12);
  await db.update(usersTable)
    .set({ passwordHash, resetToken: null, resetTokenExpiresAt: null })
    .where(eq(usersTable.id, user.id));

  return res.json({ message: "Password reset successfully" });
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  res.clearCookie("token", { path: "/" });
  return res.json({ success: true });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  const user = req.user!;
  const [dbUser] = await db.select().from(usersTable).where(eq(usersTable.id, user.userId));
  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, user.storeId));

  if (!dbUser || !store) return res.status(404).json({ error: "User not found" });

  const permissions = resolvePermissions(dbUser.role, dbUser.permissions);
  return res.json({
    user: { id: dbUser.id, name: dbUser.name, email: dbUser.email, role: dbUser.role, businessType: dbUser.businessType, permissions },
    store: {
      id: store.id,
      name: store.name,
      plan: store.plan,
      subscriptionStatus: store.subscriptionStatus,
      trialEndsAt: store.trialEndsAt.toISOString(),
      isActive: store.isActive,
      address: store.address ?? null,
      phone: store.phone ?? null,
      logoUrl: store.logoUrl ?? null,
      receiptFooter: store.receiptFooter ?? null,
      receiptPrefix: store.receiptPrefix ?? null,
      referralCode: store.referralCode ?? null,
    },
  });
});

// PATCH /api/auth/store — update store branding & details (admin only)
router.patch("/store", requireAuth, async (req, res) => {
  if (req.user!.role !== "admin" && req.user!.role !== "superadmin") {
    return res.status(403).json({ error: "Admin only" });
  }
  const { name, address, phone, logoUrl, receiptFooter, receiptPrefix } = req.body;
  const updates: Partial<{ name: string; address: string; phone: string; logoUrl: string; receiptFooter: string; receiptPrefix: string | null }> = {};

  if (name && typeof name === "string" && name.trim()) updates.name = name.trim();
  if (typeof address === "string") updates.address = address.trim();
  if (typeof phone === "string") updates.phone = phone.trim();
  if (typeof logoUrl === "string") updates.logoUrl = logoUrl;
  if (typeof receiptFooter === "string") updates.receiptFooter = receiptFooter.trim();
  if (typeof receiptPrefix === "string") {
    const cleaned = receiptPrefix.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6);
    updates.receiptPrefix = cleaned || null;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  const [updated] = await db.update(storesTable)
    .set(updates)
    .where(eq(storesTable.id, req.user!.storeId))
    .returning();

  return res.json({
    id: updated.id,
    name: updated.name,
    address: updated.address ?? null,
    phone: updated.phone ?? null,
    logoUrl: updated.logoUrl ?? null,
    receiptFooter: updated.receiptFooter ?? null,
    receiptPrefix: updated.receiptPrefix ?? null,
  });
});

// PATCH /api/auth/business-type — update businessType for existing users
router.patch("/business-type", requireAuth, async (req, res) => {
  const { businessType } = req.body;
  if (!businessType || !VALID_BUSINESS_TYPES.includes(businessType)) {
    return res.status(400).json({ error: "Invalid business type" });
  }
  await db.update(usersTable)
    .set({ businessType })
    .where(eq(usersTable.id, req.user!.userId));

  const [updated] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.userId));
  const newToken = signToken({
    userId: updated.id,
    storeId: updated.storeId,
    role: updated.role,
    email: updated.email,
    name: updated.name,
    businessType: updated.businessType ?? undefined,
  });
  setTokenCookie(res, newToken);
  return res.json({ businessType: updated.businessType });
});

// PATCH /api/auth/profile
router.patch("/profile", requireAuth, async (req, res) => {
  const { name, currentPassword, newPassword } = req.body;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.userId));
  if (!user) return res.status(404).json({ error: "User not found" });

  const updates: Partial<{ name: string; passwordHash: string }> = {};

  if (name && typeof name === "string" && name.trim()) {
    updates.name = name.trim();
  }

  if (currentPassword && newPassword) {
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters" });
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) return res.status(400).json({ error: "Current password is incorrect" });
    updates.passwordHash = await bcrypt.hash(newPassword, 12);
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  const [updated] = await db.update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, req.user!.userId))
    .returning();

  const newToken = signToken({
    userId: updated.id,
    storeId: updated.storeId,
    role: updated.role,
    email: updated.email,
    name: updated.name,
    businessType: updated.businessType ?? undefined,
  });
  setTokenCookie(res, newToken);

  return res.json({ user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role } });
});

// GET /api/auth/store-users
router.get("/store-users", requireAuth, async (req, res) => {
  const users = await db.select().from(usersTable).where(eq(usersTable.storeId, req.user!.storeId));
  return res.json(users.map(u => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    permissions: resolvePermissions(u.role, u.permissions),
    rawPermissions: u.permissions ?? null,
    createdAt: u.createdAt.toISOString(),
  })));
});

// PATCH /api/auth/store-users/:id/permissions
router.patch("/store-users/:id/permissions", requireAuth, async (req, res) => {
  if (req.user!.role !== "admin" && req.user!.role !== "superadmin") {
    return res.status(403).json({ error: "Admin only" });
  }
  const targetId = Number(req.params.id);
  const { permissions } = req.body;
  if (!Array.isArray(permissions)) {
    return res.status(400).json({ error: "permissions must be an array" });
  }
  const valid = permissions.filter(p => ALL_PERMISSIONS.includes(p as Permission));
  const [target] = await db.select().from(usersTable)
    .where(and(eq(usersTable.id, targetId), eq(usersTable.storeId, req.user!.storeId)));
  if (!target) return res.status(404).json({ error: "User not found" });
  if (target.role === "admin" || target.role === "superadmin") {
    return res.status(400).json({ error: "Cannot restrict admin permissions" });
  }
  await db.update(usersTable)
    .set({ permissions: JSON.stringify(valid) })
    .where(eq(usersTable.id, targetId));
  return res.json({ id: targetId, permissions: valid });
});

// POST /api/auth/invite
router.post("/invite", requireAuth, async (req, res) => {
  try {
    if (req.user!.role !== "admin" && req.user!.role !== "superadmin") {
      return res.status(403).json({ error: "Only admins can invite staff members" });
    }
    const { name, email, role } = req.body;
    if (!name || !email) return res.status(400).json({ error: "Name and email required" });

    const existing = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
    if (existing.length > 0) return res.status(409).json({ error: "This email is already registered. Ask them to log in instead." });

    const [store] = await db.select().from(storesTable).where(eq(storesTable.id, req.user!.storeId));

    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const tempPassword = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");

    const passwordHash = await bcrypt.hash(tempPassword, 12);
    const { permissions: rawPerms } = req.body;
    const permissionsJson = Array.isArray(rawPerms) && rawPerms.length > 0
      ? JSON.stringify(rawPerms.filter(p => ALL_PERMISSIONS.includes(p as Permission)))
      : null;
    const [user] = await db.insert(usersTable).values({
      storeId: req.user!.storeId,
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: role || "staff",
      permissions: permissionsJson,
    }).returning();

    sendStaffInviteEmail({
      name,
      email: email.toLowerCase(),
      storeName: store?.name || "your store",
      inviterName: req.user!.name,
      tempPassword,
    }).catch(() => {});

    return res.status(201).json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      tempPassword,
    });
  } catch (err: any) {
    req.log.error({ err }, "invite error");
    return res.status(500).json({ error: "Could not create invitation. Please try again." });
  }
});

// POST /api/auth/reset-staff-password
// Admin resets a staff member's password and gets a new temp password back
router.post("/reset-staff-password", requireAuth, async (req, res) => {
  try {
    if (req.user!.role !== "admin" && req.user!.role !== "superadmin") {
      return res.status(403).json({ error: "Only admins can reset staff passwords" });
    }
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: "userId is required" });

    // Staff must belong to the same store
    const [target] = await db.select().from(usersTable).where(
      and(eq(usersTable.id, Number(userId)), eq(usersTable.storeId, req.user!.storeId))
    );
    if (!target) return res.status(404).json({ error: "Staff member not found" });

    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const tempPassword = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, target.id));

    return res.json({ tempPassword, email: target.email, name: target.name });
  } catch (err: any) {
    req.log.error({ err }, "reset-staff-password error");
    return res.status(500).json({ error: "Could not reset password. Please try again." });
  }
});

export default router;
