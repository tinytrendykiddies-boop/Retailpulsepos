import { Router } from "express";
import { db, storesTable, subscriptionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

const PLANS = [
  {
    id: "basic",
    name: "Basic",
    price: 7500,
    currency: "NGN",
    description: "Perfect for small shops",
    features: ["1,000 product limit", "Sales & Inventory", "Basic Reports", "1 Staff Account", "50-product CSV import"],
    paystackPlanCode: process.env.PAYSTACK_BASIC_PLAN_CODE || "",
  },
  {
    id: "pro",
    name: "Pro",
    price: 12000,
    currency: "NGN",
    description: "For growing businesses",
    features: ["1,500 product limit", "Full POS Features", "P&L Analytics", "5 Staff Accounts", "50-product CSV import"],
    paystackPlanCode: process.env.PAYSTACK_PRO_PLAN_CODE || "",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 28000,
    currency: "NGN",
    description: "For large operations",
    features: ["Unlimited products", "Unlimited Staff", "Bulk CSV/Excel Import", "Attendance & Checklists", "PDF/Excel Export", "Advanced Analytics", "Priority Support"],
    paystackPlanCode: process.env.PAYSTACK_ENTERPRISE_PLAN_CODE || "",
  },
];

// GET /api/subscriptions/plans
router.get("/plans", (req, res) => {
  return res.json(PLANS.map(p => ({ ...p, paystackPlanCode: undefined })));
});

// GET /api/subscriptions/status
router.get("/status", requireAuth, async (req, res) => {
  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, req.user!.storeId));
  if (!store) return res.status(404).json({ error: "Store not found" });

  const now = new Date();
  const trialActive = store.subscriptionStatus === "trial" && store.trialEndsAt > now;
  const trialDaysLeft = trialActive ? Math.ceil((store.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0;

  const [latestSub] = await db.select().from(subscriptionsTable)
    .where(eq(subscriptionsTable.storeId, store.id))
    .orderBy(desc(subscriptionsTable.createdAt))
    .limit(1);

  return res.json({
    subscriptionStatus: store.subscriptionStatus,
    plan: store.plan,
    trialEndsAt: store.trialEndsAt.toISOString(),
    trialActive,
    trialDaysLeft,
    isActive: trialActive || store.subscriptionStatus === "active",
    latestSubscription: latestSub ? {
      plan: latestSub.plan,
      status: latestSub.status,
      amount: Number(latestSub.amount),
      startsAt: latestSub.startsAt.toISOString(),
      endsAt: latestSub.endsAt?.toISOString() ?? null,
    } : null,
  });
});

// POST /api/subscriptions/initialize - start Paystack payment
router.post("/initialize", requireAuth, async (req, res) => {
  const { planId, callbackUrl } = req.body;
  if (!planId) return res.status(400).json({ error: "planId required" });

  const plan = PLANS.find(p => p.id === planId);
  if (!plan) return res.status(400).json({ error: "Invalid plan" });

  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) {
    return res.status(500).json({ error: "Paystack not configured" });
  }

  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, req.user!.storeId));

  try {
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: req.user!.email,
        amount: plan.price * 100, // Paystack uses kobo
        currency: "NGN",
        plan: plan.paystackPlanCode || undefined,
        metadata: {
          storeId: req.user!.storeId,
          planId,
          userId: req.user!.userId,
        },
        callback_url: callbackUrl || `${process.env.APP_URL}/subscription/verify`,
      }),
    });

    const data = await response.json() as any;
    if (!data.status) return res.status(400).json({ error: data.message || "Payment initialization failed" });

    return res.json({
      authorizationUrl: data.data.authorization_url,
      accessCode: data.data.access_code,
      reference: data.data.reference,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to initialize payment" });
  }
});

// GET /api/subscriptions/verify/:reference
router.get("/verify/:reference", requireAuth, async (req, res) => {
  const { reference } = req.params;
  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) return res.status(500).json({ error: "Paystack not configured" });

  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
    });
    const data = await response.json() as any;

    if (!data.status || data.data.status !== "success") {
      return res.status(400).json({ error: "Payment not successful" });
    }

    const { storeId, planId } = data.data.metadata;
    const plan = PLANS.find(p => p.id === planId);
    if (!plan) return res.status(400).json({ error: "Invalid plan in payment metadata" });

    const startsAt = new Date();
    const endsAt = new Date(startsAt);
    endsAt.setMonth(endsAt.getMonth() + 1);

    // Record subscription
    const subRecord: typeof subscriptionsTable.$inferInsert = {
      storeId: Number(storeId),
      plan: String(planId),
      status: "active",
      amount: String(plan.price),
      paystackReference: String(reference),
      paystackSubscriptionCode: data.data.subscription_code ? String(data.data.subscription_code) : null,
      startsAt,
      endsAt,
    };
    await db.insert(subscriptionsTable).values(subRecord);

    // Update store
    await db.update(storesTable).set({
      plan: planId,
      subscriptionStatus: "active",
      paystackCustomerCode: (data.data.customer?.customer_code as string | null) || null,
      paystackSubscriptionCode: (data.data.subscription_code as string | null) || null,
    }).where(eq(storesTable.id, Number(storeId)));

    return res.json({ success: true, plan: planId });
  } catch (err) {
    return res.status(500).json({ error: "Verification failed" });
  }
});

// POST /api/subscriptions/webhook
router.post("/webhook", async (req, res) => {
  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) return res.sendStatus(200);

  // Verify webhook signature
  const crypto = await import("crypto");
  const hash = crypto.createHmac("sha512", PAYSTACK_SECRET).update(JSON.stringify(req.body)).digest("hex");
  if (hash !== req.headers["x-paystack-signature"]) return res.sendStatus(400);

  const event = req.body;

  if (event.event === "subscription.disable" || event.event === "subscription.not_renew") {
    const storeId = event.data.metadata?.storeId;
    if (storeId) {
      await db.update(storesTable).set({ subscriptionStatus: "expired" }).where(eq(storesTable.id, Number(storeId)));
    }
  }

  if (event.event === "charge.success" && event.data.metadata?.storeId) {
    const storeId = Number(event.data.metadata.storeId);
    const planId = event.data.metadata.planId;
    const plan = PLANS.find(p => p.id === planId);
    if (plan) {
      const startsAt = new Date();
      const endsAt = new Date(startsAt);
      endsAt.setMonth(endsAt.getMonth() + 1);
      await db.insert(subscriptionsTable).values({
        storeId,
        plan: planId,
        status: "active",
        amount: String(plan.price),
        paystackReference: event.data.reference,
        startsAt,
        endsAt,
      });
      await db.update(storesTable).set({ plan: planId, subscriptionStatus: "active" }).where(eq(storesTable.id, storeId));
    }
  }

  return res.sendStatus(200);
});

export default router;
