import { Router } from "express";
import { db, staffTable, salesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { CreateStaffBody, UpdateStaffParams, UpdateStaffBody, DeleteStaffParams, GetStaffParams } from "@workspace/api-zod";

const router = Router();

function formatStaff(r: typeof staffTable.$inferSelect, totalSales?: number) {
  return {
    id: r.id,
    name: r.name,
    email: r.email ?? null,
    phone: r.phone ?? null,
    role: r.role,
    isActive: r.isActive,
    totalSales: totalSales ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/", async (req, res) => {
  const rows = await db.select().from(staffTable).orderBy(staffTable.name);
  // Get sale counts per staff
  const saleCounts = await db
    .select({ staffId: salesTable.staffId, count: sql<number>`cast(count(*) as int)` })
    .from(salesTable)
    .groupBy(salesTable.staffId);
  const countMap = new Map(saleCounts.map(s => [s.staffId, s.count]));
  return res.json(rows.map(r => formatStaff(r, countMap.get(r.id) ?? 0)));
});

router.post("/", async (req, res) => {
  const parsed = CreateStaffBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(staffTable).values(parsed.data).returning();
  return res.status(201).json(formatStaff(row, 0));
});

router.get("/:id", async (req, res) => {
  const p = GetStaffParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [row] = await db.select().from(staffTable).where(eq(staffTable.id, p.data.id));
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(formatStaff(row));
});

router.patch("/:id", async (req, res) => {
  const p = UpdateStaffParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateStaffBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.update(staffTable).set(parsed.data).where(eq(staffTable.id, p.data.id)).returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(formatStaff(row));
});

router.delete("/:id", async (req, res) => {
  const p = DeleteStaffParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(staffTable).where(eq(staffTable.id, p.data.id));
  return res.status(204).send();
});

export default router;
