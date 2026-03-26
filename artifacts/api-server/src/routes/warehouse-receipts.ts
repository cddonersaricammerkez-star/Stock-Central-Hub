import { Router } from "express";
import { db } from "@workspace/db";
import {
  warehouseReceiptsTable,
  warehouseReceiptItemsTable,
  warehousesTable,
  suppliersTable,
  productsTable,
  warehouseStockTable,
  stockMovementsTable,
  ordersTable,
  orderItemsTable,
} from "@workspace/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";

const router = Router();

// Helper: upsert warehouse_stock (add or subtract qty)
async function updateWarehouseStock(productId: number, warehouseId: number, delta: number) {
  const existing = await db.select().from(warehouseStockTable)
    .where(and(eq(warehouseStockTable.productId, productId), eq(warehouseStockTable.warehouseId, warehouseId)))
    .limit(1);
  if (existing.length > 0) {
    await db.update(warehouseStockTable)
      .set({ quantity: sql`${warehouseStockTable.quantity} + ${delta}`, updatedAt: new Date() })
      .where(and(eq(warehouseStockTable.productId, productId), eq(warehouseStockTable.warehouseId, warehouseId)));
  } else {
    await db.insert(warehouseStockTable).values({ productId, warehouseId, quantity: Math.max(0, delta) });
  }
}

// Helper: apply stock changes when confirming a receipt
async function applyReceiptStock(receipt: any, items: any[]) {
  for (const item of items) {
    const productId = Number(item.productId);
    const qty = Number(item.quantity);
    const unitPrice = item.unitPrice ? String(item.unitPrice) : null;
    // Per-item warehouse overrides receipt-level warehouse
    const effectiveWarehouseId = item.warehouseId ? Number(item.warehouseId) : receipt.warehouseId;

    if (receipt.receiptType === "in") {
      // Inbound: increase stock in the item's (or receipt's) warehouse
      await updateWarehouseStock(productId, effectiveWarehouseId, qty);
      await db.insert(stockMovementsTable).values({
        productId,
        warehouseId: receipt.warehouseId,
        movementType: "in",
        quantity: qty,
        unitPrice,
        description: `${receipt.entryType === "purchase" ? "Alım" : receipt.entryType === "return" ? "İade" : receipt.entryType === "count" ? "Sayım" : receipt.entryType === "transfer" ? "Transfer Giriş" : "Giriş"} — ${receipt.receiptNo}`,
        referenceNo: receipt.receiptNo,
        platform: "manual",
      });
      // If transfer: also decrease from target (source) warehouse
      if (receipt.entryType === "transfer" && receipt.targetWarehouseId) {
        await updateWarehouseStock(productId, receipt.targetWarehouseId, -qty);
        await db.insert(stockMovementsTable).values({
          productId,
          warehouseId: receipt.targetWarehouseId,
          movementType: "out",
          quantity: qty,
          unitPrice,
          description: `Transfer Çıkış — ${receipt.receiptNo}`,
          referenceNo: receipt.receiptNo,
          platform: "manual",
        });
      }
    } else if (receipt.receiptType === "out") {
      // Outbound: decrease stock from the receipt's warehouse
      await updateWarehouseStock(productId, receipt.warehouseId, -qty);
      await db.insert(stockMovementsTable).values({
        productId,
        warehouseId: receipt.warehouseId,
        movementType: "out",
        quantity: qty,
        unitPrice,
        description: `${receipt.entryType === "sale" ? "Satış" : receipt.entryType === "return" ? "İade" : receipt.entryType === "transfer" ? "Transfer Çıkış" : "Çıkış"} — ${receipt.receiptNo}`,
        referenceNo: receipt.receiptNo,
        platform: "manual",
      });
      // If transfer out: also increase stock in the target warehouse
      if (receipt.entryType === "transfer" && receipt.targetWarehouseId) {
        await updateWarehouseStock(productId, receipt.targetWarehouseId, qty);
        await db.insert(stockMovementsTable).values({
          productId,
          warehouseId: receipt.targetWarehouseId,
          movementType: "in",
          quantity: qty,
          unitPrice,
          description: `Transfer Giriş — ${receipt.receiptNo}`,
          referenceNo: receipt.receiptNo,
          platform: "manual",
        });
      }
    }
  }
}

