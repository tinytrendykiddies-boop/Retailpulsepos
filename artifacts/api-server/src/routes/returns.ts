import { Router } from "express";
import { db, returnsTable, salesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateReturnBody, GetReturnParams } from "@workspace/api-zod";

const router = Router();

async function formatReturn(r: typeof returnsTable.$inferSelect) {
  const [sale] = await db.select().from(salesTable).where(eq(salesTable.id, r.saleId));
  return {
    id: r.id,
    saleId: r.saleId,
    receiptNumber: sale?.receiptNumber ?? "",
    type: r.type,
    amount: Number(r.amount),
    reason: r.reason,
    status: r.status,
    notes: r.notes ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const rows = await db.select().from(returnsTable)
    .where(eq(returnsTable.storeId, storeId))
    .orderBy(returnsTable.createdAt);
  const result = await Promise.all(rows.map(formatReturn));
  return res.json(result);
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const parsed = CreateReturnBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(returnsTable).values({
    ...parsed.data,
    storeId,
    amount: String(parsed.data.amount),
  }).returning();
  return res.status(201).json(await formatReturn(row));
});

router.get("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = GetReturnParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [row] = await db.select().from(returnsTable)
    .where(and(eq(returnsTable.id, p.data.id), eq(returnsTable.storeId, storeId)));
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(await formatReturn(row));
});

export default router;
