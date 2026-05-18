import { Router } from "express";
import { db, salesTable, saleItemsTable, staffTable, productsTable } from "@workspace/db";
import { eq, and, gte, lte, SQL } from "drizzle-orm";
import { CreateSaleBody, GetSaleParams, ListSalesQueryParams } from "@workspace/api-zod";

const router = Router();

function generateReceiptNumber(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.floor(Math.random() * 9999).toString().padStart(4, "0");
  return `RCP-${ts}-${rnd}`;
}

async function formatSaleDetail(sale: typeof salesTable.$inferSelect) {
  const items = await db.select().from(saleItemsTable).where(eq(saleItemsTable.saleId, sale.id));
  const productIds = [...new Set(items.map(i => i.productId))];
  const products = productIds.length
    ? await db.select().from(productsTable).where(eq(productsTable.id, productIds[0]))
    : [];
  // batch get all products
  const allProducts = await Promise.all(
    productIds.map(pid => db.select().from(productsTable).where(eq(productsTable.id, pid)))
  );
  const productMap = new Map(allProducts.flat().map(p => [p.id, p.name]));

  let staffName: string | null = null;
  if (sale.staffId) {
    const [staff] = await db.select().from(staffTable).where(eq(staffTable.id, sale.staffId));
    staffName = staff?.name ?? null;
  }

  return {
    id: sale.id,
    receiptNumber: sale.receiptNumber,
    staffId: sale.staffId ?? null,
    staffName,
    totalAmount: Number(sale.totalAmount),
    discount: Number(sale.discount),
    tax: Number(sale.tax),
    paymentMethod: sale.paymentMethod,
    status: sale.status,
    notes: sale.notes ?? null,
    createdAt: sale.createdAt.toISOString(),
    items: items.map(i => ({
      productId: i.productId,
      productName: productMap.get(i.productId) ?? "",
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      total: Number(i.total),
    })),
  };
}

router.get("/", async (req, res) => {
  const q = ListSalesQueryParams.safeParse(req.query);
  const filters: SQL[] = [];
  if (q.success) {
    if (q.data.startDate) filters.push(gte(salesTable.createdAt, new Date(q.data.startDate)));
    if (q.data.endDate) filters.push(lte(salesTable.createdAt, new Date(q.data.endDate)));
    if (q.data.staffId) filters.push(eq(salesTable.staffId, q.data.staffId));
    if (q.data.status) filters.push(eq(salesTable.status, q.data.status));
  }
  const rows = filters.length
    ? await db.select().from(salesTable).where(and(...filters)).orderBy(salesTable.createdAt)
    : await db.select().from(salesTable).orderBy(salesTable.createdAt);

  // Collect staff names
  const staffIds = [...new Set(rows.map(r => r.staffId).filter(Boolean) as number[])];
  const staffMap = new Map<number, string>();
  for (const sid of staffIds) {
    const [s] = await db.select().from(staffTable).where(eq(staffTable.id, sid));
    if (s) staffMap.set(sid, s.name);
  }

  return res.json(rows.map(r => ({
    id: r.id,
    receiptNumber: r.receiptNumber,
    staffId: r.staffId ?? null,
    staffName: r.staffId ? (staffMap.get(r.staffId) ?? null) : null,
    totalAmount: Number(r.totalAmount),
    discount: Number(r.discount),
    tax: Number(r.tax),
    paymentMethod: r.paymentMethod,
    status: r.status,
    notes: r.notes ?? null,
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/", async (req, res) => {
  const parsed = CreateSaleBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });

  const { items, staffId, discount = 0, tax = 0, paymentMethod, notes } = parsed.data;

  // Calculate total
  let subtotal = 0;
  for (const item of items) {
    subtotal += item.quantity * item.unitPrice;
  }
  const totalAmount = subtotal - discount + tax;
  const receiptNumber = generateReceiptNumber();

  const [sale] = await db.insert(salesTable).values({
    receiptNumber,
    staffId: staffId ?? null,
    totalAmount: String(totalAmount),
    discount: String(discount),
    tax: String(tax),
    paymentMethod,
    status: "completed",
    notes: notes ?? null,
  }).returning();

  // Insert items and update stock
  for (const item of items) {
    await db.insert(saleItemsTable).values({
      saleId: sale.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: String(item.unitPrice),
      total: String(item.quantity * item.unitPrice),
    });
    // Deduct from stock
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
    if (product) {
      await db.update(productsTable)
        .set({ stock: Math.max(0, product.stock - item.quantity) })
        .where(eq(productsTable.id, item.productId));
    }
  }

  return res.status(201).json(await formatSaleDetail(sale));
});

router.get("/:id", async (req, res) => {
  const p = GetSaleParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [sale] = await db.select().from(salesTable).where(eq(salesTable.id, p.data.id));
  if (!sale) return res.status(404).json({ error: "Not found" });
  return res.json(await formatSaleDetail(sale));
});

export default router;
