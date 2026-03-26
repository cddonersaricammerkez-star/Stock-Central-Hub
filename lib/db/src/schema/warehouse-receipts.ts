import { pgTable, serial, integer, text, numeric, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const warehouseReceiptsTable = pgTable("warehouse_receipts", {
  id: serial("id").primaryKey(),
  receiptNo: text("receipt_no").notNull().unique(),
  receiptType: text("receipt_type").notNull(), // in | out | transfer
  module: text("module").notNull().default("warehouse"), // warehouse | stock | irsaliye
  referenceNo: text("reference_no"), // user-entered İrsaliye/Fatura No (for stock module)
  orderId: integer("order_id"), // linked order for irsaliye module
  customerName: text("customer_name"), // denormalized from order for irsaliye
  customerAddress: text("customer_address"), // denormalized from order for irsaliye
  warehouseId: integer("warehouse_id").notNull(),
  targetWarehouseId: integer("target_warehouse_id"), // for transfers
  supplierId: integer("supplier_id"),
  receiptDate: date("receipt_date").notNull(),
  entryType: text("entry_type").notNull().default("purchase"), // purchase | return | count | transfer | exit | other
  status: text("status").notNull().default("draft"), // draft | confirmed | cancelled
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const warehouseReceiptItemsTable = pgTable("warehouse_receipt_items", {
  id: serial("id").primaryKey(),
  receiptId: integer("receipt_id").notNull(),
  productId: integer("product_id").notNull(),
  warehouseId: integer("warehouse_id"), // per-item warehouse override (null = use receipt-level)
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 12, scale: 4 }),
  notes: text("notes"),
});

export const insertWarehouseReceiptSchema = createInsertSchema(warehouseReceiptsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertWarehouseReceiptItemSchema = createInsertSchema(warehouseReceiptItemsTable).omit({ id: true });
export type InsertWarehouseReceipt = z.infer<typeof insertWarehouseReceiptSchema>;
export type InsertWarehouseReceiptItem = z.infer<typeof insertWarehouseReceiptItemSchema>;
export type WarehouseReceipt = typeof warehouseReceiptsTable.$inferSelect;
export type WarehouseReceiptItem = typeof warehouseReceiptItemsTable.$inferSelect;
