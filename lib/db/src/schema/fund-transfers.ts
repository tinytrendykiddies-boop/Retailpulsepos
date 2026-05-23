import { pgTable, serial, text, timestamp, numeric } from "drizzle-orm/pg-core";

export const fundTransfersTable = pgTable("fund_transfers", {
  id: serial("id").primaryKey(),
  fromAccount: text("from_account").notNull(),
  toAccount: text("to_account").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  description: text("description"),
  date: timestamp("date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FundTransfer = typeof fundTransfersTable.$inferSelect;
