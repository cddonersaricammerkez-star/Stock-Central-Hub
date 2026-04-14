import type { Request, Response, NextFunction } from "express";
import { pbkdf2Sync, randomBytes } from "crypto";

// ─── In-Memory Session Store ───────────────────────────────────────────────
export interface SessionData {
  userId: number;
  name: string;
  email: string;
  role: string;
  expiresAt: number; // ms timestamp
}

const sessions = new Map<string, SessionData>();

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function createSession(data: Omit<SessionData, "expiresAt">): string {
  const token = randomBytes(32).toString("hex");
  sessions.set(token, { ...data, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

export function getSession(token: string): SessionData | null {
  const s = sessions.get(token);
  if (!s) return null;
  if (Date.now() > s.expiresAt) { sessions.delete(token); return null; }
  return s;
}

export function deleteSession(token: string) {
  sessions.delete(token);
}

// Clean expired sessions every hour
setInterval(() => {
  const now = Date.now();
  for (const [token, s] of sessions.entries()) {
    if (now > s.expiresAt) sessions.delete(token);
  }
}, 60 * 60 * 1000);

// ─── Password Hashing ─────────────────────────────────────────────────────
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

// ─── Express Middleware ───────────────────────────────────────────────────
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.["es_session"];
  if (!token) return res.status(401).json({ error: "Giriş yapınız" });
  const session = getSession(token);
  if (!session) return res.status(401).json({ error: "Oturum sona erdi, tekrar giriş yapın" });
  (req as any).session = session;
  next();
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
