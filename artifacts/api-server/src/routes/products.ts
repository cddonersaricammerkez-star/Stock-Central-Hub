import { Router } from "express";
import { db, productsTable, categoriesTable, suppliersTable, platformCodesTable, warehouseStockTable, warehousesTable, stockMovementsTable, priceHistoryTable, warehouseReceiptsTable, warehouseReceiptItemsTable } from "@workspace/db";
import { eq, ilike, and, desc, sql, inArray } from "drizzle-orm";

const router = Router();

function productSelectFields() {
  return {
    id: productsTable.id,
    sku: productsTable.sku,
    barcode: productsTable.barcode,
    name: productsTable.name,
    description: productsTable.description,
    descriptionHtml: productsTable.descriptionHtml,
    categoryId: productsTable.categoryId,
    subCategoryId: productsTable.subCategoryId,
    supplierId: productsTable.supplierId,
    brand: productsTable.brand,
    model: productsTable.model,
    color: productsTable.color,
    unit: productsTable.unit,
    packageUnit: productsTable.packageUnit,
    packageQuantity: productsTable.packageQuantity,
    cost: productsTable.cost,
    purchasePrice: productsTable.purchasePrice,
    salePrice: productsTable.salePrice,
    vatRate: productsTable.vatRate,
    wasteRate: productsTable.wasteRate,
    criticalStockLevel: productsTable.criticalStockLevel,
    images: productsTable.images,
    imageUrl: productsTable.imageUrl,
    isActive: productsTable.isActive,
    createdAt: productsTable.createdAt,
    updatedAt: productsTable.updatedAt,
    categoryName: categoriesTable.name,
    supplierName: suppliersTable.name,
  };
}

