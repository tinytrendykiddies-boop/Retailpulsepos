import { Router } from "express";
import { db } from "@workspace/db";
import { sql, eq, and, desc, sum, count } from "drizzle-orm";
import { onlineStoresTable, onlineProductsTable, onlineOrdersTable, onlineOrderItemsTable, productsTable, storesTable, usersTable, discountCodesTable } from "@workspace/db/schema";
import { requireAuth, requireSubscription } from "../middleware/auth";
import { sendWaitlistConfirmationEmail, sendNewOrderEmail, sendOrderConfirmationEmail } from "../lib/email";

const router = Router();

// ─── PUBLIC ROUTES ────────────────────────────────────────────────────────────

// POST /api/ecommerce/waitlist — public, no auth required
router.post("/waitlist", async (req, res) => {
  const { name, email, businessType, community, message } = req.body;
  if (!name || !email) return res.status(400).json({ error: "Name and email are required" });
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRe.test(email)) return res.status(400).json({ error: "Invalid email address" });

  try {
    const result = await db.execute(sql`
      INSERT INTO ecommerce_waitlist (name, email, business_type, community, message)
      VALUES (${name.trim()}, ${email.toLowerCase().trim()}, ${businessType || null}, ${community || null}, ${message || null})
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `);

    if (result.rows.length > 0) {
      sendWaitlistConfirmationEmail({ name: name.trim(), email: email.toLowerCase().trim() }).catch(() => {});
    }

    return res.status(201).json({ ok: true });
  } catch (err: unknown) {
    req.log.error({ err }, "Waitlist insert failed");
    return res.status(500).json({ error: "Could not save. Please try again." });
  }
});

// GET /api/ecommerce/marketplace — public list of published stores with products
router.get("/marketplace", async (req, res) => {
  try {
    const stores = await db.select().from(onlineStoresTable).where(eq(onlineStoresTable.isPublished, true));
    const result = await Promise.all(stores.map(async (s) => {
      const products = await db.select().from(onlineProductsTable).where(
        and(eq(onlineProductsTable.storeId, s.storeId), eq(onlineProductsTable.isAvailable, true))
      );
      return { ...s, products };
    }));
    return res.json(result);
  } catch (err) {
    req.log.error({ err }, "marketplace fetch failed");
    return res.status(500).json({ error: "Failed to load marketplace" });
  }
});

// GET /api/ecommerce/store/:slug — public storefront
router.get("/store/:slug", async (req, res) => {
  try {
    const [store] = await db.select().from(onlineStoresTable).where(
      and(eq(onlineStoresTable.slug, req.params.slug), eq(onlineStoresTable.isPublished, true))
    );
    if (!store) return res.status(404).json({ error: "Store not found" });
    const products = await db.select().from(onlineProductsTable).where(
      and(eq(onlineProductsTable.storeId, store.storeId), eq(onlineProductsTable.isAvailable, true))
    );
    return res.json({ ...store, products });
  } catch (err) {
    req.log.error({ err }, "storefront fetch failed");
    return res.status(500).json({ error: "Failed to load store" });
  }
});