// Generate receipt number: GRS-2506-0001 for in, CKS-2506-0001 for out, TRF-2506-0001 for transfer
async function generateReceiptNo(type: string): Promise<string> {
  const prefix = type === "in" ? "GRS" : type === "out" ? "CKS" : "TRF";
  const now = new Date();
  const ym = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const count = await db
    .select({ c: sql<number>`count(*)` })
    .from(warehouseReceiptsTable)
    .where(and(eq(warehouseReceiptsTable.receiptType, type)));
  const seq = String(Number(count[0].c) + 1).padStart(4, "0");
  return `${prefix}-${ym}-${seq}`;
}

// GET /api/warehouse-receipts?type=in&status=draft
router.get("/", async (req, res) => {
  try {
    const { type, status, module } = req.query as Record<string, string>;
    const conditions: any[] = [];
    if (type) conditions.push(eq(warehouseReceiptsTable.receiptType, type));
    if (status) conditions.push(eq(warehouseReceiptsTable.status, status));
    if (module) conditions.push(eq(warehouseReceiptsTable.module, module));

    const receipts = await db
      .select({
        id: warehouseReceiptsTable.id,
        receiptNo: warehouseReceiptsTable.receiptNo,
        receiptType: warehouseReceiptsTable.receiptType,
        module: warehouseReceiptsTable.module,
        referenceNo: warehouseReceiptsTable.referenceNo,
        entryType: warehouseReceiptsTable.entryType,
        warehouseId: warehouseReceiptsTable.warehouseId,
        warehouseName: warehousesTable.name,
        targetWarehouseId: warehouseReceiptsTable.targetWarehouseId,
        targetWarehouseName: sql<string | null>`(select name from warehouses where id = ${warehouseReceiptsTable.targetWarehouseId})`,
        supplierId: warehouseReceiptsTable.supplierId,
        supplierName: suppliersTable.name,
        receiptDate: warehouseReceiptsTable.receiptDate,
        status: warehouseReceiptsTable.status,
        notes: warehouseReceiptsTable.notes,
        orderId: warehouseReceiptsTable.orderId,
        customerName: warehouseReceiptsTable.customerName,
        customerAddress: warehouseReceiptsTable.customerAddress,
        orderNo: sql<string | null>`(select order_no from orders where id = ${warehouseReceiptsTable.orderId})`,
        createdAt: warehouseReceiptsTable.createdAt,
      })
      .from(warehouseReceiptsTable)
      .leftJoin(warehousesTable, eq(warehouseReceiptsTable.warehouseId, warehousesTable.id))
      .leftJoin(suppliersTable, eq(warehouseReceiptsTable.supplierId, suppliersTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(warehouseReceiptsTable.createdAt));

    // Get item counts and total qty per receipt
    const itemSummaries = await db
      .select({
        receiptId: warehouseReceiptItemsTable.receiptId,
        productCount: sql<number>`count(distinct ${warehouseReceiptItemsTable.productId})`,
        totalQty: sql<number>`sum(${warehouseReceiptItemsTable.quantity})`,
      })
      .from(warehouseReceiptItemsTable)
      .groupBy(warehouseReceiptItemsTable.receiptId);

    const summaryMap = Object.fromEntries(itemSummaries.map(s => [s.receiptId, s]));

    const result = receipts.map(r => ({
      ...r,
      productCount: Number(summaryMap[r.id]?.productCount || 0),
      totalQty: Number(summaryMap[r.id]?.totalQty || 0),
      itemCount: Number(summaryMap[r.id]?.productCount || 0),
    }));

    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiş listesi alınamadı" });
  }
});

// GET /api/warehouse-receipts/:id
router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [receipt] = await db
      .select({
        id: warehouseReceiptsTable.id,
        receiptNo: warehouseReceiptsTable.receiptNo,
        receiptType: warehouseReceiptsTable.receiptType,
        module: warehouseReceiptsTable.module,
        referenceNo: warehouseReceiptsTable.referenceNo,
        entryType: warehouseReceiptsTable.entryType,
        warehouseId: warehouseReceiptsTable.warehouseId,
        warehouseName: warehousesTable.name,
        targetWarehouseId: warehouseReceiptsTable.targetWarehouseId,
        targetWarehouseName: sql<string | null>`(select name from warehouses where id = ${warehouseReceiptsTable.targetWarehouseId})`,
        supplierId: warehouseReceiptsTable.supplierId,
        supplierName: suppliersTable.name,
        receiptDate: warehouseReceiptsTable.receiptDate,
        status: warehouseReceiptsTable.status,
        notes: warehouseReceiptsTable.notes,
        orderId: warehouseReceiptsTable.orderId,
        customerName: warehouseReceiptsTable.customerName,
        customerAddress: warehouseReceiptsTable.customerAddress,
        orderNo: sql<string | null>`(select order_no from orders where id = ${warehouseReceiptsTable.orderId})`,
        createdAt: warehouseReceiptsTable.createdAt,
      })
      .from(warehouseReceiptsTable)
      .leftJoin(warehousesTable, eq(warehouseReceiptsTable.warehouseId, warehousesTable.id))
      .leftJoin(suppliersTable, eq(warehouseReceiptsTable.supplierId, suppliersTable.id))
      .where(eq(warehouseReceiptsTable.id, id))
      .limit(1);

    if (!receipt) return res.status(404).json({ error: "Fiş bulunamadı" });

    const items = await db
      .select({
        id: warehouseReceiptItemsTable.id,
        receiptId: warehouseReceiptItemsTable.receiptId,
        productId: warehouseReceiptItemsTable.productId,
        productName: productsTable.name,
        sku: productsTable.sku,
        quantity: warehouseReceiptItemsTable.quantity,
        unitPrice: warehouseReceiptItemsTable.unitPrice,
        notes: warehouseReceiptItemsTable.notes,
      })
      .from(warehouseReceiptItemsTable)
      .leftJoin(productsTable, eq(warehouseReceiptItemsTable.productId, productsTable.id))
      .where(eq(warehouseReceiptItemsTable.receiptId, id));

    res.json({ ...receipt, items });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiş alınamadı" });
  }
});

