import { Router } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const router = Router();

// POST /api/ecommerce/waitlist — public, no auth required
router.post("/waitlist", async (req, res) => {
  const { name, email, businessType, message } = req.body;
  if (!name || !email) return res.status(400).json({ error: "Name and email are required" });
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRe.test(email)) return res.status(400).json({ error: "Invalid email address" });

  try {
    await db.execute(sql`
      INSERT INTO ecommerce_waitlist (name, email, business_type, message)
      VALUES (${name.trim()}, ${email.toLowerCase().trim()}, ${businessType || null}, ${message || null})
      ON CONFLICT (email) DO NOTHING
    `);
    return res.status(201).json({ ok: true });
  } catch (err: unknown) {
    req.log.error({ err }, "Waitlist insert failed");
    return res.status(500).json({ error: "Could not save. Please try again." });
  }
});

export default router;
