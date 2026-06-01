import { Router } from "express";
import { db, giftVouchersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

function generateVoucherCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [0, 0, 0]
    .map(() => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join(""))
    .join("-");
}

function formatVoucher(v: typeof giftVouchersTable.$inferSelect) {
  return {
    id: v.id,
    code: v.code,
    value: Number(v.value),
    balance: Number(v.balance),
    note: v.note ?? null,
    status: v.status,
    expiresAt: v.expiresAt ? v.expiresAt.toISOString() : null,
    createdAt: v.createdAt.toISOString(),
  };
}

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const rows = await db
    .select()
    .from(giftVouchersTable)
    .where(eq(giftVouchersTable.storeId, storeId))
    .orderBy(giftVouchersTable.createdAt);
  return res.json(rows.map(formatVoucher));
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const { value, note, expiresAt, code: customCode } = req.body;
  if (!value || isNaN(Number(value)) || Number(value) <= 0) {
    return res.status(400).json({ error: "Value must be a positive number" });
  }
  const code = customCode?.trim().toUpperCase() || generateVoucherCode();

  const [existing] = await db
    .select({ id: giftVouchersTable.id })
    .from(giftVouchersTable)
    .where(and(eq(giftVouchersTable.storeId, storeId), eq(giftVouchersTable.code, code)));
  if (existing) {
    return res.status(409).json({ error: "A voucher with this code already exists" });
  }

  const [voucher] = await db
    .insert(giftVouchersTable)
    .values({
      storeId,
      code,
      value: String(Number(value)),
      balance: String(Number(value)),
      note: note?.trim() || null,
      status: "active",
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    })
    .returning();

  return res.status(201).json(formatVoucher(voucher));
});

router.get("/validate/:code", async (req, res) => {
  const storeId = req.user!.storeId;
  const code = req.params.code.trim().toUpperCase();

  const [voucher] = await db
    .select()
    .from(giftVouchersTable)
    .where(and(eq(giftVouchersTable.storeId, storeId), eq(giftVouchersTable.code, code)));

  if (!voucher) return res.status(404).json({ error: "Voucher code not found" });
  if (voucher.status === "cancelled") return res.status(400).json({ error: "This voucher has been cancelled" });
  if (voucher.status === "used") return res.status(400).json({ error: "This voucher has already been fully used" });
  if (voucher.expiresAt && voucher.expiresAt < new Date()) {
    return res.status(400).json({ error: "This voucher has expired" });
  }

  return res.json(formatVoucher(voucher));
});

router.patch("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  const { status, note, expiresAt } = req.body;

  const [voucher] = await db
    .select()
    .from(giftVouchersTable)
    .where(and(eq(giftVouchersTable.id, id), eq(giftVouchersTable.storeId, storeId)));
  if (!voucher) return res.status(404).json({ error: "Voucher not found" });

  const updates: Record<string, unknown> = {};
  if (status === "cancelled") updates.status = "cancelled";
  if (typeof note === "string") updates.note = note.trim() || null;
  if (expiresAt !== undefined) updates.expiresAt = expiresAt ? new Date(expiresAt) : null;

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  const [updated] = await db
    .update(giftVouchersTable)
    .set(updates)
    .where(eq(giftVouchersTable.id, id))
    .returning();

  return res.json(formatVoucher(updated));
});

export default router;
