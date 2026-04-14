import { pgTable, serial, text, numeric, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const trendyolOrdersTable = pgTable("trendyol_orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  status: text("status").notNull(),           // Created | Picking | Invoiced | Shipped | Cancelled | Delivered
  customerId: text("customer_id"),
  customerName: text("customer_name"),
  totalPrice: numeric("total_price", { precision: 12, scale: 2 }),
  totalDiscount: numeric("total_discount", { precision: 12, scale: 2 }),
  totalTyDiscount: numeric("total_ty_discount", { precision: 12, scale: 2 }),
  cargoTrackingNumber: text("cargo_tracking_number"),
  cargoTrackingLink: text("cargo_tracking_link"),
  cargoSenderNumber: text("cargo_sender_number"),
  cargoProviderName: text("cargo_provider_name"),
  shipmentAddress: jsonb("shipment_address"),   // {firstName, lastName, address1, city, district}
  lines: jsonb("lines").notNull().default([]), // Array of order line items
  invoiceAddress: jsonb("invoice_address"),
  isProcessed: boolean("is_processed").notNull().default(false),
  orderCreatedAt: timestamp("order_created_at"),
  lastModifiedDate: timestamp("last_modified_date"),
  rawData: jsonb("raw_data"),
  syncedAt: timestamp("synced_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTrendyolOrderSchema = createInsertSchema(trendyolOrdersTable).omit({ id: true, createdAt: true, syncedAt: true });
export type InsertTrendyolOrder = z.infer<typeof insertTrendyolOrderSchema>;
export type TrendyolOrder = typeof trendyolOrdersTable.$inferSelect;
