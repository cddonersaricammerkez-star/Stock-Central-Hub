import { Router } from "express";
import { db, stockMovementsTable, productsTable, warehousesTable, warehouseStockTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const { productId, warehouseId, movementType, page = "1", limit = "20" } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    if (productId) conditions.push(eq(stockMovementsTable.productId, parseInt(productId as string)));
    if (warehouseId) conditions.push(eq(stockMovementsTable.warehouseId, parseInt(warehouseId as string)));
    if (movementType) conditions.push(eq(stockMovementsTable.movementType, movementType as string));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const all = await db.select({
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
      .where(whereClause)
      .orderBy(sql`${stockMovementsTable.createdAt} DESC`);

    const total = all.length;
    const data = all.slice(offset, offset + limitNum).map(m => ({
      ...m,
      totalPrice: m.unitPrice ? Number(m.unitPrice) * m.quantity : undefined,
    }));

    res.json({ data, total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Stok hareketleri alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { productId, warehouseId, movementType, quantity, unitPrice, description, referenceNo, platform } = req.body;

    if (!productId || !warehouseId || !movementType || !quantity) {
      return res.status(400).json({ error: "Ürün, depo, hareket tipi ve miktar zorunludur" });
    }

    const [movement] = await db.insert(stockMovementsTable).values({
      productId,
      warehouseId,
      movementType,
      quantity,
      unitPrice: unitPrice?.toString(),
      description,
      referenceNo,
      platform,
    }).returning();

    // Update warehouse stock
    const existing = await db.select().from(warehouseStockTable)
      .where(and(eq(warehouseStockTable.productId, productId), eq(warehouseStockTable.warehouseId, warehouseId)));

    if (existing.length > 0) {
      const newQty = movementType === "in"
        ? existing[0].quantity + quantity
        : Math.max(0, existing[0].quantity - quantity);
      await db.update(warehouseStockTable).set({ quantity: newQty, updatedAt: new Date() })
        .where(and(eq(warehouseStockTable.productId, productId), eq(warehouseStockTable.warehouseId, warehouseId)));
    } else {
      const newQty = movementType === "in" ? quantity : 0;
      await db.insert(warehouseStockTable).values({ productId, warehouseId, quantity: newQty });
    }

    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
    const [warehouse] = await db.select().from(warehousesTable).where(eq(warehousesTable.id, warehouseId));

    res.status(201).json({
      ...movement,
      productName: product?.name || "",
      productSku: product?.sku || "",
      warehouseName: warehouse?.name || "",
      totalPrice: movement.unitPrice ? Number(movement.unitPrice) * quantity : undefined,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Stok hareketi oluşturulamadı" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [m] = await db.select({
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
      .where(eq(stockMovementsTable.id, id));

    if (!m) return res.status(404).json({ error: "Stok hareketi bulunamadı" });
    res.json({ ...m, totalPrice: m.unitPrice ? Number(m.unitPrice) * m.quantity : undefined });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Stok hareketi alınamadı" });
  }
});

export default router;