// POST /api/ecommerce/store/:slug/order — place an order (public)
router.post("/store/:slug/order", async (req, res) => {
  const { customerName, customerEmail, customerPhone, deliveryAddress, items, notes } = req.body;
  if (!customerName || !customerEmail || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Name, email and at least one item are required" });
  }

  try {
    const [store] = await db.select().from(onlineStoresTable).where(
      and(eq(onlineStoresTable.slug, req.params.slug), eq(onlineStoresTable.isPublished, true))
    );
    if (!store) return res.status(404).json({ error: "Store not found" });

    // Validate items and compute total
    let total = 0;
    const resolvedItems: { product: typeof onlineProductsTable.$inferSelect; qty: number }[] = [];
    for (const item of items) {
      const [product] = await db.select().from(onlineProductsTable).where(
        and(eq(onlineProductsTable.id, item.productId), eq(onlineProductsTable.storeId, store.storeId))
      );
      if (!product) return res.status(400).json({ error: `Product ${item.productId} not found` });
      if (!product.isAvailable) return res.status(400).json({ error: `${product.name} is no longer available` });
      const qty = Number(item.quantity) || 1;
      total += Number(product.price) * qty;
      resolvedItems.push({ product, qty });
    }

    const [order] = await db.insert(onlineOrdersTable).values({
      storeId: store.storeId,
      onlineStoreId: store.id,
      customerName,
      customerEmail,
      customerPhone: customerPhone || null,
      deliveryAddress: deliveryAddress || null,
      total: String(total),
      notes: notes || null,
    }).returning();

    await db.insert(onlineOrderItemsTable).values(
      resolvedItems.map(({ product, qty }) => ({
        orderId: order.id,
        onlineProductId: product.id,
        name: product.name,
        price: product.price,
        quantity: qty,
      }))
    );

    // Inventory sync — deduct from POS products table where productId is linked
    for (const { product, qty } of resolvedItems) {
      if (product.productId) {
        await db.execute(sql`
          UPDATE products SET stock = GREATEST(stock - ${qty}, 0)
          WHERE id = ${product.productId} AND store_id = ${store.storeId}
        `);
      }
      // Also deduct from online_products stock
      await db.execute(sql`
        UPDATE online_products SET stock = GREATEST(stock - ${qty}, 0)
        WHERE id = ${product.id}
      `);
    }

    // Email notifications (fire and forget)
    try {
      const orderItems = resolvedItems.map(({ product, qty }) => ({
        name: product.name, quantity: qty, price: Number(product.price),
      }));

      // Merchant notification
      const [merchantUser] = await db.select().from(usersTable)
        .where(and(eq(usersTable.storeId, store.storeId), eq(usersTable.role, "admin")))
        .limit(1);
      if (merchantUser) {
        sendNewOrderEmail({
          merchantEmail: merchantUser.email,
          merchantName: merchantUser.name,
          storeName: store.displayName,
          orderId: order.id,
          customerName,
          customerEmail,
          customerPhone: customerPhone || null,
          deliveryAddress: deliveryAddress || null,
          total,
          notes: notes || null,
          items: orderItems,
        }).catch(() => {});
      }

      // Customer confirmation
      sendOrderConfirmationEmail({
        customerName,
        customerEmail,
        storeName: store.displayName,
        storeWhatsapp: store.whatsapp,
        orderId: order.id,
        total,
        deliveryAddress: deliveryAddress || null,
        notes: notes || null,
        items: orderItems,
      }).catch(() => {});
    } catch { /* non-critical */ }

    return res.status(201).json({ orderId: order.id, total, paystackRef: order.paystackRef });
  } catch (err) {
    req.log.error({ err }, "order create failed");
    return res.status(500).json({ error: "Could not place order. Please try again." });
  }
});

