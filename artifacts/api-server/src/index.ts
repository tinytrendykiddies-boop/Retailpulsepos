import app from "./app";
import { logger } from "./lib/logger";
import { db, storesTable, usersTable, salesTable, saleItemsTable, productsTable, expensesTable } from "@workspace/db";
import { and, eq, gte, inArray, lte, sql, sum, count } from "drizzle-orm";
import { sendSubscriptionExpiryReminder, sendDailySummaryEmail, sendAdminExpiryAlert } from "./lib/email";

async function runMigrations() {
  // Add sender_name column to sms_credits if it doesn't exist yet
  await db.execute(sql`ALTER TABLE sms_credits ADD COLUMN IF NOT EXISTS sender_name text`);
  // Clear any custom sender names — only the platform-registered sender ID works with Termii
  await db.execute(sql`UPDATE sms_credits SET sender_name = NULL WHERE sender_name IS NOT NULL`);
  // Gift vouchers table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS gift_vouchers (
      id serial PRIMARY KEY,
      store_id integer NOT NULL,
      code text NOT NULL,
      value numeric(12,2) NOT NULL,
      balance numeric(12,2) NOT NULL,
      note text,
      status text NOT NULL DEFAULT 'active',
      expires_at timestamp,
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  // Custom receipt prefix + sequential counter per store
  await db.execute(sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS receipt_prefix text`);
  await db.execute(sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS receipt_counter integer NOT NULL DEFAULT 0`);
  // Keep the demo account on enterprise forever
  await db.execute(sql`
    UPDATE stores SET plan = 'enterprise', subscription_status = 'active',
      trial_ends_at = NOW() + INTERVAL '10 years'
    WHERE email = 'demo@retailpulsepos.com'
  `);
  // Gift registry tables
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS gift_registries (
      id serial PRIMARY KEY,
      store_id integer NOT NULL DEFAULT 1,
      registrant_name text NOT NULL,
      partner_name text,
      event_type text NOT NULL,
      event_date text,
      registry_code text NOT NULL UNIQUE,
      phone text,
      email text,
      notes text,
      status text NOT NULL DEFAULT 'active',
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS gift_registry_items (
      id serial PRIMARY KEY,
      registry_id integer NOT NULL REFERENCES gift_registries(id) ON DELETE CASCADE,
      product_id integer NOT NULL REFERENCES products(id),
      quantity_requested integer NOT NULL DEFAULT 1,
      quantity_fulfilled integer NOT NULL DEFAULT 0,
      notes text,
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  // One-time: set known temp password for olaide.adedayo@yahoo.com (superadmin, SMTP reset unavailable)
  // Temp password: RetailPulse@2026  — user must change after first login
  const _tempHash = "$2b$10$6W8lcB4tnVzmPyDqJG5dquFGdmFly/rTnGnKjvVA1VyedTr4lx93O";
  await db.update(usersTable).set({ passwordHash: _tempHash }).where(eq(usersTable.email, "olaide.adedayo@yahoo.com"));
  // Create dedicated superadmin account (admin-only, no store data mixed in)
  // Login: admin@retailpulsepos.com / Admin@RetailPulse1
  const existingAdminStore = await db.select({ id: storesTable.id }).from(storesTable).where(eq(storesTable.email, "admin@retailpulsepos.com"));
  if (existingAdminStore.length === 0) {
    const [adminStore] = await db.insert(storesTable).values({
      name: "RetailPulse Admin",
      email: "admin@retailpulsepos.com",
      plan: "enterprise",
      subscriptionStatus: "active",
      trialEndsAt: new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000),
      isActive: true,
    }).returning({ id: storesTable.id });
    await db.insert(usersTable).values({
      name: "Super Admin",
      email: "admin@retailpulsepos.com",
      passwordHash: "$2b$10$MW6IjZcIVGLvbm2p9WJa2urSB6K6DcLMMNAysZdwLmPXV4XzBliaS",
      role: "superadmin",
      storeId: adminStore.id,
    });
  } else {
    // Ensure the admin account stays on enterprise forever
    await db.update(storesTable).set({ plan: "enterprise", subscriptionStatus: "active", trialEndsAt: new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000) }).where(eq(storesTable.email, "admin@retailpulsepos.com"));
  }
  // Extend WING frozen foods trial by 30 days (one-time, only if currently expired or expiring soon)
  await db.execute(sql`
    UPDATE stores
    SET subscription_status = 'trial',
        trial_ends_at = NOW() + INTERVAL '30 days'
    WHERE email = 'tosinawobiyi@gmail.com'
      AND trial_ends_at < NOW() + INTERVAL '25 days'
  `);
  // Backfill referral codes for any store that doesn't have one yet
  await backfillReferralCodes();
}

