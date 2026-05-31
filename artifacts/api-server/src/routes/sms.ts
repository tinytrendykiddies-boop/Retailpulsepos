import { Router } from "express";
import { db, smsLogsTable, smsCreditsTable, smsTopupsTable, customersTable } from "@workspace/db";
import { and, eq, desc, sql } from "drizzle-orm";

const router = Router();

const TERMII_API_URL = "https://v3.api.termii.com/api";
const CREDIT_PRICE_PER_SMS = 3; // ₦3 per SMS top-up
const PLAN_ALLOWANCES: Record<string, number> = {
  trial: 0,
  basic: 0,
  pro: 1000,
  enterprise: 2000,
};

function getApiKey() { return process.env.TERMII_API_KEY || ""; }
function getSenderId() { return process.env.TERMII_SENDER_ID || "RetailPulse"; }

async function getOrCreateCredits(storeId: number, plan: string) {
  const [existing] = await db.select().from(smsCreditsTable).where(eq(smsCreditsTable.storeId, storeId));
  if (existing) return existing;
  const allowance = PLAN_ALLOWANCES[plan] ?? 0;
  const now = new Date();
  const resetAt = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [created] = await db.insert(smsCreditsTable).values({
    storeId,
    balance: allowance,
    monthlyAllowance: allowance,
    allowanceResetAt: resetAt,
    totalSent: 0,
  }).returning();
  return created;
}

async function refreshMonthlyAllowance(storeId: number, plan: string) {
  const [credits] = await db.select().from(smsCreditsTable).where(eq(smsCreditsTable.storeId, storeId));
  if (!credits) return;
  const now = new Date();
  if (credits.allowanceResetAt && now >= credits.allowanceResetAt) {
    const allowance = PLAN_ALLOWANCES[plan] ?? 0;
    const nextReset = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    await db.update(smsCreditsTable).set({
      balance: credits.balance + allowance,
      monthlyAllowance: allowance,
      allowanceResetAt: nextReset,
      updatedAt: now,
    }).where(eq(smsCreditsTable.storeId, storeId));
  }
}

// GET /api/sms/credits — get credit balance + usage
router.get("/credits", async (req, res) => {
  const storeId = req.user!.storeId;
  const plan = req.store?.plan ?? "basic";
  await refreshMonthlyAllowance(storeId, plan);
  const credits = await getOrCreateCredits(storeId, plan);
  const allowance = PLAN_ALLOWANCES[plan] ?? 0;
  return res.json({
    balance: credits.balance,
    totalSent: credits.totalSent,
    monthlyAllowance: allowance,
    allowanceResetAt: credits.allowanceResetAt?.toISOString() ?? null,
    creditPricePerSms: CREDIT_PRICE_PER_SMS,
    isEnabled: allowance > 0,
    plan,
    senderName: credits.senderName ?? null,
  });
});

// PATCH /api/sms/sender — update the store's custom SMS sender name
router.patch("/sender", async (req, res) => {
  const storeId = req.user!.storeId;
  const plan = req.store?.plan ?? "basic";
  const { senderName } = req.body as { senderName?: string };
  // Allow empty/null to reset to platform default
  const trimmed = senderName ? senderName.trim().replace(/\s+/g, "").slice(0, 11) : null;
  await getOrCreateCredits(storeId, plan);
  await db.update(smsCreditsTable).set({ senderName: trimmed, updatedAt: new Date() })
    .where(eq(smsCreditsTable.storeId, storeId));
  return res.json({ senderName: trimmed });
});

// GET /api/sms/logs — SMS send history
router.get("/logs", async (req, res) => {
  const storeId = req.user!.storeId;
  const logs = await db.select().from(smsLogsTable)
    .where(eq(smsLogsTable.storeId, storeId))
    .orderBy(desc(smsLogsTable.sentAt))
    .limit(100);
  return res.json(logs.map(l => ({
    id: l.id,
    recipients: l.recipients,
    message: l.message,
    template: l.template ?? null,
    senderId: l.senderId,
    status: l.status,
    creditsUsed: l.creditsUsed,
    sentAt: l.sentAt.toISOString(),
  })));
});

// GET /api/sms/customers — customers with phone numbers for SMS targeting
router.get("/customers", async (req, res) => {
  const storeId = req.user!.storeId;
  const customers = await db.select({
    id: customersTable.id,
    name: customersTable.name,
    phone: customersTable.phone,
  }).from(customersTable).where(and(eq(customersTable.storeId, storeId), sql`${customersTable.phone} IS NOT NULL AND ${customersTable.phone} != ''`));
  return res.json(customers);
});

