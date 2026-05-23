import { Router } from "express";
import { db, productsTable, categoriesTable } from "@workspace/db";
import { eq, and, lte, ilike, sql, SQL } from "drizzle-orm";
import { CreateProductBody, UpdateProductBody, GetProductParams, UpdateProductParams, DeleteProductParams, ListProductsQueryParams } from "@workspace/api-zod";

const router = Router();

const PLAN_LIMITS: Record<string, number> = {
  basic: 1500,
  pro: 2500,
  enterprise: Infinity,
  trial: Infinity,
};

function formatProduct(r: typeof productsTable.$inferSelect, categoryName?: string | null) {
  return {
    id: r.id,
    name: r.name,
    sku: r.sku,
    description: r.description ?? null,
    categoryId: r.categoryId ?? null,
    categoryName: categoryName ?? null,
    price: Number(r.price),
    costPrice: Number(r.costPrice),
    stock: r.stock,
    reorderLevel: r.reorderLevel,
    unit: r.unit,
    brand: r.brand ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

async function checkProductLimit(req: any, res: any, addCount = 1): Promise<boolean> {
  const plan = req.store?.plan || "trial";
  const limit = PLAN_LIMITS[plan] ?? 1000;
  if (!isFinite(limit)) return true;

  const [{ count }] = await db.select({ count: sql<number>`cast(count(*) as int)` }).from(productsTable);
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
  const q = ListProductsQueryParams.safeParse(req.query);
  const filters: SQL[] = [];
  if (q.success) {
    if (q.data.categoryId) filters.push(eq(productsTable.categoryId, q.data.categoryId));
    if (q.data.lowStock === true || String(q.data.lowStock) === "true") {
      filters.push(lte(productsTable.stock, productsTable.reorderLevel));
    }
    if (q.data.search) filters.push(ilike(productsTable.name, `%${q.data.search}%`));
  }

  const rows = await db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(productsTable.name);

  return res.json(rows.map(r => formatProduct(r.product, r.categoryName)));
});

// GET /api/products/count
router.get("/count", async (req, res) => {
  const [{ count }] = await db.select({ count: sql<number>`cast(count(*) as int)` }).from(productsTable);
  const plan = (req as any).store?.plan || "trial";
  const limit = PLAN_LIMITS[plan] ?? 1000;
  return res.json({ count, limit: isFinite(limit) ? limit : null, plan });
});

router.post("/", async (req, res) => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  if (!await checkProductLimit(req, res, 1)) return;
  const [row] = await db.insert(productsTable).values({
    ...parsed.data,
    price: String(parsed.data.price),
    costPrice: String(parsed.data.costPrice),
  }).returning();
  return res.status(201).json(formatProduct(row));
});

// POST /api/products/import — bulk import (Enterprise only for >50, others max 50)
router.post("/import", async (req, res) => {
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

  // --- Auto-create categories from CSV and build name→id map ---
  const categoryNameToId = new Map<string, number>();
  const uniqueCategoryNames = [
    ...new Set(
      products
        .map((p: any) => (p.category || p.Category || p["category name"] || p["Category Name"] || "").toString().trim())
        .filter(Boolean)
    )
  ] as string[];

  if (uniqueCategoryNames.length > 0) {
    // Fetch existing categories
    const existing = await db.select({ id: categoriesTable.id, name: categoriesTable.name }).from(categoriesTable);
    for (const row of existing) {
      categoryNameToId.set(row.name.toLowerCase(), row.id);
    }
    // Create any that don't exist yet
    for (const name of uniqueCategoryNames) {
      const key = name.toLowerCase();
      if (!categoryNameToId.has(key)) {
        const [created] = await db.insert(categoriesTable).values({ name }).returning({ id: categoriesTable.id, name: categoriesTable.name });
        categoryNameToId.set(created.name.toLowerCase(), created.id);
      }
    }
  }

  for (const p of products) {
    try {
      // Resolve price from any common column name variant
      const resolveNum = (...keys: string[]) => {
        for (const k of keys) {
          const v = p[k];
          if (v !== undefined && v !== null && v !== "") {
            // Strip currency symbols (₦, N, $, £, €), commas, spaces before parsing
            const cleaned = typeof v === "string"
              ? v.replace(/[₦$£€]/g, "").replace(/^[A-Za-z]+/, "").replace(/,/g, "").trim()
              : v;
            const n = Number(cleaned);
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
        reorderLevel: resolveNum("reorderLevel", "reorder_level", "Reorder Level", "reorder", "min stock") || 5,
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
        price: String(parsed.data.price),
        costPrice: String(parsed.data.costPrice),
      }).onConflictDoNothing().returning({ id: productsTable.id });

      if (inserted.length === 0) {
        // Duplicate SKU — retry with a fresh generated code
        inserted = await db.insert(productsTable).values({
          ...parsed.data,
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
  const p = GetProductParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [row] = await db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(eq(productsTable.id, p.data.id));
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(formatProduct(row.product, row.categoryName));
});

router.patch("/:id", async (req, res) => {
  const p = UpdateProductParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = UpdateProductBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.price !== undefined) updateData.price = String(parsed.data.price);
  if (parsed.data.costPrice !== undefined) updateData.costPrice = String(parsed.data.costPrice);
  const [row] = await db.update(productsTable).set(updateData).where(eq(productsTable.id, p.data.id)).returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(formatProduct(row));
});

router.delete("/:id", async (req, res) => {
  const p = DeleteProductParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  await db.delete(productsTable).where(eq(productsTable.id, p.data.id));
  return res.status(204).send();
});

export default router;
