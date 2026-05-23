import { Router } from "express";
import { db, expensesTable } from "@workspace/db";
import { eq, gte, lte, and, SQL } from "drizzle-orm";
import { CreateExpenseBody, UpdateExpenseParams, UpdateExpenseBody, DeleteExpenseParams, ListExpensesQueryParams } from "@workspace/api-zod";

const router = Router();

function formatExpense(r: typeof expensesTable.$inferSelect) {
  return {
    id: r.id,
    title: r.title,
    amount: Number(r.amount),
    category: r.category,
    description: r.description ?? null,
    date: r.date.toISOString().split("T")[0],
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const q = ListExpensesQueryParams.safeParse(req.query);
  const filters: SQL[] = [eq(expensesTable.storeId, storeId)];
  if (q.success) {
    if (q.data.category) filters.push(eq(expensesTable.category, q.data.category));
    if (q.data.startDate) filters.push(gte(expensesTable.date, new Date(q.data.startDate)));
    if (q.data.endDate) filters.push(lte(expensesTable.date, new Date(q.data.endDate)));
  }
  const rows = await db.select().from(expensesTable).where(and(...filters)).orderBy(expensesTable.date);
  return res.json(rows.map(formatExpense));
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const parsed = CreateExpenseBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(expensesTable).values({
    ...parsed.data,
    storeId,
    amount: String(parsed.data.amount),
    date: new Date(parsed.data.date),
  }).returning();
  return res.status(201).json(formatExpense(row));
});

router.patch("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = UpdateExpenseParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateExpenseBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.date) updateData.date = new Date(parsed.data.date);
  const [row] = await db.update(expensesTable).set(updateData)
    .where(and(eq(expensesTable.id, p.data.id), eq(expensesTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(formatExpense(row));
});

router.delete("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = DeleteExpenseParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(expensesTable).where(and(eq(expensesTable.id, p.data.id), eq(expensesTable.storeId, storeId)));
  return res.status(204).send();
});

export default router;
