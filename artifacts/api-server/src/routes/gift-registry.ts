import { Router } from "express";
import { db, giftRegistriesTable, giftRegistryItemsTable, productsTable } from "@workspace/db";
import { eq, and, ilike, or } from "drizzle-orm";

const router = Router();

function genCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

async function uniqueCode(storeId: number): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = `GR-${storeId}-${genCode()}`;
    const [existing] = await db.select({ id: giftRegistriesTable.id })
      .from(giftRegistriesTable).where(eq(giftRegistriesTable.registryCode, code));
    if (!existing) return code;
  }
  return `GR-${storeId}-${Date.now()}`;
}

function fmtRegistry(r: typeof giftRegistriesTable.$inferSelect, itemCount = 0, fulfilledCount = 0) {
  return {
    id: r.id,
    storeId: r.storeId,
    registrantName: r.registrantName,
    partnerName: r.partnerName ?? null,
    eventType: r.eventType,
    eventDate: r.eventDate ?? null,
    registryCode: r.registryCode,
    phone: r.phone ?? null,
    email: r.email ?? null,
    notes: r.notes ?? null,
    status: r.status,
    itemCount,
    fulfilledCount,
    createdAt: r.createdAt.toISOString(),
  };
}

// GET /api/gift-registry
router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const { search, status, eventType } = req.query;
  let rows = await db.select().from(giftRegistriesTable)
    .where(eq(giftRegistriesTable.storeId, storeId))
    .orderBy(giftRegistriesTable.createdAt);

  if (search) {
    const q = (search as string).toLowerCase();
    rows = rows.filter(r =>
      r.registrantName.toLowerCase().includes(q) ||
      (r.partnerName ?? "").toLowerCase().includes(q) ||
      r.registryCode.toLowerCase().includes(q) ||
      (r.phone ?? "").includes(q)
    );
  }
  if (status && status !== "all") rows = rows.filter(r => r.status === status);
  if (eventType && eventType !== "all") rows = rows.filter(r => r.eventType === eventType);

  const allItems = await db.select().from(giftRegistryItemsTable);
  const countMap = new Map<number, { total: number; fulfilled: number }>();
  for (const item of allItems) {
    const cur = countMap.get(item.registryId) ?? { total: 0, fulfilled: 0 };
    cur.total++;
    if (item.quantityFulfilled >= item.quantityRequested) cur.fulfilled++;
    countMap.set(item.registryId, cur);
  }

  return res.json(rows.map(r => {
    const c = countMap.get(r.id) ?? { total: 0, fulfilled: 0 };
    return fmtRegistry(r, c.total, c.fulfilled);
  }));
});

// GET /api/gift-registry/lookup/:code
router.get("/lookup/:code", async (req, res) => {
  const storeId = req.user!.storeId;
  const [row] = await db.select().from(giftRegistriesTable)
    .where(and(
      eq(giftRegistriesTable.registryCode, req.params.code.toUpperCase()),
      eq(giftRegistriesTable.storeId, storeId)
    ));
  if (!row) return res.status(404).json({ error: "Registry not found" });

  const items = await db.select({
    item: giftRegistryItemsTable,
    product: productsTable,
  }).from(giftRegistryItemsTable)
    .leftJoin(productsTable, eq(giftRegistryItemsTable.productId, productsTable.id))
    .where(eq(giftRegistryItemsTable.registryId, row.id));

  const fmtItems = items.map(({ item, product }) => ({
    id: item.id,
    registryId: item.registryId,
    productId: item.productId,
    productName: product?.name ?? "Unknown product",
    productSku: product?.sku ?? null,
    price: Number(product?.price ?? 0),
    quantityRequested: item.quantityRequested,
    quantityFulfilled: item.quantityFulfilled,
    notes: item.notes ?? null,
  }));

  return res.json({ ...fmtRegistry(row, fmtItems.length, fmtItems.filter(i => i.quantityFulfilled >= i.quantityRequested).length), items: fmtItems });
});

// POST /api/gift-registry
router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const { registrantName, partnerName, eventType, eventDate, phone, email, notes } = req.body;
  if (!registrantName) return res.status(400).json({ error: "Registrant name is required" });
  if (!eventType) return res.status(400).json({ error: "Event type is required" });

  const registryCode = await uniqueCode(storeId);
  const [row] = await db.insert(giftRegistriesTable).values({
    storeId,
    registrantName,
    partnerName: partnerName || null,
    eventType,
    eventDate: eventDate || null,
    registryCode,
    phone: phone || null,
    email: email || null,
    notes: notes || null,
    status: "active",
  }).returning();
  return res.status(201).json(fmtRegistry(row));
});

// GET /api/gift-registry/:id
router.get("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  const [row] = await db.select().from(giftRegistriesTable)
    .where(and(eq(giftRegistriesTable.id, id), eq(giftRegistriesTable.storeId, storeId)));
  if (!row) return res.status(404).json({ error: "Registry not found" });

  const items = await db.select({
    item: giftRegistryItemsTable,
    product: productsTable,
  }).from(giftRegistryItemsTable)
    .leftJoin(productsTable, eq(giftRegistryItemsTable.productId, productsTable.id))
    .where(eq(giftRegistryItemsTable.registryId, id));

  const fmtItems = items.map(({ item, product }) => ({
    id: item.id,
    registryId: item.registryId,
    productId: item.productId,
    productName: product?.name ?? "Unknown product",
    productSku: product?.sku ?? null,
    price: Number(product?.price ?? 0),
    quantityRequested: item.quantityRequested,
    quantityFulfilled: item.quantityFulfilled,
    notes: item.notes ?? null,
  }));

  return res.json({ ...fmtRegistry(row, fmtItems.length, fmtItems.filter(i => i.quantityFulfilled >= i.quantityRequested).length), items: fmtItems });
});

