import { pgTable, serial, text, numeric, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const amazonOrdersTable = pgTable("amazon_orders", {
  id: serial("id").primaryKey(),
  orderId: text("order_id").notNull().unique(),           // Amazon Order ID (e.g. 111-1234567-1234567)
  status: text("status").notNull(),                       // Pending | Unshipped | PartiallyShipped | Shipped | Canceled | Unfulfillable
  marketplaceId: text("marketplace_id"),
  buyerEmail: text("buyer_email"),
  buyerName: text("buyer_name"),
  orderTotal: numeric("order_total", { precision: 12, scale: 2 }),
  currencyCode: text("currency_code").default("USD"),
  numberOfItems: text("number_of_items"),
  shipServiceLevel: text("ship_service_level"),
  fulfillmentChannel: text("fulfillment_channel"),        // MFN | AFN (Amazon Fulfilled)
  salesChannel: text("sales_channel"),
  isBusinessOrder: boolean("is_business_order").default(false),
  isPrime: boolean("is_prime").default(false),
  shipmentAddress: jsonb("shipment_address"),             // {name, addressLine1, city, stateOrRegion, countryCode, postalCode}
  lines: jsonb("lines").notNull().default([]),            // Order line items
  isProcessed: boolean("is_processed").notNull().default(false),
  orderCreatedAt: timestamp("order_created_at"),
  lastUpdatedDate: timestamp("last_updated_date"),
  earliestShipDate: timestamp("earliest_ship_date"),
  latestShipDate: timestamp("latest_ship_date"),
  rawData: jsonb("raw_data"),
  syncedAt: timestamp("synced_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAmazonOrderSchema = createInsertSchema(amazonOrdersTable).omit({ id: true, createdAt: true, syncedAt: true });
export type InsertAmazonOrder = z.infer<typeof insertAmazonOrderSchema>;
export type AmazonOrder = typeof amazonOrdersTable.$inferSelect;