// GET /api/ecommerce/order/:id — public order tracking (customer checks their own order)
router.get("/order/:id", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    if (!orderId) return res.status(400).json({ error: "Invalid order id" });

    const [order] = await db.select().from(onlineOrdersTable).where(eq(onlineOrdersTable.id, orderId));
    if (!order) return res.status(404).json({ error: "Order not found" });

    const items = await db.select().from(onlineOrderItemsTable).where(eq(onlineOrderItemsTable.orderId, order.id));
    const [onlineStore] = await db.select().from(onlineStoresTable).where(eq(onlineStoresTable.id, order.onlineStoreId));

    return res.json({
      id: order.id,
      status: order.status,
      paymentStatus: order.paymentStatus,
      total: Number(order.total),
      customerName: order.customerName,
      deliveryAddress: order.deliveryAddress ?? null,
      notes: order.notes ?? null,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt?.toISOString() ?? null,
      storeName: onlineStore?.displayName ?? "",
      storeWhatsapp: onlineStore?.whatsapp ?? null,
      items: items.map(i => ({
        name: i.name,
        quantity: i.quantity,
        price: Number(i.price),
        total: Number(i.price) * i.quantity,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "order tracking fetch failed");
    return res.status(500).json({ error: "Failed to load order" });
  }
});

// PATCH /api/ecommerce/store/:slug/order/:id/payment — mark order paid (called after Paystack callback)
router.patch("/store/:slug/order/:id/payment", async (req, res) => {
  const { paystackRef, status } = req.body;
  try {
    const [updated] = await db.update(onlineOrdersTable)
      .set({ paymentStatus: status || "paid", paystackRef: paystackRef || null, updatedAt: new Date() })
      .where(eq(onlineOrdersTable.id, Number(req.params.id)))
      .returning();
    return res.json(updated);
  } catch (err) {
    req.log.error({ err }, "payment update failed");
    return res.status(500).json({ error: "Failed to update payment" });
  }
});

// ─── MERCHANT ROUTES (auth + subscription) ───────────────────────────────────

// GET /api/ecommerce/my-stats — merchant analytics summary
router.get("/my-stats", requireAuth, requireSubscription, async (req, res) => {
  try {
    const storeId = req.user!.storeId;
    const [totals] = await db.execute(sql`
      SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(total), 0) AS total_revenue,
        COUNT(*) FILTER (WHERE status = 'pending') AS pending_orders,
        COUNT(*) FILTER (WHERE status = 'delivered') AS delivered_orders,
        COUNT(*) FILTER (WHERE payment_status = 'paid') AS paid_orders
      FROM online_orders WHERE store_id = ${storeId}
    `).then(r => r.rows as any[]);

    const [productCount] = await db.execute(sql`
      SELECT COUNT(*) AS count FROM online_products WHERE store_id = ${storeId}
    `).then(r => r.rows as any[]);

    const recentOrders = await db.execute(sql`
      SELECT id, customer_name, total, status, payment_status, created_at
      FROM online_orders WHERE store_id = ${storeId}
      ORDER BY created_at DESC LIMIT 5
    `).then(r => r.rows);

    return res.json({
      totalOrders: Number(totals?.total_orders ?? 0),
      totalRevenue: Number(totals?.total_revenue ?? 0),
      pendingOrders: Number(totals?.pending_orders ?? 0),
      deliveredOrders: Number(totals?.delivered_orders ?? 0),
      paidOrders: Number(totals?.paid_orders ?? 0),
      productCount: Number(productCount?.count ?? 0),
      recentOrders,
    });
  } catch (err) {
    req.log.error({ err }, "my-stats failed");
    return res.status(500).json({ error: "Failed to load stats" });
  }
});

// GET /api/ecommerce/my-store — get merchant's online store setup
router.get("/my-store", requireAuth, requireSubscription, async (req, res) => {
  try {
    const [store] = await db.select().from(onlineStoresTable).where(eq(onlineStoresTable.storeId, req.user!.storeId));
    if (!store) return res.json(null);
    const products = await db.select().from(onlineProductsTable)
      .where(eq(onlineProductsTable.storeId, req.user!.storeId))
      .orderBy(desc(onlineProductsTable.createdAt));
    return res.json({ ...store, products });
  } catch (err) {
    req.log.error({ err }, "my-store fetch failed");
    return res.status(500).json({ error: "Failed to load your store" });
  }
});

// POST /api/ecommerce/my-store — create or update merchant's online store
router.post("/my-store", requireAuth, requireSubscription, async (req, res) => {
  const { displayName, slug, tagline, whatsapp, instagram, address, primaryColor } = req.body;
  if (!displayName || !slug) return res.status(400).json({ error: "Display name and slug are required" });

  const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 60);

  try {
    const [existing] = await db.select().from(onlineStoresTable).where(eq(onlineStoresTable.storeId, req.user!.storeId));

    if (existing) {
      // Check slug uniqueness (exclude self)
      const [slugConflict] = await db.execute(sql`
        SELECT id FROM online_stores WHERE slug = ${cleanSlug} AND store_id != ${req.user!.storeId}
      `).then(r => r.rows as any[]);
      if (slugConflict) return res.status(409).json({ error: "That store URL is taken. Try another." });

      const [updated] = await db.update(onlineStoresTable).set({
        displayName, slug: cleanSlug, tagline: tagline || null,
        whatsapp: whatsapp || null, instagram: instagram || null,
        address: address || null, primaryColor: primaryColor || "#6366f1",
        updatedAt: new Date(),
      }).where(eq(onlineStoresTable.storeId, req.user!.storeId)).returning();
      return res.json(updated);
    } else {
      const [slugConflict] = await db.select().from(onlineStoresTable).where(eq(onlineStoresTable.slug, cleanSlug));
      if (slugConflict) return res.status(409).json({ error: "That store URL is taken. Try another." });

      const [created] = await db.insert(onlineStoresTable).values({
        storeId: req.user!.storeId, displayName, slug: cleanSlug,
        tagline: tagline || null, whatsapp: whatsapp || null,
        instagram: instagram || null, address: address || null,
        primaryColor: primaryColor || "#6366f1",
      }).returning();
      return res.status(201).json(created);
    }
  } catch (err) {
    req.log.error({ err }, "my-store save failed");
    return res.status(500).json({ error: "Failed to save store" });
  }
});

// PATCH /api/ecommerce/my-store/publish — toggle publish status
router.patch("/my-store/publish", requireAuth, requireSubscription, async (req, res) => {
  const { isPublished } = req.body;
  try {
    const [updated] = await db.update(onlineStoresTable)
      .set({ isPublished: !!isPublished, updatedAt: new Date() })
      .where(eq(onlineStoresTable.storeId, req.user!.storeId))
      .returning();
    if (!updated) return res.status(404).json({ error: "No online store found. Set one up first." });
    return res.json(updated);
  } catch (err) {
    req.log.error({ err }, "publish toggle failed");
    return res.status(500).json({ error: "Failed to update publish status" });
  }
});

// GET /api/ecommerce/my-products — list merchant's online products
router.get("/my-products", requireAuth, requireSubscription, async (req, res) => {
  try {
    const products = await db.select().from(onlineProductsTable)
      .where(eq(onlineProductsTable.storeId, req.user!.storeId))
      .orderBy(desc(onlineProductsTable.createdAt));
    return res.json(products);
  } catch (err) {
    req.log.error({ err }, "my-products fetch failed");
    return res.status(500).json({ error: "Failed to load products" });
  }
});

// POST /api/ecommerce/my-products — add a product to the online store
router.post("/my-products", requireAuth, requireSubscription, async (req, res) => {
  const { name, description, price, imageUrl, category, stock, productId } = req.body;
  if (!name || !price) return res.status(400).json({ error: "Name and price are required" });
  try {
    const [created] = await db.insert(onlineProductsTable).values({
      storeId: req.user!.storeId,
      productId: productId || null,
      name, description: description || null,
      price: String(price), imageUrl: imageUrl || null,
      category: category || null,
      stock: Number(stock) || 0,
    }).returning();
    return res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "product create failed");
    return res.status(500).json({ error: "Failed to add product" });
  }
});

