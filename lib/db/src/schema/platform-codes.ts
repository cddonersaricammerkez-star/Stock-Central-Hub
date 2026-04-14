import { pgTable, serial, integer, text, boolean, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const platformCodesTable = pgTable("platform_codes", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull(),
  platform: text("platform").notNull(), // trendyol | hepsiburada | amazon | tsoft
  platformProductCode: text("platform_product_code").notNull(),
  platformProductName: text("platform_product_name"),
  commissionRate: numeric("commission_rate", { precision: 5, scale: 2 }),
  salePrice: numeric("sale_price", { precision: 12, scale: 2 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPlatformCodeSchema = createInsertSchema(platformCodesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPlatformCode = z.infer<typeof insertPlatformCodeSchema>;
export type PlatformCode = typeof platformCodesTable.$inferSelect;
