import { pgTable, serial, integer, text, numeric, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const invoicesTable = pgTable("invoices", {
  id: serial("id").primaryKey(),
  invoiceNo: text("invoice_no").notNull().unique(),
  invoiceType: text("invoice_type").notNull(), // alis | satis
  status: text("status").notNull().default("taslak"), // taslak | kesildi | odendi | iptal
  supplierId: integer("supplier_id"),              // alış için tedarikçi
  customerName: text("customer_name"),             // satış için müşteri adı
  customerAddress: text("customer_address"),       // satış için adres
  orderId: integer("order_id"),                    // opsiyonel sipariş bağlantısı
  invoiceDate: date("invoice_date").notNull(),
  dueDate: date("due_date"),                       // vade tarihi
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const invoiceItemsTable = pgTable("invoice_items", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull(),
  productId: integer("product_id"),               // opsiyonel - serbest satır için null
  productName: text("product_name").notNull(),    // denormalized
  sku: text("sku"),
  quantity: numeric("quantity", { precision: 12, scale: 4 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 12, scale: 4 }).notNull(),
  vatRate: numeric("vat_rate", { precision: 5, scale: 2 }).notNull().default("20"),
  notes: text("notes"),
});

export const insertInvoiceSchema = createInsertSchema(invoicesTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInvoiceItemSchema = createInsertSchema(invoiceItemsTable).omit({ id: true });
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type InsertInvoiceItem = z.infer<typeof insertInvoiceItemSchema>;
export type Invoice = typeof invoicesTable.$inferSelect;
export type InvoiceItem = typeof invoiceItemsTable.$inferSelect;
