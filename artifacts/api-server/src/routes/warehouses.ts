import { Router } from "express";
import { db, warehousesTable, warehouseStockTable } from "@workspace/db";
import { eq, sum } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const warehouses = await db.select().from(warehousesTable).orderBy(warehousesTable.name);
    const result = await Promise.all(warehouses.map(async (w) => {
      const stockResult = await db.select({ total: sum(warehouseStockTable.quantity) })
        .from(warehouseStockTable)
        .where(eq(warehouseStockTable.warehouseId, w.id));
      return {
        ...w,
        currentOccupancy: Number(stockResult[0]?.total ?? 0),
      };
    }));
    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Depolar alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, code, address, city, capacity } = req.body;
    if (!name || !code) return res.status(400).json({ error: "İsim ve kod zorunludur" });
    const [wh] = await db.insert(warehousesTable).values({ name, code, address, city, capacity }).returning();
    res.status(201).json({ ...wh, currentOccupancy: 0 });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Depo oluşturulamadı" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [wh] = await db.select().from(warehousesTable).where(eq(warehousesTable.id, id));
    if (!wh) return res.status(404).json({ error: "Depo bulunamadı" });
    const stockResult = await db.select({ total: sum(warehouseStockTable.quantity) }).from(warehouseStockTable).where(eq(warehouseStockTable.warehouseId, id));
    res.json({ ...wh, currentOccupancy: Number(stockResult[0]?.total ?? 0) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Depo alınamadı" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, code, address, city, capacity, isActive } = req.body;
    const [wh] = await db.update(warehousesTable).set({ name, code, address, city, capacity, isActive, updatedAt: new Date() }).where(eq(warehousesTable.id, id)).returning();
    if (!wh) return res.status(404).json({ error: "Depo bulunamadı" });
    res.json({ ...wh, currentOccupancy: 0 });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Depo güncellenemedi" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(warehousesTable).where(eq(warehousesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Depo silinemedi" });
  }
});

export default router;
