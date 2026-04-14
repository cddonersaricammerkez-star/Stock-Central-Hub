import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Search, X, ShoppingBag, ChevronRight, ShoppingCart,
  MapPin, Package, TrendingUp, Clock, CheckCircle2, Truck, XCircle, Loader2,
  Plus, Pencil, PackageCheck, CalendarCheck, AlertCircle
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Platform config ────────────────────────────────────────────────────────
export const PLATFORMS = [
  { key: "trendyol",    label: "Trendyol",    color: "#F27A1A", textDark: false },
  { key: "hepsiburada", label: "Hepsiburada", color: "#FF6000", textDark: false },
  { key: "amazon",      label: "Amazon",      color: "#FF9900", textDark: true  },
  { key: "tsoft",       label: "T-Soft",      color: "#00509E", textDark: false },
  { key: "manual",      label: "Manuel",      color: "#6B7280", textDark: false },
] as const;

export const STATUSES = [
  { key: "pending",    label: "Bekliyor",    color: "#F59E0B", icon: Clock },
  { key: "processing", label: "Onaylandı",   color: "#3B82F6", icon: CheckCircle2 },
  { key: "shipped",    label: "Kargoda",     color: "#8B5CF6", icon: Truck },
  { key: "delivered",  label: "Teslim",      color: "#10B981", icon: CheckCircle2 },
  { key: "cancelled",  label: "İptal",       color: "#EF4444", icon: XCircle },
] as const;

function platformLabel(p: string) {
  return PLATFORMS.find(x => x.key === p)?.label ?? p;
}
function platformColor(p: string) {
  return PLATFORMS.find(x => x.key === p)?.color ?? "#6B7280";
}
function statusLabel(s: string) {
  return STATUSES.find(x => x.key === s)?.label ?? s;
}
function statusColor(s: string) {
  return STATUSES.find(x => x.key === s)?.color ?? "#6B7280";
}

// ─── Platform Badge ──────────────────────────────────────────────────────────
export function PlatformBadge({ platform }: { platform: string }) {
  const cfg = PLATFORMS.find(x => x.key === platform);
  if (!cfg) return <span className="text-xs text-muted-foreground">{platform}</span>;
  return (
    <span
      className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border"
      style={{ background: `${cfg.color}22`, color: cfg.color, borderColor: `${cfg.color}55` }}
    >
      {cfg.label}
    </span>
  );
}

// ─── Status Badge ────────────────────────────────────────────────────────────
export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUSES.find(x => x.key === status);
  if (!cfg) return <span className="text-xs">{status}</span>;
  const Icon = cfg.icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border"
      style={{ background: `${cfg.color}20`, color: cfg.color, borderColor: `${cfg.color}40` }}
    >
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

const CARGO_COMPANIES = ["Yurtiçi Kargo", "Aras Kargo", "MNG Kargo", "PTT Kargo", "Sürat Kargo", "UPS", "DHL", "Sendeo", "Diğer"];

