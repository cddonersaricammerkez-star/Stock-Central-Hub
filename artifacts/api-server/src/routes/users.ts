import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, ilike, or, desc, count } from "drizzle-orm";
import { hashPassword } from "../middleware/auth";

const router = Router();

const VALID_ROLES = ["admin", "manager", "warehouse", "viewer"];

function validateBody(body: any): { name: string; email: string; role: string; phone?: string; department?: string; isActive: boolean } | null {
  if (!body.name || typeof body.name !== "string" || !body.name.trim()) return null;
  if (!body.email || typeof body.email !== "string" || !body.email.includes("@")) return null;
  if (body.role && !VALID_ROLES.includes(body.role)) return null;
  return {
    name: body.name.trim(),
    email: body.email.trim().toLowerCase(),
    role: body.role || "viewer",
    phone: body.phone || null,
    department: body.department || null,
    isActive: body.isActive !== false,
  };
}

// LIST
router.get("/", async (req, res) => {
  try {
    const { search, page = "1", limit = "50" } = req.query as Record<string, string>;
    const p = Math.max(1, parseInt(page));
    const l = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (p - 1) * l;

    let query = db.select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      role: usersTable.role,
      phone: usersTable.phone,
      department: usersTable.department,
      isActive: usersTable.isActive,
      lastLoginAt: usersTable.lastLoginAt,
      createdAt: usersTable.createdAt,
    }).from(usersTable) as any;

    if (search) {
      query = query.where(or(
        ilike(usersTable.name, `%${search}%`),
        ilike(usersTable.email, `%${search}%`),
        ilike(usersTable.department, `%${search}%`),
      ));
    }

    const [{ total }] = await db.select({ total: count() }).from(usersTable);
    const rows = await query.orderBy(desc(usersTable.createdAt)).limit(l).offset(offset);

    res.json({ data: rows, total, page: p, limit: l, totalPages: Math.ceil(total / l) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kullanıcılar alınamadı" });
  }
});

// CREATE
router.post("/", async (req, res) => {
  try {
    const body = validateBody(req.body);
    if (!body) return res.status(400).json({ error: "Geçersiz veri — ad ve e-posta zorunludur" });

    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, body.email));
    if (existing) return res.status(409).json({ error: "Bu e-posta adresi zaten kullanımda" });

    const insertData: any = { ...body };
    if (req.body.password && typeof req.body.password === "string" && req.body.password.length >= 6) {
      insertData.passwordHash = hashPassword(req.body.password);
    }

    const [user] = await db.insert(usersTable).values(insertData).returning();
    res.status(201).json(user);
  } catch (err: any) {
    req.log.error(err);
    res.status(500).json({ error: "Kullanıcı oluşturulamadı" });
  }
});

// SET PASSWORD (admin only)
router.post("/:id/set-password", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { password } = req.body || {};
    if (!password || password.length < 6) return res.status(400).json({ error: "Şifre en az 6 karakter olmalıdır" });

    const [user] = await db.update(usersTable)
      .set({ passwordHash: hashPassword(password), updatedAt: new Date() })
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id, name: usersTable.name });

    if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    res.json({ success: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Şifre güncellenemedi" });
  }
});

// UPDATE
router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = validateBody(req.body);
    if (!body) return res.status(400).json({ error: "Geçersiz veri — ad ve e-posta zorunludur" });

    // Check email conflict (exclude self)
    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, body.email));
    if (existing && existing.id !== id) return res.status(409).json({ error: "Bu e-posta adresi başka kullanıcıya ait" });

    const [user] = await db.update(usersTable)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(usersTable.id, id))
      .returning();

    if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    res.json(user);
  } catch (err: any) {
    req.log.error(err);
    res.status(500).json({ error: "Kullanıcı güncellenemedi" });
  }
});

// TOGGLE ACTIVE
router.patch("/:id/toggle", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [current] = await db.select({ isActive: usersTable.isActive }).from(usersTable).where(eq(usersTable.id, id));
    if (!current) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

    const [user] = await db.update(usersTable)
      .set({ isActive: !current.isActive, updatedAt: new Date() })
      .where(eq(usersTable.id, id))
      .returning();

    res.json(user);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kullanıcı güncellenemedi" });
  }
});

// DELETE
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(usersTable).where(eq(usersTable.id, id));
    res.json({ success: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Kullanıcı silinemedi" });
  }
});

export default router;
