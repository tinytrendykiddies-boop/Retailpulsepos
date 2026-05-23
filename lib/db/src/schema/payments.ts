import { pgTable, serial, text, timestamp, numeric, integer } from "drizzle-orm/pg-core";


export const paymentsTable = pgTable("payments", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().default(1),
  type: text("type").notNull().default("received"),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  method: text("method").notNull().default("cash"),
  reference: text("reference"),
  description: text("description").notNull(),
  paidBy: text("paid_by"),
  date: timestamp("date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Payment = typeof paymentsTable.$inferSelect;
