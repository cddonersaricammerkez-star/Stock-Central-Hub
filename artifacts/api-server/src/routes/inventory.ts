import { Router } from "express";
import { db, productsTable, warehouseStockTable, warehousesTable, categoriesTable } from "@workspace/db";
import { eq, sum } from "drizzle-orm";

const router = Router();

router.get("/inventory", async (req, res) => {
  try {
    const { warehouseId, categoryId } = req.query;

    const products = await db.select({
      id: productsTable.id,
      sku: productsTable.sku,
      name: productsTable.name,
      unit: productsTable.unit,
      categoryId: productsTable.categoryId,
      criticalStockLevel: productsTable.criticalStockLevel,
      purchasePrice: productsTable.purchasePrice,
      categoryName: categoriesTable.name,
    }).from(productsTable)
      .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
      .where(eq(productsTable.isActive, true));

    const inventory = await Promise.all(products.map(async (product) => {
      const stockQuery = db.select({
        warehouseId: warehouseStockTable.warehouseId,
        warehouseName: warehousesTable.name,
        quantity: warehouseStockTable.quantity,
      }).from(warehouseStockTable)
        .leftJoin(warehousesTable, eq(warehouseStockTable.warehouseId, warehousesTable.id))
        .where(eq(warehouseStockTable.productId, product.id));

      const stocks = await stockQuery;
      const filteredStocks = warehouseId
        ? stocks.filter(s => s.warehouseId === parseInt(warehouseId as string))
        : stocks;

      const totalStock = filteredStocks.reduce((sum, s) => sum + (s.quantity || 0), 0);
      const totalValue = product.purchasePrice ? totalStock * Number(product.purchasePrice) : 0;
      
      let stockStatus: "critical" | "warning" | "normal" = "normal";
      if (totalStock <= product.criticalStockLevel) stockStatus = "critical";
      else if (totalStock <= product.criticalStockLevel * 2) stockStatus = "warning";

      return {
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        unit: product.unit,
        categoryName: product.categoryName || "",
        totalStock,
        totalValue,
        criticalStockLevel: product.criticalStockLevel,
        stockStatus,
        warehouseStocks: filteredStocks.map(s => ({
          warehouseId: s.warehouseId,
          warehouseName: s.warehouseName || "",
          quantity: s.quantity || 0,
        })),
      };
    }));

    const filtered = categoryId
      ? inventory.filter(i => {
          const p = products.find(p => p.id === i.productId);
          return p?.categoryId === parseInt(categoryId as string);
        })
      : inventory;

    res.json(filtered);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Envanter alınamadı" });
  }
});

router.get("/critical-stock", async (req, res) => {
  try {
    const products = await db.select({
      id: productsTable.id,
      sku: productsTable.sku,
      name: productsTable.name,
      unit: productsTable.unit,
      criticalStockLevel: productsTable.criticalStockLevel,
      supplierId: productsTable.supplierId,
      categoryId: productsTable.categoryId,
    }).from(productsTable).where(eq(productsTable.isActive, true));

    const critical = await Promise.all(products.map(async (product) => {
      const stocks = await db.select({ quantity: warehouseStockTable.quantity })
        .from(warehouseStockTable)
        .where(eq(warehouseStockTable.productId, product.id));
      const currentStock = stocks.reduce((sum, s) => sum + (s.quantity || 0), 0);
      return { product, currentStock };
    }));

    const criticalItems = critical
      .filter(({ product, currentStock }) => currentStock <= product.criticalStockLevel)
      .map(({ product, currentStock }) => ({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        unit: product.unit,
        currentStock,
        criticalStockLevel: product.criticalStockLevel,
        shortage: product.criticalStockLevel - currentStock,
        supplierName: undefined,
        categoryName: undefined,
      }));

    res.json(criticalItems);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kritik stok listesi alınamadı" });
  }
});

export default router;
