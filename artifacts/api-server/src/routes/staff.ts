import { Router } from "express";
import { db, staffTable, salesTable, storesTable, usersTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { CreateStaffBody, UpdateStaffParams, UpdateStaffBody, DeleteStaffParams, GetStaffParams } from "@workspace/api-zod";
import { sendStaffInviteEmail } from "../lib/email";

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
  const storeId = req.user!.storeId;
  const rows = await db.select().from(staffTable)
    .where(eq(staffTable.storeId, storeId))
    .orderBy(staffTable.name);
  const saleCounts = await db
    .select({ staffId: salesTable.staffId, count: sql<number>`cast(count(*) as int)` })
    .from(salesTable)
    .where(eq(salesTable.storeId, storeId))
    .groupBy(salesTable.staffId);
  const countMap = new Map(saleCounts.map(s => [s.staffId, s.count]));
  return res.json(rows.map(r => formatStaff(r, countMap.get(r.id) ?? 0)));
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const parsed = CreateStaffBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(staffTable).values({ ...parsed.data, storeId }).returning();

  // Send invite email if staff has an email address (fire-and-forget)
  if (row.email) {
    const [store] = await db.select({ name: storesTable.name }).from(storesTable).where(eq(storesTable.id, storeId));
    sendStaffInviteEmail({
      name: row.name,
      email: row.email,
      storeName: store?.name ?? "your store",
      inviterName: req.user!.name,
      role: row.role ?? "staff",
    });
  }

  return res.status(201).json(formatStaff(row, 0));
});

router.get("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = GetStaffParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [row] = await db.select().from(staffTable)
    .where(and(eq(staffTable.id, p.data.id), eq(staffTable.storeId, storeId)));
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(formatStaff(row));
});

router.patch("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = UpdateStaffParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateStaffBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.update(staffTable).set(parsed.data)
    .where(and(eq(staffTable.id, p.data.id), eq(staffTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  // Cascade isActive change to their user account (if they have one)
  if (parsed.data.isActive !== undefined && row.email) {
    await db.update(usersTable)
      .set({ isActive: parsed.data.isActive })
      .where(and(eq(usersTable.email, row.email), eq(usersTable.storeId, storeId)));
  }
  return res.json(formatStaff(row));
});

router.delete("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = DeleteStaffParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  // Fetch staff first so we can clean up their user account too
  const [staff] = await db.select({ email: staffTable.email })
    .from(staffTable)
    .where(and(eq(staffTable.id, p.data.id), eq(staffTable.storeId, storeId)));
  await db.delete(staffTable)
    .where(and(eq(staffTable.id, p.data.id), eq(staffTable.storeId, storeId)));
  // Also remove their login account (non-admin only) so permissions are wiped
  if (staff?.email) {
    await db.delete(usersTable)
      .where(and(
        eq(usersTable.email, staff.email),
        eq(usersTable.storeId, storeId),
        eq(usersTable.role, "staff")
      ));
  }
  return res.status(204).send();
});

export default router;
