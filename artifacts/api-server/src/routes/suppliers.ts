import { Router } from "express";
import { db, suppliersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateSupplierBody, UpdateSupplierParams, UpdateSupplierBody, DeleteSupplierParams } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const rows = await db.select().from(suppliersTable).orderBy(suppliersTable.name);
  return res.json(rows.map(r => ({
    id: r.id,
    name: r.name,
    contactName: r.contactName ?? null,
    email: r.email ?? null,
    phone: r.phone ?? null,
    address: r.address ?? null,
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/", async (req, res) => {
  const parsed = CreateSupplierBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(suppliersTable).values(parsed.data).returning();
  return res.status(201).json({ id: row.id, name: row.name, contactName: row.contactName ?? null, email: row.email ?? null, phone: row.phone ?? null, address: row.address ?? null, createdAt: row.createdAt.toISOString() });
});

router.patch("/:id", async (req, res) => {
  const p = UpdateSupplierParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateSupplierBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.update(suppliersTable).set(parsed.data).where(eq(suppliersTable.id, p.data.id)).returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({ id: row.id, name: row.name, contactName: row.contactName ?? null, email: row.email ?? null, phone: row.phone ?? null, address: row.address ?? null, createdAt: row.createdAt.toISOString() });
});

router.delete("/:id", async (req, res) => {
  const p = DeleteSupplierParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(suppliersTable).where(eq(suppliersTable.id, p.data.id));
  return res.status(204).send();
});

export default router;
