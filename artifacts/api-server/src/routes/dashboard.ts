import { Router } from "express";
import { db, salesTable, productsTable, staffTable, purchasesTable, expensesTable, saleItemsTable } from "@workspace/db";
import { sql, gte, lte, and, eq } from "drizzle-orm";
import { GetProfitLossQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/summary", async (req, res) => {
  const storeId = req.user!.storeId;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [todaySales] = await db
    .select({
      revenue: sql<number>`coalesce(sum(cast(total_amount as numeric)), 0)`,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(salesTable)
    .where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, todayStart), lte(salesTable.createdAt, todayEnd)));

  const [monthSales] = await db
    .select({ revenue: sql<number>`coalesce(sum(cast(total_amount as numeric)), 0)` })
    .from(salesTable)
    .where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, monthStart)));

  const [productCounts] = await db
    .select({
      total: sql<number>`cast(count(*) as int)`,
      lowStock: sql<number>`cast(sum(case when stock <= reorder_level then 1 else 0 end) as int)`,
    })
    .from(productsTable)
    .where(eq(productsTable.storeId, storeId));

  const [staffCount] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(staffTable)
    .where(and(eq(staffTable.storeId, storeId), eq(staffTable.isActive, true)));

  const [pendingPurchases] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(purchasesTable)
    .where(and(eq(purchasesTable.storeId, storeId), eq(purchasesTable.status, "pending")));

  const [totalExpenses] = await db
    .select({ total: sql<number>`coalesce(sum(cast(amount as numeric)), 0)` })
    .from(expensesTable)
    .where(and(eq(expensesTable.storeId, storeId), gte(expensesTable.date, monthStart)));

  return res.json({
    todayRevenue: Number(todaySales?.revenue ?? 0),
    todayTransactions: Number(todaySales?.count ?? 0),
    totalProducts: Number(productCounts?.total ?? 0),
    lowStockCount: Number(productCounts?.lowStock ?? 0),
    monthlyRevenue: Number(monthSales?.revenue ?? 0),
    totalStaff: Number(staffCount?.count ?? 0),
    pendingPurchases: Number(pendingPurchases?.count ?? 0),
    totalExpenses: Number(totalExpenses?.total ?? 0),
  });
});

router.get("/sales-chart", async (req, res) => {
  const storeId = req.user!.storeId;
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      date: sql<string>`date_trunc('day', created_at)::date::text`,
      revenue: sql<number>`coalesce(sum(cast(total_amount as numeric)), 0)`,
      transactions: sql<number>`cast(count(*) as int)`,
    })
    .from(salesTable)
    .where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, thirtyDaysAgo)))
    .groupBy(sql`date_trunc('day', created_at)`)
    .orderBy(sql`date_trunc('day', created_at)`);

  return res.json(rows.map(r => ({
    date: r.date,
    revenue: Number(r.revenue),
    transactions: Number(r.transactions),
  })));
});

router.get("/top-products", async (req, res) => {
  const storeId = req.user!.storeId;
  const rows = await db
    .select({
      productId: saleItemsTable.productId,
      productName: productsTable.name,
      totalSold: sql<number>`cast(sum(${saleItemsTable.quantity}) as int)`,
      totalRevenue: sql<number>`sum(cast(${saleItemsTable.total} as numeric))`,
    })
    .from(saleItemsTable)
    .leftJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
    .leftJoin(productsTable, eq(saleItemsTable.productId, productsTable.id))
    .where(eq(salesTable.storeId, storeId))
    .groupBy(saleItemsTable.productId, productsTable.name)
    .orderBy(sql`sum(cast(${saleItemsTable.total} as numeric)) desc`)
    .limit(10);

  return res.json(rows.map(r => ({
    productId: r.productId,
    productName: r.productName ?? "",
    totalSold: Number(r.totalSold),
    totalRevenue: Number(r.totalRevenue),
  })));
});

