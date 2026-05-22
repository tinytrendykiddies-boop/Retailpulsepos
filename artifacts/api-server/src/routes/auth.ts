import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, storesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { signToken, requireAuth } from "../middleware/auth";
import { sendWelcomeEmail, sendStaffInviteEmail } from "../lib/email";

const router = Router();

const VALID_BUSINESS_TYPES = ["supermarket", "fashion", "ready_to_wear", "food", "salon"];

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

function setTokenCookie(res: Response, token: string) {
  res.cookie("token", token, COOKIE_OPTIONS);
}

// POST /api/auth/signup
router.post("/signup", async (req, res) => {
  const { storeName, name, email, password, businessType } = req.body;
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

  const trialEndsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const passwordHash = await bcrypt.hash(password, 12);

  const [store] = await db.insert(storesTable).values({
    name: storeName,
    email: email.toLowerCase(),
    plan: "trial",
    subscriptionStatus: "trial",
    trialEndsAt,
  }).returning();

  const [user] = await db.insert(usersTable).values({
    storeId: store.id,
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: "admin",
    businessType: businessType || null,
  }).returning();

  sendWelcomeEmail({ name, email: email.toLowerCase(), storeName, password }).catch(() => {});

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
    store: { id: store.id, name: store.name, plan: store.plan, subscriptionStatus: store.subscriptionStatus, trialEndsAt: store.trialEndsAt.toISOString() },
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

  return res.json({
    user: { id: dbUser.id, name: dbUser.name, email: dbUser.email, role: dbUser.role, businessType: dbUser.businessType },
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
    },
  });
});

// PATCH /api/auth/store — update store branding & details (admin only)
router.patch("/store", requireAuth, async (req, res) => {
  if (req.user!.role !== "admin" && req.user!.role !== "superadmin") {
    return res.status(403).json({ error: "Admin only" });
  }
  const { name, address, phone, logoUrl, receiptFooter } = req.body;
  const updates: Partial<{ name: string; address: string; phone: string; logoUrl: string; receiptFooter: string }> = {};

  if (name && typeof name === "string" && name.trim()) updates.name = name.trim();
  if (typeof address === "string") updates.address = address.trim();
  if (typeof phone === "string") updates.phone = phone.trim();
  if (typeof logoUrl === "string") updates.logoUrl = logoUrl;
  if (typeof receiptFooter === "string") updates.receiptFooter = receiptFooter.trim();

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
  return res.json(users.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role, isActive: u.isActive, createdAt: u.createdAt.toISOString() })));
});

// POST /api/auth/invite
router.post("/invite", requireAuth, async (req, res) => {
  if (req.user!.role !== "admin" && req.user!.role !== "superadmin") {
    return res.status(403).json({ error: "Admin only" });
  }
  const { name, email, role } = req.body;
  if (!name || !email) return res.status(400).json({ error: "Name and email required" });

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
  if (existing.length > 0) return res.status(409).json({ error: "Email already in use" });

  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, req.user!.storeId));

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const tempPassword = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");

  const passwordHash = await bcrypt.hash(tempPassword, 12);
  const [user] = await db.insert(usersTable).values({
    storeId: req.user!.storeId,
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: role || "staff",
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
});

export default router;
