import { Router } from "express";
import { db, checklistsTable, checklistLogsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// GET /api/checklists
router.get("/", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const rows = await db.select()
    .from(checklistsTable)
    .where(and(eq(checklistsTable.storeId, storeId), eq(checklistsTable.isActive, true)))
    .orderBy(checklistsTable.createdAt);

  return res.json(rows.map(r => ({
    id: r.id,
    title: r.title,
    description: r.description ?? null,
    frequency: r.frequency,
    items: r.items as string[],
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
  })));
});

// POST /api/checklists
router.post("/", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const { title, description, frequency, items } = req.body;
  if (!title || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "title and items[] required" });
  }
  const [row] = await db.insert(checklistsTable).values({
    storeId,
    title,
    description: description || null,
    frequency: frequency || "daily",
    items,
  }).returning();

  return res.status(201).json({ id: row.id, title: row.title, description: row.description, frequency: row.frequency, items: row.items as string[], isActive: row.isActive });
});

// PATCH /api/checklists/:id
router.patch("/:id", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  const { title, description, frequency, items, isActive } = req.body;
  const update: Record<string, any> = {};
  if (title !== undefined) update.title = title;
  if (description !== undefined) update.description = description;
  if (frequency !== undefined) update.frequency = frequency;
  if (items !== undefined) update.items = items;
  if (isActive !== undefined) update.isActive = isActive;

  const [row] = await db.update(checklistsTable)
    .set(update)
    .where(and(eq(checklistsTable.id, id), eq(checklistsTable.storeId, storeId)))
    .returning();

  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({ id: row.id, title: row.title, frequency: row.frequency, items: row.items as string[], isActive: row.isActive });
});

// DELETE /api/checklists/:id
router.delete("/:id", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  await db.update(checklistsTable).set({ isActive: false }).where(and(eq(checklistsTable.id, id), eq(checklistsTable.storeId, storeId)));
  return res.status(204).send();
});

// GET /api/checklists/:id/logs?date=YYYY-MM-DD
router.get("/:id/logs", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const checklistId = Number(req.params.id);
  const { date } = req.query;

  const filters = [eq(checklistLogsTable.checklistId, checklistId), eq(checklistLogsTable.storeId, storeId)];
  if (date) filters.push(eq(checklistLogsTable.date, String(date)));

  const rows = await db.select().from(checklistLogsTable).where(and(...filters)).orderBy(desc(checklistLogsTable.createdAt));
  return res.json(rows.map(r => ({
    id: r.id,
    checklistId: r.checklistId,
    date: r.date,
    completedItems: r.completedItems as string[],
    completedBy: r.completedBy ?? null,
    notes: r.notes ?? null,
    createdAt: r.createdAt.toISOString(),
  })));
});

// POST /api/checklists/:id/logs
router.post("/:id/logs", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const checklistId = Number(req.params.id);
  const { date, completedItems, completedBy, notes } = req.body;
  if (!date || !Array.isArray(completedItems)) return res.status(400).json({ error: "date and completedItems[] required" });

  const [row] = await db.insert(checklistLogsTable).values({
    checklistId,
    storeId,
    date,
    completedItems,
    completedBy: completedBy || req.user!.name,
    notes: notes || null,
  }).returning();

  return res.status(201).json({ id: row.id, date: row.date, completedItems: row.completedItems as string[], completedBy: row.completedBy });
});

export default router;