// PUT /api/gift-registry/:id
router.put("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  const { registrantName, partnerName, eventType, eventDate, phone, email, notes, status } = req.body;
  const updates: Record<string, unknown> = {};
  if (registrantName !== undefined) updates.registrantName = registrantName;
  if (partnerName !== undefined) updates.partnerName = partnerName || null;
  if (eventType !== undefined) updates.eventType = eventType;
  if (eventDate !== undefined) updates.eventDate = eventDate || null;
  if (phone !== undefined) updates.phone = phone || null;
  if (email !== undefined) updates.email = email || null;
  if (notes !== undefined) updates.notes = notes || null;
  if (status !== undefined) updates.status = status;
  const [row] = await db.update(giftRegistriesTable).set(updates)
    .where(and(eq(giftRegistriesTable.id, id), eq(giftRegistriesTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Registry not found" });
  return res.json(fmtRegistry(row));
});

// DELETE /api/gift-registry/:id
router.delete("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  await db.delete(giftRegistriesTable)
    .where(and(eq(giftRegistriesTable.id, id), eq(giftRegistriesTable.storeId, storeId)));
  return res.json({ success: true });
});

// POST /api/gift-registry/:id/items
router.post("/:id/items", async (req, res) => {
  const storeId = req.user!.storeId;
  const registryId = Number(req.params.id);
  const { productId, quantityRequested, notes } = req.body;
  if (!productId) return res.status(400).json({ error: "productId is required" });

  const [reg] = await db.select({ id: giftRegistriesTable.id })
    .from(giftRegistriesTable)
    .where(and(eq(giftRegistriesTable.id, registryId), eq(giftRegistriesTable.storeId, storeId)));
  if (!reg) return res.status(404).json({ error: "Registry not found" });

  const [item] = await db.insert(giftRegistryItemsTable).values({
    registryId,
    productId: Number(productId),
    quantityRequested: Number(quantityRequested ?? 1),
    quantityFulfilled: 0,
    notes: notes || null,
  }).returning();

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
  return res.status(201).json({
    id: item.id,
    registryId: item.registryId,
    productId: item.productId,
    productName: product?.name ?? "Unknown product",
    productSku: product?.sku ?? null,
    price: Number(product?.price ?? 0),
    quantityRequested: item.quantityRequested,
    quantityFulfilled: item.quantityFulfilled,
    notes: item.notes ?? null,
  });
});

// PATCH /api/gift-registry/:id/items/:itemId
router.patch("/:id/items/:itemId", async (req, res) => {
  const storeId = req.user!.storeId;
  const registryId = Number(req.params.id);
  const itemId = Number(req.params.itemId);
  const { quantityFulfilled, quantityRequested, notes } = req.body;

  const [reg] = await db.select({ id: giftRegistriesTable.id })
    .from(giftRegistriesTable)
    .where(and(eq(giftRegistriesTable.id, registryId), eq(giftRegistriesTable.storeId, storeId)));
  if (!reg) return res.status(404).json({ error: "Registry not found" });

  const updates: Record<string, unknown> = {};
  if (quantityFulfilled !== undefined) updates.quantityFulfilled = Number(quantityFulfilled);
  if (quantityRequested !== undefined) updates.quantityRequested = Number(quantityRequested);
  if (notes !== undefined) updates.notes = notes || null;

  const [item] = await db.update(giftRegistryItemsTable).set(updates)
    .where(and(eq(giftRegistryItemsTable.id, itemId), eq(giftRegistryItemsTable.registryId, registryId)))
    .returning();
  if (!item) return res.status(404).json({ error: "Item not found" });

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
  return res.json({
    id: item.id,
    registryId: item.registryId,
    productId: item.productId,
    productName: product?.name ?? "Unknown product",
    productSku: product?.sku ?? null,
    price: Number(product?.price ?? 0),
    quantityRequested: item.quantityRequested,
    quantityFulfilled: item.quantityFulfilled,
    notes: item.notes ?? null,
  });
});

// DELETE /api/gift-registry/:id/items/:itemId
router.delete("/:id/items/:itemId", async (req, res) => {
  const storeId = req.user!.storeId;
  const registryId = Number(req.params.id);
  const itemId = Number(req.params.itemId);

  const [reg] = await db.select({ id: giftRegistriesTable.id })
    .from(giftRegistriesTable)
    .where(and(eq(giftRegistriesTable.id, registryId), eq(giftRegistriesTable.storeId, storeId)));
  if (!reg) return res.status(404).json({ error: "Registry not found" });

  await db.delete(giftRegistryItemsTable)
    .where(and(eq(giftRegistryItemsTable.id, itemId), eq(giftRegistryItemsTable.registryId, registryId)));
  return res.json({ success: true });
});

export default router;