// ─── Order Detail Modal ──────────────────────────────────────────────────────
function OrderDetailModal({ order: initialOrder, onClose, onStatusChange }: {
  order: any;
  onClose: () => void;
  onStatusChange: (id: number, status: string) => void;
}) {
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [order, setOrder] = useState(initialOrder);
  const [saving, setSaving] = useState(false);

  // Cargo form state (for "Kargoya Ver" flow)
  const [cargoForm, setCargoForm] = useState({ company: "", trackingNo: "" });
  const [showCargoForm, setShowCargoForm] = useState(false);
  const [cargoSaving, setCargoSaving] = useState(false);
  const [deliverSaving, setDeliverSaving] = useState(false);

  const doUpdate = async (payload: any) => {
    const res = await fetch(`${BASE}/api/orders/${order.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const updated = await res.json();
    setOrder(updated);
    qc.invalidateQueries({ queryKey: ["orders"] });
    onStatusChange(order.id, updated.status);
    return updated;
  };

  const doStatusChange = async (newStatus: string) => {
    if (saving) return;
    setSaving(true);
    try { await doUpdate({ status: newStatus }); } finally { setSaving(false); }
  };

  const doKargoyaVer = async () => {
    if (!cargoForm.company) return;
    setCargoSaving(true);
    try {
      await doUpdate({
        status: "shipped",
        cargoCompany: cargoForm.company,
        cargoTrackingNo: cargoForm.trackingNo || null,
      });
      setShowCargoForm(false);
    } finally {
      setCargoSaving(false);
    }
  };

  const doTeslimEdildi = async () => {
    if (deliverSaving) return;
    setDeliverSaving(true);
    try { await doUpdate({ status: "delivered" }); } finally { setDeliverSaving(false); }
  };

  const fmtDate = (d: any) => d ? new Date(d).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-border bg-secondary/20">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <PlatformBadge platform={order.platform} />
              <StatusBadge status={order.status} />
            </div>
            <h2 className="text-xl font-bold text-white">{order.orderNo}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">{new Date(order.createdAt).toLocaleString("tr-TR")}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { onClose(); navigate(`/orders/${order.id}/edit`); }}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-border rounded-xl hover:bg-secondary/60 transition-colors"
            >
              <Pencil className="w-4 h-4" />
              Düzenle
            </button>
            <button onClick={onClose} className="p-2 hover:bg-secondary rounded-xl transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Customer Info */}
          <div className="p-6 border-b border-border">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Müşteri Bilgileri</h3>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-primary" />
                <span className="font-semibold text-white">{order.customerName || "—"}</span>
              </div>
              {order.customerAddress && (
                <div className="flex items-start gap-2 text-sm text-muted-foreground">
                  <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{order.customerAddress}</span>
                </div>
              )}
              {order.warehouseName && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Package className="w-4 h-4" />
                  <span>Depo: {order.warehouseName}</span>
                </div>
              )}
            </div>
          </div>

          {/* Items */}
          <div className="p-6 border-b border-border">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Sipariş Kalemleri</h3>
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-secondary/60">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs text-muted-foreground font-semibold">Ürün</th>
                    <th className="px-4 py-2.5 text-left text-xs text-muted-foreground font-semibold">SKU</th>
                    <th className="px-4 py-2.5 text-right text-xs text-muted-foreground font-semibold">Adet</th>
                    <th className="px-4 py-2.5 text-right text-xs text-muted-foreground font-semibold">Birim</th>
                    <th className="px-4 py-2.5 text-right text-xs text-muted-foreground font-semibold">Toplam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {order.items?.map((item: any) => (
                    <tr key={item.id} className="hover:bg-secondary/20">
                      <td className="px-4 py-2.5 font-medium text-white">{item.productName}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground font-mono">{item.sku}</td>
                      <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                      <td className="px-4 py-2.5 text-right">₺{Number(item.unitPrice).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-primary">₺{Number(item.totalPrice).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-secondary/30">
                  <tr>
                    <td colSpan={4} className="px-4 py-3 text-right font-semibold text-muted-foreground">Genel Toplam</td>
                    <td className="px-4 py-3 text-right font-bold text-xl text-primary">₺{Number(order.totalAmount).toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Notes */}
          {order.notes && (
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Notlar</h3>
              <p className="text-sm text-muted-foreground">{order.notes}</p>
            </div>
          )}

          {/* ─── Sevkiyat Takibi ─────────────────────────────────────────── */}
          <div className="p-6 border-b border-border">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
              <Truck className="w-3.5 h-3.5" />
              Sevkiyat Takibi
            </h3>

            {/* Status: processing → Kargoya Ver */}
            {order.status === "processing" && !showCargoForm && (
              <button
                onClick={() => setShowCargoForm(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-purple-500/10 border border-purple-500/40 text-purple-400 rounded-xl text-sm font-semibold hover:bg-purple-500/20 transition-colors"
              >
                <Truck className="w-4 h-4" />
                Kargoya Ver
              </button>
            )}

            {/* Cargo Form */}
            {order.status === "processing" && showCargoForm && (
              <div className="flex flex-col gap-3 p-4 bg-secondary/40 border border-border rounded-xl">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1.5 font-medium">Kargo Firması *</label>
                    <select
                      value={cargoForm.company}
                      onChange={e => setCargoForm(f => ({ ...f, company: e.target.value }))}
                      className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50"
                    >
                      <option value="">Seçin...</option>
                      {CARGO_COMPANIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1.5 font-medium">Takip Numarası</label>
                    <input
                      type="text"
                      placeholder="ör. 1234567890"
                      value={cargoForm.trackingNo}
                      onChange={e => setCargoForm(f => ({ ...f, trackingNo: e.target.value }))}
                      className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={doKargoyaVer}
                    disabled={cargoSaving || !cargoForm.company}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50 transition-colors"
                  >
                    {cargoSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                    Kargoya Ver
                  </button>
                  <button
                    onClick={() => setShowCargoForm(false)}
                    className="px-4 py-2 border border-border rounded-lg text-sm text-muted-foreground hover:bg-secondary/60 transition-colors"
                  >
                    İptal
                  </button>
                </div>
              </div>
            )}

            {/* Shipped info + Teslim Edildi button */}
            {(order.status === "shipped" || order.status === "delivered") && (
              <div className="flex flex-col gap-3">
                {/* Kargo bilgileri */}
                <div className="grid grid-cols-2 gap-3">
                  {order.cargoCompany && (
                    <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                      <p className="text-xs text-muted-foreground mb-0.5">Kargo Firması</p>
                      <p className="text-sm font-bold text-purple-300">{order.cargoCompany}</p>
                    </div>
                  )}
                  {order.cargoTrackingNo && (
                    <div className="p-3 bg-secondary/50 border border-border rounded-xl">
                      <p className="text-xs text-muted-foreground mb-0.5">Takip Numarası</p>
                      <p className="text-sm font-mono font-bold text-white">{order.cargoTrackingNo}</p>
                    </div>
                  )}
                  {order.shippedAt && (
                    <div className="p-3 bg-secondary/50 border border-border rounded-xl">
                      <p className="text-xs text-muted-foreground mb-0.5">Kargoya Verildi</p>
                      <p className="text-sm font-semibold text-white">{fmtDate(order.shippedAt)}</p>
                    </div>
                  )}
                  {order.deliveredAt && (
                    <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl">
                      <p className="text-xs text-muted-foreground mb-0.5">Teslim Edildi</p>
                      <p className="text-sm font-semibold text-green-400">{fmtDate(order.deliveredAt)}</p>
                    </div>
                  )}
                </div>

                {/* Teslim Edildi button */}
                {order.status === "shipped" && (
                  <button
                    onClick={doTeslimEdildi}
                    disabled={deliverSaving}
                    className="self-start flex items-center gap-2 px-5 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-bold disabled:opacity-50 transition-colors shadow-lg shadow-green-500/20"
                  >
                    {deliverSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <PackageCheck className="w-4 h-4" />}
                    Teslim Edildi Olarak İşaretle
                  </button>
                )}

                {order.status === "delivered" && (
                  <div className="flex items-center gap-2 text-sm text-green-400 font-semibold">
                    <CalendarCheck className="w-4 h-4" />
                    Sipariş teslim edildi
                  </div>
                )}
              </div>
            )}

            {/* No cargo info yet for non-relevant statuses */}
            {["pending", "cancelled"].includes(order.status) && (
              <p className="text-sm text-muted-foreground italic">
                {order.status === "cancelled" ? "İptal edilen sipariş." : "Sipariş henüz kargoya verilmedi."}
              </p>
            )}
          </div>

          {/* Status change */}
          <div className="p-6">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Durum Güncelle</h3>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map(s => (
                <button
                  key={s.key}
                  disabled={saving || order.status === s.key}
                  onClick={() => doStatusChange(s.key)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold border transition-all disabled:opacity-50"
                  style={
                    order.status === s.key
                      ? { background: s.color, color: "#fff", borderColor: s.color }
                      : { background: `${s.color}15`, color: s.color, borderColor: `${s.color}40` }
                  }
                >
                  {saving && order.status !== s.key ? <Loader2 className="w-3 h-3 animate-spin inline mr-1" /> : null}
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main shared component ───────────────────────────────────────────────────
interface OrdersListPageProps {
  title: string;
  description: string;
  icon?: any;
  onlineOnly?: boolean;
  preStatus?: string;
  hidePlatformFilter?: boolean;
  hideStatusFilter?: boolean;
}

export default function OrdersListPage({
  title,
  description,
  icon: Icon = ShoppingCart,
  onlineOnly,
  preStatus,
  hidePlatformFilter = false,
  hideStatusFilter = false,
}: OrdersListPageProps) {
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>(preStatus ?? "");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [page, setPage] = useState(1);

  // Debounce search
  const handleSearch = useCallback((val: string) => {
    setSearch(val);
    clearTimeout((handleSearch as any)._t);
    (handleSearch as any)._t = setTimeout(() => setDebouncedSearch(val), 400);
  }, []);

  // Build query URL
  const params = new URLSearchParams();
  params.set("limit", "30");
  params.set("page", String(page));
  if (platformFilter) params.set("platform", platformFilter);
  if (statusFilter) params.set("status", statusFilter);
  if (onlineOnly) params.set("onlineOnly", "true");
  if (debouncedSearch) params.set("search", debouncedSearch);

  const { data, isLoading } = useQuery<any>({
    queryKey: ["orders", params.toString()],
    queryFn: () => fetch(`${BASE}/api/orders?${params}`).then(r => r.json()),
  });

  const orders: any[] = data?.data ?? [];
  const total: number = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  // Available platforms for filter (based on mode)
  const filterPlatforms = onlineOnly
    ? PLATFORMS.filter(p => p.key !== "manual")
    : PLATFORMS;

  // Summary counts
  const counts = {
    total: orders.length,
    totalAmount: orders.reduce((s, o) => s + Number(o.totalAmount), 0),
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Icon className="w-8 h-8 text-primary" />
            {title}
          </h1>
          <p className="text-muted-foreground mt-1">{description}</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* New Order Button */}
          <button
            onClick={() => navigate("/orders/new")}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25"
          >
            <Plus className="w-4 h-4" />
            Yeni Sipariş
          </button>
          {/* Search */}
          <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Sipariş no veya müşteri ara..."
            value={search}
            onChange={e => handleSearch(e.target.value)}
            className="pl-9 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:border-primary outline-none w-72 transition-colors"
          />
          {search && (
            <button onClick={() => { setSearch(""); setDebouncedSearch(""); }} className="absolute right-3 top-1/2 -translate-y-1/2">
              <X className="w-3.5 h-3.5 text-muted-foreground hover:text-white" />
            </button>
          )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        {/* Platform filter buttons */}
        {!hidePlatformFilter && (
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-muted-foreground font-medium mr-1">Platform:</span>
            <button
              onClick={() => { setPlatformFilter(""); setPage(1); }}
              className={`px-4 py-1.5 rounded-xl text-sm font-semibold border transition-all ${!platformFilter ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/25" : "bg-secondary/30 border-border text-muted-foreground hover:bg-secondary/60"}`}
            >
              Tümü
            </button>
            {filterPlatforms.map(p => (
              <button
                key={p.key}
                onClick={() => { setPlatformFilter(platformFilter === p.key ? "" : p.key); setPage(1); }}
                className="px-4 py-1.5 rounded-xl text-sm font-bold border transition-all"
                style={
                  platformFilter === p.key
                    ? { background: p.color, color: p.textDark ? "#111" : "#fff", borderColor: p.color, boxShadow: `0 4px 14px ${p.color}55` }
                    : { background: `${p.color}18`, color: p.color, borderColor: `${p.color}44` }
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {/* Status filter buttons */}
        {!hideStatusFilter && (
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-muted-foreground font-medium mr-1">Durum:</span>
            {!preStatus && (
              <button
                onClick={() => { setStatusFilter(""); setPage(1); }}
                className={`px-4 py-1.5 rounded-xl text-sm font-semibold border transition-all ${!statusFilter ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/25" : "bg-secondary/30 border-border text-muted-foreground hover:bg-secondary/60"}`}
              >
                Tümü
              </button>
            )}
            {STATUSES.map(s => (
              <button
                key={s.key}
                onClick={() => { if (!preStatus) { setStatusFilter(statusFilter === s.key ? "" : s.key); setPage(1); } }}
                className="px-4 py-1.5 rounded-xl text-sm font-semibold border transition-all"
                style={
                  statusFilter === s.key
                    ? { background: s.color, color: "#fff", borderColor: s.color, boxShadow: `0 4px 14px ${s.color}55` }
                    : { background: `${s.color}18`, color: s.color, borderColor: `${s.color}40`, cursor: preStatus ? "default" : "pointer" }
                }
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Summary bar */}
      {!isLoading && (
        <div className="flex items-center gap-6 text-sm">
          <span className="text-muted-foreground">
            <span className="text-white font-semibold">{total}</span> sipariş bulundu
          </span>
          <span className="text-muted-foreground">
            Toplam: <span className="text-primary font-semibold">₺{counts.totalAmount.toFixed(2)}</span>
          </span>
          {(debouncedSearch || platformFilter || statusFilter) && (
            <button
              onClick={() => { setSearch(""); setDebouncedSearch(""); setPlatformFilter(""); setStatusFilter(preStatus ?? ""); setPage(1); }}
              className="text-xs text-primary hover:underline"
            >
              Filtreleri temizle
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 border-b border-border">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Sipariş No</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Platform</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Müşteri</th>
                <th className="px-5 py-3.5 text-center text-xs font-semibold text-muted-foreground">Kalem</th>
                <th className="px-5 py-3.5 text-right text-xs font-semibold text-muted-foreground">Tutar</th>
                <th className="px-5 py-3.5 text-center text-xs font-semibold text-muted-foreground">Durum</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Tarih</th>
                <th className="px-5 py-3.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-muted-foreground">
                    <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>Bu kriterlere uygun sipariş bulunamadı.</p>
                  </td>
                </tr>
              ) : orders.map((order) => (
                <tr
                  key={order.id}
                  className="hover:bg-secondary/20 transition-colors cursor-pointer"
                  onClick={() => setSelectedOrder(order)}
                >
                  <td className="px-5 py-4">
                    <span className="font-mono font-bold text-white text-sm">{order.orderNo}</span>
                  </td>
                  <td className="px-5 py-4">
                    <PlatformBadge platform={order.platform} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-white">{order.customerName || "—"}</div>
                    {order.customerAddress && (
                      <div className="text-xs text-muted-foreground truncate max-w-[180px]">{order.customerAddress}</div>
                    )}
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="text-xs bg-secondary/60 px-2 py-1 rounded-lg">
                      {order.items?.length ?? 0} çeşit · {order.items?.reduce((s: number, i: any) => s + i.quantity, 0) ?? 0} adet
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right font-bold text-primary">
                    ₺{Number(order.totalAmount).toFixed(2)}
                  </td>
                  <td className="px-5 py-4 text-center">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-5 py-4 text-xs text-muted-foreground">
                    {new Date(order.createdAt).toLocaleDateString("tr-TR")}
                    <div>{new Date(order.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</div>
                  </td>
                  <td className="px-5 py-4">
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-secondary/10">
            <button
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
              className="px-4 py-1.5 text-sm rounded-lg border border-border hover:bg-secondary/60 disabled:opacity-40"
            >
              ← Önceki
            </button>
            <span className="text-sm text-muted-foreground">Sayfa {page} / {totalPages}</span>
            <button
              disabled={page === totalPages}
              onClick={() => setPage(p => p + 1)}
              className="px-4 py-1.5 text-sm rounded-lg border border-border hover:bg-secondary/60 disabled:opacity-40"
            >
              Sonraki →
            </button>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={(id, status) => {
            setSelectedOrder((o: any) => o?.id === id ? { ...o, status } : o);
          }}
        />
      )}
    </div>
  );
}
