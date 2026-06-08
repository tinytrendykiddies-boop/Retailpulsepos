import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";
import { productsTable } from "./products";

export const giftRegistriesTable = pgTable("gift_registries", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().default(1),
  registrantName: text("registrant_name").notNull(),
  partnerName: text("partner_name"),
  eventType: text("event_type").notNull(),
  eventDate: text("event_date"),
  registryCode: text("registry_code").notNull().unique(),
  phone: text("phone"),
  email: text("email"),
  notes: text("notes"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const giftRegistryItemsTable = pgTable("gift_registry_items", {
  id: serial("id").primaryKey(),
  registryId: integer("registry_id").notNull().references(() => giftRegistriesTable.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => productsTable.id),
  quantityRequested: integer("quantity_requested").notNull().default(1),
  quantityFulfilled: integer("quantity_fulfilled").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type GiftRegistry = typeof giftRegistriesTable.$inferSelect;
export type GiftRegistryItem = typeof giftRegistryItemsTable.$inferSelect;
