import { pgTable, serial, text, timestamp, boolean, integer } from "drizzle-orm/pg-core";

export const storesTable = pgTable("stores", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  plan: text("plan").notNull().default("trial"),
  subscriptionStatus: text("subscription_status").notNull().default("trial"),
  trialEndsAt: timestamp("trial_ends_at").notNull(),
  paystackCustomerCode: text("paystack_customer_code"),
  paystackSubscriptionCode: text("paystack_subscription_code"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Branding / receipt fields
  address: text("address"),
  phone: text("phone"),
  logoUrl: text("logo_url"),
  receiptFooter: text("receipt_footer"),
  receiptPrefix: text("receipt_prefix"),
  receiptCounter: integer("receipt_counter").notNull().default(0),
  // Referral programme
  referralCode: text("referral_code").unique(),
  referredBy: text("referred_by"),
});

export type Store = typeof storesTable.$inferSelect;
