import { pgTable, serial, integer, varchar, text, timestamp, numeric } from "drizzle-orm/pg-core";
import { productsTable } from "./products";
import { warehousesTable } from "./warehouses";

export const stockCountsTable = pgTable("stock_counts", {
  id: serial("id").primaryKey(),
  countNo: varchar("count_no", { length: 30 }).notNull().unique(),
  warehouseId: integer("warehouse_id").references(() => warehousesTable.id),
  status: varchar("status", { length: 20 }).notNull().default("taslak"), // taslak | devam | tamamlandı | iptal
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const stockCountItemsTable = pgTable("stock_count_items", {
  id: serial("id").primaryKey(),
  stockCountId: integer("stock_count_id").notNull().references(() => stockCountsTable.id),
  productId: integer("product_id").notNull().references(() => productsTable.id),
  expectedQty: numeric("expected_qty", { precision: 12, scale: 3 }).notNull().default("0"),
  countedQty: numeric("counted_qty", { precision: 12, scale: 3 }),
  notes: text("notes"),
  updatedAt: timestamp("updated_at").defaultNow(),
});
