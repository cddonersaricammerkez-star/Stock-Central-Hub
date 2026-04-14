import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export type UserRole = "admin" | "manager" | "warehouse" | "viewer";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  setup: boolean; // first-time setup mode
  login: (email: string, password: string) => Promise<void>;
  setupAdmin: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (section: Section) => boolean;
}

// ─── Role-based section permissions ──────────────────────────────────────────
export type Section =
  | "dashboard"
  | "stock"
  | "depot"
  | "orders"
  | "reports"
  | "integrations"
  | "definitions"
  | "users";

const ROLE_PERMISSIONS: Record<UserRole, Section[]> = {
  admin:     ["dashboard", "stock", "depot", "orders", "reports", "integrations", "definitions", "users"],
  manager:   ["dashboard", "stock", "depot", "orders", "reports", "integrations", "definitions"],
  warehouse: ["dashboard", "stock", "depot"],
  viewer:    ["dashboard", "stock", "reports"],
};

// ─── Context ─────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [setup, setSetup] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/auth/me`, { credentials: "include" })
      .then(r => r.json())
      .then(data => {
        if (data.id) {
          setUser(data as AuthUser);
          setSetup(false);
        } else {
          setUser(null);
          setSetup(!!data.setup);
        }
      })
      .catch(() => { setUser(null); })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Giriş başarısız");
    setUser(data as AuthUser);
    setSetup(false);
  };

  const setupAdmin = async (name: string, email: string, password: string) => {
    const res = await fetch(`${BASE}/api/auth/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Kurulum başarısız");
    setUser(data as AuthUser);
    setSetup(false);
  };

  const logout = async () => {
    await fetch(`${BASE}/api/auth/logout`, { method: "POST", credentials: "include" });
    setUser(null);
  };

  const can = (section: Section): boolean => {
    if (!user) return false;
    return ROLE_PERMISSIONS[user.role]?.includes(section) ?? false;
  };

  return (
    <AuthContext.Provider value={{ user, loading, setup, login, setupAdmin, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
