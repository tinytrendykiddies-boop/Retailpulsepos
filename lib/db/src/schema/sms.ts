import { pgTable, serial, text, timestamp, integer, numeric } from "drizzle-orm/pg-core";

export const smsLogsTable = pgTable("sms_logs", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull(),
  recipients: integer("recipients").notNull().default(1),
  message: text("message").notNull(),
  template: text("template"),
  senderId: text("sender_id").notNull(),
  status: text("status").notNull().default("pending"),
  termiiMessageId: text("termii_message_id"),
  creditsUsed: integer("credits_used").notNull().default(0),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const smsCreditsTable = pgTable("sms_credits", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().unique(),
  balance: integer("balance").notNull().default(0),
  totalSent: integer("total_sent").notNull().default(0),
  monthlyAllowance: integer("monthly_allowance").notNull().default(0),
  allowanceResetAt: timestamp("allowance_reset_at"),
  senderName: text("sender_name"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const smsTopupsTable = pgTable("sms_topups", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull(),
  credits: integer("credits").notNull(),
  amountPaid: numeric("amount_paid", { precision: 10, scale: 2 }).notNull(),
  paystackReference: text("paystack_reference"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type SmsLog = typeof smsLogsTable.$inferSelect;
export type SmsCredits = typeof smsCreditsTable.$inferSelect;
export type SmsTopup = typeof smsTopupsTable.$inferSelect;
