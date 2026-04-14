import { pgTable, serial, text, numeric, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ikasOrdersTable = pgTable("ikas_orders", {
  id: serial("id").primaryKey(),
  orderId: text("order_id").notNull().unique(),
  orderNumber: text("order_number"),
  status: text("status").notNull(),                       // WAITING_FOR_PAYMENT | PREPARING | SHIPPED | DELIVERED | CANCELLED | RETURNED
  paymentStatus: text("payment_status"),                  // WAITING | PAID | REFUNDED
  customerName: text("customer_name"),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  totalPrice: numeric("total_price", { precision: 12, scale: 2 }),
  totalDiscount: numeric("total_discount", { precision: 12, scale: 2 }),
  currencyCode: text("currency_code").default("TRY"),
  cargoTrackingNumber: text("cargo_tracking_number"),
  cargoCompany: text("cargo_company"),
  shipmentAddress: jsonb("shipment_address"),             // {firstName, lastName, addressLine1, city, district, postalCode}
  billingAddress: jsonb("billing_address"),
  lines: jsonb("lines").notNull().default([]),            // {productId, productName, variantName, sku, quantity, price, totalPrice}
  tags: jsonb("tags").default([]),
  isProcessed: boolean("is_processed").notNull().default(false),
  orderCreatedAt: timestamp("order_created_at"),
  lastModifiedDate: timestamp("last_modified_date"),
  rawData: jsonb("raw_data"),
  syncedAt: timestamp("synced_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertIkasOrderSchema = createInsertSchema(ikasOrdersTable).omit({ id: true, createdAt: true, syncedAt: true });
export type InsertIkasOrder = z.infer<typeof insertIkasOrderSchema>;
export type IkasOrder = typeof ikasOrdersTable.$inferSelect;