async function getProductWithDetails(productId: number) {
  const [product] = await db.select(productSelectFields())
    .from(productsTable)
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
    const { search, categoryId, isActive, criticalOnly, page = "1", limit = "20" } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    if (search) conditions.push(ilike(productsTable.name, `%${search}%`));
    if (categoryId) conditions.push(eq(productsTable.categoryId, parseInt(categoryId as string)));
    if (isActive === "true") conditions.push(eq(productsTable.isActive, true));
    if (isActive === "false") conditions.push(eq(productsTable.isActive, false));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const allProducts = await db.select(productSelectFields())
      .from(productsTable)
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

    res.json({ data, total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ürünler alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      sku, barcode, name, description, descriptionHtml,
      categoryId, subCategoryId, supplierId,
      brand, model, color, unit, packageUnit, packageQuantity,
      cost, purchasePrice, salePrice, vatRate, wasteRate,
      criticalStockLevel, images, imageUrl,
    } = req.body;
    if (!sku || !name) return res.status(400).json({ error: "SKU ve isim zorunludur" });

    const [product] = await db.insert(productsTable).values({
      sku,
      barcode: barcode || null,
      name,
      description: description || null,
      descriptionHtml: descriptionHtml || null,
      categoryId: categoryId || null,
      subCategoryId: subCategoryId || null,
      supplierId: supplierId || null,
      brand: brand || null,
      model: model || null,
      color: color || null,
      unit: unit || "Adet",
      packageUnit: packageUnit || null,
      packageQuantity: packageQuantity?.toString() || null,
      cost: cost?.toString() || null,
      purchasePrice: purchasePrice?.toString() || null,
      salePrice: salePrice?.toString() || null,
      vatRate: vatRate?.toString() || "18",
      wasteRate: wasteRate?.toString() || null,
      criticalStockLevel: criticalStockLevel || 5,
      images: images || [],
      imageUrl: imageUrl || null,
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
    const {
      sku, barcode, name, description, descriptionHtml,
      categoryId, subCategoryId, supplierId,
      brand, model, color, unit, packageUnit, packageQuantity,
      cost, purchasePrice, salePrice, currency, vatRate, wasteRate,
      criticalStockLevel, isActive, images, imageUrl,
    } = req.body;

    // Fetch current price to detect changes
    const [current] = await db.select({ salePrice: productsTable.salePrice, currency: productsTable.currency })
      .from(productsTable).where(eq(productsTable.id, id));

    await db.update(productsTable).set({
      sku,
      barcode: barcode || null,
      name,
      description: description || null,
      descriptionHtml: descriptionHtml || null,
      categoryId: categoryId || null,
      subCategoryId: subCategoryId || null,
      supplierId: supplierId || null,
      brand: brand || null,
      model: model || null,
      color: color || null,
      unit,
      packageUnit: packageUnit || null,
      packageQuantity: packageQuantity?.toString() || null,
      cost: cost?.toString() || null,
      purchasePrice: purchasePrice?.toString() || null,
      salePrice: salePrice?.toString() || null,
      currency: currency || "TRY",
      vatRate: vatRate?.toString() || "18",
      wasteRate: wasteRate?.toString() || null,
      criticalStockLevel,
      isActive,
      images: images || [],
      imageUrl: imageUrl || null,
      updatedAt: new Date(),
    }).where(eq(productsTable.id, id));

    // Auto-log price change if salePrice changed
    if (current && salePrice != null && String(salePrice) !== String(current.salePrice || "")) {
      await db.insert(priceHistoryTable).values({
        productId: id,
        priceType: "main",
        price: String(salePrice),
        currency: currency || "TRY",
        note: `Ana fiyat güncellendi (önceki: ${current.salePrice || "-"} ${current.currency || "TRY"})`,
      });
    }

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
    const codesData = req.body as Array<{ platform: string; platformProductCode: string; platformProductName?: string; commissionRate?: number; isActive?: boolean }>;

    await db.delete(platformCodesTable).where(eq(platformCodesTable.productId, productId));

    if (codesData.length > 0) {
      await db.insert(platformCodesTable).values(codesData.map(c => ({
        productId,
        platform: c.platform,
        platformProductCode: c.platformProductCode,
        platformProductName: c.platformProductName,
        commissionRate: c.commissionRate != null ? String(c.commissionRate) : null,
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

// Warehouse stock summary from stock movements for a specific product
router.get("/:id/warehouse-movements", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const warehouses = await db.select().from(warehousesTable).where(eq(warehousesTable.isActive, true));

    // Current stock from warehouseStockTable (actual persisted stock)
    const warehouseStocks = await db.select({
      warehouseId: warehouseStockTable.warehouseId,
      warehouseName: warehousesTable.name,
      warehouseCode: warehousesTable.code,
      quantity: warehouseStockTable.quantity,
    }).from(warehouseStockTable)
      .leftJoin(warehousesTable, eq(warehouseStockTable.warehouseId, warehousesTable.id))
      .where(eq(warehouseStockTable.productId, productId));

    const movements = await db.select({
      id: stockMovementsTable.id,
      warehouseId: stockMovementsTable.warehouseId,
      movementType: stockMovementsTable.movementType,
      quantity: stockMovementsTable.quantity,
      unitPrice: stockMovementsTable.unitPrice,
      description: stockMovementsTable.description,
      referenceNo: stockMovementsTable.referenceNo,
      platform: stockMovementsTable.platform,
      createdAt: stockMovementsTable.createdAt,
    }).from(stockMovementsTable)
      .where(eq(stockMovementsTable.productId, productId))
      .orderBy(desc(stockMovementsTable.createdAt));

    const warehouseSummary = warehouses.map(wh => {
      const whMovements = movements.filter(m => m.warehouseId === wh.id);
      const totalIn = whMovements.filter(m => m.movementType === "in").reduce((s, m) => s + m.quantity, 0);
      const totalOut = whMovements.filter(m => m.movementType === "out").reduce((s, m) => s + m.quantity, 0);
      return {
        warehouseId: wh.id,
        warehouseName: wh.name,
        warehouseCode: wh.code,
        totalIn,
        totalOut,
        net: totalIn - totalOut,
      };
    }).filter(wh => wh.totalIn > 0 || wh.totalOut > 0);

    // Fetch receipts for this product to know each movement's module
    // Join warehouse_receipt_items → warehouse_receipts via referenceNo stored in stock_movements
    const receiptModuleMap: Record<string, { module: string; receiptType: string; entryType: string }> = {};
    const productReceipts = await db
      .select({
        receiptNo: warehouseReceiptsTable.receiptNo,
        module: warehouseReceiptsTable.module,
        receiptType: warehouseReceiptsTable.receiptType,
        entryType: warehouseReceiptsTable.entryType,
      })
      .from(warehouseReceiptItemsTable)
      .innerJoin(warehouseReceiptsTable, eq(warehouseReceiptItemsTable.receiptId, warehouseReceiptsTable.id))
      .where(eq(warehouseReceiptItemsTable.productId, productId));
    for (const r of productReceipts) {
      receiptModuleMap[r.receiptNo] = { module: r.module || "warehouse", receiptType: r.receiptType, entryType: r.entryType };
    }

    const mapMovement = (m: typeof movements[0]) => ({
      id: m.id,
      date: m.createdAt,
      warehouseId: m.warehouseId,
      warehouseName: warehouses.find(w => w.id === m.warehouseId)?.name || "-",
      quantity: m.quantity,
      unitPrice: m.unitPrice,
      total: m.unitPrice ? (Number(m.unitPrice) * m.quantity).toFixed(2) : null,
      referenceNo: m.referenceNo,
      description: m.description,
      platform: m.platform,
      module: m.referenceNo ? (receiptModuleMap[m.referenceNo]?.module || "warehouse") : "warehouse",
      receiptType: m.referenceNo ? (receiptModuleMap[m.referenceNo]?.receiptType || "") : "",
      entryType: m.referenceNo ? (receiptModuleMap[m.referenceNo]?.entryType || "") : "",
    });

    // Alış faturalar: "in" + has unit price + from stock module (purchase/return, not warehouse transfer)
    const purchaseHistory = movements
      .filter(m => {
        if (m.movementType !== "in" || !m.unitPrice) return false;
        const info = m.referenceNo ? receiptModuleMap[m.referenceNo] : null;
        if (!info) return true; // legacy: show if no receipt info
        // Exclude if this "in" movement is from a warehouse transfer (Transfer Giriş from a CKS receipt)
        if (info.module === "warehouse" && info.entryType === "transfer") return false;
        return info.module === "stock";
      })
      .map(mapMovement);

    // Satış / stok çıkış belgeleri: "out" + from stock module only
    const saleHistory = movements
      .filter(m => {
        if (m.movementType !== "out") return false;
        const info = m.referenceNo ? receiptModuleMap[m.referenceNo] : null;
        if (!info) return false;
        return info.module === "stock";
      })
      .map(mapMovement);

    // Weighted average cost from ALL inbound purchase movements (stock module, with unit price)
    const purchaseWithPrice = movements.filter(m =>
      m.movementType === "in" && m.unitPrice && Number(m.unitPrice) > 0 && (() => {
        const info = m.referenceNo ? receiptModuleMap[m.referenceNo] : null;
        if (!info) return true;
        if (info.module === "warehouse" && info.entryType === "transfer") return false;
        return true;
      })()
    );
    const totalQty = purchaseWithPrice.reduce((s, m) => s + m.quantity, 0);
    const totalValue = purchaseWithPrice.reduce((s, m) => s + (Number(m.unitPrice) * m.quantity), 0);
    const averageCost = totalQty > 0 ? (totalValue / totalQty) : null;
    const averageCostCurrency = "TRY";

    res.json({ warehouseSummary, warehouseStocks, movements, purchaseHistory, saleHistory, averageCost, averageCostCurrency });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Depo hareketleri alınamadı" });
  }
});

// POST /api/products/bulk-price — toplu fiyat güncelleme (kategori + pazaryeri + fiyat geçmişi)
router.post("/bulk-price", async (req, res) => {
  try {
    const {
      ids,
      categoryId,
      field,
      type,
      value,
      updatePlatforms,
      platforms,
      note,
    } = req.body as {
      ids?: number[];
      categoryId?: number;
      field: "salePrice" | "purchasePrice" | "both";
      type: "fixed" | "percent_increase" | "percent_decrease";
      value: number;
      updatePlatforms?: boolean;
      platforms?: string[];
      note?: string;
    };

    if (value == null || isNaN(value) || value < 0) {
      return res.status(400).json({ error: "Geçersiz değer" });
    }

    // Determine which products to update: by category OR by explicit IDs
    let targetProducts: { id: number; salePrice: string | null; purchasePrice: string | null }[] = [];
    if (categoryId) {
      targetProducts = await db
        .select({ id: productsTable.id, salePrice: productsTable.salePrice, purchasePrice: productsTable.purchasePrice })
        .from(productsTable)
        .where(eq(productsTable.categoryId, categoryId));
    } else if (Array.isArray(ids) && ids.length > 0) {
      targetProducts = await db
        .select({ id: productsTable.id, salePrice: productsTable.salePrice, purchasePrice: productsTable.purchasePrice })
        .from(productsTable)
        .where(inArray(productsTable.id, ids));
    } else {
      return res.status(400).json({ error: "Kategori veya ürün seçimi zorunludur" });
    }

    if (targetProducts.length === 0) {
      return res.status(400).json({ error: "Güncellenecek ürün bulunamadı" });
    }

    const computeNew = (current: string | null): string => {
      const cur = Number(current ?? 0);
      if (type === "fixed") return String(Math.round(value * 100) / 100);
      if (type === "percent_increase") return String(Math.round(cur * (1 + value / 100) * 100) / 100);
      if (type === "percent_decrease") return String(Math.round(cur * (1 - value / 100) * 100) / 100);
      return String(cur);
    };

    let updated = 0;
    let platformsUpdated = 0;
    const historyEntries: any[] = [];

    for (const p of targetProducts) {
      const newSale = field !== "purchasePrice" ? computeNew(p.salePrice) : null;
      const newPurchase = field !== "salePrice" ? computeNew(p.purchasePrice) : null;

      await db.update(productsTable).set({
        ...(newSale !== null && { salePrice: newSale }),
        ...(newPurchase !== null && { purchasePrice: newPurchase }),
        updatedAt: new Date(),
      }).where(eq(productsTable.id, p.id));

      // Record price history for main price
      if (newSale !== null) {
        historyEntries.push({ productId: p.id, priceType: "main", price: newSale, note: note || "Toplu fiyat güncelleme" });
      }

      // Update platform prices
      if (updatePlatforms && Array.isArray(platforms) && platforms.length > 0 && newSale !== null) {
        const platCodes = await db
          .select({ id: platformCodesTable.id, platform: platformCodesTable.platform })
          .from(platformCodesTable)
          .where(and(eq(platformCodesTable.productId, p.id), eq(platformCodesTable.isActive, true)));

        for (const pc of platCodes) {
          if (!platforms.includes(pc.platform)) continue;
          await db.update(platformCodesTable).set({ salePrice: newSale, updatedAt: new Date() }).where(eq(platformCodesTable.id, pc.id));
          historyEntries.push({ productId: p.id, priceType: pc.platform, price: newSale, note: note || "Toplu fiyat güncelleme" });
          platformsUpdated++;
        }
      }

      updated++;
    }

    if (historyEntries.length > 0) {
      await db.insert(priceHistoryTable).values(historyEntries);
    }

    res.json({ updated, platformsUpdated, historyRecorded: historyEntries.length });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiyat güncellenemedi" });
  }
});

// POST /api/products/import — CSV'den toplu ürün içe aktarma
router.post("/import", async (req, res) => {
  try {
    const { rows } = req.body as {
      rows: Array<{
        sku: string;
        name: string;
        barcode?: string;
        brand?: string;
        model?: string;
        color?: string;
        description?: string;
        unit?: string;
        purchasePrice?: string | number;
        salePrice?: string | number;
        vatRate?: string | number;
        criticalStockLevel?: string | number;
      }>;
    };

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: "Geçerli satır bulunamadı" });
    }

    const results = { created: 0, updated: 0, errors: [] as string[] };

    for (const row of rows) {
      if (!row.sku || !row.name) {
        results.errors.push(`Eksik SKU veya ad: ${JSON.stringify(row)}`);
        continue;
      }
      try {
        const existing = await db
          .select({ id: productsTable.id })
          .from(productsTable)
          .where(eq(productsTable.sku, String(row.sku).trim()))
          .limit(1);

        const payload = {
          sku: String(row.sku).trim(),
          name: String(row.name).trim(),
          barcode: row.barcode ? String(row.barcode).trim() : null,
          brand: row.brand ? String(row.brand).trim() : null,
          model: row.model ? String(row.model).trim() : null,
          color: row.color ? String(row.color).trim() : null,
          description: row.description ? String(row.description).trim() : null,
          unit: row.unit ? String(row.unit).trim() : "adet",
          purchasePrice: row.purchasePrice != null && row.purchasePrice !== "" ? String(row.purchasePrice) : null,
          salePrice: row.salePrice != null && row.salePrice !== "" ? String(row.salePrice) : null,
          vatRate: row.vatRate != null && row.vatRate !== "" ? Number(row.vatRate) : 20,
          criticalStockLevel: row.criticalStockLevel != null && row.criticalStockLevel !== "" ? Number(row.criticalStockLevel) : 5,
          updatedAt: new Date(),
        };

        if (existing.length > 0) {
          await db.update(productsTable).set(payload).where(eq(productsTable.id, existing[0].id));
          results.updated++;
        } else {
          await db.insert(productsTable).values({ ...payload, isActive: true });
          results.created++;
        }
      } catch (err: any) {
        results.errors.push(`SKU ${row.sku}: ${err.message}`);
      }
    }

    res.json(results);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "İçe aktarma başarısız" });
  }
});

router.get("/:id/warehouse-stock", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const stocks = await db
      .select({
        warehouseId: warehouseStockTable.warehouseId,
        warehouseName: warehousesTable.name,
        city: warehousesTable.city,
        quantity: warehouseStockTable.quantity,
      })
      .from(warehouseStockTable)
      .leftJoin(warehousesTable, eq(warehouseStockTable.warehouseId, warehousesTable.id))
      .where(eq(warehouseStockTable.productId, productId))
      .orderBy(desc(warehouseStockTable.quantity));
    res.json(stocks.filter(s => s.quantity > 0));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Depo stokları alınamadı" });
  }
});

export default router;
