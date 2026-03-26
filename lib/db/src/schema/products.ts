import { pgTable, serial, text, integer, boolean, timestamp, numeric, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  sku: text("sku").notNull().unique(),
  barcode: text("barcode"),
  name: text("name").notNull(),
  description: text("description"),
  descriptionHtml: text("description_html"),
  categoryId: integer("category_id"),
  subCategoryId: integer("sub_category_id"),
  supplierId: integer("supplier_id"),
  brand: text("brand"),
  model: text("model"),
  color: text("color"),
  unit: text("unit").notNull().default("Adet"),
  packageUnit: text("package_unit"),
  packageQuantity: numeric("package_quantity", { precision: 12, scale: 3 }),
  cost: numeric("cost", { precision: 12, scale: 2 }),
  purchasePrice: numeric("purchase_price", { precision: 12, scale: 2 }),
  salePrice: numeric("sale_price", { precision: 12, scale: 2 }),
  currency: text("currency").notNull().default("TRY"),
  vatRate: numeric("vat_rate", { precision: 5, scale: 2 }).default("18"),
  wasteRate: numeric("waste_rate", { precision: 5, scale: 2 }),
  criticalStockLevel: integer("critical_stock_level").notNull().default(5),
  images: json("images").$type<string[]>().default([]),
  imageUrl: text("image_url"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