// PATCH /api/ecommerce/my-products/:id — update a product
router.patch("/my-products/:id", requireAuth, requireSubscription, async (req, res) => {
  const { name, description, price, imageUrl, category, stock, isAvailable } = req.body;
  try {
    const [existing] = await db.select().from(onlineProductsTable).where(
      and(eq(onlineProductsTable.id, Number(req.params.id)), eq(onlineProductsTable.storeId, req.user!.storeId))
    );
    if (!existing) return res.status(404).json({ error: "Product not found" });

    const updates: Partial<typeof onlineProductsTable.$inferInsert> = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description || null;
    if (price !== undefined) updates.price = String(price);
    if (imageUrl !== undefined) updates.imageUrl = imageUrl || null;
    if (category !== undefined) updates.category = category || null;
    if (stock !== undefined) updates.stock = Number(stock);
    if (isAvailable !== undefined) updates.isAvailable = !!isAvailable;

    const [updated] = await db.update(onlineProductsTable).set(updates)
      .where(and(eq(onlineProductsTable.id, Number(req.params.id)), eq(onlineProductsTable.storeId, req.user!.storeId)))
      .returning();
    return res.json(updated);
  } catch (err) {
    req.log.error({ err }, "product update failed");
    return res.status(500).json({ error: "Failed to update product" });
  }
});

