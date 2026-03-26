import { Router } from "express";
import { db, suppliersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const suppliers = await db.select().from(suppliersTable).orderBy(suppliersTable.name);
    res.json(suppliers);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Tedarikçiler alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, code, contactName, email, phone, address, city, taxNo } = req.body;
    if (!name) return res.status(400).json({ error: "İsim zorunludur" });
    const [sup] = await db.insert(suppliersTable).values({ name, code, contactName, email, phone, address, city, taxNo }).returning();
    res.status(201).json(sup);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Tedarikçi oluşturulamadı" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, code, contactName, email, phone, address, city, taxNo, isActive } = req.body;
    const [sup] = await db.update(suppliersTable).set({ name, code, contactName, email, phone, address, city, taxNo, isActive, updatedAt: new Date() }).where(eq(suppliersTable.id, id)).returning();
    if (!sup) return res.status(404).json({ error: "Tedarikçi bulunamadı" });
    res.json(sup);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Tedarikçi güncellenemedi" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(suppliersTable).where(eq(suppliersTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Tedarikçi silinemedi" });
  }
});

export default router;
