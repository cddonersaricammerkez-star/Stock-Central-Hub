import { Router } from "express";
import { db, priceHistoryTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router({ mergeParams: true });

router.get("/", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const priceType = req.query.priceType as string | undefined;

    let query = db.select().from(priceHistoryTable)
      .where(eq(priceHistoryTable.productId, productId))
      .orderBy(desc(priceHistoryTable.createdAt))
      .$dynamic();

    const rows = await db.select().from(priceHistoryTable)
      .where(eq(priceHistoryTable.productId, productId))
      .orderBy(desc(priceHistoryTable.createdAt));

    const filtered = priceType ? rows.filter(r => r.priceType === priceType) : rows;
    res.json(filtered);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiyat geçmişi alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const { priceType, price, currency = "TRY", note } = req.body;

    if (!priceType || price == null) {
      return res.status(400).json({ error: "priceType ve price zorunludur" });
    }

    const [row] = await db.insert(priceHistoryTable).values({
      productId,
      priceType,
      price: String(price),
      currency,
      note,
    }).returning();

    res.status(201).json(row);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fiyat geçmişi kaydedilemedi" });
  }
});

export default router;
