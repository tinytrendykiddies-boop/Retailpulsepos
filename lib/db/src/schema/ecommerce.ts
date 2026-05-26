import { pgTable, serial, text, timestamp, boolean, integer, numeric } from "drizzle-orm/pg-core";
import { storesTable } from "./stores";

export const onlineStoresTable = pgTable("online_stores", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => storesTable.id),
  slug: text("slug").notNull().unique(),
  displayName: text("display_name").notNull(),
  tagline: text("tagline"),
  logoUrl: text("logo_url"),
  bannerUrl: text("banner_url"),
  whatsapp: text("whatsapp"),
  instagram: text("instagram"),
  address: text("address"),
  isPublished: boolean("is_published").notNull().default(false),
  primaryColor: text("primary_color").notNull().default("#6366f1"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const onlineProductsTable = pgTable("online_products", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => storesTable.id),
  productId: integer("product_id"),
  name: text("name").notNull(),
  description: text("description"),
  price: numeric("price", { precision: 12, scale: 2 }).notNull(),
  imageUrl: text("image_url"),
  category: text("category"),
  stock: integer("stock").notNull().default(0),
  isAvailable: boolean("is_available").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const onlineOrdersTable = pgTable("online_orders", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => storesTable.id),
  onlineStoreId: integer("online_store_id").notNull().references(() => onlineStoresTable.id),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  deliveryAddress: text("delivery_address"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
  status: text("status").notNull().default("pending"),
  paymentStatus: text("payment_status").notNull().default("pending"),
  paystackRef: text("paystack_ref"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const onlineOrderItemsTable = pgTable("online_order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => onlineOrdersTable.id),
  onlineProductId: integer("online_product_id").notNull(),
  name: text("name").notNull(),
  price: numeric("price", { precision: 12, scale: 2 }).notNull(),
  quantity: integer("quantity").notNull(),
});

export type OnlineStore = typeof onlineStoresTable.$inferSelect;
export type OnlineProduct = typeof onlineProductsTable.$inferSelect;
export type OnlineOrder = typeof onlineOrdersTable.$inferSelect;
export type OnlineOrderItem = typeof onlineOrderItemsTable.$inferSelect;
