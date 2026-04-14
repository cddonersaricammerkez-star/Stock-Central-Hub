import { Router } from "express";
import { db, integrationSettingsTable, amazonOrdersTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

export interface AmazonConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  marketplaceId: string;   // ATVPDKIKX0DER = US, A33AVAJ2PDY3EV = TR, A1F83G8C2ARO7P = UK, A1PA6795UKMFR9 = DE
  sellerId: string;
  region?: string;          // na | eu | fe  (default: eu for TR)
  syncIntervalMinutes?: number;
}

// Amazon SP-API endpoints by region
const SP_API_HOSTS: Record<string, string> = {
  na: "https://sellingpartnerapi-na.amazon.com",
  eu: "https://sellingpartnerapi-eu.amazon.com",
  fe: "https://sellingpartnerapi-fe.amazon.com",
};

// LWA token cache (in-memory, refreshed automatically)
let _lwaToken: { token: string; expiresAt: number } | null = null;

async function getLwaToken(cfg: AmazonConfig): Promise<string> {
  if (_lwaToken && Date.now() < _lwaToken.expiresAt - 60_000) return _lwaToken.token;

  const res = await fetch("https://api.amazon.com/auth/o2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: cfg.refreshToken,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Amazon LWA token hatası ${res.status}: ${text}`);
  }

  const data = await res.json() as any;
  _lwaToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
  return _lwaToken.token;
}

async function getAmazonConfig(): Promise<AmazonConfig | null> {
  const [row] = await db.select().from(integrationSettingsTable).where(eq(integrationSettingsTable.type, "amazon")).limit(1);
  if (!row || !row.isActive) return null;
  const cfg = row.config as any;
  if (!cfg?.clientId || !cfg?.clientSecret || !cfg?.refreshToken || !cfg?.marketplaceId || !cfg?.sellerId) return null;
  return cfg as AmazonConfig;
}

