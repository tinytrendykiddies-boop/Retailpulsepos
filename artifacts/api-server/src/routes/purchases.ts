import { Router } from "express";
import { db, purchasesTable, purchaseItemsTable, suppliersTable, productsTable } from "@workspace/db";
import { eq, and, SQL } from "drizzle-orm";
import { GetPurchaseParams, UpdatePurchaseParams, UpdatePurchaseBody, ListPurchasesQueryParams } from "@workspace/api-zod";

const router = Router();

function generateOrderNumber(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.floor(Math.random() * 9999).toString().padStart(4, "0");
  return `PO-${ts}-${rnd}`;
}

interface PurchaseItemInput {
  productId?: number;
  customProductName?: string;
  quantity: number;
  unitCost: number;
}

interface CreatePurchaseInput {
  supplierId: number;
  items: PurchaseItemInput[];
  notes?: string;
  expectedDate?: string;
}

function validateCreatePurchase(body: any): { data: CreatePurchaseInput } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Invalid body" };
  if (!body.supplierId || typeof body.supplierId !== "number") return { error: "supplierId is required" };
  if (!Array.isArray(body.items) || body.items.length === 0) return { error: "items must be a non-empty array" };
  for (const item of body.items) {
    if (typeof item.quantity !== "number" || item.quantity < 1) return { error: "Each item requires quantity >= 1" };
    if (typeof item.unitCost !== "number" || item.unitCost < 0) return { error: "Each item requires unitCost >= 0" };
  }
  return {
    data: {
      supplierId: Number(body.supplierId),
      items: body.items.map((i: any) => ({
        productId: Number(i.productId ?? 0),
        customProductName: i.customProductName || undefined,
        quantity: Number(i.quantity),
        unitCost: Number(i.unitCost),
      })),
      notes: body.notes || undefined,
      expectedDate: body.expectedDate || undefined,
    }
  };
}

async function resolveProductName(productId: number, customProductName?: string | null): Promise<string> {
  if (customProductName) return customProductName;
  if (productId > 0) {
    const [prod] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
    return prod?.name ?? "Unknown Product";
  }
  return "Custom Item";
}

async function formatPurchaseDetail(p: typeof purchasesTable.$inferSelect) {
  const [supplier] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, p.supplierId));
  const items = await db.select().from(purchaseItemsTable).where(eq(purchaseItemsTable.purchaseId, p.id));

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
    items: await Promise.all(items.map(async i => ({
      productId: i.productId,
      productName: await resolveProductName(i.productId, i.customProductName),
      quantity: i.quantity,
      unitCost: Number(i.unitCost),
      total: Number(i.total),
    }))),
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
  const validated = validateCreatePurchase(req.body);
  if ("error" in validated) return res.status(400).json({ error: validated.error });

  const { supplierId, items, notes, expectedDate } = validated.data;
  let totalAmount = 0;
  for (const item of items) totalAmount += item.quantity * item.unitCost;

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
      productId: item.productId ?? 0,
      customProductName: item.customProductName ?? null,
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

  // When status → received, add stock for tracked products only
  if (parsed.data.status === "received") {
    const items = await db.select().from(purchaseItemsTable).where(eq(purchaseItemsTable.purchaseId, purchase.id));
    for (const item of items) {
      if (item.productId > 0) {
        const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
        if (product) {
          await db.update(productsTable).set({ stock: product.stock + item.quantity }).where(eq(productsTable.id, item.productId));
        }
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
