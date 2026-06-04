import app from "./app";
import { logger } from "./lib/logger";
import { db, storesTable, usersTable } from "@workspace/db";
import { and, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { sendSubscriptionExpiryReminder } from "./lib/email";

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
}

async function checkSubscriptionExpiry() {
  try {
    const now = new Date();
    const in9days = new Date(now.getTime() + 9 * 24 * 60 * 60 * 1000);
    const in11days = new Date(now.getTime() + 11 * 24 * 60 * 60 * 1000);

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
});
