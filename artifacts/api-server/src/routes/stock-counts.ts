import { Router } from "express";
import { db, stockCountsTable, stockCountItemsTable, productsTable, warehouseStockTable, warehousesTable, stockMovementsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";

const router = Router();

async function generateCountNo() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const prefix = `SYM-${yy}${mm}-`;
  const [last] = await db
    .select({ countNo: stockCountsTable.countNo })
    .from(stockCountsTable)
    .where(sql`${stockCountsTable.countNo} LIKE ${prefix + "%"}`)
    .orderBy(desc(stockCountsTable.id))
    .limit(1);
  const seq = last ? parseInt(last.countNo.split("-").pop() || "0") + 1 : 1;
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

// GET /api/stock-counts
router.get("/", async (req, res) => {
  try {
    const counts = await db
      .select({
        id: stockCountsTable.id,
        countNo: stockCountsTable.countNo,
        warehouseId: stockCountsTable.warehouseId,
        warehouseName: warehousesTable.name,
        status: stockCountsTable.status,
        notes: stockCountsTable.notes,
        createdAt: stockCountsTable.createdAt,
        completedAt: stockCountsTable.completedAt,
      })
      .from(stockCountsTable)
      .leftJoin(warehousesTable, eq(stockCountsTable.warehouseId, warehousesTable.id))
      .orderBy(desc(stockCountsTable.createdAt));

    const withCounts = await Promise.all(
      counts.map(async (c) => {
        const [{ total }] = await db
          .select({ total: sql<number>`count(*)` })
          .from(stockCountItemsTable)
          .where(eq(stockCountItemsTable.stockCountId, c.id));
        const [{ counted }] = await db
          .select({ counted: sql<number>`count(*) filter (where counted_qty is not null)` })
          .from(stockCountItemsTable)
          .where(eq(stockCountItemsTable.stockCountId, c.id));
        return { ...c, totalItems: Number(total), countedItems: Number(counted) };
      })
    );

    res.json(withCounts);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sayım listesi alınamadı" });
  }
});

// POST /api/stock-counts — create new count with all warehouse products
router.post("/", async (req, res) => {
  try {
    const { warehouseId, notes } = req.body;
    const countNo = await generateCountNo();

    const [count] = await db
      .insert(stockCountsTable)
      .values({ countNo, warehouseId: warehouseId || null, notes: notes || null, status: "taslak" })
      .returning();

    // Load products for the warehouse (or all products if no warehouse selected)
    const stockQuery = warehouseId
      ? db
          .select({ productId: warehouseStockTable.productId, qty: warehouseStockTable.quantity })
          .from(warehouseStockTable)
          .where(eq(warehouseStockTable.warehouseId, warehouseId))
      : db
          .select({ productId: warehouseStockTable.productId, qty: sql<number>`sum(${warehouseStockTable.quantity})` })
          .from(warehouseStockTable)
          .groupBy(warehouseStockTable.productId);

    const stocks = await stockQuery;

    if (stocks.length > 0) {
      await db.insert(stockCountItemsTable).values(
        stocks.map((s) => ({
          stockCountId: count.id,
          productId: s.productId,
          expectedQty: String(s.qty ?? 0),
          countedQty: null,
        }))
      );
    }

    res.status(201).json(count);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sayım oluşturulamadı" });
  }
});

// GET /api/stock-counts/:id
router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [count] = await db
      .select({
        id: stockCountsTable.id,
        countNo: stockCountsTable.countNo,
        warehouseId: stockCountsTable.warehouseId,
        warehouseName: warehousesTable.name,
        status: stockCountsTable.status,
        notes: stockCountsTable.notes,
        createdAt: stockCountsTable.createdAt,
        completedAt: stockCountsTable.completedAt,
      })
      .from(stockCountsTable)
      .leftJoin(warehousesTable, eq(stockCountsTable.warehouseId, warehousesTable.id))
      .where(eq(stockCountsTable.id, id));

    if (!count) return res.status(404).json({ error: "Sayım bulunamadı" });

    const items = await db
      .select({
        id: stockCountItemsTable.id,
        productId: stockCountItemsTable.productId,
        productName: productsTable.name,
        productSku: productsTable.sku,
        productBarcode: productsTable.barcode,
        productUnit: productsTable.unit,
        expectedQty: stockCountItemsTable.expectedQty,
        countedQty: stockCountItemsTable.countedQty,
        notes: stockCountItemsTable.notes,
      })
      .from(stockCountItemsTable)
      .leftJoin(productsTable, eq(stockCountItemsTable.productId, productsTable.id))
      .where(eq(stockCountItemsTable.stockCountId, id))
      .orderBy(productsTable.name);

    res.json({ ...count, items });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sayım alınamadı" });
  }
});

