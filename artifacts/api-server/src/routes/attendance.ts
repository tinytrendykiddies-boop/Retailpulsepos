import { Router } from "express";
import { db, attendanceTable, staffTable } from "@workspace/db";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// GET /api/attendance?date=YYYY-MM-DD
router.get("/", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const { date, staffId, startDate, endDate } = req.query;

  const filters = [eq(attendanceTable.storeId, storeId)];
  if (date) filters.push(eq(attendanceTable.date, String(date)));
  if (staffId) filters.push(eq(attendanceTable.staffId, Number(staffId)));
  if (startDate) filters.push(gte(attendanceTable.date, String(startDate)));
  if (endDate) filters.push(lte(attendanceTable.date, String(endDate)));

  const rows = await db.select()
    .from(attendanceTable)
    .where(and(...filters))
    .orderBy(desc(attendanceTable.clockIn));

  return res.json(rows.map(r => ({
    id: r.id,
    staffId: r.staffId,
    staffName: r.staffName,
    clockIn: r.clockIn.toISOString(),
    clockOut: r.clockOut?.toISOString() ?? null,
    date: r.date,
    notes: r.notes ?? null,
    hoursWorked: r.clockOut
      ? Math.round((r.clockOut.getTime() - r.clockIn.getTime()) / 36000) / 100
      : null,
    createdAt: r.createdAt.toISOString(),
  })));
});

// GET /api/attendance/status — who is currently clocked in
router.get("/status", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const today = new Date().toISOString().split("T")[0];
  const clockedIn = await db.select()
    .from(attendanceTable)
    .where(and(
      eq(attendanceTable.storeId, storeId),
      eq(attendanceTable.date, today),
    ));

  return res.json(clockedIn.map(r => ({
    id: r.id,
    staffId: r.staffId,
    staffName: r.staffName,
    clockIn: r.clockIn.toISOString(),
    clockOut: r.clockOut?.toISOString() ?? null,
    isClocked: !r.clockOut,
    date: r.date,
  })));
});

// POST /api/attendance/clock-in
router.post("/clock-in", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const { staffId, notes } = req.body;
  if (!staffId) return res.status(400).json({ error: "staffId required" });

  // Get staff name — verify they belong to this store
  const [staff] = await db.select().from(staffTable).where(and(eq(staffTable.id, Number(staffId)), eq(staffTable.storeId, storeId)));
  if (!staff) return res.status(404).json({ error: "Staff not found" });

  const today = new Date().toISOString().split("T")[0];

  // Check if already clocked in without clock out
  const existing = await db.select()
    .from(attendanceTable)
    .where(and(
      eq(attendanceTable.storeId, storeId),
      eq(attendanceTable.staffId, Number(staffId)),
      eq(attendanceTable.date, today),
    ));

  const openRecord = existing.find(r => !r.clockOut);
  if (openRecord) return res.status(409).json({ error: "Staff is already clocked in" });

  const [row] = await db.insert(attendanceTable).values({
    storeId,
    staffId: Number(staffId),
    staffName: staff.name,
    clockIn: new Date(),
    date: today,
    notes: notes || null,
  }).returning();

  return res.status(201).json({
    id: row.id,
    staffId: row.staffId,
    staffName: row.staffName,
    clockIn: row.clockIn.toISOString(),
    clockOut: null,
    date: row.date,
  });
});

// POST /api/attendance/clock-out
router.post("/clock-out", requireAuth, async (req, res) => {
  const storeId = req.user!.storeId;
  const { staffId } = req.body;
  if (!staffId) return res.status(400).json({ error: "staffId required" });

  const today = new Date().toISOString().split("T")[0];
  const records = await db.select()
    .from(attendanceTable)
    .where(and(
      eq(attendanceTable.storeId, storeId),
      eq(attendanceTable.staffId, Number(staffId)),
      eq(attendanceTable.date, today),
    ));

  const openRecord = records.find(r => !r.clockOut);
  if (!openRecord) return res.status(404).json({ error: "No active clock-in found" });

  const clockOut = new Date();
  const [updated] = await db.update(attendanceTable)
    .set({ clockOut })
    .where(eq(attendanceTable.id, openRecord.id))
    .returning();

  const hours = Math.round((clockOut.getTime() - updated.clockIn.getTime()) / 36000) / 100;

  return res.json({
    id: updated.id,
    staffId: updated.staffId,
    staffName: updated.staffName,
    clockIn: updated.clockIn.toISOString(),
    clockOut: updated.clockOut!.toISOString(),
    hoursWorked: hours,
    date: updated.date,
  });
});

export default router;
