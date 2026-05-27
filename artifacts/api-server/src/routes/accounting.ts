import { Router } from "express";
import { db, paymentsTable, expensesTable, salesTable, saleItemsTable, productsTable, purchasesTable, purchaseItemsTable } from "@workspace/db";
import { eq, gte, lte, and, SQL, sql } from "drizzle-orm";

const router = Router();

function fmt(v: string | number | null) {
  return Number(v ?? 0);
}

// ── Payments CRUD ──────────────────────────────────────────────

router.get("/payments", async (req, res) => {
  const storeId = req.user!.storeId;
  const { type, startDate, endDate } = req.query;
  const filters: SQL[] = [eq(paymentsTable.storeId, storeId)];
  if (type && (type === "received" || type === "made")) {
    filters.push(eq(paymentsTable.type, type as string));
  }
  if (startDate) filters.push(gte(paymentsTable.date, new Date(startDate as string)));
  if (endDate) filters.push(lte(paymentsTable.date, new Date(endDate as string)));

  const rows = await db.select().from(paymentsTable).where(and(...filters)).orderBy(paymentsTable.date);

  return res.json(rows.map(r => ({
    id: r.id,
    type: r.type,
    amount: fmt(r.amount),
    method: r.method,
    reference: r.reference ?? null,
    description: r.description,
    paidBy: r.paidBy ?? null,
    date: r.date.toISOString().split("T")[0],
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/payments", async (req, res) => {
  const storeId = req.user!.storeId;
  const { type, amount, method, reference, description, paidBy, date } = req.body;
  if (!description || !amount || !date) {
    return res.status(400).json({ error: "description, amount and date are required" });
  }
  const [row] = await db.insert(paymentsTable).values({
    storeId,
    type: type || "received",
    amount: String(Number(amount)),
    method: method || "cash",
    reference: reference || null,
    description,
    paidBy: paidBy || null,
    date: new Date(date),
  }).returning();
  return res.status(201).json({
    id: row.id,
    type: row.type,
    amount: fmt(row.amount),
    method: row.method,
    reference: row.reference ?? null,
    description: row.description,
    paidBy: row.paidBy ?? null,
    date: row.date.toISOString().split("T")[0],
    createdAt: row.createdAt.toISOString(),
  });
});

router.delete("/payments/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  await db.delete(paymentsTable).where(and(eq(paymentsTable.id, id), eq(paymentsTable.storeId, storeId)));
  return res.json({ success: true });
});

// ── Expense Reports (Pro+) ─────────────────────────────────────

router.get("/expense-reports", async (req, res) => {
  const storeId = req.user!.storeId;
  const expenses = await db.select().from(expensesTable)
    .where(eq(expensesTable.storeId, storeId))
    .orderBy(expensesTable.date);

  // Category breakdown
  const byCategory: Record<string, number> = {};
  for (const e of expenses) {
    byCategory[e.category] = (byCategory[e.category] ?? 0) + fmt(e.amount);
  }

  // Monthly trend — last 12 months
  const monthlyMap: Record<string, number> = {};
  for (const e of expenses) {
    const key = e.date.toISOString().slice(0, 7);
    monthlyMap[key] = (monthlyMap[key] ?? 0) + fmt(e.amount);
  }
  const monthlyTrend = Object.entries(monthlyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([month, total]) => ({ month, total }));

  const totalExpenses = expenses.reduce((s, e) => s + fmt(e.amount), 0);
  const thisMonth = new Date();
  const thisMonthExpenses = expenses
    .filter(e => e.date.getFullYear() === thisMonth.getFullYear() && e.date.getMonth() === thisMonth.getMonth())
    .reduce((s, e) => s + fmt(e.amount), 0);

  return res.json({
    totalExpenses,
    thisMonthExpenses,
    categoryBreakdown: Object.entries(byCategory)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total),
    monthlyTrend,
    topCategory: Object.entries(byCategory).sort(([, a], [, b]) => b - a)[0]?.[0] ?? null,
  });
});

// ── Payment Reports (Pro+) ─────────────────────────────────────

router.get("/payment-reports", async (req, res) => {
  const storeId = req.user!.storeId;
  const payments = await db.select().from(paymentsTable)
    .where(eq(paymentsTable.storeId, storeId))
    .orderBy(paymentsTable.date);

  const totalReceived = payments.filter(p => p.type === "received").reduce((s, p) => s + fmt(p.amount), 0);
  const totalMade = payments.filter(p => p.type === "made").reduce((s, p) => s + fmt(p.amount), 0);

  const byMethod: Record<string, { received: number; made: number }> = {};
  for (const p of payments) {
    if (!byMethod[p.method]) byMethod[p.method] = { received: 0, made: 0 };
    if (p.type === "received") byMethod[p.method].received += fmt(p.amount);
    else byMethod[p.method].made += fmt(p.amount);
  }

  const monthlyMap: Record<string, { received: number; made: number }> = {};
  for (const p of payments) {
    const key = p.date.toISOString().slice(0, 7);
    if (!monthlyMap[key]) monthlyMap[key] = { received: 0, made: 0 };
    if (p.type === "received") monthlyMap[key].received += fmt(p.amount);
    else monthlyMap[key].made += fmt(p.amount);
  }
  const monthlyTrend = Object.entries(monthlyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([month, v]) => ({ month, ...v, net: v.received - v.made }));

  return res.json({
    totalReceived,
    totalMade,
    netPosition: totalReceived - totalMade,
    byMethod: Object.entries(byMethod).map(([method, v]) => ({ method, ...v })),
    monthlyTrend,
    count: payments.length,
  });
});

// ── Cash Flow (Pro+) ───────────────────────────────────────────

router.get("/cash-flow", async (req, res) => {
  const storeId = req.user!.storeId;
  const { period = "month" } = req.query;

  const now = new Date();
  let startDate: Date;
  if (period === "week") {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (period === "quarter") {
    startDate = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  } else if (period === "year") {
    startDate = new Date(now.getFullYear(), 0, 1);
  } else {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const [sales, expenses, paymentsIn, purchasesReceived] = await Promise.all([
    db.select().from(salesTable).where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, startDate))),
    db.select().from(expensesTable).where(and(eq(expensesTable.storeId, storeId), gte(expensesTable.date, startDate))),
    db.select().from(paymentsTable).where(and(eq(paymentsTable.storeId, storeId), eq(paymentsTable.type, "received"), gte(paymentsTable.date, startDate))),
    db.select().from(purchasesTable).where(and(eq(purchasesTable.storeId, storeId), eq(purchasesTable.status, "received"), gte(purchasesTable.createdAt, startDate))),
  ]);

  const salesRevenue = sales.reduce((s, r) => s + fmt(r.totalAmount), 0);
  const totalExpenses = expenses.reduce((s, e) => s + fmt(e.amount), 0);
  const extraPaymentsIn = paymentsIn.reduce((s, p) => s + fmt(p.amount), 0);
  const purchaseCost = purchasesReceived.reduce((s, p) => s + fmt(p.totalAmount), 0);

  // Monthly breakdown for chart (last 6 months)
  const monthlyBreakdown: Record<string, { inflow: number; outflow: number }> = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.toISOString().slice(0, 7);
    monthlyBreakdown[key] = { inflow: 0, outflow: 0 };
  }
  for (const s of sales) {
    const key = s.createdAt.toISOString().slice(0, 7);
    if (monthlyBreakdown[key]) monthlyBreakdown[key].inflow += fmt(s.totalAmount);
  }
  for (const e of expenses) {
    const key = e.date.toISOString().slice(0, 7);
    if (monthlyBreakdown[key]) monthlyBreakdown[key].outflow += fmt(e.amount);
  }
  for (const p of paymentsIn) {
    const key = p.date.toISOString().slice(0, 7);
    if (monthlyBreakdown[key]) monthlyBreakdown[key].inflow += fmt(p.amount);
  }
  for (const p of purchasesReceived) {
    const key = p.createdAt.toISOString().slice(0, 7);
    if (monthlyBreakdown[key]) monthlyBreakdown[key].outflow += fmt(p.totalAmount);
  }

  const monthlyChart = Object.entries(monthlyBreakdown).map(([month, v]) => ({
    month,
    inflow: v.inflow,
    outflow: v.outflow,
    net: v.inflow - v.outflow,
  }));

  const totalInflow = salesRevenue + extraPaymentsIn;
  const totalOutflow = totalExpenses + purchaseCost;

  return res.json({
    period,
    totalInflow,
    totalOutflow,
    netCashFlow: totalInflow - totalOutflow,
    breakdown: [
      { label: "Sales Revenue", amount: salesRevenue, type: "inflow" },
      { label: "Payments Received", amount: extraPaymentsIn, type: "inflow" },
      { label: "Operating Expenses", amount: totalExpenses, type: "outflow" },
      { label: "Purchases (received)", amount: purchaseCost, type: "outflow" },
    ],
    monthlyChart,
  });
});

