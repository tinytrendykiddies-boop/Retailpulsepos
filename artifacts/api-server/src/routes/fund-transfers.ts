import { Router } from "express";
import { db, fundTransfersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

const ACCOUNTS = ["cash", "bank", "pos", "mobile_money"];

router.get("/", async (req, res) => {
  const rows = await db.select().from(fundTransfersTable).orderBy(desc(fundTransfersTable.date));
  return res.json(rows.map(r => ({
    id: r.id,
    fromAccount: r.fromAccount,
    toAccount: r.toAccount,
    amount: Number(r.amount),
    description: r.description ?? null,
    date: r.date.toISOString(),
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/", async (req, res) => {
  const { fromAccount, toAccount, amount, description, date } = req.body;
  if (!fromAccount || !toAccount) return res.status(400).json({ error: "fromAccount and toAccount are required" });
  if (!ACCOUNTS.includes(fromAccount)) return res.status(400).json({ error: "Invalid fromAccount" });
  if (!ACCOUNTS.includes(toAccount)) return res.status(400).json({ error: "Invalid toAccount" });
  if (fromAccount === toAccount) return res.status(400).json({ error: "fromAccount and toAccount must be different" });
  if (!amount || Number(amount) <= 0) return res.status(400).json({ error: "Amount must be greater than 0" });

  const [row] = await db.insert(fundTransfersTable).values({
    fromAccount,
    toAccount,
    amount: String(Number(amount)),
    description: description || null,
    date: date ? new Date(date) : new Date(),
  }).returning();

  return res.status(201).json({
    id: row.id,
    fromAccount: row.fromAccount,
    toAccount: row.toAccount,
    amount: Number(row.amount),
    description: row.description ?? null,
    date: row.date.toISOString(),
    createdAt: row.createdAt.toISOString(),
  });
});

router.delete("/:id", async (req, res) => {
  await db.delete(fundTransfersTable).where(eq(fundTransfersTable.id, Number(req.params.id)));
  return res.json({ success: true });
});

export default router;
