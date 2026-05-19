import { pgTable, serial, text, timestamp, integer, boolean, json } from "drizzle-orm/pg-core";

export const checklistsTable = pgTable("checklists", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  frequency: text("frequency").notNull().default("daily"),
  items: json("items").notNull().$type<string[]>().default([]),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const checklistLogsTable = pgTable("checklist_logs", {
  id: serial("id").primaryKey(),
  checklistId: integer("checklist_id").notNull(),
  storeId: integer("store_id").notNull(),
  date: text("date").notNull(),
  completedItems: json("completed_items").notNull().$type<string[]>().default([]),
  completedBy: text("completed_by"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Checklist = typeof checklistsTable.$inferSelect;
export type ChecklistLog = typeof checklistLogsTable.$inferSelect;
