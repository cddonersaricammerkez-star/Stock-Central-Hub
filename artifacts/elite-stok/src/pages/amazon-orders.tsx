import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw, Settings, Loader2, CheckCircle2, AlertTriangle, Search,
  Package, Truck, XCircle, Clock, ChevronLeft, ChevronRight,
  ShoppingBag, Wifi, WifiOff, Eye, Star, Building2
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const AMAZON_COLOR = "#FF9900";

const STATUS_LABELS: Record<string, { label: string; color: string; icon: any }> = {
  Pending:           { label: "Bekliyor",          color: "bg-amber-500/20 text-amber-300 border-amber-500/40",   icon: Clock },
  Unshipped:         { label: "Kargoya Verilmedi",  color: "bg-blue-500/20 text-blue-300 border-blue-500/40",     icon: Package },
  PartiallyShipped:  { label: "Kısmen Kargoda",     color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",     icon: Truck },
  Shipped:           { label: "Kargoda",            color: "bg-purple-500/20 text-purple-300 border-purple-500/40", icon: Truck },
  Canceled:          { label: "İptal",              color: "bg-red-500/20 text-red-300 border-red-500/40",        icon: XCircle },
  Unfulfillable:     { label: "Karşılanamaz",       color: "bg-red-500/20 text-red-300 border-red-500/40",        icon: XCircle },
};

const MARKETPLACES: Record<string, string> = {
  "ATVPDKIKX0DER":  "Amazon.com (US)",
  "A33AVAJ2PDY3EV": "Amazon.com.tr (TR)",
  "A1F83G8C2ARO7P": "Amazon.co.uk (UK)",
  "A1PA6795UKMFR9": "Amazon.de (DE)",
  "A13V1IB3VIYZZH": "Amazon.fr (FR)",
  "APJ6JRA9NG5V4":  "Amazon.it (IT)",
  "A1RKKUPIHCS9HS": "Amazon.es (ES)",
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

function AmazonBadge({ marketplaceId }: { marketplaceId?: string }) {
  const label = marketplaceId ? MARKETPLACES[marketplaceId] || "Amazon" : "Amazon";
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-bold"
      style={{ borderColor: `${AMAZON_COLOR}40`, background: `${AMAZON_COLOR}15`, color: AMAZON_COLOR }}
    >
      <ShoppingBag className="w-3 h-3" />
      {label}
    </span>
  );
}

export default function AmazonOrders() {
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
  const [refreshToken, setRefreshToken] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [marketplaceId, setMarketplaceId] = useState("A33AVAJ2PDY3EV");
  const [region, setRegion] = useState("eu");
  const [syncInterval, setSyncInterval] = useState("30");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const { data: settingsData, refetch: refetchSettings } = useQuery({
    queryKey: ["/api/amazon/settings"],
    queryFn: () => fetch(`${BASE}/api/amazon/settings`, { credentials: "include" }).then(r => r.json()),
  });

  const isConfigured = settingsData?.configured;

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["/api/amazon/orders", { page, search }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "50" });
      if (search) params.set("search", search);
      return fetch(`${BASE}/api/amazon/orders?${params}`, { credentials: "include" }).then(r => r.json());
    },
    enabled: tab === "orders",
  });

  const orders: any[] = ordersData?.data || [];
  const total: number = ordersData?.total || 0;
  const totalPages: number = ordersData?.totalPages || 1;

  const handleSync = async () => {
    setSyncing(true); setSyncResult(null); setSyncError("");
    try {
      const res = await fetch(`${BASE}/api/amazon/sync`, { method: "POST", credentials: "include" });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setSyncResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/amazon/orders"] });
    } catch (err: any) { setSyncError(err.message); }
    finally { setSyncing(false); }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true); setSettingsError(""); setSettingsSaved(false);
    try {
      const res = await fetch(`${BASE}/api/amazon/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ clientId, clientSecret, refreshToken, sellerId, marketplaceId, region, syncIntervalMinutes: parseInt(syncInterval) || 30 }),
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
      const res = await fetch(`${BASE}/api/amazon/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ clientId, clientSecret, refreshToken, sellerId, marketplaceId, region }),
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err: any) { setTestResult({ ok: false, message: err.message }); }
    finally { setTestingConn(false); }
  };

  const fmtDate = (d: any) => d ? new Date(d).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  const fmtCurrency = (amount: any, code = "USD") => {
    if (!amount) return "—";
    return `${Number(amount).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ${code}`;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-bold">Amazon Siparişleri</h1>
            <AmazonBadge marketplaceId={settingsData?.marketplaceId} />
            {isConfigured
              ? <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><Wifi className="w-3.5 h-3.5" /> Bağlı</span>
              : <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><WifiOff className="w-3.5 h-3.5" /> Yapılandırılmamış</span>
            }
          </div>
          <p className="text-muted-foreground text-sm">Amazon SP-API üzerinden siparişleri senkronize edin.</p>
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
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-colors"
              style={{ background: AMAZON_COLOR, color: "#000" }}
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
          {syncResult.synced} yeni sipariş indirildi, {syncResult.skipped} sipariş zaten mevcuttu.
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
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${AMAZON_COLOR}22` }}>
                <ShoppingBag className="w-4 h-4" style={{ color: AMAZON_COLOR }} />
              </div>
              <h2 className="text-lg font-semibold text-white">Amazon SP-API Bilgileri</h2>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              Amazon Seller Central → Uygulamalar ve Hizmetler → Uygulamalarınızı Geliştirin bölümünden SP-API erişimi alın.
            </p>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Pazar Yeri *</label>
              <select value={marketplaceId} onChange={e => setMarketplaceId(e.target.value)}
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50">
                {Object.entries(MARKETPLACES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">API Bölgesi *</label>
              <select value={region} onChange={e => setRegion(e.target.value)}
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50">
                <option value="eu">EU (TR, UK, DE, FR, IT, ES)</option>
                <option value="na">NA (US, CA, MX)</option>
                <option value="fe">FE (JP, AU, SG)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Seller ID *</label>
              <input type="text" value={sellerId} onChange={e => setSellerId(e.target.value)} placeholder="Merchant Token / Seller ID"
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">LWA Client ID *</label>
              <input type="text" value={clientId} onChange={e => setClientId(e.target.value)} placeholder="amzn1.application-oa2-client.xxx"
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">LWA Client Secret *</label>
              <input type="password" value={clientSecret} onChange={e => setClientSecret(e.target.value)} placeholder={settingsData?.hasCredentials ? "Mevcut (değiştirmek için girin)" : "Client Secret girin"}
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Refresh Token *</label>
              <input type="password" value={refreshToken} onChange={e => setRefreshToken(e.target.value)} placeholder="Atzr|xxx... formatında token"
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
              <button onClick={handleTestConnection} disabled={testingConn || !clientId || !clientSecret || !refreshToken}
                className="flex items-center gap-2 px-4 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary/60 disabled:opacity-50 transition-colors">
                {testingConn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wifi className="w-4 h-4" />}
                Bağlantıyı Test Et
              </button>
              <button onClick={handleSaveSettings} disabled={savingSettings || !clientId || !sellerId || !marketplaceId}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 transition-colors"
                style={{ background: AMAZON_COLOR, color: "#000" }}>
                {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Kaydet
              </button>
            </div>
          </div>

          {/* Info panel */}
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4 h-fit">
            <h3 className="font-semibold text-white">SP-API Nasıl Kurulur?</h3>
            <ol className="flex flex-col gap-3 text-sm text-muted-foreground list-decimal list-inside">
              <li>Amazon Seller Central'a giriş yapın</li>
              <li><strong className="text-white">Uygulamalar ve Hizmetler → Uygulamalarınızı Geliştirin</strong> menüsüne gidin</li>
              <li>Yeni bir uygulama kaydı oluşturun (Self-authorized)</li>
              <li>LWA kimlik bilgilerini (Client ID, Client Secret) kopyalayın</li>
              <li>Uygulamanızı Authorize edin ve Refresh Token alın</li>
              <li>Seller Central → Hesap Bilgileri sayfasından Seller ID'nizi bulun</li>
            </ol>
            <div className="p-3 bg-[#FF9900]/10 border border-[#FF9900]/20 rounded-xl text-xs text-[#FF9900]">
              Amazon.com.tr için Marketplace ID: <strong>A33AVAJ2PDY3EV</strong> | Bölge: <strong>EU</strong>
            </div>
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === "orders" && (
        <>
          {!isConfigured && (
            <div className="bg-card border border-border rounded-2xl p-10 flex flex-col items-center gap-4 text-center">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: `${AMAZON_COLOR}20` }}>
                <ShoppingBag className="w-8 h-8" style={{ color: AMAZON_COLOR }} />
              </div>
              <h2 className="text-xl font-bold">Amazon Entegrasyonu Yapılandırılmamış</h2>
              <p className="text-muted-foreground text-sm max-w-sm">SP-API bilgilerinizi girerek Amazon siparişlerini otomatik olarak çekmeye başlayın.</p>
              <button onClick={() => setTab("settings")} className="px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors" style={{ background: AMAZON_COLOR, color: "#000" }}>
                API Ayarlarını Yapılandır
              </button>
            </div>
          )}

          {isConfigured && (
            <div className="flex flex-col gap-4">
              {/* Search + stats */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input type="text" placeholder="Sipariş no veya alıcı ara..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
                    className="pl-9 pr-4 py-2 bg-card border border-border rounded-xl text-sm focus:border-primary outline-none w-64" />
                </div>
                <span className="text-sm text-muted-foreground">Toplam {total} sipariş</span>
              </div>

              {/* Orders table */}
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
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Alıcı</th>
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Durum</th>
                        <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Tutar</th>
                        <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Tarih</th>
                        <th className="px-4 py-3 text-center text-xs text-muted-foreground font-semibold">Özellik</th>
                        <th className="px-4 py-3"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {orders.map(o => (
                        <tr key={o.id} className="hover:bg-secondary/20 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs text-white">{o.orderId}</td>
                          <td className="px-4 py-3 text-sm">{o.buyerName || "—"}</td>
                          <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                          <td className="px-4 py-3 text-right font-semibold text-primary">{fmtCurrency(o.orderTotal, o.currencyCode)}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(o.orderCreatedAt)}</td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {o.isPrime && <Star className="w-3.5 h-3.5 text-[#FF9900]" title="Prime" fill="#FF9900" />}
                              {o.isBusinessOrder && <Building2 className="w-3.5 h-3.5 text-blue-400" title="Business" />}
                              {o.fulfillmentChannel === "AFN" && <span className="text-[10px] text-[#FF9900] font-bold">FBA</span>}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <button onClick={() => setSelectedOrder(o)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-white">
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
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
                <AmazonBadge marketplaceId={selectedOrder.marketplaceId} />
                <h2 className="text-lg font-bold text-white mt-2 font-mono">{selectedOrder.orderId}</h2>
                <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(selectedOrder.orderCreatedAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedOrder.status} />
                <button onClick={() => setSelectedOrder(null)} className="p-1.5 hover:bg-secondary rounded-lg ml-2"><XCircle className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Alıcı</p>
                <p className="font-semibold">{selectedOrder.buyerName || "—"}</p>
                {selectedOrder.buyerEmail && <p className="text-xs text-muted-foreground">{selectedOrder.buyerEmail}</p>}
              </div>
              {selectedOrder.shipmentAddress && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Teslimat Adresi</p>
                  <p className="text-sm">{selectedOrder.shipmentAddress.addressLine1}</p>
                  <p className="text-sm text-muted-foreground">{selectedOrder.shipmentAddress.city}, {selectedOrder.shipmentAddress.countryCode}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-secondary/40 rounded-xl">
                  <p className="text-xs text-muted-foreground">Toplam Tutar</p>
                  <p className="font-bold text-primary">{fmtCurrency(selectedOrder.orderTotal, selectedOrder.currencyCode)}</p>
                </div>
                <div className="p-3 bg-secondary/40 rounded-xl">
                  <p className="text-xs text-muted-foreground">Gönderim</p>
                  <p className="font-semibold text-sm">{selectedOrder.fulfillmentChannel === "AFN" ? "FBA (Amazon)" : "MFN (Satıcı)"}</p>
                </div>
              </div>
              {(selectedOrder.lines as any[])?.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Ürünler</p>
                  <div className="flex flex-col gap-1.5">
                    {(selectedOrder.lines as any[]).map((li: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-sm p-2 bg-secondary/30 rounded-lg">
                        <span className="truncate">{li.title || li.sellerSku || "—"}</span>
                        <span className="text-muted-foreground ml-2 shrink-0">x{li.quantity}</span>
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