// ── Balance Sheet (Enterprise) ─────────────────────────────────

router.get("/balance-sheet", async (req, res) => {
  const storeId = req.user!.storeId;
  const [products, expenses, sales, pendingPurchases, paymentsData] = await Promise.all([
    db.select().from(productsTable).where(eq(productsTable.storeId, storeId)),
    db.select().from(expensesTable).where(eq(expensesTable.storeId, storeId)),
    db.select().from(salesTable).where(eq(salesTable.storeId, storeId)),
    db.select().from(purchasesTable).where(and(eq(purchasesTable.storeId, storeId), eq(purchasesTable.status, "pending"))),
    db.select().from(paymentsTable).where(eq(paymentsTable.storeId, storeId)),
  ]);

  const inventoryValue = products.reduce((s, p) => s + (fmt(p.costPrice) * p.stock), 0);
  const totalSalesRevenue = sales.reduce((s, r) => s + fmt(r.totalAmount), 0);
  const totalExpenses = expenses.reduce((s, e) => s + fmt(e.amount), 0);
  const pendingPurchaseValue = pendingPurchases.reduce((s, p) => s + fmt(p.totalAmount), 0);
  const totalPaymentsReceived = paymentsData.filter(p => p.type === "received").reduce((s, p) => s + fmt(p.amount), 0);
  const totalPaymentsMade = paymentsData.filter(p => p.type === "made").reduce((s, p) => s + fmt(p.amount), 0);

  // Simplified retail balance sheet
  const assets = [
    { label: "Inventory (at cost)", amount: inventoryValue },
    { label: "Payments Received", amount: totalPaymentsReceived },
    { label: "Sales Revenue Earned", amount: totalSalesRevenue },
  ];
  const totalAssets = assets.reduce((s, a) => s + a.amount, 0);

  const liabilities = [
    { label: "Pending Purchase Orders", amount: pendingPurchaseValue },
    { label: "Operating Expenses", amount: totalExpenses },
    { label: "Payments Made", amount: totalPaymentsMade },
  ];
  const totalLiabilities = liabilities.reduce((s, l) => s + l.amount, 0);

  const equity = totalAssets - totalLiabilities;

  return res.json({
    asAt: new Date().toISOString(),
    assets,
    totalAssets,
    liabilities,
    totalLiabilities,
    equity,
    productCount: products.length,
    inventoryValue,
  });
});