// DELETE /api/ecommerce/my-products/:id
router.delete("/my-products/:id", requireAuth, requireSubscription, async (req, res) => {
  try {
    await db.delete(onlineProductsTable).where(
      and(eq(onlineProductsTable.id, Number(req.params.id)), eq(onlineProductsTable.storeId, req.user!.storeId))
    );
    return res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "product delete failed");
    return res.status(500).json({ error: "Failed to delete product" });
  }
});

// GET /api/ecommerce/my-orders — merchant views online orders
router.get("/my-orders", requireAuth, requireSubscription, async (req, res) => {
  try {
    const orders = await db.select().from(onlineOrdersTable)
      .where(eq(onlineOrdersTable.storeId, req.user!.storeId))
      .orderBy(desc(onlineOrdersTable.createdAt));
    const withItems = await Promise.all(orders.map(async (o) => {
      const items = await db.select().from(onlineOrderItemsTable).where(eq(onlineOrderItemsTable.orderId, o.id));
      return { ...o, items };
    }));
    return res.json(withItems);
  } catch (err) {
    req.log.error({ err }, "my-orders fetch failed");
    return res.status(500).json({ error: "Failed to load orders" });
  }
});

// PATCH /api/ecommerce/my-orders/:id — update order status
router.patch("/my-orders/:id", requireAuth, requireSubscription, async (req, res) => {
  const { status } = req.body;
  const validStatuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }
  try {
    const [updated] = await db.update(onlineOrdersTable)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(onlineOrdersTable.id, Number(req.params.id)), eq(onlineOrdersTable.storeId, req.user!.storeId)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Order not found" });
    return res.json(updated);
  } catch (err) {
    req.log.error({ err }, "order status update failed");
    return res.status(500).json({ error: "Failed to update order" });
  }
});

// ─── DISCOUNT CODE ROUTES ─────────────────────────────────────────────────────

// GET /api/ecommerce/discount-codes — list this store's discount codes
router.get("/discount-codes", requireAuth, requireSubscription, async (req, res) => {
  const storeId = req.user!.storeId;
  const codes = await db.select().from(discountCodesTable)
    .where(eq(discountCodesTable.storeId, storeId))
    .orderBy(desc(discountCodesTable.createdAt));
  return res.json(codes.map(c => ({
    ...c, value: Number(c.value),
    minOrderAmount: c.minOrderAmount !== null ? Number(c.minOrderAmount) : null,
  })));
});

// POST /api/ecommerce/discount-codes — create a discount code
router.post("/discount-codes", requireAuth, requireSubscription, async (req, res) => {
  const storeId = req.user!.storeId;
  const { code, discountType, value, minOrderAmount, maxUses, expiresAt } = req.body;
  if (!code || !discountType || !value) return res.status(400).json({ error: "code, discountType and value are required" });
  if (!["percentage", "fixed"].includes(discountType)) return res.status(400).json({ error: "discountType must be percentage or fixed" });
  if (discountType === "percentage" && (Number(value) <= 0 || Number(value) > 100)) {
    return res.status(400).json({ error: "Percentage discount must be between 1 and 100" });
  }
  try {
    const [row] = await db.insert(discountCodesTable).values({
      storeId,
      code: String(code).toUpperCase().trim(),
      discountType,
      value: String(Number(value)),
      minOrderAmount: minOrderAmount ? String(Number(minOrderAmount)) : null,
      maxUses: maxUses ? Number(maxUses) : null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    }).returning();
    return res.status(201).json({ ...row, value: Number(row.value) });
  } catch (err: any) {
    if (err.code === "23505") return res.status(409).json({ error: "A discount code with that name already exists" });
    return res.status(500).json({ error: "Failed to create discount code" });
  }
});

// PATCH /api/ecommerce/discount-codes/:id — toggle active / update
router.patch("/discount-codes/:id", requireAuth, requireSubscription, async (req, res) => {
  const storeId = req.user!.storeId;
  const { isActive } = req.body;
  const [row] = await db.update(discountCodesTable)
    .set({ isActive: Boolean(isActive) })
    .where(and(eq(discountCodesTable.id, Number(req.params.id)), eq(discountCodesTable.storeId, storeId)))
    .returning();
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({ ...row, value: Number(row.value) });
});