// POST /api/warehouse-receipts
router.post("/", async (req, res) => {
  try {
    const { receiptType, module: mod, referenceNo, orderId, customerName, customerAddress, warehouseId, targetWarehouseId, supplierId, receiptDate, entryType, status, notes, items } = req.body;

    const receiptNo = await generateReceiptNo(receiptType);

    const [receipt] = await db
      .insert(warehouseReceiptsTable)
      .values({
        receiptNo,
        receiptType,
        module: mod || "warehouse",
        referenceNo: referenceNo || null,
        orderId: orderId ? Number(orderId) : null,
        customerName: customerName || null,
        customerAddress: customerAddress || null,
        warehouseId: Number(warehouseId),
        targetWarehouseId: targetWarehouseId ? Number(targetWarehouseId) : null,
        supplierId: supplierId ? Number(supplierId) : null,
        receiptDate: receiptDate || new Date().toISOString().slice(0, 10),
        entryType: entryType || "purchase",
        status: status || "draft",
        notes: notes || null,
      })
      .returning();

    let insertedItems: any[] = [];
    if (items && items.length > 0) {
      insertedItems = items.map((item: any) => ({
        receiptId: receipt.id,
        productId: Number(item.productId),
        quantity: Number(item.quantity),
        unitPrice: item.unitPrice ? String(item.unitPrice) : null,
        notes: item.notes || null,
      }));
      await db.insert(warehouseReceiptItemsTable).values(insertedItems);
    }

    // If created directly as confirmed, apply stock changes immediately
    if (receipt.status === "confirmed" && insertedItems.length > 0) {
      await applyReceiptStock(receipt, insertedItems);
      // If irsaliye + linked order, update order status → shipped
      if (receipt.module === "irsaliye" && receipt.orderId) {
        await db.update(ordersTable).set({ status: "shipped", updatedAt: new Date() }).where(eq(ordersTable.id, receipt.orderId));
      }
    }

    res.status(201).json(receipt);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiş oluşturulamadı" });
  }
});

