// @ts-ignore
import db from "../../../dj.js";
import express from "express";
import { storesTable, usersTable, salesTable, saleItemsTable, productsTable, expensesTable } from "../../../lib/db/src/schema";
import { and, eq, gte, inArray, lte, sql, sum, count } from "drizzle-orm";
import { sendSubscriptionExpiryReminder, sendDailySummaryEmail, sendAdminExpiryAlert } from "./lib/email";

// Simple logger fallback if you don't have a logger library installed
const logger = console; 

const app = express();
app.use(express.json());

async function runMigrations() {
  await db.execute(sql`ALTER TABLE sms_credits ADD COLUMN IF NOT EXISTS sender_name text`);
  await db.execute(sql`UPDATE sms_credits SET sender_name = NULL WHERE sender_name IS NOT NULL`);
  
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

  await db.execute(sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS receipt_prefix text`);
  await db.execute(sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS receipt_counter integer NOT NULL DEFAULT 0`);
  
  await db.execute(sql`
    UPDATE stores SET plan = 'enterprise', subscription_status = 'active',
      trial_ends_at = NOW() + INTERVAL '10 years'
    WHERE email = 'demo@retailpulsepos.com'
  `);
  
  // ... (Include your other registry/admin setup functions here similarly)
}

// ... (Rest of your checkSubscriptionExpiry, runDailySummary, and port listening code)

const rawPort = process.env["PORT"] || 3000;
app.listen(rawPort, () => {
  logger.info(`Server listening on port ${rawPort}`);
  runMigrations().catch((e) => logger.error({ err: e }, "Failed to run migrations"));
});