import { Router } from "express";
import { db, integrationSettingsTable, ikasOrdersTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

export interface IkasConfig {
  clientId: string;
  clientSecret: string;
  storeUrl: string;          // e.g. "mymstore.myikas.com" or full domain
  syncIntervalMinutes?: number;
}

// Access token cache (expires every ~1 hour)
let _ikasToken: { token: string; expiresAt: number } | null = null;

async function getIkasToken(cfg: IkasConfig): Promise<string> {
  if (_ikasToken && Date.now() < _ikasToken.expiresAt - 60_000) return _ikasToken.token;

  const res = await fetch("https://api.myikas.com/api/v1/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`İkas token hatası ${res.status}: ${text}`);
  }

  const data = await res.json() as any;
  if (!data.access_token) throw new Error("İkas token alınamadı");

  _ikasToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
  return _ikasToken.token;
}

async function getIkasConfig(): Promise<IkasConfig | null> {
  const [row] = await db.select().from(integrationSettingsTable).where(eq(integrationSettingsTable.type, "ikas")).limit(1);
  if (!row || !row.isActive) return null;
  const cfg = row.config as any;
  if (!cfg?.clientId || !cfg?.clientSecret) return null;
  return cfg as IkasConfig;
}

const IKAS_ORDERS_QUERY = `
query ListOrders($page: Int, $limit: Int) {
  listOrder(
    pagination: { page: $page, limit: $limit }
    sort: { field: "createdAt", direction: DESC }
  ) {
    data {
      id
      orderNumber
      status
      paymentStatus
      totalPrice
      totalDiscount
      currencyCode
      cargoTrackingNumber
      cargoCompany
      createdAt
      updatedAt
      customer {
        firstName
        lastName
        email
        phone
      }
      shippingAddress {
        firstName
        lastName
        addressLine1
        addressLine2
        city
        district
        postalCode
        country
      }
      billingAddress {
        firstName
        lastName
        addressLine1
        city
        district
      }
      orderLineItems {
        quantity
        price
        totalPrice
        product {
          id
          name
          sku
        }
        variant {
          name
          sku
        }
      }
    }
    totalCount
    hasNext
  }
}
`;

async function fetchIkasOrders(cfg: IkasConfig, page = 1, limit = 100) {
  const token = await getIkasToken(cfg);
  const storeUrl = cfg.storeUrl.startsWith("http") ? cfg.storeUrl : `https://${cfg.storeUrl}`;

  const res = await fetch(`${storeUrl}/api/1.0/graphql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify({
      query: IKAS_ORDERS_QUERY,
      variables: { page, limit },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`İkas API hatası ${res.status}: ${text}`);
  }

  const data = await res.json() as any;
  if (data.errors?.length) throw new Error(`İkas GraphQL hatası: ${data.errors[0].message}`);

  return data?.data?.listOrder || { data: [], totalCount: 0, hasNext: false };
}

export async function syncIkasOrders(pageCount = 5): Promise<{ synced: number; skipped: number; error?: string }> {
  const cfg = await getIkasConfig();
  if (!cfg) return { synced: 0, skipped: 0, error: "İkas entegrasyonu yapılandırılmamış" };

  let synced = 0;
  let skipped = 0;

  try {
    for (let page = 1; page <= pageCount; page++) {
      const result = await fetchIkasOrders(cfg, page, 100);
      const orders = result.data || [];
      if (!orders.length) break;

      for (const o of orders) {
        const [existing] = await db.select({ id: ikasOrdersTable.id }).from(ikasOrdersTable).where(eq(ikasOrdersTable.orderId, o.id));

        const lines = (o.orderLineItems || []).map((li: any) => ({
          productId: li.product?.id,
          productName: li.product?.name || "—",
          variantName: li.variant?.name || null,
          sku: li.variant?.sku || li.product?.sku || null,
          quantity: li.quantity,
          price: Number(li.price || 0),
          totalPrice: Number(li.totalPrice || 0),
        }));

        const addr = o.shippingAddress || {};
        const shipmentAddress = addr.addressLine1 ? {
          firstName: addr.firstName,
          lastName: addr.lastName,
          addressLine1: addr.addressLine1,
          city: addr.city,
          district: addr.district,
          postalCode: addr.postalCode,
        } : null;

        const payload = {
          orderId: o.id,
          orderNumber: String(o.orderNumber || ""),
          status: o.status || "WAITING_FOR_PAYMENT",
          paymentStatus: o.paymentStatus || null,
          customerName: o.customer ? `${o.customer.firstName || ""} ${o.customer.lastName || ""}`.trim() : null,
          customerEmail: o.customer?.email || null,
          customerPhone: o.customer?.phone || null,
          totalPrice: o.totalPrice != null ? String(o.totalPrice) : null,
          totalDiscount: o.totalDiscount != null ? String(o.totalDiscount) : null,
          currencyCode: o.currencyCode || "TRY",
          cargoTrackingNumber: o.cargoTrackingNumber || null,
          cargoCompany: o.cargoCompany || null,
          shipmentAddress,
          billingAddress: o.billingAddress || null,
          lines,
          orderCreatedAt: o.createdAt ? new Date(o.createdAt) : null,
          lastModifiedDate: o.updatedAt ? new Date(o.updatedAt) : null,
          rawData: o,
        };

        if (existing) {
          await db.update(ikasOrdersTable).set({ ...payload, syncedAt: new Date() }).where(eq(ikasOrdersTable.id, existing.id));
          skipped++;
        } else {
          await db.insert(ikasOrdersTable).values(payload);
          synced++;
        }
      }

      if (!result.hasNext) break;
    }
  } catch (err: any) {
    logger.error({ err }, "İkas senkronizasyon hatası");
    return { synced, skipped, error: err.message };
  }

  return { synced, skipped };
}

// ─── Routes ──────────────────────────────────────────────────────────────────

router.get("/settings", async (req, res) => {
  const [row] = await db.select().from(integrationSettingsTable).where(eq(integrationSettingsTable.type, "ikas")).limit(1);
  if (!row) return res.json({ configured: false });
  const cfg = row.config as any;
  res.json({
    configured: !!row.isActive,
    isActive: row.isActive,
    storeUrl: cfg?.storeUrl || "",
    syncIntervalMinutes: cfg?.syncIntervalMinutes || 30,
    hasCredentials: !!(cfg?.clientId && cfg?.clientSecret),
  });
});

router.post("/settings", async (req, res) => {
  const { clientId, clientSecret, storeUrl, syncIntervalMinutes } = req.body;
  if (!clientId || !clientSecret || !storeUrl) {
    return res.status(400).json({ error: "Client ID, Client Secret ve mağaza adresi zorunludur" });
  }

  const config = { clientId, clientSecret, storeUrl: storeUrl.replace(/^https?:\/\//, ""), syncIntervalMinutes: Number(syncIntervalMinutes) || 30 };
  const [existing] = await db.select({ id: integrationSettingsTable.id }).from(integrationSettingsTable).where(eq(integrationSettingsTable.type, "ikas")).limit(1);

  if (existing) {
    await db.update(integrationSettingsTable).set({ config, isActive: true, updatedAt: new Date() }).where(eq(integrationSettingsTable.type, "ikas"));
  } else {
    await db.insert(integrationSettingsTable).values({ type: "ikas", config, isActive: true });
  }

  _ikasToken = null;
  res.json({ success: true });
});

router.post("/test", async (req, res) => {
  const { clientId, clientSecret, storeUrl } = req.body;
  try {
    const testCfg: IkasConfig = { clientId, clientSecret, storeUrl };
    const token = await getIkasToken(testCfg);
    res.json({ ok: !!token, message: "İkas bağlantısı başarılı" });
  } catch (err: any) {
    res.json({ ok: false, message: err.message });
  }
});

router.post("/sync", async (req, res) => {
  const pages = Number(req.body?.pages) || 5;
  const result = await syncIkasOrders(pages);
  res.json(result);
});

router.get("/orders", async (req, res) => {
  const { page = "1", limit = "20", search, status } = req.query as Record<string, string>;
  const p = Math.max(1, parseInt(page));
  const l = Math.min(100, Math.max(1, parseInt(limit)));
  const offset = (p - 1) * l;

  let q = db.select().from(ikasOrdersTable) as any;
  const conditions: any[] = [];
  if (status) conditions.push(eq(ikasOrdersTable.status, status));
  if (search) conditions.push(sql`(${ikasOrdersTable.orderNumber} ILIKE ${"%" + search + "%"} OR ${ikasOrdersTable.customerName} ILIKE ${"%" + search + "%"})`);
  if (conditions.length === 1) q = q.where(conditions[0]);
  if (conditions.length > 1) q = q.where(sql`${conditions[0]} AND ${conditions[1]}`);

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(ikasOrdersTable);
  const rows = await q.orderBy(desc(ikasOrdersTable.orderCreatedAt)).limit(l).offset(offset);

  res.json({ data: rows, total, page: p, limit: l, totalPages: Math.ceil(total / l) });
});

router.patch("/orders/:id/toggle-processed", async (req, res) => {
  const id = parseInt(req.params.id);
  const [cur] = await db.select({ isProcessed: ikasOrdersTable.isProcessed }).from(ikasOrdersTable).where(eq(ikasOrdersTable.id, id));
  if (!cur) return res.status(404).json({ error: "Sipariş bulunamadı" });
  const [updated] = await db.update(ikasOrdersTable).set({ isProcessed: !cur.isProcessed }).where(eq(ikasOrdersTable.id, id)).returning();
  res.json(updated);
});

export default router;
