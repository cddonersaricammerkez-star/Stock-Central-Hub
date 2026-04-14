import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw, Settings, Loader2, CheckCircle2, AlertTriangle, Search,
  Package, Truck, XCircle, Clock, ChevronLeft, ChevronRight,
  ShoppingBag, Wifi, WifiOff, Eye, CreditCard
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const IKAS_COLOR = "#6C47FF";

const STATUS_LABELS: Record<string, { label: string; color: string; icon: any }> = {
  WAITING_FOR_PAYMENT: { label: "Ödeme Bekliyor", color: "bg-amber-500/20 text-amber-300 border-amber-500/40",   icon: CreditCard },
  PREPARING:           { label: "Hazırlanıyor",   color: "bg-blue-500/20 text-blue-300 border-blue-500/40",     icon: Package },
  SHIPPED:             { label: "Kargoda",         color: "bg-purple-500/20 text-purple-300 border-purple-500/40", icon: Truck },
  DELIVERED:           { label: "Teslim",          color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40", icon: CheckCircle2 },
  CANCELLED:           { label: "İptal",           color: "bg-red-500/20 text-red-300 border-red-500/40",       icon: XCircle },
  RETURNED:            { label: "İade",            color: "bg-orange-500/20 text-orange-300 border-orange-500/40", icon: XCircle },
};

const PAYMENT_LABELS: Record<string, { label: string; color: string }> = {
  WAITING: { label: "Bekliyor", color: "text-amber-400" },
  PAID:    { label: "Ödendi",   color: "text-emerald-400" },
  REFUNDED:{ label: "İade",     color: "text-red-400" },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABELS[status] || { label: status, color: "bg-secondary text-muted-foreground border-border", icon: Clock };
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium ${s.color}`}>
      <Icon className="w-3 h-3" />{s.label}
    </span>
  );
}

function IkasBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-bold"
      style={{ borderColor: `${IKAS_COLOR}40`, background: `${IKAS_COLOR}15`, color: IKAS_COLOR }}
    >
      <ShoppingBag className="w-3 h-3" />İkas
    </span>
  );
}

export default function IkasOrders() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"orders" | "settings">("orders");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<any>(null);
  const [syncError, setSyncError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  // Settings form
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [syncInterval, setSyncInterval] = useState("30");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const { data: settingsData, refetch: refetchSettings } = useQuery({
    queryKey: ["/api/ikas/settings"],
    queryFn: () => fetch(`${BASE}/api/ikas/settings`, { credentials: "include" }).then(r => r.json()),
  });

  const isConfigured = settingsData?.configured;

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["/api/ikas/orders", { page, search }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "50" });
      if (search) params.set("search", search);
      return fetch(`${BASE}/api/ikas/orders?${params}`, { credentials: "include" }).then(r => r.json());
    },
    enabled: tab === "orders",
  });

  const orders: any[] = ordersData?.data || [];
  const total: number = ordersData?.total || 0;
  const totalPages: number = ordersData?.totalPages || 1;

  const handleSync = async () => {
    setSyncing(true); setSyncResult(null); setSyncError("");
    try {
      const res = await fetch(`${BASE}/api/ikas/sync`, { method: "POST", credentials: "include" });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setSyncResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/ikas/orders"] });
    } catch (err: any) { setSyncError(err.message); }
    finally { setSyncing(false); }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true); setSettingsError(""); setSettingsSaved(false);
    try {
      const res = await fetch(`${BASE}/api/ikas/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ clientId, clientSecret, storeUrl, syncIntervalMinutes: parseInt(syncInterval) || 30 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ayarlar kaydedilemedi");
      setSettingsSaved(true);
      refetchSettings();
      setTimeout(() => setSettingsSaved(false), 3000);
    } catch (err: any) { setSettingsError(err.message); }
    finally { setSavingSettings(false); }
  };

  const handleTestConnection = async () => {
    setTestingConn(true); setTestResult(null);
    try {
      const res = await fetch(`${BASE}/api/ikas/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ clientId, clientSecret, storeUrl }),
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err: any) { setTestResult({ ok: false, message: err.message }); }
    finally { setTestingConn(false); }
  };

  const fmtDate = (d: any) => d ? new Date(d).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-bold">İkas Siparişleri</h1>
            <IkasBadge />
            {isConfigured
              ? <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><Wifi className="w-3.5 h-3.5" /> Bağlı</span>
              : <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><WifiOff className="w-3.5 h-3.5" /> Yapılandırılmamış</span>
            }
          </div>
          <p className="text-muted-foreground text-sm">İkas mağazanızdan siparişleri otomatik olarak senkronize edin.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab(t => t === "orders" ? "settings" : "orders")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${tab === "settings" ? "bg-primary/15 border-primary text-primary" : "border-border text-muted-foreground hover:text-white"}`}
          >
            <Settings className="w-4 h-4" />API Ayarları
          </button>
          {isConfigured && (
            <button onClick={handleSync} disabled={syncing}
              className="flex items-center gap-2 px-4 py-2.5 text-white rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-colors"
              style={{ background: IKAS_COLOR }}
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Senkronize ediliyor..." : "Şimdi Senkronize Et"}
            </button>
          )}
        </div>
      </div>

      {syncResult && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 flex items-center gap-2 text-emerald-300 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {syncResult.synced} yeni sipariş indirildi, {syncResult.skipped} sipariş güncellendi.
        </div>
      )}
      {syncError && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3 flex items-center gap-2 text-destructive text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />{syncError}
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === "settings" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${IKAS_COLOR}22` }}>
                <ShoppingBag className="w-4 h-4" style={{ color: IKAS_COLOR }} />
              </div>
              <h2 className="text-lg font-semibold text-white">İkas API Bilgileri</h2>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              İkas Yönetim Paneli → Ayarlar → API & Entegrasyonlar bölümünden bilgileri alın.
            </p>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Mağaza URL *</label>
              <input type="text" value={storeUrl} onChange={e => setStoreUrl(e.target.value)} placeholder="makazaniz.myikas.com"
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Client ID *</label>
              <input type="text" value={clientId} onChange={e => setClientId(e.target.value)} placeholder="İkas Client ID"
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Client Secret *</label>
              <input type="password" value={clientSecret} onChange={e => setClientSecret(e.target.value)} placeholder={settingsData?.hasCredentials ? "Mevcut (değiştirmek için girin)" : "İkas Client Secret"}
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Senkronizasyon Sıklığı (dakika)</label>
              <input type="number" min={5} max={1440} value={syncInterval} onChange={e => setSyncInterval(e.target.value)}
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50" />
            </div>

            {settingsError && <div className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl p-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />{settingsError}</div>}
            {settingsSaved && <div className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />Ayarlar kaydedildi</div>}
            {testResult && (
              <div className={`text-sm rounded-xl p-3 flex items-center gap-2 border ${testResult.ok ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" : "text-destructive bg-destructive/10 border-destructive/30"}`}>
                {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                {testResult.message}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button onClick={handleTestConnection} disabled={testingConn || !clientId || !clientSecret || !storeUrl}
                className="flex items-center gap-2 px-4 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary/60 disabled:opacity-50 transition-colors">
                {testingConn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wifi className="w-4 h-4" />}
                Bağlantıyı Test Et
              </button>
              <button onClick={handleSaveSettings} disabled={savingSettings || !clientId || !clientSecret || !storeUrl}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-white rounded-xl text-sm font-semibold disabled:opacity-50 transition-colors"
                style={{ background: IKAS_COLOR }}>
                {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Kaydet
              </button>
            </div>
          </div>

          {/* Info panel */}
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4 h-fit">
            <h3 className="font-semibold text-white">İkas API Nasıl Kurulur?</h3>
            <ol className="flex flex-col gap-3 text-sm text-muted-foreground list-decimal list-inside">
              <li>İkas Yönetim Paneline giriş yapın</li>
              <li><strong className="text-white">Ayarlar → API & Entegrasyonlar</strong> sayfasına gidin</li>
              <li>Yeni bir API uygulaması oluşturun</li>
              <li>Client ID ve Client Secret bilgilerini kopyalayın</li>
              <li>Mağaza URL'nizi (örn: makazam.myikas.com) buraya girin</li>
            </ol>
            <div className="p-3 rounded-xl text-xs" style={{ background: `${IKAS_COLOR}15`, color: IKAS_COLOR, border: `1px solid ${IKAS_COLOR}30` }}>
              İkas GraphQL API üzerinden siparişler çekilir. Sipariş durumları her senkronizasyonda güncellenir.
            </div>
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === "orders" && (
        <>
          {!isConfigured && (
            <div className="bg-card border border-border rounded-2xl p-10 flex flex-col items-center gap-4 text-center">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: `${IKAS_COLOR}20` }}>
                <ShoppingBag className="w-8 h-8" style={{ color: IKAS_COLOR }} />
              </div>
              <h2 className="text-xl font-bold">İkas Entegrasyonu Yapılandırılmamış</h2>
              <p className="text-muted-foreground text-sm max-w-sm">API bilgilerinizi girerek İkas mağazanızdaki siparişleri çekmeye başlayın.</p>
              <button onClick={() => setTab("settings")} className="px-6 py-2.5 text-white rounded-xl text-sm font-semibold transition-colors" style={{ background: IKAS_COLOR }}>
                API Ayarlarını Yapılandır
              </button>
            </div>
          )}

          {isConfigured && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input type="text" placeholder="Sipariş no veya müşteri ara..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
                    className="pl-9 pr-4 py-2 bg-card border border-border rounded-xl text-sm focus:border-primary outline-none w-64" />
                </div>
                <span className="text-sm text-muted-foreground">Toplam {total} sipariş</span>
              </div>

              {ordersLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : orders.length === 0 ? (
                <div className="bg-card border border-border rounded-2xl p-10 text-center text-muted-foreground">
                  <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>Henüz sipariş yok. Senkronize Et butonunu kullanın.</p>
                </div>
              ) : (
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-secondary/60 border-b border-border">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Sipariş No</th>
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Müşteri</th>
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Durum</th>
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Ödeme</th>
                        <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Tutar</th>
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Tarih</th>
                        <th className="px-4 py-3"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {orders.map(o => {
                        const pay = PAYMENT_LABELS[o.paymentStatus] || { label: o.paymentStatus || "—", color: "text-muted-foreground" };
                        return (
                          <tr key={o.id} className="hover:bg-secondary/20 transition-colors">
                            <td className="px-4 py-3 font-mono text-xs text-white">#{o.orderNumber || o.orderId.slice(0, 8)}</td>
                            <td className="px-4 py-3 text-sm">{o.customerName || "—"}</td>
                            <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                            <td className="px-4 py-3">
                              <span className={`text-xs font-medium ${pay.color}`}>{pay.label}</span>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-primary">
                              {o.totalPrice ? `₺${Number(o.totalPrice).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}` : "—"}
                            </td>
                            <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(o.orderCreatedAt)}</td>
                            <td className="px-4 py-3">
                              <button onClick={() => setSelectedOrder(o)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-white">
                                <Eye className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-2 rounded-lg border border-border disabled:opacity-40 hover:bg-secondary"><ChevronLeft className="w-4 h-4" /></button>
                  <span className="text-sm text-muted-foreground">{page} / {totalPages}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="p-2 rounded-lg border border-border disabled:opacity-40 hover:bg-secondary"><ChevronRight className="w-4 h-4" /></button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setSelectedOrder(null)}>
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto animate-in slide-in-from-bottom-4 duration-300" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-border flex items-start justify-between">
              <div>
                <IkasBadge />
                <h2 className="text-lg font-bold text-white mt-2">#{selectedOrder.orderNumber}</h2>
                <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(selectedOrder.orderCreatedAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedOrder.status} />
                <button onClick={() => setSelectedOrder(null)} className="p-1.5 hover:bg-secondary rounded-lg ml-2"><XCircle className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Müşteri</p>
                <p className="font-semibold">{selectedOrder.customerName || "—"}</p>
                {selectedOrder.customerEmail && <p className="text-xs text-muted-foreground">{selectedOrder.customerEmail}</p>}
                {selectedOrder.customerPhone && <p className="text-xs text-muted-foreground">{selectedOrder.customerPhone}</p>}
              </div>
              {selectedOrder.shipmentAddress && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Teslimat Adresi</p>
                  <p className="text-sm">{selectedOrder.shipmentAddress.addressLine1}</p>
                  <p className="text-sm text-muted-foreground">{selectedOrder.shipmentAddress.district}, {selectedOrder.shipmentAddress.city}</p>
                </div>
              )}
              {selectedOrder.cargoTrackingNumber && (
                <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                  <p className="text-xs text-muted-foreground">Kargo</p>
                  <p className="font-semibold text-purple-300">{selectedOrder.cargoCompany} — {selectedOrder.cargoTrackingNumber}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-secondary/40 rounded-xl">
                  <p className="text-xs text-muted-foreground">Toplam</p>
                  <p className="font-bold text-primary">₺{Number(selectedOrder.totalPrice || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="p-3 bg-secondary/40 rounded-xl">
                  <p className="text-xs text-muted-foreground">Ödeme</p>
                  <p className={`font-semibold text-sm ${(PAYMENT_LABELS[selectedOrder.paymentStatus] || {}).color || "text-muted-foreground"}`}>
                    {(PAYMENT_LABELS[selectedOrder.paymentStatus] || { label: selectedOrder.paymentStatus || "—" }).label}
                  </p>
                </div>
              </div>
              {(selectedOrder.lines as any[])?.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Ürünler</p>
                  <div className="flex flex-col gap-1.5">
                    {(selectedOrder.lines as any[]).map((li: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-sm p-2 bg-secondary/30 rounded-lg">
                        <div>
                          <p className="font-medium">{li.productName}</p>
                          {li.variantName && <p className="text-xs text-muted-foreground">{li.variantName}</p>}
                        </div>
                        <div className="text-right ml-2 shrink-0">
                          <p className="text-muted-foreground text-xs">x{li.quantity}</p>
                          <p className="font-semibold text-primary text-xs">₺{Number(li.totalPrice || 0).toFixed(2)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
