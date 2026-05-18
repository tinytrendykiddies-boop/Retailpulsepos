import { Router } from "express";
import { db, productsTable, categoriesTable } from "@workspace/db";
import { eq, and, lte, ilike, SQL } from "drizzle-orm";
import { CreateProductBody, UpdateProductBody, GetProductParams, UpdateProductParams, DeleteProductParams, ListProductsQueryParams } from "@workspace/api-zod";

const router = Router();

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
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/", async (req, res) => {
  const q = ListProductsQueryParams.safeParse(req.query);
  const filters: SQL[] = [];
  if (q.success) {
    if (q.data.categoryId) filters.push(eq(productsTable.categoryId, q.data.categoryId));
    if (q.data.lowStock === true || String(q.data.lowStock) === "true") {
      // stock <= reorderLevel
      filters.push(lte(productsTable.stock, productsTable.reorderLevel));
    }
    if (q.data.search) filters.push(ilike(productsTable.name, `%${q.data.search}%`));
  }

  // Join with categories
  const rows = await db
    .select({
      product: productsTable,
      categoryName: categoriesTable.name,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(productsTable.name);

  return res.json(rows.map(r => formatProduct(r.product, r.categoryName)));
});

router.post("/", async (req, res) => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });
  const [row] = await db.insert(productsTable).values({
    ...parsed.data,
    price: String(parsed.data.price),
    costPrice: String(parsed.data.costPrice),
  }).returning();
  return res.status(201).json(formatProduct(row));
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