// ── Profit & Loss (Pro+ — reuses dashboard data) ───────────────

router.get("/profit-loss", async (req, res) => {
  const storeId = req.user!.storeId;
  const { period = "month" } = req.query;
  const now = new Date();
  let startDate: Date;
  if (period === "week") startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  else if (period === "quarter") startDate = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  else if (period === "year") startDate = new Date(now.getFullYear(), 0, 1);
  else startDate = new Date(now.getFullYear(), now.getMonth(), 1);

  const [salesRows, expenseRows] = await Promise.all([
    db.select().from(salesTable).where(and(eq(salesTable.storeId, storeId), gte(salesTable.createdAt, startDate))),
    db.select().from(expensesTable).where(and(eq(expensesTable.storeId, storeId), gte(expensesTable.date, startDate))),
  ]);

  const revenue = salesRows.reduce((s, r) => s + fmt(r.totalAmount), 0);
  let cogs = 0;
  for (const sale of salesRows) {
    const items = await db.select().from(saleItemsTable).where(eq(saleItemsTable.saleId, sale.id));
    for (const item of items) {
      const [prod] = await db.select().from(productsTable).where(and(eq(productsTable.id, item.productId), eq(productsTable.storeId, storeId)));
      if (prod) cogs += fmt(prod.costPrice) * item.quantity;
    }
  }
  const grossProfit = revenue - cogs;
  const expenses = expenseRows.reduce((s, e) => s + fmt(e.amount), 0);
  const netProfit = grossProfit - expenses;

  return res.json({
    period,
    revenue,
    costOfGoods: cogs,
    grossProfit,
    grossMargin: revenue > 0 ? Number((grossProfit / revenue * 100).toFixed(1)) : 0,
    expenses,
    netProfit,
    netMargin: revenue > 0 ? Number((netProfit / revenue * 100).toFixed(1)) : 0,
    transactionCount: salesRows.length,
  });
});

export default router;
