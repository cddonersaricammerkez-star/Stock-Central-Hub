import { pgTable, serial, text, numeric, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const hepsiburadaOrdersTable = pgTable("hepsiburada_orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  status: text("status").notNull(),           // Created | Picking | Shipped | Delivered | Cancelled
  customerId: text("customer_id"),
  customerName: text("customer_name"),
  totalPrice: numeric("total_price", { precision: 12, scale: 2 }),
  totalDiscount: numeric("total_discount", { precision: 12, scale: 2 }),
  cargoTrackingNumber: text("cargo_tracking_number"),
  cargoCompany: text("cargo_company"),
  shipmentAddress: jsonb("shipment_address"),
  invoiceAddress: jsonb("invoice_address"),
  lines: jsonb("lines").notNull().default([]),
  isProcessed: boolean("is_processed").notNull().default(false),
  orderCreatedAt: timestamp("order_created_at"),
  lastModifiedDate: timestamp("last_modified_date"),
  rawData: jsonb("raw_data"),
  syncedAt: timestamp("synced_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertHepsiburadaOrderSchema = createInsertSchema(hepsiburadaOrdersTable).omit({ id: true, createdAt: true, syncedAt: true });
export type InsertHepsiburadaOrder = z.infer<typeof insertHepsiburadaOrderSchema>;
export type HepsiburadaOrder = typeof hepsiburadaOrdersTable.$inferSelect;