// POST /api/sms/send — send bulk SMS via Termii
router.post("/send", async (req, res) => {
  const storeId = req.user!.storeId;
  const plan = req.store?.plan ?? "basic";
  const allowance = PLAN_ALLOWANCES[plan] ?? 0;

  if (allowance === 0) {
    return res.status(403).json({ error: "SMS is available on Pro and Enterprise plans only." });
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(503).json({ error: "SMS service not configured. Please add TERMII_API_KEY." });
  }

  const { message, phoneNumbers, template } = req.body as {
    message: string;
    phoneNumbers: string[];
    template?: string;
  };

  if (!message || !message.trim()) return res.status(400).json({ error: "Message is required" });
  if (!Array.isArray(phoneNumbers) || phoneNumbers.length === 0) return res.status(400).json({ error: "At least one phone number required" });
  if (message.length > 160) return res.status(400).json({ error: "Message must be 160 characters or less" });

  // Prepend store name so recipients always know who sent the message.
  // Skip if the message already starts with the store name (e.g. typed manually).
  const storeName = req.store?.name ?? "";
  const prefix = storeName ? `[${storeName}] ` : "";
  const outgoingMessage = (storeName && !message.startsWith(`[${storeName}]`) && !message.startsWith(storeName))
    ? `${prefix}${message}`
    : message;

  const credits = await getOrCreateCredits(storeId, plan);
  const creditsNeeded = phoneNumbers.length;

  if (credits.balance < creditsNeeded) {
    return res.status(402).json({
      error: `Insufficient SMS credits. You have ${credits.balance} credits but need ${creditsNeeded}.`,
      balance: credits.balance,
      needed: creditsNeeded,
    });
  }

  const senderId = credits.senderName || getSenderId();
  let termiiMessageId: string | null = null;
  let status = "sent";
  let termiiError: string | null = null;

  try {
    // Normalise Nigerian phone numbers to E.164-like international format (234XXXXXXXXXX = 13 digits)
    const normalised: string[] = [];
    const skipped: string[] = [];
    for (const n of phoneNumbers) {
      const digits = n.replace(/\D/g, "");
      let intl: string | null = null;
      if (digits.startsWith("234") && digits.length === 13) intl = digits;             // already international
      else if (digits.startsWith("0") && digits.length === 11) intl = "234" + digits.slice(1); // 0XXXXXXXXXX → 234XXXXXXXXXX
      else if (!digits.startsWith("0") && !digits.startsWith("234") && digits.length === 10) intl = "234" + digits; // XXXXXXXXXX → 234XXXXXXXXXX
      if (intl) normalised.push(intl);
      else skipped.push(n);
    }
    if (skipped.length > 0) req.log.warn({ skipped }, "Phone numbers skipped (could not normalise to international format)");

    if (normalised.length === 0) {
      return res.status(400).json({ error: "No valid phone numbers after normalisation." });
    }

    // Termii bulk endpoint has a ~10 recipient limit — chunk into batches of 10
    const BATCH_SIZE = 10;
    const chunks: string[][] = [];
    for (let i = 0; i < normalised.length; i += BATCH_SIZE) {
      chunks.push(normalised.slice(i, i + BATCH_SIZE));
    }

    req.log.info({ total: normalised.length, batches: chunks.length }, "Sending SMS in batches");

    for (const chunk of chunks) {
      const endpoint = chunk.length === 1
        ? `${TERMII_API_URL}/sms/send`
        : `${TERMII_API_URL}/sms/send/bulk`;

      const body = {
        api_key: apiKey,
        to: chunk.length === 1 ? chunk[0] : chunk,
        from: senderId,
        sms: outgoingMessage,
        type: "plain",
        channel: "generic",
      };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const raw = await response.text();
      req.log.info({ termiiStatus: response.status, termiiBody: raw, batchSize: chunk.length }, "Termii batch response");

      let data: { message_id?: string; message_id_str?: string; code?: string; message?: string } = {};
      try { data = JSON.parse(raw); } catch { /* non-JSON */ }

      if (!termiiMessageId) termiiMessageId = data.message_id_str ?? data.message_id ?? null;

      if (!response.ok || (data.code && data.code !== "ok")) {
        status = "failed";
        termiiError = data.message ?? `HTTP ${response.status}`;
        req.log.warn({ termiiError, termiiBody: raw }, "Termii batch failed");
        break; // stop sending further batches on first failure
      }

      // Small pause between batches to avoid rate-limiting
      if (chunks.length > 1) await new Promise(r => setTimeout(r, 300));
    }
  } catch (err) {
    status = "failed";
    termiiError = String(err);
    req.log.error({ err }, "Termii SMS send exception");
  }

  const creditsUsed = status === "failed" ? 0 : creditsNeeded;

  // Log the send
  await db.insert(smsLogsTable).values({
    storeId,
    recipients: phoneNumbers.length,
    message,
    template: template ?? null,
    senderId,
    status,
    termiiMessageId,
    creditsUsed,
    sentAt: new Date(),
  });

  // Deduct credits if successful
  if (creditsUsed > 0) {
    await db.update(smsCreditsTable).set({
      balance: sql`${smsCreditsTable.balance} - ${creditsUsed}`,
      totalSent: sql`${smsCreditsTable.totalSent} + ${creditsUsed}`,
      updatedAt: new Date(),
    }).where(eq(smsCreditsTable.storeId, storeId));
  }

  return res.json({
    status,
    recipients: phoneNumbers.length,
    creditsUsed,
    remainingBalance: credits.balance - creditsUsed,
    message: status === "sent"
      ? `SMS sent to ${phoneNumbers.length} recipient${phoneNumbers.length > 1 ? "s" : ""}`
      : termiiError ? `SMS failed: ${termiiError}` : "SMS failed to send",
  });
});

