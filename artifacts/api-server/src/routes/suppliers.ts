import { Router } from "express";
import { db, suppliersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateSupplierBody, UpdateSupplierParams, UpdateSupplierBody, DeleteSupplierParams } from "@workspace/api-zod";

const router = Router();

const fmt = (r: typeof suppliersTable.$inferSelect) => ({
  id: r.id,
  name: r.name,
  contactName: r.contactName ?? null,
  email: r.email ?? null,
  phone: r.phone ?? null,
  address: r.address ?? null,
  createdAt: r.createdAt.toISOString(),
});

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const rows = await db.select().from(suppliersTable)
    .where(eq(suppliersTable.storeId, storeId))
    .orderBy(suppliersTable.name);
  return res.json(rows.map(fmt));
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const parsed = CreateSupplierBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(suppliersTable).values({ ...parsed.data, storeId }).returning();
  return res.status(201).json(fmt(row));
});

router.patch("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = UpdateSupplierParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateSupplierBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.update(suppliersTable).set(parsed.data)
    .where(and(eq(suppliersTable.id, p.data.id), eq(suppliersTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(row));
});

router.delete("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = DeleteSupplierParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(suppliersTable)
    .where(and(eq(suppliersTable.id, p.data.id), eq(suppliersTable.storeId, storeId)));
  return res.status(204).send();
});

export default router;