// PATCH /api/stock-counts/:id/items/:itemId — update a counted qty
router.patch("/:id/items/:itemId", async (req, res) => {
  try {
    const itemId = parseInt(req.params.itemId);
    const { countedQty, notes } = req.body;

    const [item] = await db
      .update(stockCountItemsTable)
      .set({
        countedQty: countedQty !== undefined && countedQty !== "" ? String(countedQty) : null,
        notes: notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(stockCountItemsTable.id, itemId))
      .returning();

    res.json(item);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kalem güncellenemedi" });
  }
});

// PATCH /api/stock-counts/:id — update status/notes
router.patch("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, notes } = req.body;
    const [count] = await db
      .update(stockCountsTable)
      .set({
        ...(status && { status }),
        ...(notes !== undefined && { notes }),
        ...(status === "tamamlandı" && { completedAt: new Date() }),
      })
      .where(eq(stockCountsTable.id, id))
      .returning();
    res.json(count);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sayım güncellenemedi" });
  }
});

// POST /api/stock-counts/:id/apply — apply counted quantities to warehouse stock
router.post("/:id/apply", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [count] = await db.select().from(stockCountsTable).where(eq(stockCountsTable.id, id)).limit(1);
    if (!count) return res.status(404).json({ error: "Sayım bulunamadı" });
    if (count.status === "tamamlandı") return res.status(400).json({ error: "Bu sayım zaten tamamlandı" });

    const items = await db
      .select()
      .from(stockCountItemsTable)
      .where(and(eq(stockCountItemsTable.stockCountId, id), sql`${stockCountItemsTable.countedQty} is not null`));

    if (items.length === 0) return res.status(400).json({ error: "Sayılmış ürün bulunmuyor" });

    const movements: any[] = [];

    for (const item of items) {
      const expected = Number(item.expectedQty);
      const counted = Number(item.countedQty);
      const diff = counted - expected;
      if (diff === 0) continue;

      const movType = diff > 0 ? "in" : "out";
      const absQty = Math.abs(diff);

      await db.execute(
        sql`INSERT INTO warehouse_stock (warehouse_id, product_id, quantity)
            VALUES (${count.warehouseId}, ${item.productId}, ${diff})
            ON CONFLICT (warehouse_id, product_id)
            DO UPDATE SET quantity = warehouse_stock.quantity + EXCLUDED.quantity`
      );

      movements.push({
        productId: item.productId,
        movementType: movType,
        quantity: Math.round(absQty),
        referenceNo: count.countNo,
        warehouseId: count.warehouseId ?? 0,
        description: `Stok sayımı düzeltmesi — ${count.countNo}`,
      });
    }

    if (movements.length > 0) {
      await db.insert(stockMovementsTable).values(movements);
    }

    await db
      .update(stockCountsTable)
      .set({ status: "tamamlandı", completedAt: new Date() })
      .where(eq(stockCountsTable.id, id));

    res.json({ applied: movements.length, message: `${movements.length} ürün için stok düzeltmesi yapıldı` });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sayım uygulanamadı" });
  }
});

// DELETE /api/stock-counts/:id
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(stockCountItemsTable).where(eq(stockCountItemsTable.stockCountId, id));
    await db.delete(stockCountsTable).where(eq(stockCountsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sayım silinemedi" });
  }
});

export default router;
