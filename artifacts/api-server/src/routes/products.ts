import { Router } from "express";
import { db, productsTable, categoriesTable } from "@workspace/db";
import { eq, and, ilike, or, lte, sql, SQL, inArray, desc } from "drizzle-orm";
import { CreateProductBody, UpdateProductBody, UpdateProductParams, DeleteProductParams, GetProductParams, ListProductsQueryParams } from "@workspace/api-zod";
import { sendLowStockAlert } from "../lib/email";
import { usersTable, storesTable } from "@workspace/db/schema";

const router = Router();

function formatProduct(p: typeof productsTable.$inferSelect, categoryName?: string | null) {
  return {
    id: p.id,
    storeId: p.storeId,
    name: p.name,
    sku: p.sku,
    description: p.description ?? null,
    categoryId: p.categoryId ?? null,
    categoryName: categoryName ?? null,
    price: Number(p.price),
    costPrice: Number(p.costPrice),
    stock: p.stock,
    reorderLevel: p.reorderLevel,
    unit: p.unit,
    brand: p.brand ?? null,
    imageUrl: p.imageUrl ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}

const PLAN_LIMITS: Record<string, number> = {
  trial: 1000,
  basic: 1500,
  pro: 2500,
  enterprise: Infinity,
};

async function checkProductLimit(req: any, res: any, addCount: number): Promise<boolean> {
  const plan = req.store?.plan || "trial";
  const limit = PLAN_LIMITS[plan] ?? 1000;
  if (!isFinite(limit)) return true;

  const storeId = req.user.storeId;
  const [{ count }] = await db.select({ count: sql<number>`cast(count(*) as int)` })
    .from(productsTable)
    .where(eq(productsTable.storeId, storeId));
  if ((count + addCount) > limit) {
    res.status(403).json({
      error: `Product limit reached for ${plan} plan (${limit} products). Upgrade to add more.`,
      limit,
      current: count,
    });
    return false;
  }
  return true;
}

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const q = ListProductsQueryParams.safeParse(req.query);
  const filters: SQL[] = [eq(productsTable.storeId, storeId)];
  if (q.success) {
    if (q.data.categoryId) filters.push(eq(productsTable.categoryId, q.data.categoryId));
    if (q.data.lowStock === true || String(q.data.lowStock) === "true") {
      filters.push(lte(productsTable.stock, productsTable.reorderLevel));
    }
    if (q.data.search) {
      const term = `%${q.data.search}%`;
      filters.push(or(
        ilike(productsTable.name, term),
        ilike(productsTable.sku, term),
        ilike(productsTable.brand, term),
      )!);
    }
  }

  const rows = await db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(and(...filters))
    .orderBy(desc(productsTable.createdAt));

  return res.json(rows.map(r => formatProduct(r.product, r.categoryName)));
});

// GET /api/products/count
router.get("/count", async (req, res) => {
  const storeId = req.user!.storeId;
  const [{ count }] = await db.select({ count: sql<number>`cast(count(*) as int)` })
    .from(productsTable)
    .where(eq(productsTable.storeId, storeId));
  const plan = (req as any).store?.plan || "trial";
  const limit = PLAN_LIMITS[plan] ?? 1000;
  return res.json({ count, limit: isFinite(limit) ? limit : null, plan });
});

async function checkAndSendLowStockAlert(req: any, storeId: number, updatedProductIds: number[]) {
  try {
    if (!updatedProductIds.length) return;
    const lowItems = await db.select().from(productsTable)
      .where(and(
        eq(productsTable.storeId, storeId),
        inArray(productsTable.id, updatedProductIds),
        lte(productsTable.stock, productsTable.reorderLevel)
      ));
    if (!lowItems.length) return;

    const [adminUser] = await db.select().from(usersTable)
      .where(and(eq(usersTable.storeId, storeId), eq(usersTable.role, "admin")))
      .limit(1);
    const [storeRow] = await db.select().from(storesTable).where(eq(storesTable.id, storeId)).limit(1);
    if (!adminUser || !storeRow) return;

    sendLowStockAlert({
      merchantEmail: adminUser.email,
      storeName: storeRow.name,
      products: lowItems.map(p => ({ name: p.name, stock: p.stock, reorderLevel: p.reorderLevel })),
    }).catch(() => {});
  } catch { /* non-critical */ }
}

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  if (!await checkProductLimit(req, res, 1)) return;
  const [row] = await db.insert(productsTable).values({
    ...parsed.data,
    storeId,
    price: String(parsed.data.price),
    costPrice: String(parsed.data.costPrice),
  }).returning();
  checkAndSendLowStockAlert(req, storeId, [row.id]);
  return res.status(201).json(formatProduct(row));
});

