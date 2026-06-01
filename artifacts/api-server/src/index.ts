import app from "./app";
import { logger } from "./lib/logger";
import { db, storesTable } from "@workspace/db";
import { inArray, sql } from "drizzle-orm";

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
  // Keep the demo account on enterprise forever
  await db.execute(sql`
    UPDATE stores SET plan = 'enterprise', subscription_status = 'active',
      trial_ends_at = NOW() + INTERVAL '10 years'
    WHERE email = 'demo@retailpulsepos.com'
  `);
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
});