// DELETE /api/ecommerce/discount-codes/:id
router.delete("/discount-codes/:id", requireAuth, requireSubscription, async (req, res) => {
  const storeId = req.user!.storeId;
  await db.delete(discountCodesTable)
    .where(and(eq(discountCodesTable.id, Number(req.params.id)), eq(discountCodesTable.storeId, storeId)));
  return res.status(204).send();
});

// POST /api/ecommerce/store/:slug/validate-code — public: validate & apply discount code
router.post("/store/:slug/validate-code", async (req, res) => {
  const { code, orderTotal } = req.body;
  if (!code) return res.status(400).json({ error: "Code is required" });
  try {
    const [store] = await db.select().from(onlineStoresTable)
      .where(and(eq(onlineStoresTable.slug, req.params.slug), eq(onlineStoresTable.isPublished, true)));
    if (!store) return res.status(404).json({ error: "Store not found" });

    const [dc] = await db.select().from(discountCodesTable)
      .where(and(
        eq(discountCodesTable.storeId, store.storeId),
        eq(discountCodesTable.code, String(code).toUpperCase().trim()),
        eq(discountCodesTable.isActive, true),
      ));
    if (!dc) return res.status(404).json({ error: "Invalid or expired discount code" });
    if (dc.expiresAt && dc.expiresAt < new Date()) return res.status(400).json({ error: "This discount code has expired" });
    if (dc.maxUses !== null && dc.usedCount >= dc.maxUses) return res.status(400).json({ error: "This discount code has reached its usage limit" });
    if (dc.minOrderAmount && Number(orderTotal) < Number(dc.minOrderAmount)) {
      return res.status(400).json({ error: `Minimum order amount for this code is ₦${Number(dc.minOrderAmount).toLocaleString()}` });
    }

    const discountAmount = dc.discountType === "percentage"
      ? (Number(orderTotal) * Number(dc.value)) / 100
      : Math.min(Number(dc.value), Number(orderTotal));

    return res.json({
      valid: true,
      discountType: dc.discountType,
      value: Number(dc.value),
      discountAmount: Math.round(discountAmount * 100) / 100,
      finalTotal: Math.max(0, Number(orderTotal) - discountAmount),
    });
  } catch (err) {
    req.log.error({ err }, "discount code validation failed");
    return res.status(500).json({ error: "Failed to validate code" });
  }
});

// ─── ADMIN ROUTES ─────────────────────────────────────────────────────────────

// GET /api/ecommerce/admin/waitlist — super admin sees all waitlist entries
router.get("/admin/waitlist", requireAuth, async (req, res) => {
  if (req.user!.role !== "superadmin" && req.user!.storeId !== 1) {
    return res.status(403).json({ error: "Super admin only" });
  }
  try {
    const rows = await db.execute(sql`
      SELECT * FROM ecommerce_waitlist ORDER BY created_at DESC
    `);
    return res.json(rows.rows);
  } catch (err) {
    req.log.error({ err }, "waitlist fetch failed");
    return res.status(500).json({ error: "Failed to load waitlist" });
  }
});

// GET /api/ecommerce/admin/stores — all online stores
router.get("/admin/stores", requireAuth, async (req, res) => {
  if (req.user!.role !== "superadmin" && req.user!.storeId !== 1) {
    return res.status(403).json({ error: "Super admin only" });
  }
  try {
    const stores = await db.select().from(onlineStoresTable).orderBy(desc(onlineStoresTable.createdAt));
    const withCounts = await Promise.all(stores.map(async (s) => {
      const [pCount] = await db.execute(sql`SELECT COUNT(*) as count FROM online_products WHERE store_id = ${s.storeId}`).then(r => r.rows as any[]);
      const [oCount] = await db.execute(sql`SELECT COUNT(*) as count FROM online_orders WHERE store_id = ${s.storeId}`).then(r => r.rows as any[]);
      return { ...s, productCount: Number(pCount?.count || 0), orderCount: Number(oCount?.count || 0) };
    }));
    return res.json(withCounts);
  } catch (err) {
    req.log.error({ err }, "admin stores fetch failed");
    return res.status(500).json({ error: "Failed to load stores" });
  }
});

export default router;
