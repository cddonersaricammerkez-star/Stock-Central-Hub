import { pgTable, serial, text, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNo: text("order_no").notNull().unique(),
  platform: text("platform").notNull(), // trendyol | hepsiburada | amazon | tsoft | manual
  status: text("status").notNull().default("pending"), // pending | processing | shipped | delivered | cancelled
  customerName: text("customer_name"),
  customerAddress: text("customer_address"),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  warehouseId: integer("warehouse_id"),
  notes: text("notes"),
  // Sevkiyat / Kargo takibi
  cargoCompany: text("cargo_company"),          // Yurtiçi, Aras, MNG, PTT, Sürat, vb.
  cargoTrackingNo: text("cargo_tracking_no"),   // Kargo takip numarası
  shippedAt: timestamp("shipped_at"),            // Kargoya verilme tarihi
  deliveredAt: timestamp("delivered_at"),        // Teslim edilme tarihi
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const orderItemsTable = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  productId: integer("product_id").notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
  totalPrice: numeric("total_price", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOrderItemSchema = createInsertSchema(orderItemsTable).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;
export type Order = typeof ordersTable.$inferSelect;
export type OrderItem = typeof orderItemsTable.$inferSelect;
