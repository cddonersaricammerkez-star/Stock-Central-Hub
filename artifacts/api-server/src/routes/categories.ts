import { Router } from "express";
import { db, categoriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const categories = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
    res.json(categories.map(c => ({
      id: c.id,
      name: c.name,
      code: c.code,
      parentId: c.parentId,
      description: c.description,
      isActive: c.isActive,
      createdAt: c.createdAt,
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kategoriler alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, code, parentId, description } = req.body;
    if (!name) return res.status(400).json({ error: "İsim zorunludur" });
    const [cat] = await db.insert(categoriesTable).values({ name, code, parentId, description }).returning();
    res.status(201).json(cat);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kategori oluşturulamadı" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, code, parentId, description, isActive } = req.body;
    const [cat] = await db.update(categoriesTable).set({ name, code, parentId, description, isActive, updatedAt: new Date() }).where(eq(categoriesTable.id, id)).returning();
    if (!cat) return res.status(404).json({ error: "Kategori bulunamadı" });
    res.json(cat);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kategori güncellenemedi" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(categoriesTable).where(eq(categoriesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kategori silinemedi" });
  }
});

export default router;