async function backfillReferralCodes() {
  const stores = await db
    .select({ id: storesTable.id, name: storesTable.name })
    .from(storesTable)
    .where(sql`${storesTable.referralCode} IS NULL OR ${storesTable.referralCode} = ''`);

  for (const store of stores) {
    const initials = store.name
      .split(/\s+/)
      .filter((w: string) => w.length > 0)
      .map((w: string) => w.replace(/[^a-zA-Z]/g, "")[0]?.toUpperCase() ?? "")
      .join("")
      .replace(/[^A-Z]/g, "")
      .slice(0, 3) || "RP";

    let code: string;
    let attempts = 0;
    do {
      const digits = String(1000 + Math.floor(Math.random() * 9000));
      code = `${initials}${digits}`;
      const [clash] = await db
        .select({ id: storesTable.id })
        .from(storesTable)
        .where(eq(storesTable.referralCode, code));
      if (!clash) break;
      attempts++;
    } while (attempts < 20);

    await db.update(storesTable).set({ referralCode: code! }).where(eq(storesTable.id, store.id));
    logger.info({ storeId: store.id, storeName: store.name, code }, "Backfilled referral code");
  }
}

async function checkSubscriptionExpiry() {
  try {
    const now = new Date();
    const in9days = new Date(now.getTime() + 9 * 24 * 60 * 60 * 1000);
    const in11days = new Date(now.getTime() + 11 * 24 * 60 * 60 * 1000);

    // ── 1. Auto-mark stores that have actually expired ──────────────────────
    const justExpired = await db.select().from(storesTable).where(
      and(
        lte(storesTable.trialEndsAt, now),
        sql`${storesTable.subscriptionStatus} IN ('trial', 'active')`,
        sql`${storesTable.email} NOT IN ('demo@retailpulsepos.com', 'admin@retailpulsepos.com')`
      )
    );
    if (justExpired.length > 0) {
      const expiredIds = justExpired.map(s => s.id);
      await db.update(storesTable)
        .set({ subscriptionStatus: "expired" })
        .where(inArray(storesTable.id, expiredIds));
      logger.info({ count: justExpired.length, ids: expiredIds }, "Auto-marked stores as expired");

      // Notify platform admin
      const [adminStore] = await db.select({ id: storesTable.id }).from(storesTable).where(eq(storesTable.email, "admin@retailpulsepos.com"));
      if (adminStore) {
        const [adminUser] = await db.select({ email: usersTable.email }).from(usersTable).where(
          and(eq(usersTable.storeId, adminStore.id), eq(usersTable.role, "superadmin"))
        );
        if (adminUser) {
          await sendAdminExpiryAlert({
            adminEmail: adminUser.email,
            expiredStores: justExpired.map(s => ({
              name: s.name, email: s.email, plan: s.plan, expiredAt: s.trialEndsAt,
            })),
          });
        }
      }
    }

    // ── 2. Send reminders to stores expiring in ~10 days ────────────────────
    // Trial stores expiring in ~10 days
    const expiringTrials = await db.select().from(storesTable).where(
      and(
        eq(storesTable.subscriptionStatus, "trial"),
        gte(storesTable.trialEndsAt, in9days),
        lte(storesTable.trialEndsAt, in11days)
      )
    );
    for (const store of expiringTrials) {
      if (store.email === "demo@retailpulsepos.com") continue;
      const [admin] = await db.select().from(usersTable).where(
        and(eq(usersTable.storeId, store.id), eq(usersTable.role, "admin"))
      );
      if (!admin) continue;
      const daysLeft = Math.max(1, Math.ceil((store.trialEndsAt.getTime() - now.getTime()) / 86400000));
      await sendSubscriptionExpiryReminder({
        name: admin.name, email: admin.email, storeName: store.name,
        plan: "trial", expiresAt: store.trialEndsAt, daysLeft, isTrialExpiry: true,
      });
      logger.info({ storeId: store.id, daysLeft }, "Sent trial expiry reminder");
    }

    // Active subscribed stores with upcoming renewal end
    const expiringSubscribed = await db.select().from(storesTable).where(
      and(
        eq(storesTable.subscriptionStatus, "active"),
        gte(storesTable.trialEndsAt, in9days),
        lte(storesTable.trialEndsAt, in11days)
      )
    );
    for (const store of expiringSubscribed) {
      if (store.email === "demo@retailpulsepos.com") continue;
      const [admin] = await db.select().from(usersTable).where(
        and(eq(usersTable.storeId, store.id), eq(usersTable.role, "admin"))
      );
      if (!admin) continue;
      const daysLeft = Math.max(1, Math.ceil((store.trialEndsAt.getTime() - now.getTime()) / 86400000));
      await sendSubscriptionExpiryReminder({
        name: admin.name, email: admin.email, storeName: store.name,
        plan: store.plan, expiresAt: store.trialEndsAt, daysLeft, isTrialExpiry: false,
      });
      logger.info({ storeId: store.id, daysLeft }, "Sent subscription expiry reminder");
    }
  } catch (err) {
    logger.error({ err }, "Failed to run subscription expiry check");
  }
}

