import { Router } from "express";
import { db, productsTable, categoriesTable, suppliersTable, platformCodesTable, warehouseStockTable, warehousesTable } from "@workspace/db";
import { eq, ilike, sql, and } from "drizzle-orm";

const router = Router();

async function getProductWithDetails(productId: number) {
  const [product] = await db.select({
    id: productsTable.id,
    sku: productsTable.sku,
    barcode: productsTable.barcode,
    name: productsTable.name,
    description: productsTable.description,
    categoryId: productsTable.categoryId,
    subCategoryId: productsTable.subCategoryId,
    supplierId: productsTable.supplierId,
    brand: productsTable.brand,
    model: productsTable.model,
    color: productsTable.color,
    unit: productsTable.unit,
    purchasePrice: productsTable.purchasePrice,
    salePrice: productsTable.salePrice,
    criticalStockLevel: productsTable.criticalStockLevel,
    imageUrl: productsTable.imageUrl,
    isActive: productsTable.isActive,
    createdAt: productsTable.createdAt,
    updatedAt: productsTable.updatedAt,
    categoryName: categoriesTable.name,
    supplierName: suppliersTable.name,
  }).from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .leftJoin(suppliersTable, eq(productsTable.supplierId, suppliersTable.id))
    .where(eq(productsTable.id, productId));

  if (!product) return null;

  const platformCodes = await db.select().from(platformCodesTable).where(eq(platformCodesTable.productId, productId));

  const warehouseStocks = await db.select({
    warehouseId: warehouseStockTable.warehouseId,
    warehouseName: warehousesTable.name,
    quantity: warehouseStockTable.quantity,
  }).from(warehouseStockTable)
    .leftJoin(warehousesTable, eq(warehouseStockTable.warehouseId, warehousesTable.id))
    .where(eq(warehouseStockTable.productId, productId));

  const currentStock = warehouseStocks.reduce((sum, ws) => sum + (ws.quantity || 0), 0);

  return {
    ...product,
    currentStock,
    warehouseStocks: warehouseStocks.map(ws => ({
      warehouseId: ws.warehouseId,
      warehouseName: ws.warehouseName || "",
      quantity: ws.quantity || 0,
    })),
    platformCodes: platformCodes.map(pc => ({
      id: pc.id,
      productId: pc.productId,
      platform: pc.platform,
      platformProductCode: pc.platformProductCode,
      platformProductName: pc.platformProductName,
      isActive: pc.isActive,
    })),
  };
}

