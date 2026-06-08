import { Router } from "express";
import { db, storesTable, usersTable, subscriptionsTable, productsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

// All admin routes require auth + superadmin role (we use "admin" role + storeId=1 convention, or set role="superadmin")
router.use(requireAuth);

// Simple super-admin check: first registered user (store id 1) or role === "superadmin"
function isSuperAdmin(req: any) {
  return req.user?.role === "superadmin" || req.user?.storeId === 1;
}

// GET /api/admin/stores
router.get("/stores", async (req, res) => {
  if (!isSuperAdmin(req)) return res.status(403).json({ error: "Super admin only" });

  const stores = await db.select().from(storesTable).orderBy(desc(storesTable.createdAt));
  const storeData = await Promise.all(stores.map(async (store) => {
    const [userCount] = await db.select({ count: sql<number>`cast(count(*) as int)` }).from(usersTable).where(eq(usersTable.storeId, store.id));
    const [latestSub] = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.storeId, store.id)).orderBy(desc(subscriptionsTable.createdAt)).limit(1);
    return {
      id: store.id,
      name: store.name,
      email: store.email,
      plan: store.plan,
      subscriptionStatus: store.subscriptionStatus,
      trialEndsAt: store.trialEndsAt.toISOString(),
      isActive: store.isActive,
      userCount: userCount?.count ?? 0,
      createdAt: store.createdAt.toISOString(),
      latestSubscription: latestSub ? { plan: latestSub.plan, amount: Number(latestSub.amount), startsAt: latestSub.startsAt.toISOString() } : null,
    };
  }));

  return res.json(storeData);
});

// GET /api/admin/stats
router.get("/stats", async (req, res) => {
  if (!isSuperAdmin(req)) return res.status(403).json({ error: "Super admin only" });

  const now = new Date();
  const [totalStores] = await db.select({ count: sql<number>`cast(count(*) as int)` }).from(storesTable);
  const [activeStores] = await db.select({ count: sql<number>`cast(count(*) as int)` }).from(storesTable).where(eq(storesTable.subscriptionStatus, "active"));
  const [trialStores] = await db.select({ count: sql<number>`cast(count(*) as int)` }).from(storesTable).where(eq(storesTable.subscriptionStatus, "trial"));
  const [totalRevenue] = await db.select({ total: sql<number>`coalesce(sum(cast(amount as numeric)), 0)` }).from(subscriptionsTable).where(eq(subscriptionsTable.status, "active"));

  return res.json({
    totalStores: totalStores?.count ?? 0,
    activeSubscriptions: activeStores?.count ?? 0,
    onTrial: trialStores?.count ?? 0,
    totalRevenue: Number(totalRevenue?.total ?? 0),
  });
});

// PATCH /api/admin/stores/:id - update store (activate/deactivate, change plan, extend subscription)
router.patch("/stores/:id", async (req, res) => {
  if (!isSuperAdmin(req)) return res.status(403).json({ error: "Super admin only" });
  const id = Number(req.params.id);
  const { isActive, subscriptionStatus, plan, trialEndsAt } = req.body;
  const update: Record<string, any> = {};
  if (isActive !== undefined) update.isActive = isActive;
  if (subscriptionStatus) update.subscriptionStatus = subscriptionStatus;
  if (plan) update.plan = plan;
  if (trialEndsAt) update.trialEndsAt = new Date(trialEndsAt);
  const [store] = await db.update(storesTable).set(update).where(eq(storesTable.id, id)).returning();
  if (!store) return res.status(404).json({ error: "Not found" });
  return res.json({ id: store.id, name: store.name, plan: store.plan, subscriptionStatus: store.subscriptionStatus, trialEndsAt: store.trialEndsAt.toISOString(), isActive: store.isActive });
});

// DELETE /api/admin/stores/:id/products - clear all products for a specific store only
router.delete("/stores/:id/products", async (req, res) => {
  if (!isSuperAdmin(req)) return res.status(403).json({ error: "Super admin only" });
  const storeId = Number(req.params.id);
  if (!storeId || isNaN(storeId)) return res.status(400).json({ error: "Invalid store id" });
  const result = await db.delete(productsTable).where(eq(productsTable.storeId, storeId)).returning({ id: productsTable.id });
  return res.json({ deleted: result.length });
});

// DELETE /api/admin/stores/:id - permanently delete a store and all its data
router.delete("/stores/:id", async (req, res) => {
  if (!isSuperAdmin(req)) return res.status(403).json({ error: "Super admin only" });
  const storeId = Number(req.params.id);
  if (!storeId || isNaN(storeId)) return res.status(400).json({ error: "Invalid store id" });
  const [store] = await db.select({ name: storesTable.name, email: storesTable.email }).from(storesTable).where(eq(storesTable.id, storeId));
  if (!store) return res.status(404).json({ error: "Store not found" });
  if (store.email === "demo@retailpulsepos.com") return res.status(400).json({ error: "Cannot delete the demo store" });
  if (store.email === "admin@retailpulsepos.com") return res.status(400).json({ error: "Cannot delete the platform admin account" });

  // Cascade delete all store data in dependency order
  await db.execute(sql`DELETE FROM gift_registry_items WHERE registry_id IN (SELECT id FROM gift_registries WHERE store_id = ${storeId})`);
  await db.execute(sql`DELETE FROM gift_registries WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM online_order_items WHERE order_id IN (SELECT id FROM online_orders WHERE store_id = ${storeId})`);
  await db.execute(sql`DELETE FROM online_orders WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM online_products WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM discount_codes WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM online_stores WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE store_id = ${storeId})`);
  await db.execute(sql`DELETE FROM sales WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM purchase_items WHERE purchase_id IN (SELECT id FROM purchases WHERE store_id = ${storeId})`);
  await db.execute(sql`DELETE FROM purchases WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM returns WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM expenses WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM attendance WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM checklist_logs WHERE checklist_id IN (SELECT id FROM checklists WHERE store_id = ${storeId})`);
  await db.execute(sql`DELETE FROM checklists WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM fund_transfers WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM payments WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM gift_vouchers WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM staff WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM suppliers WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM products WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM categories WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM customers WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM subscriptions WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM sms_logs WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM sms_topups WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM sms_credits WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM users WHERE store_id = ${storeId}`);
  await db.execute(sql`DELETE FROM stores WHERE id = ${storeId}`);

  return res.json({ success: true, deleted: store.name });
});

export default router;