async function runDailySummary() {
  try {
    // "Yesterday" in WAT (UTC+1): yesterday 00:00–23:59 WAT = yesterday 23:00–today 22:59 UTC
    const nowUTC = new Date();
    const WAT_OFFSET = 60 * 60 * 1000; // +1h
    const nowWAT = new Date(nowUTC.getTime() + WAT_OFFSET);
    const ydayWAT = new Date(Date.UTC(nowWAT.getUTCFullYear(), nowWAT.getUTCMonth(), nowWAT.getUTCDate() - 1));
    const ydayStart = new Date(ydayWAT.getTime() - WAT_OFFSET);       // 00:00 WAT in UTC
    const ydayEnd   = new Date(ydayStart.getTime() + 86400000 - 1);   // 23:59:59.999 WAT in UTC
    const prevStart = new Date(ydayStart.getTime() - 86400000);
    const prevEnd   = new Date(ydayEnd.getTime()   - 86400000);

    const dateLabel = ydayWAT.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    // Only active/trial stores, skip demo
    const stores = await db.select().from(storesTable).where(
      and(eq(storesTable.isActive, true))
    );

    for (const store of stores) {
      if (store.email === "demo@retailpulsepos.com") continue;
      if (store.subscriptionStatus !== "active" && store.subscriptionStatus !== "trial") continue;

      const [admin] = await db.select().from(usersTable).where(
        and(eq(usersTable.storeId, store.id), eq(usersTable.role, "admin"))
      );
      if (!admin) continue;

      // Yesterday revenue + sales count
      const [ydaySales] = await db.select({
        revenue: sum(salesTable.totalAmount),
        salesCount: count(salesTable.id),
      }).from(salesTable).where(
        and(eq(salesTable.storeId, store.id), gte(salesTable.createdAt, ydayStart), lte(salesTable.createdAt, ydayEnd))
      );

      // Previous day revenue (for % change)
      const [prevSales] = await db.select({ revenue: sum(salesTable.totalAmount) })
        .from(salesTable).where(
          and(eq(salesTable.storeId, store.id), gte(salesTable.createdAt, prevStart), lte(salesTable.createdAt, prevEnd))
        );

      // Yesterday expenses
      const [ydayExp] = await db.select({ total: sum(expensesTable.amount) })
        .from(expensesTable).where(
          and(eq(expensesTable.storeId, store.id), gte(expensesTable.date, ydayStart), lte(expensesTable.date, ydayEnd))
        );

      // Top 3 products by revenue yesterday (via sale items)
      const topRaw = await db.select({
        productId: saleItemsTable.productId,
        qty: sum(saleItemsTable.quantity),
        revenue: sum(saleItemsTable.total),
      }).from(saleItemsTable)
        .innerJoin(salesTable, and(
          eq(saleItemsTable.saleId, salesTable.id),
          eq(salesTable.storeId, store.id),
          gte(salesTable.createdAt, ydayStart),
          lte(salesTable.createdAt, ydayEnd)
        ))
        .groupBy(saleItemsTable.productId)
        .orderBy(sql`sum(${saleItemsTable.total}) DESC`)
        .limit(3);

      // Resolve product names
      const topProducts = await Promise.all(topRaw.map(async r => {
        const [prod] = await db.select({ name: productsTable.name }).from(productsTable).where(eq(productsTable.id, r.productId));
        return { name: prod?.name ?? "Unknown", qty: Number(r.qty ?? 0), revenue: Number(r.revenue ?? 0) };
      }));

      const revenue    = Number(ydaySales?.revenue    ?? 0);
      const salesCount = Number(ydaySales?.salesCount ?? 0);
      const prevRev    = Number(prevSales?.revenue    ?? 0);
      const expenses   = Number(ydayExp?.total        ?? 0);

      await sendDailySummaryEmail({
        name: admin.name, email: admin.email, storeName: store.name,
        date: dateLabel, revenue, salesCount, prevRevenue: prevRev,
        expenses, topProducts,
      });
      logger.info({ storeId: store.id, revenue, salesCount }, "Sent daily summary email");
    }
  } catch (err) {
    logger.error({ err }, "Failed to run daily summary");
  }
}