// POST /api/products/import — bulk import (Enterprise unlimited, others max 50)
router.post("/import", async (req, res) => {
  const storeId = req.user!.storeId;
  const plan = (req as any).store?.plan || "trial";
  const { products } = req.body;

  if (!Array.isArray(products) || products.length === 0) {
    return res.status(400).json({ error: "products[] array required" });
  }

  const maxBatch = PLAN_LIMITS[plan] ?? 1500;
  if (isFinite(maxBatch) && products.length > maxBatch) {
    return res.status(403).json({
      error: `Your ${plan} plan allows importing up to ${maxBatch} products at a time.`,
    });
  }

  if (!await checkProductLimit(req, res, products.length)) return;

  const results = { success: 0, failed: 0, errors: [] as string[] };

  // Auto-create categories scoped to this store and build name→id map
  const categoryNameToId = new Map<string, number>();
  const uniqueCategoryNames = [
    ...new Set(
      products
        .map((p: any) => (p.category || p.Category || p["category name"] || p["Category Name"] || "").toString().trim())
        .filter(Boolean)
    )
  ] as string[];

  if (uniqueCategoryNames.length > 0) {
    const existing = await db.select({ id: categoriesTable.id, name: categoriesTable.name })
      .from(categoriesTable)
      .where(eq(categoriesTable.storeId, storeId));
    for (const row of existing) {
      categoryNameToId.set(row.name.toLowerCase(), row.id);
    }
    for (const name of uniqueCategoryNames) {
      const key = name.toLowerCase();
      if (!categoryNameToId.has(key)) {
        const [created] = await db.insert(categoriesTable).values({ name, storeId })
          .returning({ id: categoriesTable.id, name: categoriesTable.name });
        categoryNameToId.set(created.name.toLowerCase(), created.id);
      }
    }
  }

  for (const p of products) {
    try {
      const resolveNum = (...keys: string[]) => {
        for (const k of keys) {
          const v = p[k];
          if (v !== undefined && v !== null && v !== "") {
            const cleaned = typeof v === "string"
              ? v.replace(/[₦$£€]/g, "").replace(/^[A-Za-z]+/, "").replace(/,/g, "").trim()
              : v;
            // Use parseFloat so trailing units like " Pc", " pcs", " pieces" are ignored
            const n = typeof cleaned === "string" ? parseFloat(cleaned) : Number(cleaned);
            if (!isNaN(n)) return n;
          }
        }
        return 0;
      };

      const categoryName = (p.category || p.Category || p["category name"] || p["Category Name"] || "").toString().trim();
      const categoryId = categoryName ? (categoryNameToId.get(categoryName.toLowerCase()) ?? undefined) : undefined;

      const toStr = (...vals: any[]) => {
        for (const v of vals) {
          if (v !== undefined && v !== null && v !== "") return String(v).trim();
        }
        return "";
      };
      const toStrOpt = (...vals: any[]): string | undefined => {
        const s = toStr(...vals);
        return s || undefined;
      };
      const autoSku = () => `IMP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

      const rawSku = toStr(p.sku, p.SKU, p.barcode, p.Barcode, p["Product Code"], p["product code"], p.code, p.Code);
      const parsed = CreateProductBody.safeParse({
        name: toStr(p.name, p.Name, p["Product Name"], p["product name"], p["item name"]),
        sku: rawSku || autoSku(),
        price: resolveNum("price", "Price", "selling price", "Selling Price", "unit price", "Unit Price", "sale price", "retail price"),
        costPrice: resolveNum("costPrice", "cost_price", "Cost Price", "cost", "Cost", "buying price", "purchase price", "landing cost"),
        stock: resolveNum(
          "stock", "Stock", "quantity", "Quantity", "qty", "Qty", "available",
          "in stock", "In Stock", "on hand", "On Hand", "current stock", "Current Stock",
          "opening stock", "Opening Stock", "pcs", "Pcs", "pieces", "Pieces",
          "count", "Count", "balance", "Balance", "remaining", "Remaining",
          "no of units", "No of Units", "number of units", "Number of Units",
          "total qty", "Total Qty", "total quantity", "Total Quantity"
        ),
        reorderLevel: resolveNum("reorderLevel", "reorder_level", "Reorder Level", "reorder", "min stock") || 0,
        unit: toStr(p.unit, p.Unit) || "piece",
        brand: toStrOpt(p.brand, p.Brand, p["brand name"], p["Brand Name"]),
        description: toStrOpt(p.description, p.Description, p.notes, p.Notes),
        categoryId,
      });
      if (!parsed.success) {
        results.failed++;
        const field = parsed.error.issues[0]?.path?.join(".") ?? "field";
        results.errors.push(`Row "${String(p.name ?? "unknown")}": ${field} — ${parsed.error.issues[0]?.message}`);
        continue;
      }
      // Try insert; if SKU conflicts, auto-generate a new one and retry once
      let inserted = await db.insert(productsTable).values({
        ...parsed.data,
        storeId,
        price: String(parsed.data.price),
        costPrice: String(parsed.data.costPrice),
      }).onConflictDoNothing().returning({ id: productsTable.id });

      if (inserted.length === 0) {
        inserted = await db.insert(productsTable).values({
          ...parsed.data,
          storeId,
          sku: autoSku(),
          price: String(parsed.data.price),
          costPrice: String(parsed.data.costPrice),
        }).returning({ id: productsTable.id });
      }
      results.success++;
    } catch (e: any) {
      results.failed++;
      results.errors.push(`Row "${p.name}": ${e.message}`);
    }
  }

  return res.json(results);
});

router.get("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = GetProductParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [row] = await db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(and(eq(productsTable.id, p.data.id), eq(productsTable.storeId, storeId)));
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(formatProduct(row.product, row.categoryName));
});

router.patch("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = UpdateProductParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateProductBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.price !== undefined) updateData.price = String(parsed.data.price);
  if (parsed.data.costPrice !== undefined) updateData.costPrice = String(parsed.data.costPrice);
  // imageUrl comes directly from the request body (not in the generated Zod schema)
  if (typeof req.body.imageUrl === "string") updateData.imageUrl = req.body.imageUrl || null;
  const [row] = await db.update(productsTable).set(updateData)
    .where(and(eq(productsTable.id, p.data.id), eq(productsTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  if (parsed.data.stock !== undefined) checkAndSendLowStockAlert(req, storeId, [row.id]);
  return res.json(formatProduct(row));
});

// POST /api/products/reset-reorder-levels — set reorderLevel=0 for all products in the store
router.post("/reset-reorder-levels", async (req, res) => {
  const storeId = req.user!.storeId;
  const result = await db.update(productsTable)
    .set({ reorderLevel: 0 })
    .where(eq(productsTable.storeId, storeId))
    .returning({ id: productsTable.id });
  return res.json({ updated: result.length });
});

// POST /api/products/delete-duplicates — remove duplicate products (same name), keeping the oldest
router.post("/delete-duplicates", async (req, res) => {
  const storeId = req.user!.storeId;
  const all = await db
    .select({ id: productsTable.id, name: productsTable.name })
    .from(productsTable)
    .where(eq(productsTable.storeId, storeId))
    .orderBy(productsTable.createdAt);

  const seen = new Map<string, number>();
  const toDelete: number[] = [];
  for (const p of all) {
    const key = p.name.toLowerCase().trim();
    if (seen.has(key)) {
      toDelete.push(p.id);
    } else {
      seen.set(key, p.id);
    }
  }

  if (toDelete.length === 0) {
    return res.json({ deleted: 0, message: "No duplicates found — all product names are unique." });
  }

  await db.delete(productsTable).where(
    and(inArray(productsTable.id, toDelete), eq(productsTable.storeId, storeId))
  );
  return res.json({ deleted: toDelete.length, message: `Deleted ${toDelete.length} duplicate product${toDelete.length === 1 ? "" : "s"}.` });
});

// DELETE /api/products/bulk — delete multiple products in one query
router.delete("/bulk", async (req, res) => {
  const storeId = req.user!.storeId;
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: "ids must be a non-empty array" });
  }
  const numericIds = ids.map(Number).filter(n => !isNaN(n));
  if (numericIds.length === 0) return res.status(400).json({ error: "No valid ids" });
  await db.delete(productsTable).where(
    and(inArray(productsTable.id, numericIds), eq(productsTable.storeId, storeId))
  );
  return res.json({ deleted: numericIds.length });
});

router.delete("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = DeleteProductParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(productsTable).where(and(eq(productsTable.id, p.data.id), eq(productsTable.storeId, storeId)));
  return res.status(204).send();
});

export default router;
