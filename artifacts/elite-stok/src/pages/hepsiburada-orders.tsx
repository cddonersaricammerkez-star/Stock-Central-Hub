import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw, Settings, Loader2, CheckCircle2, AlertTriangle, Search,
  Package, Truck, XCircle, Clock, ChevronLeft, ChevronRight, ExternalLink,
  ShoppingBag, Wifi, WifiOff, Eye
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const HB_COLOR = "#FF6000";

const STATUS_LABELS: Record<string, { label: string; color: string; icon: any }> = {
  Created:          { label: "Yeni",              color: "bg-blue-500/20 text-blue-300 border-blue-500/40",          icon: Clock },
  Picking:          { label: "Hazırlanıyor",       color: "bg-amber-500/20 text-amber-300 border-amber-500/40",      icon: Package },
  Shipped:          { label: "Kargoda",            color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",         icon: Truck },
  Delivered:        { label: "Teslim",             color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40", icon: CheckCircle2 },
  Cancelled:        { label: "İptal",              color: "bg-red-500/20 text-red-300 border-red-500/40",            icon: XCircle },
  WaitingForSupply: { label: "Tedarik Bekliyor",   color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",  icon: Clock },
  UnDelivered:      { label: "Teslim Edilmedi",    color: "bg-red-500/20 text-red-300 border-red-500/40",            icon: XCircle },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABELS[status] || { label: status, color: "bg-secondary text-muted-foreground border-border", icon: Clock };
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium ${s.color}`}>
      <Icon className="w-3 h-3" />
      {s.label}
    </span>
  );
}

function HepsiburadaBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-bold"
      style={{ borderColor: `${HB_COLOR}40`, background: `${HB_COLOR}15`, color: HB_COLOR }}
    >
      <ShoppingBag className="w-3 h-3" />
      Hepsiburada
    </span>
  );
}

export default function HepsiburadaOrders() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"orders" | "settings">("orders");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{ synced: number; skipped: number } | null>(null);
  const [syncError, setSyncError] = useState("");

  // Settings form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [merchantId, setMerchantId] = useState("");
  const [syncInterval, setSyncInterval] = useState("30");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const { data: settingsData, refetch: refetchSettings } = useQuery({
    queryKey: ["/api/hepsiburada/settings"],
    queryFn: () => fetch(`${BASE}/api/hepsiburada/settings`).then(r => r.json()),
    onSuccess: (data: any) => {
      if (data.exists && data.config) {
        setUsername(data.config.username || "");
        setPassword(data.config.passwordMasked || "");
        setMerchantId(data.config.merchantId || "");
        setSyncInterval(String(data.config.syncIntervalMinutes || 30));
      }
    },
  } as any);

  const isConfigured = settingsData?.exists && settingsData?.isActive;

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["/api/hepsiburada/orders", { page, search }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "50" });
      if (search) params.set("search", search);
      return fetch(`${BASE}/api/hepsiburada/orders?${params}`).then(r => r.json());
    },
    enabled: tab === "orders",
  });

  const orders: any[] = ordersData?.data || [];

  const handleSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    setSyncError("");
    try {
      const res = await fetch(`${BASE}/api/hepsiburada/sync`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Senkronizasyon başarısız");
      setSyncResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/hepsiburada/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/hepsiburada/settings"] });
    } catch (err: any) {
      setSyncError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setSettingsError("");
    setSettingsSaved(false);
    try {
      const res = await fetch(`${BASE}/api/hepsiburada/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          merchantId,
          syncIntervalMinutes: parseInt(syncInterval) || 30,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ayarlar kaydedilemedi");
      setSettingsSaved(true);
      refetchSettings();
      setTimeout(() => setSettingsSaved(false), 3000);
    } catch (err: any) {
      setSettingsError(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setTestResult(null);
    try {
      const res = await fetch(`${BASE}/api/hepsiburada/sync`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTestResult({ ok: true, message: `Bağlantı başarılı. ${data.synced} yeni sipariş indirildi.` });
      queryClient.invalidateQueries({ queryKey: ["/api/hepsiburada/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/hepsiburada/settings"] });
    } catch (err: any) {
      setTestResult({ ok: false, message: err.message || "Bağlantı kurulamadı" });
    } finally {
      setTestingConn(false);
    }
  };

  const formatDate = (d: string | null) => {
    if (!d) return "—";
    return new Date(d).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-bold">Hepsiburada Siparişleri</h1>
            <HepsiburadaBadge />
            {isConfigured
              ? <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><Wifi className="w-3.5 h-3.5" /> Bağlı</span>
              : <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><WifiOff className="w-3.5 h-3.5" /> Yapılandırılmamış</span>
            }
          </div>
          <p className="text-muted-foreground text-sm">
            {settingsData?.lastSyncAt
              ? `Son senkronizasyon: ${formatDate(settingsData.lastSyncAt)}`
              : "Henüz senkronizasyon yapılmadı"
            }
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab(t => t === "orders" ? "settings" : "orders")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${
              tab === "settings" ? "bg-primary/15 border-primary text-primary" : "border-border text-muted-foreground hover:text-white"
            }`}
          >
            <Settings className="w-4 h-4" />
            API Ayarları
          </button>
          {isConfigured && (
            <button
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 px-4 py-2.5 text-white rounded-xl text-sm font-semibold disabled:opacity-60 transition-colors"
              style={{ background: syncing ? `${HB_COLOR}99` : HB_COLOR }}
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Senkronize ediliyor..." : "Şimdi Senkronize Et"}
            </button>
          )}
        </div>
      </div>

      {/* Sync result/error */}
      {syncResult && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 flex items-center gap-2 text-emerald-300 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {syncResult.synced} yeni sipariş indirildi, {syncResult.skipped} sipariş zaten vardı.
        </div>
      )}
      {syncError && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3 flex items-center gap-2 text-destructive text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {syncError}
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === "settings" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${HB_COLOR}22` }}>
                <ShoppingBag className="w-4 h-4" style={{ color: HB_COLOR }} />
              </div>
              <h2 className="text-lg font-semibold text-white">Hepsiburada API Bilgileri</h2>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              Hepsiburada Satıcı Paneli → Mağaza Yönetimi → API Erişimi bölümünden bilgileri alabilirsiniz.
            </p>

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Mağaza ID (Merchant ID) *</label>
                <input
                  type="text"
                  value={merchantId}
                  onChange={e => setMerchantId(e.target.value)}
                  placeholder="Örn: HB-12345"
                  className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Kullanıcı Adı *</label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="API kullanıcı adınız"
                  className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Şifre / API Secret *</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={settingsData?.exists ? "Mevcut (değiştirmek için girin)" : "API şifrenizi girin"}
                  className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Otomatik Senkronizasyon Aralığı</label>
                <select
                  value={syncInterval}
                  onChange={e => setSyncInterval(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50"
                >
                  <option value="15">Her 15 dakika</option>
                  <option value="30">Her 30 dakika</option>
                  <option value="60">Her 1 saat</option>
                  <option value="120">Her 2 saat</option>
                </select>
                <p className="text-xs text-muted-foreground mt-1">Son 6 saate ait siparişler kontrol edilir.</p>
              </div>
            </div>

            {settingsError && (
              <p className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl p-3">{settingsError}</p>
            )}
            {settingsSaved && (
              <div className="flex items-center gap-2 text-emerald-400 text-sm bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3">
                <CheckCircle2 className="w-4 h-4" /> Ayarlar kaydedildi.
              </div>
            )}
            {testResult && (
              <div className={`flex items-center gap-2 text-sm rounded-xl p-3 border ${testResult.ok ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" : "text-destructive bg-destructive/10 border-destructive/30"}`}>
                {testResult.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                {testResult.message}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={handleSaveSettings}
                disabled={savingSettings || !username || !merchantId}
                className="flex-1 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Kaydet
              </button>
              <button
                onClick={handleTestConnection}
                disabled={testingConn || !username || !merchantId}
                className="flex-1 py-2.5 border rounded-xl text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
                style={{ borderColor: `${HB_COLOR}50`, color: HB_COLOR }}
              >
                {testingConn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wifi className="w-4 h-4" />}
                Bağlantıyı Test Et
              </button>
            </div>
          </div>

          {/* Info panel */}
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Nasıl Çalışır?
            </h3>
            <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
              {[
                "Hepsiburada Satıcı Paneli → Mağaza Yönetimi → API Erişimi bölümünden bilgileri alın.",
                "Mağaza ID, kullanıcı adı ve şifrenizi sol formu doldurun, Kaydet'e tıklayın.",
                "Sistem her 30 dakikada son 6 saatteki siparişleri otomatik çeker. Daha önce indirilmiş siparişler tekrar eklenmez.",
                "\"Şimdi Senkronize Et\" butonu ile manuel olarak da sipariş çekebilirsiniz.",
              ].map((text, i) => (
                <li key={i} className="flex items-start gap-2">
                  <div
                    className="w-5 h-5 rounded-full text-xs flex items-center justify-center shrink-0 mt-0.5 font-bold text-white"
                    style={{ background: `${HB_COLOR}33`, color: HB_COLOR }}
                  >
                    {i + 1}
                  </div>
                  {text}
                </li>
              ))}
            </ul>
            <div className="mt-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300">
              API bilgileriniz şifreli olarak veritabanında saklanır. Üçüncü taraflarla paylaşılmaz.
            </div>
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === "orders" && (
        <div className="flex flex-col gap-4">
          {!isConfigured && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-amber-300 text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Hepsiburada entegrasyonu yapılandırılmamış. API ayarlarını tamamlayın.
              </div>
              <button onClick={() => setTab("settings")} className="text-xs text-white px-3 py-1.5 rounded-lg font-medium transition-colors" style={{ background: HB_COLOR }}>
                Ayarlara Git
              </button>
            </div>
          )}

          <div className="bg-card border border-border rounded-2xl p-4">
            <div className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-2.5 focus-within:ring-2 ring-primary/50">
              <Search className="w-4 h-4 text-muted-foreground shrink-0" />
              <input
                type="text"
                placeholder="Sipariş no, müşteri adı..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="bg-transparent border-none outline-none w-full text-sm text-white placeholder:text-muted-foreground"
              />
            </div>
          </div>

          {ordersData && (
            <div className="flex gap-3">
              <div className="bg-card border border-border rounded-xl px-4 py-2 flex items-center gap-2">
                <HepsiburadaBadge />
                <span className="text-sm font-semibold text-white">{ordersData.total}</span>
                <span className="text-xs text-muted-foreground">toplam sipariş</span>
              </div>
            </div>
          )}

          <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-secondary/80 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Sipariş No</th>
                    <th className="px-4 py-3 font-medium">Müşteri</th>
                    <th className="px-4 py-3 font-medium">Ürünler</th>
                    <th className="px-4 py-3 font-medium">Durum</th>
                    <th className="px-4 py-3 font-medium text-right">Tutar</th>
                    <th className="px-4 py-3 font-medium">Kargo</th>
                    <th className="px-4 py-3 font-medium">Tarih</th>
                    <th className="px-4 py-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {ordersLoading ? (
                    <tr><td colSpan={8} className="p-10 text-center text-muted-foreground">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 opacity-40" />Yükleniyor...
                    </td></tr>
                  ) : orders.length === 0 ? (
                    <tr><td colSpan={8} className="p-12 text-center">
                      <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-20" />
                      <p className="text-muted-foreground text-sm">
                        {isConfigured ? "Henüz sipariş yok. \"Şimdi Senkronize Et\" butonunu deneyin." : "Hepsiburada entegrasyonu yapılandırılmamış."}
                      </p>
                    </td></tr>
                  ) : orders.map((o: any) => {
                    const lines: any[] = o.lines || [];
                    const addr = o.shipmentAddress || {};
                    return (
                      <tr key={o.id} className="hover:bg-secondary/20 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <span className="font-mono text-xs font-medium text-white">{o.orderNumber}</span>
                            <HepsiburadaBadge />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-sm text-white">{o.customerName || "—"}</div>
                          <div className="text-xs text-muted-foreground">{addr.city || ""} {addr.district || ""}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-0.5 max-w-xs">
                            {lines.slice(0, 2).map((l: any, i: number) => (
                              <span key={i} className="text-xs text-muted-foreground truncate">
                                {l.quantity}x {l.productName || l.productCode || l.name || "—"}
                              </span>
                            ))}
                            {lines.length > 2 && <span className="text-xs text-primary">+{lines.length - 2} ürün</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-sm font-semibold text-white">
                            {o.totalPrice ? `₺${Number(o.totalPrice).toFixed(2)}` : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {o.cargoTrackingNumber ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs font-mono text-white">{o.cargoTrackingNumber}</span>
                              <span className="text-xs text-muted-foreground">{o.cargoCompany || ""}</span>
                            </div>
                          ) : <span className="text-xs text-muted-foreground">—</span>}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDate(o.orderCreatedAt)}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setSelectedOrder(selectedOrder?.id === o.id ? null : o)}
                            className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-muted-foreground hover:text-white"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {ordersData && ordersData.totalPages > 1 && (
              <div className="flex justify-between items-center text-sm text-muted-foreground px-4 py-3 border-t border-border">
                <span>Toplam <span className="text-white font-medium">{ordersData.total}</span> sipariş</span>
                <div className="flex items-center gap-2">
                  <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="p-1.5 bg-secondary rounded-lg disabled:opacity-40 hover:bg-secondary/80">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span>{page} / {ordersData.totalPages}</span>
                  <button disabled={page === ordersData.totalPages} onClick={() => setPage(p => p + 1)} className="p-1.5 bg-secondary rounded-lg disabled:opacity-40 hover:bg-secondary/80">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Order Detail */}
          {selectedOrder && (
            <div className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-white">Sipariş Detayı — #{selectedOrder.orderNumber}</h3>
                <button onClick={() => setSelectedOrder(null)} className="text-muted-foreground hover:text-white">
                  <XCircle className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Teslimat Adresi</p>
                  {(() => {
                    const a = selectedOrder.shipmentAddress || {};
                    return (
                      <div className="text-sm text-white">
                        <p className="font-medium">{[a.firstName, a.lastName].filter(Boolean).join(" ") || "—"}</p>
                        <p className="text-muted-foreground">{a.address1 || a.addressLine1 || ""}</p>
                        <p className="text-muted-foreground">{[a.district, a.city].filter(Boolean).join(", ")}</p>
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Fatura Adresi</p>
                  {(() => {
                    const a = selectedOrder.invoiceAddress || {};
                    return (
                      <div className="text-sm text-white">
                        <p className="font-medium">{[a.firstName, a.lastName].filter(Boolean).join(" ") || "—"}</p>
                        <p className="text-muted-foreground">{a.address1 || a.addressLine1 || ""}</p>
                        <p className="text-muted-foreground">{[a.district, a.city].filter(Boolean).join(", ")}</p>
                      </div>
                    );
                  })()}
                </div>
                <div className="md:col-span-2">
                  <p className="text-xs text-muted-foreground mb-2">Sipariş Kalemleri</p>
                  <div className="flex flex-col gap-2">
                    {(selectedOrder.lines || []).map((l: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-secondary/30 rounded-xl border border-border/50">
                        <div>
                          <p className="text-sm text-white font-medium">{l.productName || l.name || l.productCode || "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            Barkod: {l.barcode || l.sku || "—"} · SKU: {l.merchantSku || l.productCode || "—"}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-white">{l.quantity} adet</p>
                          <p className="text-xs text-muted-foreground">₺{Number(l.price || l.unitPrice || 0).toFixed(2)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
