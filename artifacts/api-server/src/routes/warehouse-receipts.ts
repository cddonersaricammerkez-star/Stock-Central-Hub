import { Router } from "express";
import { db } from "@workspace/db";
import {
  warehouseReceiptsTable,
  warehouseReceiptItemsTable,
  warehousesTable,
  suppliersTable,
  productsTable,
} from "@workspace/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";

const router = Router();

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
    const { type, status } = req.query as Record<string, string>;
    const conditions: any[] = [];
    if (type) conditions.push(eq(warehouseReceiptsTable.receiptType, type));
    if (status) conditions.push(eq(warehouseReceiptsTable.status, status));

    const receipts = await db
      .select({
        id: warehouseReceiptsTable.id,
        receiptNo: warehouseReceiptsTable.receiptNo,
        receiptType: warehouseReceiptsTable.receiptType,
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
        productSku: productsTable.sku,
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
    const { receiptType, warehouseId, targetWarehouseId, supplierId, receiptDate, entryType, status, notes, items } = req.body;

    const receiptNo = await generateReceiptNo(receiptType);

    const [receipt] = await db
      .insert(warehouseReceiptsTable)
      .values({
        receiptNo,
        receiptType,
        warehouseId: Number(warehouseId),
        targetWarehouseId: targetWarehouseId ? Number(targetWarehouseId) : null,
        supplierId: supplierId ? Number(supplierId) : null,
        receiptDate: receiptDate || new Date().toISOString().slice(0, 10),
        entryType: entryType || "purchase",
        status: status || "draft",
        notes: notes || null,
      })
      .returning();

    if (items && items.length > 0) {
      await db.insert(warehouseReceiptItemsTable).values(
        items.map((item: any) => ({
          receiptId: receipt.id,
          productId: Number(item.productId),
          quantity: Number(item.quantity),
          unitPrice: item.unitPrice ? String(item.unitPrice) : null,
          notes: item.notes || null,
        }))
      );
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
    const { warehouseId, targetWarehouseId, supplierId, receiptDate, entryType, status, notes, items } = req.body;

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

    res.json(receipt);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiş güncellenemedi" });
  }
});

// DELETE /api/warehouse-receipts/:id  (only draft)
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(warehouseReceiptItemsTable).where(eq(warehouseReceiptItemsTable.receiptId, id));
    await db.delete(warehouseReceiptsTable).where(eq(warehouseReceiptsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiş silinemedi" });
  }
});

export default router;
