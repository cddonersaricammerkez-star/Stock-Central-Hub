import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const productImagesTable = pgTable("product_images", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull(),
  sku: text("sku").notNull(),
  filename: text("filename").notNull(),
  objectPath: text("object_path").notNull(), // e.g. /objects/publish/ELK-001/image1.jpg
  storagePath: text("storage_path").notNull(), // e.g. publish/ELK-001/image1.jpg (bucket key)
  sortOrder: integer("sort_order").notNull().default(0),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type ProductImage = typeof productImagesTable.$inferSelect;
