import { Router } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { sendWaitlistConfirmationEmail } from "../lib/email";

const router = Router();

// POST /api/ecommerce/waitlist — public, no auth required
router.post("/waitlist", async (req, res) => {
  const { name, email, businessType, community, message } = req.body;
  if (!name || !email) return res.status(400).json({ error: "Name and email are required" });
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRe.test(email)) return res.status(400).json({ error: "Invalid email address" });

  try {
    const result = await db.execute(sql`
      INSERT INTO ecommerce_waitlist (name, email, business_type, community, message)
      VALUES (${name.trim()}, ${email.toLowerCase().trim()}, ${businessType || null}, ${community || null}, ${message || null})
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `);

    // Only send confirmation if this was a new entry (not a duplicate)
    if (result.rows.length > 0) {
      sendWaitlistConfirmationEmail({ name: name.trim(), email: email.toLowerCase().trim() }).catch(() => {});
    }

    return res.status(201).json({ ok: true });
  } catch (err: unknown) {
    req.log.error({ err }, "Waitlist insert failed");
    return res.status(500).json({ error: "Could not save. Please try again." });
  }
});

export default router;
