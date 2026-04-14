import { Router } from "express";
import { db } from "@workspace/db";
import {
  integrationSettingsTable,
  trendyolOrdersTable,
} from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

// ── Trendyol API Helper ──────────────────────────────────────────────────────

export interface TrendyolConfig {
  apiKey: string;
  apiSecret: string;
  supplierId: string;
  syncIntervalMinutes?: number;
}

async function getTrendyolConfig(): Promise<TrendyolConfig | null> {
  const [row] = await db
    .select()
    .from(integrationSettingsTable)
    .where(eq(integrationSettingsTable.type, "trendyol"))
    .limit(1);
  if (!row || !row.isActive) return null;
  const cfg = row.config as any;
  if (!cfg?.apiKey || !cfg?.apiSecret || !cfg?.supplierId) return null;
  return cfg as TrendyolConfig;
}

async function fetchTrendyolOrders(cfg: TrendyolConfig, hoursBack = 6) {
  const now = Date.now();
  const startDate = now - hoursBack * 60 * 60 * 1000;
  const credentials = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString("base64");

  const url = new URL(
    `https://api.trendyol.com/sapigw/suppliers/${cfg.supplierId}/orders`
  );
  url.searchParams.set("startDate", String(startDate));
  url.searchParams.set("endDate", String(now));
  url.searchParams.set("size", "200");
  url.searchParams.set("page", "0");
  url.searchParams.set("orderByField", "CreatedDate");
  url.searchParams.set("orderByDirection", "DESC");

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Basic ${credentials}`,
      "User-Agent": `${cfg.supplierId} - SelfIntegration`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Trendyol API error ${response.status}: ${text}`);
  }

  const data = await response.json() as any;
  return (data.content || []) as any[];
}

export async function syncTrendyolOrders(hoursBack = 6): Promise<{ synced: number; skipped: number }> {
  const cfg = await getTrendyolConfig();
  if (!cfg) return { synced: 0, skipped: 0 };

  const orders = await fetchTrendyolOrders(cfg, hoursBack);
  let synced = 0;
  let skipped = 0;

  for (const o of orders) {
    const orderNumber = String(o.orderNumber || o.id);
    const existing = await db
      .select({ id: trendyolOrdersTable.id })
      .from(trendyolOrdersTable)
      .where(eq(trendyolOrdersTable.orderNumber, orderNumber))
      .limit(1);

    if (existing.length > 0) {
      // Update status only if changed
      await db
        .update(trendyolOrdersTable)
        .set({
          status: o.status || "Unknown",
          cargoTrackingNumber: o.cargoTrackingNumber || null,
          cargoTrackingLink: o.cargoTrackingLink || null,
          lastModifiedDate: o.lastModifiedDate ? new Date(o.lastModifiedDate) : null,
          rawData: o,
        })
        .where(eq(trendyolOrdersTable.orderNumber, orderNumber));
      skipped++;
      continue;
    }

    // Build shipment address
    const addr = o.shipmentAddress || {};
    const invoiceAddr = o.invoiceAddress || {};

    await db.insert(trendyolOrdersTable).values({
      orderNumber,
      status: o.status || "Unknown",
      customerId: o.customerId ? String(o.customerId) : null,
      customerName: [addr.firstName, addr.lastName].filter(Boolean).join(" ") || null,
      totalPrice: o.totalPrice != null ? String(o.totalPrice) : null,
      totalDiscount: o.totalDiscount != null ? String(o.totalDiscount) : null,
      totalTyDiscount: o.totalTyDiscount != null ? String(o.totalTyDiscount) : null,
      cargoTrackingNumber: o.cargoTrackingNumber || null,
      cargoTrackingLink: o.cargoTrackingLink || null,
      cargoSenderNumber: o.cargoSenderNumber || null,
      cargoProviderName: o.cargoProviderName || null,
      shipmentAddress: addr,
      invoiceAddress: invoiceAddr,
      lines: o.lines || [],
      orderCreatedAt: o.orderDate ? new Date(o.orderDate) : null,
      lastModifiedDate: o.lastModifiedDate ? new Date(o.lastModifiedDate) : null,
      rawData: o,
    });
    synced++;
  }

  // Update lastSyncAt
  await db
    .update(integrationSettingsTable)
    .set({ lastSyncAt: new Date() })
    .where(eq(integrationSettingsTable.type, "trendyol"));

  return { synced, skipped };
}