router.get("/profit-loss", async (req, res) => {
  const storeId = req.user!.storeId;
  const q = GetProfitLossQueryParams.safeParse(req.query);
  const period = q.success ? (q.data.period ?? "month") : "month";

  const now = new Date();
  let startDate: Date;
  let periodLabel: string;

  switch (period) {
    case "week":
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
      periodLabel = "Last 7 Days";
      break;
    case "quarter":
      startDate = new Date(now);
      startDate.setMonth(now.getMonth() - 3);
      periodLabel = "Last Quarter";
      break;
    case "year":
      startDate = new Date(now);
      startDate.setFullYear(now.getFullYear() - 1);
      periodLabel = "Last Year";
      break;
    default:
      startDate = new Date(now);
      startDate.setDate(1);
      startDate.setHours(0, 0, 0, 0);
      periodLabel = "This Month";
  }

  const [salesData] = await db
    .select({ revenue: sql<number>`coalesce(sum(cast(total_amount as numeric)), 0)` })
    .from(salesTable)
    .where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, startDate)));

  const [expenseData] = await db
    .select({ total: sql<number>`coalesce(sum(cast(amount as numeric)), 0)` })
    .from(expensesTable)
    .where(and(eq(expensesTable.storeId, storeId), gte(expensesTable.date, startDate)));

  // Cost of goods = sum of (quantity * costPrice) for items sold in period
  const [cogData] = await db
    .select({ cog: sql<number>`coalesce(sum(cast(${saleItemsTable.quantity} as numeric) * cast(${productsTable.costPrice} as numeric)), 0)` })
    .from(saleItemsTable)
    .leftJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
    .leftJoin(productsTable, eq(saleItemsTable.productId, productsTable.id))
    .where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, startDate)));

  const revenue = Number(salesData?.revenue ?? 0);
  const cog = Number(cogData?.cog ?? 0);
  const expenses = Number(expenseData?.total ?? 0);
  const grossProfit = revenue - cog;
  const netProfit = grossProfit - expenses;

  return res.json({
    revenue,
    costOfGoods: cog,
    grossProfit,
    grossMargin: revenue > 0 ? Math.round((grossProfit / revenue) * 100 * 10) / 10 : 0,
    expenses,
    netProfit,
    netMargin: revenue > 0 ? Math.round((netProfit / revenue) * 100 * 10) / 10 : 0,
    period: periodLabel,
  });
});

router.get("/expense-breakdown", async (req, res) => {
  const storeId = req.user!.storeId;
  const rows = await db
    .select({
      category: expensesTable.category,
      total: sql<number>`sum(cast(amount as numeric))`,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(expensesTable)
    .where(eq(expensesTable.storeId, storeId))
    .groupBy(expensesTable.category)
    .orderBy(sql`sum(cast(amount as numeric)) desc`);

  return res.json(rows.map(r => ({
    category: r.category,
    total: Number(r.total),
    count: Number(r.count),
  })));
});

// GET /api/dashboard/daily-close — today's shift close summary
router.get("/daily-close", async (req, res) => {
  const storeId = req.user!.storeId;
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

  const filter = and(
    eq(salesTable.storeId, storeId),
    gte(salesTable.createdAt, todayStart),
    lte(salesTable.createdAt, todayEnd),
  );

  const [totals] = await db
    .select({
      revenue: sql<number>`coalesce(sum(cast(total_amount as numeric)),0)`,
      transactions: sql<number>`cast(count(*) as int)`,
      discount: sql<number>`coalesce(sum(cast(discount as numeric)),0)`,
      tax: sql<number>`coalesce(sum(cast(tax as numeric)),0)`,
    })
    .from(salesTable)
    .where(filter);

  const byPayment = await db
    .select({
      method: salesTable.paymentMethod,
      total: sql<number>`coalesce(sum(cast(total_amount as numeric)),0)`,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(salesTable)
    .where(filter)
    .groupBy(salesTable.paymentMethod);

  const topItems = await db
    .select({
      productName: productsTable.name,
      qty: sql<number>`cast(sum(${saleItemsTable.quantity}) as int)`,
      revenue: sql<number>`sum(cast(${saleItemsTable.total} as numeric))`,
    })
    .from(saleItemsTable)
    .leftJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
    .leftJoin(productsTable, eq(saleItemsTable.productId, productsTable.id))
    .where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, todayStart), lte(salesTable.createdAt, todayEnd)))
    .groupBy(productsTable.name)
    .orderBy(sql`sum(cast(${saleItemsTable.total} as numeric)) desc`)
    .limit(5);

  const [expenses] = await db
    .select({ total: sql<number>`coalesce(sum(cast(amount as numeric)),0)` })
    .from(expensesTable)
    .where(and(
      eq(expensesTable.storeId, storeId),
      gte(expensesTable.date, todayStart),
      lte(expensesTable.date, todayEnd),
    ));

  return res.json({
    date: todayStart.toISOString(),
    revenue: Number(totals?.revenue ?? 0),
    transactions: Number(totals?.transactions ?? 0),
    totalDiscount: Number(totals?.discount ?? 0),
    totalTax: Number(totals?.tax ?? 0),
    totalExpenses: Number(expenses?.total ?? 0),
    netProfit: Number(totals?.revenue ?? 0) - Number(expenses?.total ?? 0),
    byPaymentMethod: byPayment.map(r => ({
      method: r.method,
      total: Number(r.total),
      count: Number(r.count),
    })),
    topProducts: topItems.map(r => ({
      productName: r.productName ?? "",
      qty: Number(r.qty),
      revenue: Number(r.revenue),
    })),
  });
});

export default router;