router.get("/", async (req, res) => {
  try {
    const { search, categoryId, criticalOnly, page = "1", limit = "20" } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    if (search) conditions.push(ilike(productsTable.name, `%${search}%`));
    if (categoryId) conditions.push(eq(productsTable.categoryId, parseInt(categoryId as string)));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const allProducts = await db.select({
      id: productsTable.id,
      sku: productsTable.sku,
      name: productsTable.name,
      description: productsTable.description,
      categoryId: productsTable.categoryId,
      subCategoryId: productsTable.subCategoryId,
      supplierId: productsTable.supplierId,
      brand: productsTable.brand,
      model: productsTable.model,
      color: productsTable.color,
      barcode: productsTable.barcode,
      unit: productsTable.unit,
      purchasePrice: productsTable.purchasePrice,
      salePrice: productsTable.salePrice,
      criticalStockLevel: productsTable.criticalStockLevel,
      imageUrl: productsTable.imageUrl,
      isActive: productsTable.isActive,
      createdAt: productsTable.createdAt,
      updatedAt: productsTable.updatedAt,
      categoryName: categoriesTable.name,
      supplierName: suppliersTable.name,
    }).from(productsTable)
      .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
      .leftJoin(suppliersTable, eq(productsTable.supplierId, suppliersTable.id))
      .where(whereClause);

    const productsWithStock = await Promise.all(allProducts.map(async (product) => {
      const stocks = await db.select({ quantity: warehouseStockTable.quantity })
        .from(warehouseStockTable)
        .where(eq(warehouseStockTable.productId, product.id));
      const currentStock = stocks.reduce((sum, s) => sum + (s.quantity || 0), 0);
      const platformCodes = await db.select().from(platformCodesTable).where(eq(platformCodesTable.productId, product.id));
      return { ...product, currentStock, platformCodes };
    }));

    let filteredProducts = productsWithStock;
    if (criticalOnly === "true") {
      filteredProducts = productsWithStock.filter(p => p.currentStock <= p.criticalStockLevel);
    }

    const total = filteredProducts.length;
    const data = filteredProducts.slice(offset, offset + limitNum);

    res.json({
      data,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ürünler alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { sku, barcode, name, description, categoryId, subCategoryId, supplierId, brand, model, color, unit, purchasePrice, salePrice, criticalStockLevel, imageUrl } = req.body;
    if (!sku || !name) return res.status(400).json({ error: "SKU ve isim zorunludur" });

    const [product] = await db.insert(productsTable).values({
      sku,
      barcode: barcode || null,
      name,
      description,
      categoryId: categoryId || null,
      subCategoryId: subCategoryId || null,
      supplierId: supplierId || null,
      brand: brand || null,
      model: model || null,
      color: color || null,
      unit: unit || "Adet",
      purchasePrice: purchasePrice?.toString(),
      salePrice: salePrice?.toString(),
      criticalStockLevel: criticalStockLevel || 5,
      imageUrl,
    }).returning();

    const result = await getProductWithDetails(product.id);
    res.status(201).json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ürün oluşturulamadı" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const product = await getProductWithDetails(id);
    if (!product) return res.status(404).json({ error: "Ürün bulunamadı" });
    res.json(product);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ürün alınamadı" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { sku, barcode, name, description, categoryId, subCategoryId, supplierId, brand, model, color, unit, purchasePrice, salePrice, criticalStockLevel, isActive, imageUrl } = req.body;

    await db.update(productsTable).set({
      sku,
      barcode: barcode || null,
      name,
      description,
      categoryId: categoryId || null,
      subCategoryId: subCategoryId || null,
      supplierId: supplierId || null,
      brand: brand || null,
      model: model || null,
      color: color || null,
      unit,
      purchasePrice: purchasePrice?.toString(),
      salePrice: salePrice?.toString(),
      criticalStockLevel,
      isActive,
      imageUrl,
      updatedAt: new Date(),
    }).where(eq(productsTable.id, id));

    const product = await getProductWithDetails(id);
    if (!product) return res.status(404).json({ error: "Ürün bulunamadı" });
    res.json(product);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ürün güncellenemedi" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(platformCodesTable).where(eq(platformCodesTable.productId, id));
    await db.delete(warehouseStockTable).where(eq(warehouseStockTable.productId, id));
    await db.delete(productsTable).where(eq(productsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ürün silinemedi" });
  }
});

router.get("/:id/platform-codes", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const codes = await db.select().from(platformCodesTable).where(eq(platformCodesTable.productId, id));
    res.json(codes);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Platform kodları alınamadı" });
  }
});

router.post("/:id/platform-codes", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const codesData = req.body as Array<{ platform: string; platformProductCode: string; platformProductName?: string; isActive?: boolean }>;

    await db.delete(platformCodesTable).where(eq(platformCodesTable.productId, productId));

    if (codesData.length > 0) {
      await db.insert(platformCodesTable).values(codesData.map(c => ({
        productId,
        platform: c.platform,
        platformProductCode: c.platformProductCode,
        platformProductName: c.platformProductName,
        isActive: c.isActive ?? true,
      })));
    }

    const codes = await db.select().from(platformCodesTable).where(eq(platformCodesTable.productId, productId));
    res.json(codes);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Platform kodları kaydedilemedi" });
  }
});

export default router;