// POST /api/sms/topup — buy extra SMS credits (₦3 each, via Paystack)
router.post("/topup", async (req, res) => {
  const storeId = req.user!.storeId;
  const plan = req.store?.plan ?? "basic";
  const allowance = PLAN_ALLOWANCES[plan] ?? 0;
  if (allowance === 0) return res.status(403).json({ error: "SMS top-up is available on Pro and Enterprise plans only." });

  const { credits, callbackUrl } = req.body;
  const creditCount = Number(credits);
  if (!creditCount || creditCount < 10) return res.status(400).json({ error: "Minimum top-up is 10 credits" });

  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) return res.status(503).json({ error: "Payment not configured" });

  const amountKobo = creditCount * CREDIT_PRICE_PER_SMS * 100;

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: req.user!.email,
      amount: amountKobo,
      currency: "NGN",
      metadata: { storeId, credits: creditCount, topupType: "sms" },
      callback_url: callbackUrl || `${process.env.APP_URL}/sms`,
    }),
  });

  const data = await response.json() as { status: boolean; data?: { authorization_url: string; reference: string } };
  if (!data.status || !data.data) return res.status(500).json({ error: "Failed to initialize payment" });

  return res.json({ paymentUrl: data.data.authorization_url, reference: data.data.reference, amount: creditCount * CREDIT_PRICE_PER_SMS });
});

// POST /api/sms/topup/verify — verify top-up payment and credit account
router.post("/topup/verify", async (req, res) => {
  const { reference } = req.body;
  if (!reference) return res.status(400).json({ error: "Reference required" });

  const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
  if (!PAYSTACK_SECRET) return res.status(503).json({ error: "Payment not configured" });

  const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
  });
  const data = await response.json() as { status: boolean; data?: { status: string; metadata?: { storeId?: number; credits?: number; topupType?: string } } };

  if (!data.status || data.data?.status !== "success") return res.status(400).json({ error: "Payment not successful" });
  if (data.data?.metadata?.topupType !== "sms") return res.status(400).json({ error: "Invalid payment type" });

  const { storeId, credits } = data.data.metadata as { storeId: number; credits: number };
  const creditCount = Number(credits);
  const amount = creditCount * CREDIT_PRICE_PER_SMS;

  await db.insert(smsTopupsTable).values({
    storeId,
    credits: creditCount,
    amountPaid: String(amount),
    paystackReference: reference,
  });

  const existing = await db.select().from(smsCreditsTable).where(eq(smsCreditsTable.storeId, storeId));
  if (existing.length > 0) {
    await db.update(smsCreditsTable).set({
      balance: sql`${smsCreditsTable.balance} + ${creditCount}`,
      updatedAt: new Date(),
    }).where(eq(smsCreditsTable.storeId, storeId));
  } else {
    await db.insert(smsCreditsTable).values({ storeId, balance: creditCount, totalSent: 0, monthlyAllowance: 0 });
  }

  return res.json({ success: true, creditsAdded: creditCount });
});

export default router;
