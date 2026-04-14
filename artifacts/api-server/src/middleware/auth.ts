import type { Request, Response, NextFunction } from "express";
import { pbkdf2Sync, randomBytes } from "crypto";
import { db, sessionsTable } from "@workspace/db";
import { eq, lt } from "drizzle-orm";

// ─── Session Data Interface ───────────────────────────────────────────────────
export interface SessionData {
  userId: number;
  name: string;
  email: string;
  role: string;
  expiresAt: number; // ms timestamp
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// ─── DB-Backed Session Store ──────────────────────────────────────────────────

export async function createSession(data: Omit<SessionData, "expiresAt">): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessionsTable).values({
    token,
    userId: data.userId,
    name: data.name,
    email: data.email,
    role: data.role,
    expiresAt,
  });
  return token;
}

export async function getSession(token: string): Promise<SessionData | null> {
  const [row] = await db.select().from(sessionsTable).where(eq(sessionsTable.token, token)).limit(1);
  if (!row) return null;
  if (Date.now() > row.expiresAt.getTime()) {
    await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
    return null;
  }
  return {
    userId: row.userId,
    name: row.name,
    email: row.email,
    role: row.role,
    expiresAt: row.expiresAt.getTime(),
  };
}

export async function deleteSession(token: string): Promise<void> {
  await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
}

// Clean expired sessions from DB every hour
setInterval(async () => {
  try {
    await db.delete(sessionsTable).where(lt(sessionsTable.expiresAt, new Date()));
  } catch (_) { /* ignore cleanup errors */ }
}, 60 * 60 * 1000);

// ─── Password Hashing ─────────────────────────────────────────────────────────
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(password, salt, 10000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const check = pbkdf2Sync(password, salt, 10000, 64, "sha512").toString("hex");
  return check === hash;
}

// ─── Express Middleware ───────────────────────────────────────────────────────
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.["es_session"];
  if (!token) return res.status(401).json({ error: "Giriş yapınız" });

  getSession(token).then((session) => {
    if (!session) return res.status(401).json({ error: "Oturum sona erdi, tekrar giriş yapın" });
    (req as any).session = session;
    next();
  }).catch(() => {
    return res.status(500).json({ error: "Oturum doğrulanamadı" });
  });
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const session: SessionData = (req as any).session;
    if (!session || !roles.includes(session.role)) {
      return res.status(403).json({ error: "Bu işlem için yetkiniz yok" });
    }
    next();
  };
}