function msUntilNext7AMWAT(): number {
  const WAT_OFFSET = 60 * 60 * 1000;
  const nowUTC = new Date();
  const nowWAT = new Date(nowUTC.getTime() + WAT_OFFSET);
  const next7AM = new Date(Date.UTC(nowWAT.getUTCFullYear(), nowWAT.getUTCMonth(), nowWAT.getUTCDate(), 7, 0, 0));
  if (next7AM.getTime() - WAT_OFFSET <= nowUTC.getTime()) {
    next7AM.setUTCDate(next7AM.getUTCDate() + 1);
  }
  return next7AM.getTime() - WAT_OFFSET - nowUTC.getTime();
}

async function applyGrantedSubscriptions() {
  const raw = process.env.GRANT_ENTERPRISE_STORE_IDS;
  if (!raw) return;
  const ids = raw.split(",").map(s => Number(s.trim())).filter(n => n > 0);
  if (!ids.length) return;
  const oneYearFromNow = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  await db.update(storesTable)
    .set({ plan: "enterprise", subscriptionStatus: "active", trialEndsAt: oneYearFromNow })
    .where(inArray(storesTable.id, ids));
  logger.info({ ids }, "Granted enterprise subscriptions via GRANT_ENTERPRISE_STORE_IDS");
}

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  runMigrations().catch(e => logger.error({ err: e }, "Failed to run migrations"));
  applyGrantedSubscriptions().catch(e => logger.error({ err: e }, "Failed to apply granted subscriptions"));
  // Run expiry check 2 minutes after startup, then every 24 hours
  setTimeout(() => {
    checkSubscriptionExpiry();
    setInterval(checkSubscriptionExpiry, 24 * 60 * 60 * 1000);
  }, 2 * 60 * 1000);
  // Daily summary at 7 AM WAT — schedule first run then repeat every 24h
  setTimeout(() => {
    runDailySummary();
    setInterval(runDailySummary, 24 * 60 * 60 * 1000);
  }, msUntilNext7AMWAT());
});
