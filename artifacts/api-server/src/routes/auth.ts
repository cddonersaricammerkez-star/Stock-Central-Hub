import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import {
  hashPassword,
  verifyPassword,
  createSession,
  getSession,
  deleteSession,
  requireAuth,
} from "../middleware/auth";

const router = Router();

const COOKIE_NAME = "es_session";
const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: "/",
};

// GET /api/auth/me — current session user
router.get("/me", async (req, res) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    const [{ total }] = await db.select({ total: count() }).from(usersTable);
    return res.status(401).json({ error: "Oturum yok", setup: total === 0 });
  }

  try {
    const session = await getSession(token);
    if (!session) {
      const [{ total }] = await db.select({ total: count() }).from(usersTable);
      return res.status(401).json({ error: "Oturum sona erdi", setup: total === 0 });
    }
    res.json({ id: session.userId, name: session.name, email: session.email, role: session.role });
  } catch {
    return res.status(500).json({ error: "Oturum doğrulanamadı" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "E-posta ve şifre zorunludur" });

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.trim().toLowerCase()));
  if (!user) return res.status(401).json({ error: "E-posta veya şifre hatalı" });
  if (!user.isActive) return res.status(403).json({ error: "Hesabınız pasif durumda. Yöneticinize başvurun." });
  if (!user.passwordHash) return res.status(401).json({ error: "Bu hesap için şifre belirlenmemiş" });

  const ok = verifyPassword(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "E-posta veya şifre hatalı" });

  await db.update(usersTable).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(usersTable.id, user.id));

  const token = await createSession({ userId: user.id, name: user.name, email: user.email, role: user.role });
  res.cookie(COOKIE_NAME, token, COOKIE_OPTS);
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (token) await deleteSession(token);
  res.clearCookie(COOKIE_NAME, { path: "/" });
  res.json({ success: true });
});

// POST /api/auth/setup — create first admin (only if no users exist)
router.post("/setup", async (req, res) => {
  const [{ total }] = await db.select({ total: count() }).from(usersTable);
  if (total > 0) return res.status(403).json({ error: "Sistem zaten kurulmuş" });

  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: "Ad, e-posta ve şifre zorunludur" });
  if (password.length < 6) return res.status(400).json({ error: "Şifre en az 6 karakter olmalıdır" });

  const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email.trim().toLowerCase()));
  if (existing) return res.status(409).json({ error: "Bu e-posta adresi zaten kullanımda" });

  const [user] = await db.insert(usersTable).values({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: "admin",
    passwordHash: hashPassword(password),
    isActive: true,
    department: "Yönetim",
  }).returning();

  const token = await createSession({ userId: user.id, name: user.name, email: user.email, role: user.role });
  res.cookie(COOKIE_NAME, token, COOKIE_OPTS);
  res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

// POST /api/auth/change-password (authenticated)
router.post("/change-password", requireAuth, async (req, res) => {
  const session = (req as any).session;
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) return res.status(400).json({ error: "Mevcut ve yeni şifre zorunludur" });
  if (newPassword.length < 6) return res.status(400).json({ error: "Yeni şifre en az 6 karakter olmalıdır" });

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, session.userId));
  if (!user?.passwordHash || !verifyPassword(currentPassword, user.passwordHash)) {
    return res.status(401).json({ error: "Mevcut şifre hatalı" });
  }

  await db.update(usersTable).set({ passwordHash: hashPassword(newPassword), updatedAt: new Date() }).where(eq(usersTable.id, user.id));
  res.json({ success: true });
});

export default router;
