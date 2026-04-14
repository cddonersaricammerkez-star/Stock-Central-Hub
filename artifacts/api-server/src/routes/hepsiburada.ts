import { Router } from "express";
import { db } from "@workspace/db";
import {
  integrationSettingsTable,
  hepsiburadaOrdersTable,
} from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";

const router = Router();

// ── Hepsiburada API Helper ───────────────────────────────────────────────────

export interface HepsiburadaConfig {
  username: string;
  password: string;
  merchantId: string;
  syncIntervalMinutes?: number;
}

async function getHepsiburadaConfig(): Promise<HepsiburadaConfig | null> {
  const [row] = await db
    .select()
    .from(integrationSettingsTable)
    .where(eq(integrationSettingsTable.type, "hepsiburada"))
    .limit(1);
  if (!row || !row.isActive) return null;
  const cfg = row.config as any;
  if (!cfg?.username || !cfg?.password || !cfg?.merchantId) return null;
  return cfg as HepsiburadaConfig;
}

async function fetchHepsiburadaOrders(cfg: HepsiburadaConfig, hoursBack = 6) {
  const now = new Date();
  const beginDate = new Date(now.getTime() - hoursBack * 60 * 60 * 1000);
  const credentials = Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");

  const url = new URL(`https://mpop.hepsiburada.com/v2/orders`);
  url.searchParams.set("offset", "0");
  url.searchParams.set("limit", "200");
  url.searchParams.set("beginDate", beginDate.toISOString());
  url.searchParams.set("endDate", now.toISOString());
  url.searchParams.set("sortField", "CreatedAt");
  url.searchParams.set("sortOrder", "DESC");

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Hepsiburada API error ${response.status}: ${text}`);
  }

  const data = await response.json() as any;
  // Hepsiburada response: { data: { orderList: [...] } } or { orderList: [...] }
  return (data?.data?.orderList || data?.orderList || data?.data || []) as any[];
}

export async function syncHepsiburadaOrders(hoursBack = 6): Promise<{ synced: number; skipped: number }> {
  const cfg = await getHepsiburadaConfig();
  if (!cfg) return { synced: 0, skipped: 0 };

  const orders = await fetchHepsiburadaOrders(cfg, hoursBack);
  let synced = 0;
  let skipped = 0;

  for (const o of orders) {
    // Hepsiburada uses different field names depending on API version
    const orderNumber = String(
      o.orderNumber || o.id || o.orderId || o.merchantOrderId || ""
    );
    if (!orderNumber) continue;

    const existing = await db
      .select({ id: hepsiburadaOrdersTable.id })
      .from(hepsiburadaOrdersTable)
      .where(eq(hepsiburadaOrdersTable.orderNumber, orderNumber))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(hepsiburadaOrdersTable)
        .set({
          status: o.status || o.orderStatus || "Unknown",
          cargoTrackingNumber: o.trackingNumber || o.cargoTrackingNumber || null,
          lastModifiedDate: o.updatedAt ? new Date(o.updatedAt) : null,
          rawData: o,
        })
        .where(eq(hepsiburadaOrdersTable.orderNumber, orderNumber));
      skipped++;
      continue;
    }

    const addr = o.shippingAddress || o.customerAddress || {};
    const invoiceAddr = o.billingAddress || o.invoiceAddress || {};
    const lines = o.orderLines || o.lines || o.items || [];

    await db.insert(hepsiburadaOrdersTable).values({
      orderNumber,
      status: o.status || o.orderStatus || "Unknown",
      customerId: o.customerId ? String(o.customerId) : null,
      customerName: [addr.firstName, addr.lastName].filter(Boolean).join(" ") || o.customerName || null,
      totalPrice: o.totalPrice != null ? String(o.totalPrice) : null,
      totalDiscount: o.totalDiscount != null ? String(o.totalDiscount) : null,
      cargoTrackingNumber: o.trackingNumber || o.cargoTrackingNumber || null,
      cargoCompany: o.cargoCompany || o.shippingCompanyName || null,
      shipmentAddress: addr,
      invoiceAddress: invoiceAddr,
      lines,
      orderCreatedAt: o.createdAt ? new Date(o.createdAt) : null,
      lastModifiedDate: o.updatedAt ? new Date(o.updatedAt) : null,
      rawData: o,
    });
    synced++;
  }

  await db
    .update(integrationSettingsTable)
    .set({ lastSyncAt: new Date() })
    .where(eq(integrationSettingsTable.type, "hepsiburada"));

  return { synced, skipped };
}

// ── Routes ───────────────────────────────────────────────────────────────────

// GET /api/hepsiburada/settings
router.get("/settings", async (req, res) => {
  try {
    const [row] = await db
      .select()
      .from(integrationSettingsTable)
      .where(eq(integrationSettingsTable.type, "hepsiburada"))
      .limit(1);
    if (!row) {
      return res.json({ exists: false, isActive: false, config: {} });
    }
    const cfg = row.config as any;
    const maskedPw = cfg.password ? cfg.password.slice(0, 4) + "****" : "";
    return res.json({
      exists: true,
      isActive: row.isActive,
      lastSyncAt: row.lastSyncAt,
      config: { ...cfg, passwordMasked: maskedPw, password: undefined },
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ayarlar alınamadı" });
  }
});

// PUT /api/hepsiburada/settings
router.put("/settings", async (req, res) => {
  try {
    const { username, password, merchantId, syncIntervalMinutes, isActive } = req.body;
    if (!username || !merchantId) {
      return res.status(400).json({ error: "Kullanıcı adı ve Mağaza ID zorunludur" });
    }

    const [existing] = await db
      .select({ id: integrationSettingsTable.id, config: integrationSettingsTable.config })
      .from(integrationSettingsTable)
      .where(eq(integrationSettingsTable.type, "hepsiburada"))
      .limit(1);

    const prevConfig = (existing?.config as any) || {};
    const finalPassword = password && !password.endsWith("****")
      ? password
      : prevConfig.password;

    const config: HepsiburadaConfig = {
      username,
      password: finalPassword,
      merchantId,
      syncIntervalMinutes: syncIntervalMinutes || 30,
    };

    if (existing) {
      await db
        .update(integrationSettingsTable)
        .set({ config, isActive: isActive ?? true, updatedAt: new Date() })
        .where(eq(integrationSettingsTable.type, "hepsiburada"));
    } else {
      await db.insert(integrationSettingsTable).values({
        type: "hepsiburada",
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

// POST /api/hepsiburada/sync
router.post("/sync", async (req, res) => {
  try {
    const cfg = await getHepsiburadaConfig();
    if (!cfg) {
      return res.status(400).json({ error: "Hepsiburada entegrasyonu yapılandırılmamış veya aktif değil" });
    }
    const result = await syncHepsiburadaOrders(6);
    res.json(result);
  } catch (err: any) {
    req.log.error(err);
    res.status(500).json({ error: err.message || "Senkronizasyon başarısız" });
  }
});

// GET /api/hepsiburada/orders
router.get("/orders", async (req, res) => {
  try {
    const { page = "1", limit = "50", search } = req.query as Record<string, string>;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(200, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(hepsiburadaOrdersTable);

    const orders = await db
      .select()
      .from(hepsiburadaOrdersTable)
      .orderBy(desc(hepsiburadaOrdersTable.orderCreatedAt))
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