// ── Routes ───────────────────────────────────────────────────────────────────

// GET /api/trendyol/settings
router.get("/settings", async (req, res) => {
  try {
    const [row] = await db
      .select()
      .from(integrationSettingsTable)
      .where(eq(integrationSettingsTable.type, "trendyol"))
      .limit(1);
    if (!row) {
      return res.json({ exists: false, isActive: false, config: {} });
    }
    const cfg = row.config as any;
    // Mask secret: show only first 4 chars
    const masked = cfg.apiSecret
      ? cfg.apiSecret.slice(0, 4) + "****"
      : "";
    return res.json({
      exists: true,
      isActive: row.isActive,
      lastSyncAt: row.lastSyncAt,
      config: { ...cfg, apiSecretMasked: masked, apiSecret: undefined },
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ayarlar alınamadı" });
  }
});

// PUT /api/trendyol/settings
router.put("/settings", async (req, res) => {
  try {
    const { apiKey, apiSecret, supplierId, syncIntervalMinutes, isActive } = req.body;
    if (!apiKey || !supplierId) {
      return res.status(400).json({ error: "API Key ve Mağaza ID zorunludur" });
    }

    const [existing] = await db
      .select({ id: integrationSettingsTable.id, config: integrationSettingsTable.config })
      .from(integrationSettingsTable)
      .where(eq(integrationSettingsTable.type, "trendyol"))
      .limit(1);

    const prevConfig = (existing?.config as any) || {};
    // If apiSecret not provided (masked), keep existing
    const finalSecret = apiSecret && !apiSecret.endsWith("****")
      ? apiSecret
      : prevConfig.apiSecret;

    const config: TrendyolConfig = {
      apiKey,
      apiSecret: finalSecret,
      supplierId,
      syncIntervalMinutes: syncIntervalMinutes || 30,
    };

    if (existing) {
      await db
        .update(integrationSettingsTable)
        .set({ config, isActive: isActive ?? true, updatedAt: new Date() })
        .where(eq(integrationSettingsTable.type, "trendyol"));
    } else {
      await db.insert(integrationSettingsTable).values({
        type: "trendyol",
        config,
        isActive: isActive ?? true,
      });
    }

    res.json({ success: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ayarlar kaydedilemedi" });
  }
});

// POST /api/trendyol/sync — manual trigger
router.post("/sync", async (req, res) => {
  try {
    const cfg = await getTrendyolConfig();
    if (!cfg) {
      return res.status(400).json({ error: "Trendyol entegrasyonu yapılandırılmamış veya aktif değil" });
    }
    const result = await syncTrendyolOrders(6);
    res.json(result);
  } catch (err: any) {
    req.log.error(err);
    res.status(500).json({ error: err.message || "Senkronizasyon başarısız" });
  }
});

// GET /api/trendyol/orders
router.get("/orders", async (req, res) => {
  try {
    const { page = "1", limit = "50", status, search } = req.query as Record<string, string>;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(200, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    let query = db
      .select()
      .from(trendyolOrdersTable)
      .$dynamic();

    const conditions: any[] = [];
    if (status) conditions.push(eq(trendyolOrdersTable.status, status));
    if (search) {
      conditions.push(
        sql`(${trendyolOrdersTable.orderNumber} ILIKE ${"%" + search + "%"}
          OR ${trendyolOrdersTable.customerName} ILIKE ${"%" + search + "%"}
          OR ${trendyolOrdersTable.cargoTrackingNumber} ILIKE ${"%" + search + "%"})`
      );
    }

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(trendyolOrdersTable);

    const orders = await db
      .select()
      .from(trendyolOrdersTable)
      .orderBy(desc(trendyolOrdersTable.orderCreatedAt))
      .limit(limitNum)
      .offset(offset);

    res.json({
      data: orders,
      total: count,
      page: pageNum,
      totalPages: Math.ceil(count / limitNum),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Siparişler alınamadı" });
  }
});

export default router;
