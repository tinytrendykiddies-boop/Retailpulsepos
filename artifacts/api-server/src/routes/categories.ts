import { Router } from "express";
import { db, categoriesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateCategoryBody, UpdateCategoryBody, GetCategoryParams, UpdateCategoryParams, DeleteCategoryParams } from "@workspace/api-zod";

const router = Router();

const fmt = (r: typeof categoriesTable.$inferSelect) => ({
  id: r.id,
  name: r.name,
  description: r.description ?? null,
  createdAt: r.createdAt.toISOString(),
});

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const rows = await db.select().from(categoriesTable)
    .where(eq(categoriesTable.storeId, storeId))
    .orderBy(categoriesTable.name);
  return res.json(rows.map(fmt));
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const parsed = CreateCategoryBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(categoriesTable).values({ ...parsed.data, storeId }).returning();
  return res.status(201).json(fmt(row));
});

router.get("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = GetCategoryParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [row] = await db.select().from(categoriesTable)
    .where(and(eq(categoriesTable.id, p.data.id), eq(categoriesTable.storeId, storeId)));
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(row));
});

router.patch("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = UpdateCategoryParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateCategoryBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.update(categoriesTable).set(parsed.data)
    .where(and(eq(categoriesTable.id, p.data.id), eq(categoriesTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(row));
});

router.delete("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = DeleteCategoryParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(categoriesTable)
    .where(and(eq(categoriesTable.id, p.data.id), eq(categoriesTable.storeId, storeId)));
  return res.status(204).send();
});

export default router;
