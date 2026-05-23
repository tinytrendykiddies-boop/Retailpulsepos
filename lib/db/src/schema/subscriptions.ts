import { pgTable, serial, text, timestamp, integer, numeric } from "drizzle-orm/pg-core";

export const subscriptionsTable = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull(),
  plan: text("plan").notNull(),
  billingCycle: text("billing_cycle").notNull().default("monthly"),
  status: text("status").notNull().default("active"),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  paystackReference: text("paystack_reference"),
  paystackSubscriptionCode: text("paystack_subscription_code"),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Subscription = typeof subscriptionsTable.$inferSelect;
