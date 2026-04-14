import { pgTable, serial, text, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const integrationSettingsTable = pgTable("integration_settings", {
  id: serial("id").primaryKey(),
  type: text("type").notNull().unique(), // trendyol | hepsiburada | amazon | tsoft
  config: jsonb("config").notNull().default({}), // API key, secret, supplierId, syncInterval
  isActive: boolean("is_active").notNull().default(false),
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertIntegrationSettingsSchema = createInsertSchema(integrationSettingsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertIntegrationSettings = z.infer<typeof insertIntegrationSettingsSchema>;
export type IntegrationSettings = typeof integrationSettingsTable.$inferSelect;
