import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { db, usersTable, storesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AuthUser {
  userId: number;
  storeId: number;
  role: string;
  email: string;
  name: string;
  businessType?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      store?: typeof storesTable.$inferSelect;
    }
  }
}

if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET environment variable is required");
const JWT_SECRET = process.env.SESSION_SECRET as string;

function secondsUntilMidnight(): number {
  const now = new Date();
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  return Math.max(60, Math.floor((midnight.getTime() - now.getTime()) / 1000));
}

export function signToken(payload: AuthUser): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: secondsUntilMidnight() });
}

export function msUntilMidnight(): number {
  return secondsUntilMidnight() * 1000;
}

export function verifyToken(token: string): AuthUser | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUser;
  } catch {
    return null;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Not authenticated" });

  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: "Invalid or expired token" });

  req.user = payload;
  return next();
}

export async function requireSubscription(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });

  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, req.user.storeId));
  if (!store) return res.status(401).json({ error: "Store not found" });

  req.store = store;

  const now = new Date();
  const trialActive = store.subscriptionStatus === "trial" && store.trialEndsAt > now;
  const subscriptionActive = store.subscriptionStatus === "active";

  if (!trialActive && !subscriptionActive) {
    return res.status(402).json({
      error: "Subscription required",
      subscriptionStatus: store.subscriptionStatus,
      trialEndsAt: store.trialEndsAt.toISOString(),
    });
  }

  return next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "Not authenticated" });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Insufficient permissions" });
    return next();
  };
}
