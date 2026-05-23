import { Router } from "express";
import { db, storesTable, subscriptionsTable } from "@workspace/db";
import { eq, desc, and, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

const ANNUAL_MULTIPLIER = 10;
const QUARTERLY_MULTIPLIER = 3;

function getCycleMultiplier(cycle: string): number {
  if (cycle === "annual") return ANNUAL_MULTIPLIER;
  if (cycle === "quarterly") return QUARTERLY_MULTIPLIER;
  return 1;
}

function addCyclePeriod(date: Date, cycle: string): void {
  if (cycle === "annual") date.setFullYear(date.getFullYear() + 1);
  else if (cycle === "quarterly") date.setMonth(date.getMonth() + 3);
  else date.setMonth(date.getMonth() + 1);
}

const PLAN_UPGRADE: Record<string, string> = {
  basic: "pro",
  pro: "enterprise",
  enterprise: "enterprise",
};

const PLANS = [
  {
    id: "basic",
    name: "Basic",
    price: 7500,
    currency: "NGN",
    description: "Perfect for small shops",
    features: ["1,500 product limit", "Sales & Inventory", "P&L Reports", "Basic Reports", "1 Staff Account", "1,500-product CSV import"],
    paystackPlanCode: process.env.PAYSTACK_BASIC_PLAN_CODE || "",
  },
  {
    id: "pro",
    name: "Pro",
    price: 12000,
    currency: "NGN",
    description: "For growing businesses",
    features: ["2,500 product limit", "Full POS Features", "P&L Analytics", "5 Staff Accounts", "2,500-product CSV import"],
    paystackPlanCode: process.env.PAYSTACK_PRO_PLAN_CODE || "",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 28000,
    currency: "NGN",
    description: "For large operations",
    features: ["Unlimited products", "Unlimited Staff", "Unlimited CSV/Excel Import", "Attendance & Checklists", "PDF/Excel Export", "Advanced Analytics", "Priority Support"],
    paystackPlanCode: process.env.PAYSTACK_ENTERPRISE_PLAN_CODE || "",
  },
];

async function countAnnualSubscribers(): Promise<number> {
  const [result] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(subscriptionsTable)
    .where(and(eq(subscriptionsTable.billingCycle, "annual"), eq(subscriptionsTable.status, "active")));
  return result?.count ?? 0;
}

// GET /api/subscriptions/plans
router.get("/plans", (_req, res) => {
  return res.json(PLANS.map(p => ({ ...p, paystackPlanCode: undefined })));
});

// GET /api/subscriptions/annual-promo
router.get("/annual-promo", async (_req, res) => {
  const count = await countAnnualSubscribers();
  return res.json({ total: 100, count, remaining: Math.max(0, 100 - count) });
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
      billingCycle: latestSub.billingCycle,
      status: latestSub.status,
      amount: Number(latestSub.amount),
      startsAt: latestSub.startsAt.toISOString(),
      endsAt: latestSub.endsAt?.toISOString() ?? null,
    } : null,
  });
});

// POST /api/subscriptions/initialize - start Paystack payment
router.post("/initialize", requireAuth, async (req, res) => {
  const { planId, callbackUrl, billingCycle = "monthly" } = req.body;
  if (!planId) return res.status(400).json({ error: "planId required" });

  const plan = PLANS.find(p => p.id === planId);
  if (!plan) return res.status(400).json({ error: "Invalid plan" });

  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) {
    return res.status(500).json({ error: "Paystack not configured" });
  }

  const amount = plan.price * getCycleMultiplier(billingCycle);

  try {
    const body: Record<string, unknown> = {
      email: req.user!.email,
      amount: amount * 100,
      currency: "NGN",
      metadata: {
        storeId: req.user!.storeId,
        planId,
        userId: req.user!.userId,
        billingCycle,
      },
      callback_url: callbackUrl || `${process.env.APP_URL}/subscribe`,
    };

    // Only attach recurring plan code for monthly subscriptions
    if (billingCycle === "monthly" && plan.paystackPlanCode) {
      body.plan = plan.paystackPlanCode;
    }

    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json() as any;
    if (!data.status) return res.status(400).json({ error: data.message || "Payment initialization failed" });

    return res.json({
      authorizationUrl: data.data.authorization_url,
      accessCode: data.data.access_code,
      reference: data.data.reference,
    });
  } catch {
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

    const { storeId, planId, billingCycle = "monthly" } = data.data.metadata;
    const plan = PLANS.find(p => p.id === planId);
    if (!plan) return res.status(400).json({ error: "Invalid plan in payment metadata" });

    const startsAt = new Date();
    const endsAt = new Date(startsAt);
    addCyclePeriod(endsAt, billingCycle);

    // First-100 annual upgrade: annual only
    let effectivePlan = planId as string;
    if (billingCycle === "annual") {
      const annualCount = await countAnnualSubscribers();
      if (annualCount < 100) {
        effectivePlan = PLAN_UPGRADE[planId] ?? planId;
      }
    }

    await db.insert(subscriptionsTable).values({
      storeId: Number(storeId),
      plan: effectivePlan,
      billingCycle,
      status: "active",
      amount: String(plan.price * getCycleMultiplier(billingCycle)),
      paystackReference: String(reference),
      paystackSubscriptionCode: data.data.subscription_code ? String(data.data.subscription_code) : null,
      startsAt,
      endsAt,
    });

    await db.update(storesTable).set({
      plan: effectivePlan,
      subscriptionStatus: "active",
      paystackCustomerCode: (data.data.customer?.customer_code as string | null) || null,
      paystackSubscriptionCode: (data.data.subscription_code as string | null) || null,
    }).where(eq(storesTable.id, Number(storeId)));

    const upgraded = effectivePlan !== planId;
    return res.json({ success: true, plan: effectivePlan, upgraded, originalPlan: planId });
  } catch {
    return res.status(500).json({ error: "Verification failed" });
  }
});

// POST /api/subscriptions/webhook
router.post("/webhook", async (req, res) => {
  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) return res.sendStatus(200);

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
    const planId = event.data.metadata.planId as string;
    const billingCycle: string = event.data.metadata.billingCycle ?? "monthly";
    const plan = PLANS.find(p => p.id === planId);

    if (plan) {
      const startsAt = new Date();
      const endsAt = new Date(startsAt);
      addCyclePeriod(endsAt, billingCycle);

      let effectivePlan = planId;
      if (billingCycle === "annual") {
        const annualCount = await countAnnualSubscribers();
        if (annualCount < 100) {
          effectivePlan = PLAN_UPGRADE[planId] ?? planId;
        }
      }

      await db.insert(subscriptionsTable).values({
        storeId,
        plan: effectivePlan,
        billingCycle,
        status: "active",
        amount: String(plan.price * getCycleMultiplier(billingCycle)),
        paystackReference: event.data.reference,
        startsAt,
        endsAt,
      });
      await db.update(storesTable).set({ plan: effectivePlan, subscriptionStatus: "active" }).where(eq(storesTable.id, storeId));
    }
  }

  return res.sendStatus(200);
});

export default router;