// PUT /api/warehouse-receipts/:id
router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { warehouseId, targetWarehouseId, supplierId, receiptDate, entryType, status, notes, referenceNo, items } = req.body;

    // Fetch the existing receipt to detect status transition
    const [existing] = await db.select().from(warehouseReceiptsTable).where(eq(warehouseReceiptsTable.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Fiş bulunamadı" });

    const [receipt] = await db
      .update(warehouseReceiptsTable)
      .set({
        warehouseId: warehouseId ? Number(warehouseId) : undefined,
        targetWarehouseId: targetWarehouseId ? Number(targetWarehouseId) : null,
        supplierId: supplierId ? Number(supplierId) : null,
        receiptDate: receiptDate || undefined,
        entryType: entryType || undefined,
        status: status || undefined,
        notes: notes ?? null,
        referenceNo: referenceNo ?? null,
        updatedAt: new Date(),
      })
      .where(eq(warehouseReceiptsTable.id, id))
      .returning();

    if (items !== undefined) {
      await db.delete(warehouseReceiptItemsTable).where(eq(warehouseReceiptItemsTable.receiptId, id));
      if (items.length > 0) {
        await db.insert(warehouseReceiptItemsTable).values(
          items.map((item: any) => ({
            receiptId: id,
            productId: Number(item.productId),
            quantity: Number(item.quantity),
            unitPrice: item.unitPrice ? String(item.unitPrice) : null,
            notes: item.notes || null,
          }))
        );
      }
    }

    // If transitioning draft → confirmed: apply stock changes
    if (status === "confirmed" && existing.status !== "confirmed") {
      const currentItems = await db.select().from(warehouseReceiptItemsTable)
        .where(eq(warehouseReceiptItemsTable.receiptId, id));
      await applyReceiptStock(receipt, currentItems);
      // If irsaliye + linked order, update order status → shipped
      if (receipt.module === "irsaliye" && receipt.orderId) {
        await db.update(ordersTable).set({ status: "shipped", updatedAt: new Date() }).where(eq(ordersTable.id, receipt.orderId));
      }
    }

    res.json(receipt);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiş güncellenemedi" });
  }
});

// DELETE /api/warehouse-receipts/:id
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    // Fetch the receipt to check status
    const [receipt] = await db.select().from(warehouseReceiptsTable).where(eq(warehouseReceiptsTable.id, id));
    if (!receipt) return res.status(404).json({ error: "Fiş bulunamadı" });

    // If confirmed, reverse all associated stock movements
    if (receipt.status === "confirmed") {
      const movements = await db.select().from(stockMovementsTable)
        .where(eq(stockMovementsTable.referenceNo, receipt.receiptNo));
      for (const mv of movements) {
        // Reverse: "in" becomes negative delta, "out" becomes positive delta
        const delta = mv.movementType === "in" ? -mv.quantity : mv.quantity;
        await updateWarehouseStock(mv.productId, mv.warehouseId, delta);
      }
      await db.delete(stockMovementsTable).where(eq(stockMovementsTable.referenceNo, receipt.receiptNo));
    }

    await db.delete(warehouseReceiptItemsTable).where(eq(warehouseReceiptItemsTable.receiptId, id));
    await db.delete(warehouseReceiptsTable).where(eq(warehouseReceiptsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiş silinemedi" });
  }
});

export default router;
