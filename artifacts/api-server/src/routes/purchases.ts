import { Router } from "express";
import { db, purchasesTable, purchaseItemsTable, suppliersTable, productsTable } from "@workspace/db";
import { eq, and, SQL } from "drizzle-orm";
import { CreatePurchaseBody, GetPurchaseParams, UpdatePurchaseParams, UpdatePurchaseBody, ListPurchasesQueryParams } from "@workspace/api-zod";

const router = Router();

function generateOrderNumber(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.floor(Math.random() * 9999).toString().padStart(4, "0");
  return `PO-${ts}-${rnd}`;
}

async function formatPurchaseDetail(p: typeof purchasesTable.$inferSelect) {
  const [supplier] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, p.supplierId));
  const items = await db.select().from(purchaseItemsTable).where(eq(purchaseItemsTable.purchaseId, p.id));
  const productIds = [...new Set(items.map(i => i.productId))];
  const productMap = new Map<number, string>();
  for (const pid of productIds) {
    const [prod] = await db.select().from(productsTable).where(eq(productsTable.id, pid));
    if (prod) productMap.set(pid, prod.name);
  }
  return {
    id: p.id,
    orderNumber: p.orderNumber,
    supplierId: p.supplierId,
    supplierName: supplier?.name ?? "",
    totalAmount: Number(p.totalAmount),
    status: p.status,
    notes: p.notes ?? null,
    expectedDate: p.expectedDate ? p.expectedDate.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    items: items.map(i => ({
      productId: i.productId,
      productName: productMap.get(i.productId) ?? "",
      quantity: i.quantity,
      unitCost: Number(i.unitCost),
      total: Number(i.total),
    })),
  };
}

router.get("/", async (req, res) => {
  const q = ListPurchasesQueryParams.safeParse(req.query);
  const filters: SQL[] = [];
  if (q.success) {
    if (q.data.supplierId) filters.push(eq(purchasesTable.supplierId, q.data.supplierId));
    if (q.data.status) filters.push(eq(purchasesTable.status, q.data.status));
  }
  const rows = filters.length
    ? await db.select().from(purchasesTable).where(and(...filters)).orderBy(purchasesTable.createdAt)
    : await db.select().from(purchasesTable).orderBy(purchasesTable.createdAt);

  const supplierIds = [...new Set(rows.map(r => r.supplierId))];
  const supplierMap = new Map<number, string>();
  for (const sid of supplierIds) {
    const [s] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, sid));
    if (s) supplierMap.set(sid, s.name);
  }

  return res.json(rows.map(r => ({
    id: r.id,
    orderNumber: r.orderNumber,
    supplierId: r.supplierId,
    supplierName: supplierMap.get(r.supplierId) ?? "",
    totalAmount: Number(r.totalAmount),
    status: r.status,
    notes: r.notes ?? null,
    expectedDate: r.expectedDate ? r.expectedDate.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/", async (req, res) => {
  const parsed = CreatePurchaseBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });

  const { supplierId, items, notes, expectedDate } = parsed.data;
  let totalAmount = 0;
  for (const item of items) {
    totalAmount += item.quantity * item.unitCost;
  }
  const orderNumber = generateOrderNumber();

  const [purchase] = await db.insert(purchasesTable).values({
    orderNumber,
    supplierId,
    totalAmount: String(totalAmount),
    status: "pending",
    notes: notes ?? null,
    expectedDate: expectedDate ? new Date(expectedDate) : null,
  }).returning();

  for (const item of items) {
    await db.insert(purchaseItemsTable).values({
      purchaseId: purchase.id,
      productId: item.productId,
      quantity: item.quantity,
      unitCost: String(item.unitCost),
      total: String(item.quantity * item.unitCost),
    });
  }

  return res.status(201).json(await formatPurchaseDetail(purchase));
});

router.get("/:id", async (req, res) => {
  const p = GetPurchaseParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [purchase] = await db.select().from(purchasesTable).where(eq(purchasesTable.id, p.data.id));
  if (!purchase) return res.status(404).json({ error: "Not found" });
  return res.json(await formatPurchaseDetail(purchase));
});

router.patch("/:id", async (req, res) => {
  const p = UpdatePurchaseParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdatePurchaseBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });

  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.expectedDate) updateData.expectedDate = new Date(parsed.data.expectedDate);

  const [purchase] = await db.update(purchasesTable).set(updateData).where(eq(purchasesTable.id, p.data.id)).returning();
  if (!purchase) return res.status(404).json({ error: "Not found" });

  // If status changed to "received", add stock
  if (parsed.data.status === "received") {
    const items = await db.select().from(purchaseItemsTable).where(eq(purchaseItemsTable.purchaseId, purchase.id));
    for (const item of items) {
      const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
      if (product) {
        await db.update(productsTable)
          .set({ stock: product.stock + item.quantity })
          .where(eq(productsTable.id, item.productId));
      }
    }
  }

  const [supplier] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, purchase.supplierId));
  return res.json({
    id: purchase.id,
    orderNumber: purchase.orderNumber,
    supplierId: purchase.supplierId,
    supplierName: supplier?.name ?? "",
    totalAmount: Number(purchase.totalAmount),
    status: purchase.status,
    notes: purchase.notes ?? null,
    expectedDate: purchase.expectedDate ? purchase.expectedDate.toISOString() : null,
    createdAt: purchase.createdAt.toISOString(),
  });
});

export default router;
