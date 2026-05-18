import { Router } from "express";
import { db, categoriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateCategoryBody, UpdateCategoryBody, GetCategoryParams, UpdateCategoryParams, DeleteCategoryParams } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const rows = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  return res.json(rows.map(r => ({
    id: r.id,
    name: r.name,
    description: r.description ?? null,
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/", async (req, res) => {
  const parsed = CreateCategoryBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(categoriesTable).values(parsed.data).returning();
  return res.status(201).json({ id: row.id, name: row.name, description: row.description ?? null, createdAt: row.createdAt.toISOString() });
});

router.get("/:id", async (req, res) => {
  const p = GetCategoryParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [row] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, p.data.id));
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({ id: row.id, name: row.name, description: row.description ?? null, createdAt: row.createdAt.toISOString() });
});

router.patch("/:id", async (req, res) => {
  const p = UpdateCategoryParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateCategoryBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.update(categoriesTable).set(parsed.data).where(eq(categoriesTable.id, p.data.id)).returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({ id: row.id, name: row.name, description: row.description ?? null, createdAt: row.createdAt.toISOString() });
});

router.delete("/:id", async (req, res) => {
  const p = DeleteCategoryParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(categoriesTable).where(eq(categoriesTable.id, p.data.id));
  return res.status(204).send();
});

export default router;
