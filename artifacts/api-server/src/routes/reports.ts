import { Router } from "express";
import {
  db,
  productsTable,
  warehousesTable,
  warehouseStockTable,
  ordersTable,
  stockMovementsTable,
  platformCodesTable,
  trendyolOrdersTable,
  hepsiburadaOrdersTable,
  categoriesTable,
  suppliersTable,
} from "@workspace/db";
import { eq, count, sql, and, sum, desc, gte, lte, isNotNull } from "drizzle-orm";

const router = Router();

// ─── EXECUTIVE SUMMARY ───────────────────────────────────────────────────────
router.get("/executive", async (req, res) => {
  try {
    const [totalProducts] = await db.select({ count: count() }).from(productsTable).where(eq(productsTable.isActive, true));
    const [totalWarehouses] = await db.select({ count: count() }).from(warehousesTable).where(eq(warehousesTable.isActive, true));
    const [pendingOrders] = await db.select({ count: count() }).from(ordersTable).where(eq(ordersTable.status, "pending"));
    const [totalOrders] = await db.select({ count: count() }).from(ordersTable);
    const [tyOrders] = await db.select({ count: count() }).from(trendyolOrdersTable);
    const [hbOrders] = await db.select({ count: count() }).from(hepsiburadaOrdersTable);

    // Stock value
    const products = await db.select({
      id: productsTable.id,
      criticalStockLevel: productsTable.criticalStockLevel,
      purchasePrice: productsTable.purchasePrice,
      salePrice: productsTable.salePrice,
    }).from(productsTable).where(eq(productsTable.isActive, true));

    let criticalCount = 0;
    let totalStockValue = 0;
    let totalSaleValue = 0;
    let totalStockQty = 0;

    for (const p of products) {
      const stocks = await db.select({ quantity: warehouseStockTable.quantity }).from(warehouseStockTable).where(eq(warehouseStockTable.productId, p.id));
      const qty = stocks.reduce((s, r) => s + (r.quantity || 0), 0);
      totalStockQty += qty;
      if (qty <= p.criticalStockLevel) criticalCount++;
      if (p.purchasePrice) totalStockValue += qty * Number(p.purchasePrice);
      if (p.salePrice) totalSaleValue += qty * Number(p.salePrice);
    }

    // Monthly order revenue (last 6 months)
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const label = `${year}-${String(month).padStart(2, "0")}`;

      const [inRes] = await db.select({ total: count() }).from(stockMovementsTable).where(and(
        eq(stockMovementsTable.movementType, "in"),
        sql`EXTRACT(YEAR FROM ${stockMovementsTable.createdAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${stockMovementsTable.createdAt}) = ${month}`,
      ));
      const [outRes] = await db.select({ total: count() }).from(stockMovementsTable).where(and(
        eq(stockMovementsTable.movementType, "out"),
        sql`EXTRACT(YEAR FROM ${stockMovementsTable.createdAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${stockMovementsTable.createdAt}) = ${month}`,
      ));
      const [ordRes] = await db.select({ total: count() }).from(ordersTable).where(and(
        sql`EXTRACT(YEAR FROM ${ordersTable.createdAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${ordersTable.createdAt}) = ${month}`,
      ));

      months.push({ month: label, stockIn: inRes?.total || 0, stockOut: outRes?.total || 0, orders: ordRes?.total || 0 });
    }

    res.json({
      kpis: {
        totalProducts: totalProducts?.count || 0,
        criticalStockCount: criticalCount,
        totalWarehouses: totalWarehouses?.count || 0,
        pendingOrders: pendingOrders?.count || 0,
        totalOrders: (totalOrders?.count || 0) + (tyOrders?.count || 0) + (hbOrders?.count || 0),
        trendyolOrders: tyOrders?.count || 0,
        hepsiburadaOrders: hbOrders?.count || 0,
        manualOrders: totalOrders?.count || 0,
        totalStockValue: Math.round(totalStockValue),
        totalSaleValue: Math.round(totalSaleValue),
        potentialMargin: Math.round(totalSaleValue - totalStockValue),
        totalStockQty,
      },
      monthlyTrend: months,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Rapor alınamadı" });
  }
});

// ─── STOCK ANALYSIS ──────────────────────────────────────────────────────────
router.get("/stock", async (req, res) => {
  try {
    // Stock by warehouse
    const warehouses = await db.select().from(warehousesTable).where(eq(warehousesTable.isActive, true));
    const stockByWarehouse = [];
    for (const w of warehouses) {
      const stocks = await db.select({ qty: warehouseStockTable.quantity }).from(warehouseStockTable).where(eq(warehouseStockTable.warehouseId, w.id));
      const total = stocks.reduce((s, r) => s + (r.quantity || 0), 0);
      stockByWarehouse.push({ name: w.name, quantity: total, code: w.code });
    }

    // Top 10 products by stock value
    const products = await db.select({
      id: productsTable.id,
      name: productsTable.name,
      sku: productsTable.sku,
      purchasePrice: productsTable.purchasePrice,
      salePrice: productsTable.salePrice,
      criticalStockLevel: productsTable.criticalStockLevel,
    }).from(productsTable).where(eq(productsTable.isActive, true));

    const productValues = [];
    for (const p of products) {
      const stocks = await db.select({ quantity: warehouseStockTable.quantity }).from(warehouseStockTable).where(eq(warehouseStockTable.productId, p.id));
      const qty = stocks.reduce((s, r) => s + (r.quantity || 0), 0);
      const cost = qty * Number(p.purchasePrice || 0);
      const saleVal = qty * Number(p.salePrice || 0);
      productValues.push({ id: p.id, name: p.name, sku: p.sku, quantity: qty, cost, saleValue: saleVal, isCritical: qty <= p.criticalStockLevel });
    }

    productValues.sort((a, b) => b.cost - a.cost);
    const topByValue = productValues.slice(0, 10);
    const deadStock = productValues.filter(p => p.quantity === 0);
    const criticalStock = productValues.filter(p => p.isCritical && p.quantity > 0);

    // Stock by category
    const categories = await db.select().from(categoriesTable);
    const stockByCategory = [];
    for (const c of categories) {
      const prods = await db.select({ id: productsTable.id, purchasePrice: productsTable.purchasePrice })
        .from(productsTable)
        .where(and(eq(productsTable.categoryId, c.id), eq(productsTable.isActive, true)));

      let catValue = 0, catQty = 0;
      for (const p of prods) {
        const stocks = await db.select({ quantity: warehouseStockTable.quantity }).from(warehouseStockTable).where(eq(warehouseStockTable.productId, p.id));
        const qty = stocks.reduce((s, r) => s + (r.quantity || 0), 0);
        catQty += qty;
        catValue += qty * Number(p.purchasePrice || 0);
      }
      if (catQty > 0) stockByCategory.push({ name: c.name, quantity: catQty, value: Math.round(catValue) });
    }
    stockByCategory.sort((a, b) => b.value - a.value);

    res.json({
      stockByWarehouse,
      topByValue,
      deadStock,
      criticalStock,
      stockByCategory,
      summary: {
        totalProducts: products.length,
        deadStockCount: deadStock.length,
        criticalCount: criticalStock.length,
        totalValue: Math.round(productValues.reduce((s, p) => s + p.cost, 0)),
      },
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Stok raporu alınamadı" });
  }
});

// ─── ORDERS / SALES ANALYSIS ─────────────────────────────────────────────────
router.get("/orders", async (req, res) => {
  try {
    // Manual orders by status
    const statusRows = await db.select({ status: ordersTable.status, total: count() }).from(ordersTable).groupBy(ordersTable.status);

    // Manual orders by platform
    const platformRows = await db.select({ platform: ordersTable.platform, total: count() }).from(ordersTable).groupBy(ordersTable.platform);

    // Trendyol by status
    const tyStatus = await db.select({ status: trendyolOrdersTable.status, total: count() }).from(trendyolOrdersTable).groupBy(trendyolOrdersTable.status);

    // Hepsiburada by status
    const hbStatus = await db.select({ status: hepsiburadaOrdersTable.status, total: count() }).from(hepsiburadaOrdersTable).groupBy(hepsiburadaOrdersTable.status);

    // Monthly order volume (all platforms)
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const label = `${year}-${String(month).padStart(2, "0")}`;

      const [manualRes] = await db.select({ total: count() }).from(ordersTable).where(and(
        sql`EXTRACT(YEAR FROM ${ordersTable.createdAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${ordersTable.createdAt}) = ${month}`,
      ));
      const [tyRes] = await db.select({ total: count() }).from(trendyolOrdersTable).where(and(
        sql`EXTRACT(YEAR FROM ${trendyolOrdersTable.orderCreatedAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${trendyolOrdersTable.orderCreatedAt}) = ${month}`,
      ));
      const [hbRes] = await db.select({ total: count() }).from(hepsiburadaOrdersTable).where(and(
        sql`EXTRACT(YEAR FROM ${hepsiburadaOrdersTable.orderCreatedAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${hepsiburadaOrdersTable.orderCreatedAt}) = ${month}`,
      ));

      months.push({
        month: label,
        manual: manualRes?.total || 0,
        trendyol: tyRes?.total || 0,
        hepsiburada: hbRes?.total || 0,
        total: (manualRes?.total || 0) + (tyRes?.total || 0) + (hbRes?.total || 0),
      });
    }

    // Platform performance totals
    const platformPerf = [
      { platform: "Trendyol", orders: 0, delivered: 0, cancelled: 0, color: "#F27A1A" },
      { platform: "Hepsiburada", orders: 0, delivered: 0, cancelled: 0, color: "#FF6000" },
      { platform: "Manuel", orders: 0, delivered: 0, cancelled: 0, color: "#6366f1" },
    ];

    const [tyTotal] = await db.select({ total: count() }).from(trendyolOrdersTable);
    const [tyDelivered] = await db.select({ total: count() }).from(trendyolOrdersTable).where(eq(trendyolOrdersTable.status, "Delivered"));
    const [tyCancelled] = await db.select({ total: count() }).from(trendyolOrdersTable).where(eq(trendyolOrdersTable.status, "Cancelled"));
    platformPerf[0].orders = tyTotal?.total || 0;
    platformPerf[0].delivered = tyDelivered?.total || 0;
    platformPerf[0].cancelled = tyCancelled?.total || 0;

    const [hbTotal] = await db.select({ total: count() }).from(hepsiburadaOrdersTable);
    const [hbDelivered] = await db.select({ total: count() }).from(hepsiburadaOrdersTable).where(eq(hepsiburadaOrdersTable.status, "Delivered"));
    const [hbCancelled] = await db.select({ total: count() }).from(hepsiburadaOrdersTable).where(eq(hepsiburadaOrdersTable.status, "Cancelled"));
    platformPerf[1].orders = hbTotal?.total || 0;
    platformPerf[1].delivered = hbDelivered?.total || 0;
    platformPerf[1].cancelled = hbCancelled?.total || 0;

    const [manTotal] = await db.select({ total: count() }).from(ordersTable);
    const [manDelivered] = await db.select({ total: count() }).from(ordersTable).where(eq(ordersTable.status, "delivered"));
    const [manCancelled] = await db.select({ total: count() }).from(ordersTable).where(eq(ordersTable.status, "cancelled"));
    platformPerf[2].orders = manTotal?.total || 0;
    platformPerf[2].delivered = manDelivered?.total || 0;
    platformPerf[2].cancelled = manCancelled?.total || 0;

    res.json({
      statusBreakdown: statusRows,
      platformBreakdown: platformRows,
      tyStatusBreakdown: tyStatus,
      hbStatusBreakdown: hbStatus,
      monthlyVolume: months,
      platformPerformance: platformPerf,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sipariş raporu alınamadı" });
  }
});

// ─── MOVEMENT ANALYSIS ───────────────────────────────────────────────────────
router.get("/movements", async (req, res) => {
  try {
    // Last 30 days daily
    const daily = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const day = d.getDate();
      const label = `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;

      const [inRes] = await db.select({ total: count() }).from(stockMovementsTable).where(and(
        eq(stockMovementsTable.movementType, "in"),
        sql`EXTRACT(YEAR FROM ${stockMovementsTable.createdAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${stockMovementsTable.createdAt}) = ${month}`,
        sql`EXTRACT(DAY FROM ${stockMovementsTable.createdAt}) = ${day}`,
      ));
      const [outRes] = await db.select({ total: count() }).from(stockMovementsTable).where(and(
        eq(stockMovementsTable.movementType, "out"),
        sql`EXTRACT(YEAR FROM ${stockMovementsTable.createdAt}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${stockMovementsTable.createdAt}) = ${month}`,
        sql`EXTRACT(DAY FROM ${stockMovementsTable.createdAt}) = ${day}`,
      ));

      daily.push({ date: label, in: inRes?.total || 0, out: outRes?.total || 0 });
    }

    // By platform
    const byPlatform = await db.select({ platform: stockMovementsTable.platform, type: stockMovementsTable.movementType, total: count() })
      .from(stockMovementsTable)
      .where(isNotNull(stockMovementsTable.platform))
      .groupBy(stockMovementsTable.platform, stockMovementsTable.movementType);

    // Top moving products (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const topMoving = await db.select({
      productId: stockMovementsTable.productId,
      productName: productsTable.name,
      productSku: productsTable.sku,
      total: count(),
      type: stockMovementsTable.movementType,
    })
      .from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .where(gte(stockMovementsTable.createdAt, thirtyDaysAgo))
      .groupBy(stockMovementsTable.productId, productsTable.name, productsTable.sku, stockMovementsTable.movementType)
      .orderBy(desc(count()))
      .limit(10);

    res.json({ daily, byPlatform, topMoving });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Hareket raporu alınamadı" });
  }
});

// ─── SUPPLIER ANALYSIS ───────────────────────────────────────────────────────
router.get("/suppliers", async (req, res) => {
  try {
    const suppliers = await db.select().from(suppliersTable);
    const result = [];

    for (const s of suppliers) {
      const prods = await db.select({ id: productsTable.id, purchasePrice: productsTable.purchasePrice, isActive: productsTable.isActive })
        .from(productsTable).where(eq(productsTable.supplierId, s.id));

      let totalValue = 0, activeCount = 0;
      for (const p of prods) {
        if (p.isActive) activeCount++;
        const stocks = await db.select({ quantity: warehouseStockTable.quantity }).from(warehouseStockTable).where(eq(warehouseStockTable.productId, p.id));
        const qty = stocks.reduce((sum, r) => sum + (r.quantity || 0), 0);
        totalValue += qty * Number(p.purchasePrice || 0);
      }

      result.push({
        id: s.id,
        name: s.name,
        code: s.code,
        productCount: prods.length,
        activeProductCount: activeCount,
        stockValue: Math.round(totalValue),
      });
    }

    result.sort((a, b) => b.stockValue - a.stockValue);
    res.json({ suppliers: result });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Tedarikçi raporu alınamadı" });
  }
});

export default router;
