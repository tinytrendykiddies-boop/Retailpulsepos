import { Router } from "express";
import { db, staffTable, salesTable, saleItemsTable, suppliersTable, purchasesTable, purchaseItemsTable } from "@workspace/db";
import { and, eq, sql, gte } from "drizzle-orm";

const router = Router();

// GET /api/people/staff-performance
router.get("/staff-performance", async (req, res) => {
  const storeId = req.user!.storeId;

  const staff = await db.select().from(staffTable)
    .where(eq(staffTable.storeId, storeId))
    .orderBy(staffTable.name);

  const salesByStaff = await db
    .select({
      staffId: salesTable.staffId,
      totalSales: sql<number>`cast(count(*) as int)`,
      totalRevenue: sql<number>`cast(sum(${salesTable.totalAmount}) as float)`,
    })
    .from(salesTable)
    .where(eq(salesTable.storeId, storeId))
    .groupBy(salesTable.staffId);

  const statsMap = new Map(salesByStaff.map(s => [s.staffId, s]));

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const salesThisMonth = await db
    .select({
      staffId: salesTable.staffId,
      count: sql<number>`cast(count(*) as int)`,
      revenue: sql<number>`cast(sum(${salesTable.totalAmount}) as float)`,
    })
    .from(salesTable)
    .where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, monthStart)))
    .groupBy(salesTable.staffId);
  const monthMap = new Map(salesThisMonth.map(s => [s.staffId, s]));

  return res.json(staff.map(s => ({
    id: s.id,
    name: s.name,
    role: s.role,
    isActive: s.isActive,
    totalSales: statsMap.get(s.id)?.totalSales ?? 0,
    totalRevenue: statsMap.get(s.id)?.totalRevenue ?? 0,
    monthSales: monthMap.get(s.id)?.count ?? 0,
    monthRevenue: monthMap.get(s.id)?.revenue ?? 0,
  })));
});

// GET /api/people/supplier-reports
router.get("/supplier-reports", async (req, res) => {
  const storeId = req.user!.storeId;

  const suppliers = await db.select().from(suppliersTable)
    .where(eq(suppliersTable.storeId, storeId))
    .orderBy(suppliersTable.name);

  const purchaseStats = await db
    .select({
      supplierId: purchasesTable.supplierId,
      totalOrders: sql<number>`cast(count(*) as int)`,
      totalSpend: sql<number>`cast(sum(${purchasesTable.totalAmount}) as float)`,
    })
    .from(purchasesTable)
    .where(eq(purchasesTable.storeId, storeId))
    .groupBy(purchasesTable.supplierId);

  const statsMap = new Map(purchaseStats.map(s => [s.supplierId, s]));

  const pendingStats = await db
    .select({
      supplierId: purchasesTable.supplierId,
      pendingOrders: sql<number>`cast(count(*) as int)`,
      pendingValue: sql<number>`cast(sum(${purchasesTable.totalAmount}) as float)`,
    })
    .from(purchasesTable)
    .where(and(eq(purchasesTable.storeId, storeId), eq(purchasesTable.status, "pending")))
    .groupBy(purchasesTable.supplierId);
  const pendingMap = new Map(pendingStats.map(s => [s.supplierId, s]));

  return res.json(suppliers.map(s => ({
    id: s.id,
    name: s.name,
    email: s.email ?? null,
    phone: s.phone ?? null,
    contactName: s.contactName ?? null,
    totalOrders: statsMap.get(s.id)?.totalOrders ?? 0,
    totalSpend: statsMap.get(s.id)?.totalSpend ?? 0,
    pendingOrders: pendingMap.get(s.id)?.pendingOrders ?? 0,
    pendingValue: pendingMap.get(s.id)?.pendingValue ?? 0,
  })));
});

export default router;
