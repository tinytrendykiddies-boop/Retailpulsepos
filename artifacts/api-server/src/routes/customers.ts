import { Router } from "express";
import { db, customersTable, salesTable } from "@workspace/db";
import { eq, ilike, sql, and, isNotNull } from "drizzle-orm";

const router = Router();

function fmt(r: typeof customersTable.$inferSelect, totalSpend?: number) {
  return {
    id: r.id,
    name: r.name,
    email: r.email ?? null,
    phone: r.phone ?? null,
    address: r.address ?? null,
    notes: r.notes ?? null,
    loyaltyPoints: r.loyaltyPoints,
    discountRate: Number(r.discountRate),
    totalSpend: totalSpend ?? 0,
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const { search } = req.query;
  let rows = await db.select().from(customersTable)
    .where(eq(customersTable.storeId, storeId))
    .orderBy(customersTable.name);
  if (search) {
    const q = (search as string).toLowerCase();
    rows = rows.filter(r => r.name.toLowerCase().includes(q) || (r.phone ?? "").includes(q) || (r.email ?? "").toLowerCase().includes(q));
  }
  return res.json(rows.map(r => fmt(r)));
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const { name, email, phone, address, notes, discountRate } = req.body;
  if (!name) return res.status(400).json({ error: "Name is required" });
  const [row] = await db.insert(customersTable).values({
    storeId,
    name,
    email: email || null,
    phone: phone || null,
    address: address || null,
    notes: notes || null,
    discountRate: String(Number(discountRate ?? 0)),
  }).returning();
  return res.status(201).json(fmt(row));
});

router.patch("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  const { name, email, phone, address, notes, discountRate, loyaltyPoints } = req.body;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (email !== undefined) updates.email = email || null;
  if (phone !== undefined) updates.phone = phone || null;
  if (address !== undefined) updates.address = address || null;
  if (notes !== undefined) updates.notes = notes || null;
  if (discountRate !== undefined) updates.discountRate = String(Number(discountRate));
  if (loyaltyPoints !== undefined) updates.loyaltyPoints = Number(loyaltyPoints);
  const [row] = await db.update(customersTable).set(updates)
    .where(and(eq(customersTable.id, id), eq(customersTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(row));
});

router.delete("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  await db.delete(customersTable).where(and(eq(customersTable.id, id), eq(customersTable.storeId, storeId)));
  return res.json({ success: true });
});

// GET /api/customers/unpaid — customers with outstanding credit balances
router.get("/unpaid", async (req, res) => {
  const storeId = req.user!.storeId;
  const creditSales = await db.select().from(salesTable)
    .where(and(
      eq(salesTable.storeId, storeId),
      isNotNull(salesTable.customerId),
      isNotNull(salesTable.amountPaid),
      sql`CAST(${salesTable.amountPaid} AS NUMERIC) < CAST(${salesTable.totalAmount} AS NUMERIC)`
    ))
    .orderBy(salesTable.createdAt);

  if (!creditSales.length) return res.json([]);

  const customerIds = [...new Set(creditSales.map(s => s.customerId!))];
  const allCustomers = await Promise.all(
    customerIds.map(id => db.select().from(customersTable).where(eq(customersTable.id, id)))
  );
  const customerMap = new Map(allCustomers.flat().map(c => [c.id, c]));

  const result = customerIds.map(customerId => {
    const customer = customerMap.get(customerId);
    const sales = creditSales.filter(s => s.customerId === customerId);
    const totalBalance = sales.reduce((sum, s) => sum + (Number(s.totalAmount) - Number(s.amountPaid)), 0);
    return {
      customerId,
      customerName: customer?.name ?? "Unknown",
      customerPhone: customer?.phone ?? null,
      totalBalance,
      sales: sales.map(s => ({
        id: s.id,
        receiptNumber: s.receiptNumber,
        totalAmount: Number(s.totalAmount),
        amountPaid: Number(s.amountPaid),
        balance: Number(s.totalAmount) - Number(s.amountPaid),
        date: s.createdAt.toISOString(),
        notes: s.notes ?? null,
      })),
    };
  }).filter(c => c.totalBalance > 0)
    .sort((a, b) => b.totalBalance - a.totalBalance);

  return res.json(result);
});

router.get("/reports", async (req, res) => {
  const storeId = req.user!.storeId;
  const customers = await db.select().from(customersTable)
    .where(eq(customersTable.storeId, storeId))
    .orderBy(customersTable.createdAt);
  const totalCustomers = customers.length;
  const withDiscount = customers.filter(c => Number(c.discountRate) > 0).length;
  const totalLoyaltyPoints = customers.reduce((s, c) => s + c.loyaltyPoints, 0);
  // Monthly new customers
  const monthlyMap: Record<string, number> = {};
  for (const c of customers) {
    const key = c.createdAt.toISOString().slice(0, 7);
    monthlyMap[key] = (monthlyMap[key] ?? 0) + 1;
  }
  const monthlyGrowth = Object.entries(monthlyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([month, count]) => ({ month, count }));
  return res.json({ totalCustomers, withDiscount, totalLoyaltyPoints, monthlyGrowth });
});

export default router;
