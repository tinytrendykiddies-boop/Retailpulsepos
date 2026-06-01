import { pgTable, serial, text, timestamp, integer, numeric } from "drizzle-orm/pg-core";

export const giftVouchersTable = pgTable("gift_vouchers", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull(),
  code: text("code").notNull(),
  value: numeric("value", { precision: 12, scale: 2 }).notNull(),
  balance: numeric("balance", { precision: 12, scale: 2 }).notNull(),
  note: text("note"),
  status: text("status").notNull().default("active"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type GiftVoucher = typeof giftVouchersTable.$inferSelect;