async function fetchAmazonOrders(cfg: AmazonConfig, hoursBack = 6) {
  const token = await getLwaToken(cfg);
  const region = cfg.region || "eu";
  const host = SP_API_HOSTS[region] || SP_API_HOSTS.eu;

  const createdAfter = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();
  const url = new URL(`${host}/orders/v0/orders`);
  url.searchParams.set("MarketplaceIds", cfg.marketplaceId);
  url.searchParams.set("CreatedAfter", createdAfter);
  url.searchParams.set("MaxResultsPerPage", "100");

  const res = await fetch(url.toString(), {
    headers: {
      "x-amz-access-token": token,
      "x-amz-date": new Date().toISOString().replace(/[:-]/g, "").replace(".000", ""),
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Amazon SP-API hatası ${res.status}: ${text}`);
  }

  const data = await res.json() as any;
  return (data?.payload?.Orders || []) as any[];
}

async function fetchAmazonOrderItems(cfg: AmazonConfig, orderId: string) {
  const token = await getLwaToken(cfg);
  const region = cfg.region || "eu";
  const host = SP_API_HOSTS[region] || SP_API_HOSTS.eu;

  const res = await fetch(`${host}/orders/v0/orders/${orderId}/orderItems`, {
    headers: { "x-amz-access-token": token, "Content-Type": "application/json" },
  });

  if (!res.ok) return [];
  const data = await res.json() as any;
  return (data?.payload?.OrderItems || []) as any[];
}

export async function syncAmazonOrders(hoursBack = 6): Promise<{ synced: number; skipped: number; error?: string }> {
  const cfg = await getAmazonConfig();
  if (!cfg) return { synced: 0, skipped: 0, error: "Amazon entegrasyonu yapılandırılmamış" };

  let synced = 0;
  let skipped = 0;

  try {
    const orders = await fetchAmazonOrders(cfg, hoursBack);

    for (const o of orders) {
      const orderId = o.AmazonOrderId;
      if (!orderId) continue;

      // Skip if already exists
      const [existing] = await db.select({ id: amazonOrdersTable.id }).from(amazonOrdersTable).where(eq(amazonOrdersTable.orderId, orderId));
      if (existing) { skipped++; continue; }

      let lines: any[] = [];
      try {
        const items = await fetchAmazonOrderItems(cfg, orderId);
        lines = items.map((it: any) => ({
          asin: it.ASIN,
          sellerSku: it.SellerSKU,
          title: it.Title,
          quantity: it.QuantityOrdered,
          quantityShipped: it.QuantityShipped,
          unitPrice: Number(it.ItemPrice?.Amount || 0),
          currencyCode: it.ItemPrice?.CurrencyCode || "USD",
        }));
      } catch (_) { /* ignore item fetch errors */ }

      const addr = o.ShippingAddress || {};
      await db.insert(amazonOrdersTable).values({
        orderId,
        status: o.OrderStatus || "Pending",
        marketplaceId: o.MarketplaceId,
        buyerEmail: o.BuyerInfo?.BuyerEmail || null,
        buyerName: o.BuyerInfo?.BuyerName || null,
        orderTotal: o.OrderTotal?.Amount ? String(o.OrderTotal.Amount) : null,
        currencyCode: o.OrderTotal?.CurrencyCode || "USD",
        numberOfItems: o.NumberOfItemsUnshipped ? String(o.NumberOfItemsUnshipped) : null,
        shipServiceLevel: o.ShipServiceLevel || null,
        fulfillmentChannel: o.FulfillmentChannel || null,
        salesChannel: o.SalesChannel || null,
        isBusinessOrder: !!o.IsBusinessOrder,
        isPrime: !!o.IsPrime,
        shipmentAddress: addr.AddressLine1 ? {
          name: addr.Name,
          addressLine1: addr.AddressLine1,
          city: addr.City,
          stateOrRegion: addr.StateOrRegion,
          countryCode: addr.CountryCode,
          postalCode: addr.PostalCode,
        } : null,
        lines,
        orderCreatedAt: o.PurchaseDate ? new Date(o.PurchaseDate) : null,
        lastUpdatedDate: o.LastUpdateDate ? new Date(o.LastUpdateDate) : null,
        earliestShipDate: o.EarliestShipDate ? new Date(o.EarliestShipDate) : null,
        latestShipDate: o.LatestShipDate ? new Date(o.LatestShipDate) : null,
        rawData: o,
      });
      synced++;
    }
  } catch (err: any) {
    logger.error({ err }, "Amazon senkronizasyon hatası");
    return { synced, skipped, error: err.message };
  }

  return { synced, skipped };
}

// ─── Routes ──────────────────────────────────────────────────────────────────

// GET settings
router.get("/settings", async (req, res) => {
  const [row] = await db.select().from(integrationSettingsTable).where(eq(integrationSettingsTable.type, "amazon")).limit(1);
  if (!row) return res.json({ configured: false });
  const cfg = row.config as any;
  res.json({
    configured: !!row.isActive,
    isActive: row.isActive,
    sellerId: cfg?.sellerId || "",
    marketplaceId: cfg?.marketplaceId || "A33AVAJ2PDY3EV",
    region: cfg?.region || "eu",
    syncIntervalMinutes: cfg?.syncIntervalMinutes || 30,
    hasCredentials: !!(cfg?.clientId && cfg?.clientSecret && cfg?.refreshToken),
  });
});

// POST settings
router.post("/settings", async (req, res) => {
  const { clientId, clientSecret, refreshToken, marketplaceId, sellerId, region, syncIntervalMinutes } = req.body;
  if (!clientId || !clientSecret || !refreshToken || !marketplaceId || !sellerId) {
    return res.status(400).json({ error: "Tüm zorunlu alanları doldurun" });
  }

  const config = { clientId, clientSecret, refreshToken, marketplaceId, sellerId, region: region || "eu", syncIntervalMinutes: Number(syncIntervalMinutes) || 30 };
  const [existing] = await db.select({ id: integrationSettingsTable.id }).from(integrationSettingsTable).where(eq(integrationSettingsTable.type, "amazon")).limit(1);

  if (existing) {
    await db.update(integrationSettingsTable).set({ config, isActive: true, updatedAt: new Date() }).where(eq(integrationSettingsTable.type, "amazon"));
  } else {
    await db.insert(integrationSettingsTable).values({ type: "amazon", config, isActive: true });
  }

  _lwaToken = null; // reset token cache
  res.json({ success: true });
});

// POST test connection
router.post("/test", async (req, res) => {
  const { clientId, clientSecret, refreshToken, marketplaceId, sellerId, region } = req.body;
  try {
    const testCfg: AmazonConfig = { clientId, clientSecret, refreshToken, marketplaceId, sellerId, region: region || "eu" };
    const token = await getLwaToken(testCfg);
    const host = SP_API_HOSTS[testCfg.region!] || SP_API_HOSTS.eu;
    const r = await fetch(`${host}/sellers/v1/marketplaceParticipations`, {
      headers: { "x-amz-access-token": token },
    });
    if (r.ok) {
      res.json({ ok: true, message: "Amazon SP-API bağlantısı başarılı" });
    } else {
      const t = await r.text();
      res.json({ ok: false, message: `Bağlantı başarısız (${r.status}): ${t}` });
    }
  } catch (err: any) {
    res.json({ ok: false, message: err.message });
  }
});

// POST sync
router.post("/sync", async (req, res) => {
  const hoursBack = Number(req.body?.hoursBack) || 24;
  const result = await syncAmazonOrders(hoursBack);
  res.json(result);
});

// GET orders
router.get("/orders", async (req, res) => {
  const { page = "1", limit = "20", search, status } = req.query as Record<string, string>;
  const p = Math.max(1, parseInt(page));
  const l = Math.min(100, Math.max(1, parseInt(limit)));
  const offset = (p - 1) * l;

  let q = db.select().from(amazonOrdersTable) as any;
  const conditions: any[] = [];
  if (status) conditions.push(eq(amazonOrdersTable.status, status));
  if (search) conditions.push(sql`(${amazonOrdersTable.orderId} ILIKE ${"%" + search + "%"} OR ${amazonOrdersTable.buyerName} ILIKE ${"%" + search + "%"})`);
  if (conditions.length === 1) q = q.where(conditions[0]);
  if (conditions.length > 1) q = q.where(sql`${conditions[0]} AND ${conditions[1]}`);

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(amazonOrdersTable);
  const rows = await q.orderBy(desc(amazonOrdersTable.orderCreatedAt)).limit(l).offset(offset);

  res.json({ data: rows, total, page: p, limit: l, totalPages: Math.ceil(total / l) });
});

// PATCH toggle processed
router.patch("/orders/:id/toggle-processed", async (req, res) => {
  const id = parseInt(req.params.id);
  const [cur] = await db.select({ isProcessed: amazonOrdersTable.isProcessed }).from(amazonOrdersTable).where(eq(amazonOrdersTable.id, id));
  if (!cur) return res.status(404).json({ error: "Sipariş bulunamadı" });
  const [updated] = await db.update(amazonOrdersTable).set({ isProcessed: !cur.isProcessed }).where(eq(amazonOrdersTable.id, id)).returning();
  res.json(updated);
});

export default router;
