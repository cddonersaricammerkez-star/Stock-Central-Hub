import { Router } from "express";
import { db, productsTable, warehousesTable, warehouseStockTable, ordersTable, stockMovementsTable, platformCodesTable } from "@workspace/db";
import { eq, count, sql, and } from "drizzle-orm";

const router = Router();

router.get("/stats", async (req, res) => {
  try {
    const [totalProductsResult] = await db.select({ count: count() }).from(productsTable).where(eq(productsTable.isActive, true));
    const totalProducts = totalProductsResult?.count || 0;

    const [totalWarehousesResult] = await db.select({ count: count() }).from(warehousesTable).where(eq(warehousesTable.isActive, true));
    const totalWarehouses = totalWarehousesResult?.count || 0;

    const [pendingOrdersResult] = await db.select({ count: count() }).from(ordersTable).where(eq(ordersTable.status, "pending"));
    const pendingOrders = pendingOrdersResult?.count || 0;

    // Critical stock
    const products = await db.select({
      id: productsTable.id,
      criticalStockLevel: productsTable.criticalStockLevel,
      purchasePrice: productsTable.purchasePrice,
    }).from(productsTable).where(eq(productsTable.isActive, true));

    let criticalStockCount = 0;
    let totalStockValue = 0;

    for (const product of products) {
      const stocks = await db.select({ quantity: warehouseStockTable.quantity })
        .from(warehouseStockTable)
        .where(eq(warehouseStockTable.productId, product.id));
      const currentStock = stocks.reduce((sum, s) => sum + (s.quantity || 0), 0);
      if (currentStock <= product.criticalStockLevel) criticalStockCount++;
      if (product.purchasePrice) totalStockValue += currentStock * Number(product.purchasePrice);
    }

    // Recent movements (last 10)
    const recentMovements = await db.select({
      id: stockMovementsTable.id,
      productId: stockMovementsTable.productId,
      warehouseId: stockMovementsTable.warehouseId,
      movementType: stockMovementsTable.movementType,
      quantity: stockMovementsTable.quantity,
      unitPrice: stockMovementsTable.unitPrice,
      description: stockMovementsTable.description,
      referenceNo: stockMovementsTable.referenceNo,
      platform: stockMovementsTable.platform,
      createdAt: stockMovementsTable.createdAt,
      productName: productsTable.name,
      productSku: productsTable.sku,
      warehouseName: warehousesTable.name,
    }).from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .leftJoin(warehousesTable, eq(stockMovementsTable.warehouseId, warehousesTable.id))
      .orderBy(sql`${stockMovementsTable.createdAt} DESC`)
      .limit(10);

    // Stock by platform
    const allPlatformCodes = await db.select({
      platform: platformCodesTable.platform,
    }).from(platformCodesTable).where(eq(platformCodesTable.isActive, true));

    const platformMap: Record<string, number> = {};
    for (const pc of allPlatformCodes) {
      platformMap[pc.platform] = (platformMap[pc.platform] || 0) + 1;
    }

    const stockByPlatform = Object.entries(platformMap).map(([platform, productCount]) => ({
      platform,
      productCount,
      totalStock: 0,
    }));

    // Monthly movements (last 6 months)
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const label = `${year}-${String(month).padStart(2, "0")}`;

      const [inResult] = await db.select({ count: count() }).from(stockMovementsTable)
        .where(and(
          eq(stockMovementsTable.movementType, "in"),
          sql`EXTRACT(YEAR FROM ${stockMovementsTable.createdAt}) = ${year}`,
          sql`EXTRACT(MONTH FROM ${stockMovementsTable.createdAt}) = ${month}`,
        ));
      const [outResult] = await db.select({ count: count() }).from(stockMovementsTable)
        .where(and(
          eq(stockMovementsTable.movementType, "out"),
          sql`EXTRACT(YEAR FROM ${stockMovementsTable.createdAt}) = ${year}`,
          sql`EXTRACT(MONTH FROM ${stockMovementsTable.createdAt}) = ${month}`,
        ));

      months.push({
        month: label,
        inCount: inResult?.count || 0,
        outCount: outResult?.count || 0,
      });
    }

    res.json({
      totalProducts,
      criticalStockCount,
      totalWarehouses,
      pendingOrders,
      totalStockValue,
      recentMovements: recentMovements.map(m => ({
        ...m,
        totalPrice: m.unitPrice ? Number(m.unitPrice) * m.quantity : undefined,
      })),
      stockByPlatform,
      monthlyMovements: months,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Dashboard verileri alınamadı" });
  }
});

export default router;
