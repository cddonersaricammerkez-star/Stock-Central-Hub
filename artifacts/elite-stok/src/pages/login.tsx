import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Loader2, Eye, EyeOff, ShieldCheck, Package, AlertTriangle } from "lucide-react";

export default function LoginPage() {
  const { login, setupAdmin, setup } = useAuth();

  // Login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Setup
  const [setupName, setSetupName] = useState("");
  const [setupEmail, setSetupEmail] = useState("");
  const [setupPass, setSetupPass] = useState("");
  const [setupPass2, setSetupPass2] = useState("");
  const [showSetupPass, setShowSetupPass] = useState(false);
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupError, setSetupError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError("");
    if (setupPass !== setupPass2) { setSetupError("Şifreler eşleşmiyor"); return; }
    if (setupPass.length < 6) { setSetupError("Şifre en az 6 karakter olmalıdır"); return; }
    setSetupLoading(true);
    try {
      await setupAdmin(setupName, setupEmail, setupPass);
    } catch (err: any) {
      setSetupError(err.message);
    } finally {
      setSetupLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center mb-4 border border-primary/30">
            <Package className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-white">EliteStok</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {setup ? "İlk Kurulum — Admin Hesabı Oluşturun" : "Yönetim Sistemine Giriş"}
          </p>
        </div>

        {/* Setup Mode */}
        {setup ? (
          <form onSubmit={handleSetup} className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center gap-2 p-3 bg-primary/10 border border-primary/20 rounded-xl text-primary text-xs">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Sistem ilk kez kullanılıyor. Yönetici hesabı oluşturun.
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Ad Soyad *</label>
              <input
                type="text"
                required
                value={setupName}
                onChange={e => setSetupName(e.target.value)}
                placeholder="Ahmet Yılmaz"
                className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">E-Posta *</label>
              <input
                type="email"
                required
                value={setupEmail}
                onChange={e => setSetupEmail(e.target.value)}
                placeholder="admin@sirket.com"
                className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Şifre *</label>
              <div className="relative">
                <input
                  type={showSetupPass ? "text" : "password"}
                  required
                  value={setupPass}
                  onChange={e => setSetupPass(e.target.value)}
                  placeholder="En az 6 karakter"
                  className="w-full bg-background border border-border rounded-xl px-4 py-3 pr-10 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                />
                <button type="button" onClick={() => setShowSetupPass(v => !v)} className="absolute right-3 top-3 text-muted-foreground hover:text-white">
                  {showSetupPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Şifre Tekrar *</label>
              <input
                type={showSetupPass ? "text" : "password"}
                required
                value={setupPass2}
                onChange={e => setSetupPass2(e.target.value)}
                placeholder="Şifreyi tekrar girin"
                className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
              />
            </div>

            {setupError && (
              <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl p-3">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {setupError}
              </div>
            )}

            <button
              type="submit"
              disabled={setupLoading}
              className="w-full py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
            >
              {setupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Yönetici Hesabı Oluştur
            </button>
          </form>
        ) : (
          /* Login Mode */
          <form onSubmit={handleLogin} className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4 shadow-2xl">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">E-Posta</label>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="kullanici@sirket.com"
                className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Şifre</label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-background border border-border rounded-xl px-4 py-3 pr-10 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                />
                <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-3 text-muted-foreground hover:text-white">
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl p-3">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors mt-1"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Giriş Yap
            </button>
          </form>
        )}

        <p className="text-center text-xs text-muted-foreground mt-6">
          EliteStok ERP &copy; {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
