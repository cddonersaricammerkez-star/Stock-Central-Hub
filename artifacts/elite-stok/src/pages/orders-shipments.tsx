import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Truck, Plus, Loader2, User, MapPin,
  Link2, CheckCircle2, Clock, XCircle, ChevronRight, X, Warehouse, Pencil,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_MAP: Record<string, { label: string; color: string; icon: any }> = {
  draft:     { label: "Taslak",    color: "#F59E0B", icon: Clock },
  confirmed: { label: "Onaylandı", color: "#10B981", icon: CheckCircle2 },
  cancelled: { label: "İptal",     color: "#EF4444", icon: XCircle },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_MAP[status] ?? { label: status, color: "#6B7280", icon: Clock };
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

// ─── Detail Modal ────────────────────────────────────────────────────────────
function IrsaliyeDetailModal({ irsaliye, onClose, onStatusChange, onEdit }: {
  irsaliye: any;
  onClose: () => void;
  onStatusChange: () => void;
  onEdit: (id: number) => void;
}) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  // Fetch full receipt details including items
  const { data: fullData, isLoading: detailLoading } = useQuery<any>({
    queryKey: ["irsaliye-modal-detail", irsaliye.id],
    queryFn: () => fetch(`${BASE}/api/warehouse-receipts/${irsaliye.id}`).then(r => r.json()),
  });
  const detail = fullData ?? irsaliye;

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await fetch(`${BASE}/api/warehouse-receipts/${irsaliye.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "confirmed" }),
      });
      qc.invalidateQueries({ queryKey: ["irsaliyeler"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      onStatusChange();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    setSaving(true);
    try {
      await fetch(`${BASE}/api/warehouse-receipts/${irsaliye.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      qc.invalidateQueries({ queryKey: ["irsaliyeler"] });
      onStatusChange();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-border bg-gradient-to-r from-purple-500/15 via-purple-500/5 to-transparent">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                <Truck className="w-4 h-4 text-purple-400" />
              </div>
              <StatusBadge status={irsaliye.status} />
              {irsaliye.orderNo && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground bg-secondary/60 px-2 py-1 rounded-md">
                  <Link2 className="w-3 h-3" />
                  {irsaliye.orderNo}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-white font-mono">{irsaliye.receiptNo}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {new Date(irsaliye.receiptDate).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" })}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-secondary rounded-xl transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Customer */}
          {(detail.customerName || detail.customerAddress || detail.warehouseName) && (
            <div className="p-6 border-b border-border">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Alıcı Bilgileri</h3>
              <div className="flex flex-col gap-1.5">
                {detail.customerName && (
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-white">{detail.customerName}</span>
                  </div>
                )}
                {detail.warehouseName && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Warehouse className="w-4 h-4" />
                    <span>Çıkış Deposu: {detail.warehouseName}</span>
                  </div>
                )}
                {detail.customerAddress && (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{detail.customerAddress}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Items */}
          <div className="p-6 border-b border-border">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center justify-between">
              <span>Sevk Kalemleri</span>
              {!detailLoading && detail.items && (
                <span className="text-xs font-normal text-muted-foreground bg-secondary/60 px-2 py-0.5 rounded-md">
                  {detail.items.length} kalem · {detail.items.reduce((s: number, i: any) => s + i.quantity, 0)} adet
                </span>
              )}
            </h3>

            {detailLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : (
              <div className="rounded-xl border border-border overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-secondary/60">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs text-muted-foreground font-semibold">Ürün</th>
                      <th className="px-4 py-2.5 text-left text-xs text-muted-foreground font-semibold">SKU</th>
                      <th className="px-4 py-2.5 text-right text-xs text-muted-foreground font-semibold">Miktar</th>
                      <th className="px-4 py-2.5 text-right text-xs text-muted-foreground font-semibold">Birim Fiyat</th>
                      <th className="px-4 py-2.5 text-right text-xs text-muted-foreground font-semibold">Toplam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(detail.items ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground text-sm">
                          Kalem bulunamadı
                        </td>
                      </tr>
                    ) : (detail.items ?? []).map((item: any, idx: number) => (
                      <tr key={item.id ?? idx} className="hover:bg-secondary/20 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium text-white">{item.productName}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{item.sku ?? item.productSku ?? "—"}</td>
                        <td className="px-4 py-3 text-right font-bold text-white">{item.quantity}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">
                          {item.unitPrice ? `₺${Number(item.unitPrice).toFixed(2)}` : "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-primary">
                          {item.unitPrice ? `₺${(item.quantity * Number(item.unitPrice)).toFixed(2)}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {(detail.items ?? []).some((i: any) => i.unitPrice) && (
                    <tfoot className="bg-secondary/30 border-t border-border">
                      <tr>
                        <td colSpan={4} className="px-4 py-3 text-right text-sm font-semibold text-muted-foreground">Toplam</td>
                        <td className="px-4 py-3 text-right font-extrabold text-primary text-base">
                          ₺{(detail.items ?? []).reduce((s: number, i: any) => s + i.quantity * (i.unitPrice ? Number(i.unitPrice) : 0), 0).toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>

          {/* Notes */}
          {detail.notes && (
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Notlar</h3>
              <p className="text-sm text-muted-foreground">{detail.notes}</p>
            </div>
          )}

          {/* Actions */}
          {irsaliye.status === "draft" && (
            <div className="p-6">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">İşlemler</h3>
              <div className="flex flex-wrap gap-3">
                <button
                  disabled={saving}
                  onClick={() => { onClose(); onEdit(irsaliye.id); }}
                  className="flex items-center gap-2 px-4 py-2.5 border border-border bg-secondary/30 hover:bg-secondary/60 text-white rounded-xl text-sm font-medium transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                  Düzenle
                </button>
                <button
                  disabled={saving}
                  onClick={handleConfirm}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Onayla & Stoktan Çıkar
                </button>
                <button
                  disabled={saving}
                  onClick={handleCancel}
                  className="flex items-center gap-2 px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-sm font-medium transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  İptal Et
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main List Page ──────────────────────────────────────────────────────────
export default function OrdersShipments() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const [selectedIrsaliye, setSelectedIrsaliye] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState("");

  // Build query
  const params = new URLSearchParams({ module: "irsaliye", limit: "50" });
  if (statusFilter) params.set("status", statusFilter);

  const { data, isLoading } = useQuery<any[]>({
    queryKey: ["irsaliyeler", statusFilter],
    queryFn: () => fetch(`${BASE}/api/warehouse-receipts?${params}`).then(r => r.json()),
  });
  const irsaliyeler: any[] = Array.isArray(data) ? data : [];

  const STATUSES = [
    { key: "",          label: "Tümü" },
    { key: "draft",     label: "Taslak",    color: "#F59E0B" },
    { key: "confirmed", label: "Onaylandı", color: "#10B981" },
    { key: "cancelled", label: "İptal",     color: "#EF4444" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Truck className="w-8 h-8 text-primary" />
            İrsaliyeler
          </h1>
          <p className="text-muted-foreground mt-1">Sipariş bağlantılı sevk irsaliyeleri.</p>
        </div>
        <button
          onClick={() => navigate("/orders/shipments/new")}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25"
        >
          <Plus className="w-4 h-4" />
          Yeni İrsaliye
        </button>
      </div>

      {/* Status filter buttons */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-muted-foreground font-medium mr-1">Durum:</span>
        {STATUSES.map(s => {
          const isActive = statusFilter === s.key;
          const style = isActive && s.color
            ? { background: s.color, color: "#fff", borderColor: s.color, boxShadow: `0 4px 14px ${s.color}55` }
            : !isActive && s.color
              ? { background: `${s.color}18`, color: s.color, borderColor: `${s.color}40` }
              : undefined;
          const cls = isActive && !s.color
            ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/25"
            : !isActive && !s.color
              ? "bg-secondary/30 border-border text-muted-foreground hover:bg-secondary/60"
              : "";
          return (
            <button
              key={s.key}
              onClick={() => setStatusFilter(s.key)}
              style={style}
              className={`px-4 py-1.5 rounded-xl text-sm font-semibold border transition-all ${cls}`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Summary */}
      {!isLoading && (
        <div className="text-sm text-muted-foreground">
          <span className="text-white font-semibold">{irsaliyeler.length}</span> irsaliye
        </div>
      )}

      {/* Table */}
      <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 border-b border-border">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">İrsaliye No</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Bağlı Sipariş</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Alıcı</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Çıkış Deposu</th>
                <th className="px-5 py-3.5 text-center text-xs font-semibold text-muted-foreground">Kalem</th>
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
              ) : irsaliyeler.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-muted-foreground">
                    <Truck className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>Henüz irsaliye bulunmuyor. "Yeni İrsaliye" ile oluşturun.</p>
                  </td>
                </tr>
              ) : irsaliyeler.map((ir: any) => (
                <tr
                  key={ir.id}
                  className="hover:bg-secondary/20 transition-colors cursor-pointer"
                  onClick={() => setSelectedIrsaliye(ir)}
                >
                  <td className="px-5 py-4">
                    <span className="font-mono font-bold text-white text-sm">{ir.receiptNo}</span>
                  </td>
                  <td className="px-5 py-4">
                    {ir.orderNo ? (
                      <span className="flex items-center gap-1.5 text-xs text-purple-300 bg-purple-500/15 border border-purple-500/30 px-2 py-1 rounded-md w-fit">
                        <Link2 className="w-3 h-3" />
                        {ir.orderNo}
                      </span>
                    ) : <span className="text-muted-foreground text-xs">—</span>}
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-white text-sm">{ir.customerName || "—"}</div>
                    {ir.customerAddress && (
                      <div className="text-xs text-muted-foreground truncate max-w-[160px]">{ir.customerAddress}</div>
                    )}
                  </td>
                  <td className="px-5 py-4 text-sm text-muted-foreground">{ir.warehouseName || "—"}</td>
                  <td className="px-5 py-4 text-center">
                    <span className="text-xs bg-secondary/60 px-2 py-1 rounded-lg">
                      {ir.itemCount ?? "—"} kalem
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <StatusBadge status={ir.status} />
                  </td>
                  <td className="px-5 py-4 text-xs text-muted-foreground">
                    {new Date(ir.receiptDate).toLocaleDateString("tr-TR")}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {ir.status === "draft" && (
                        <button
                          onClick={e => { e.stopPropagation(); navigate(`/orders/shipments/${ir.id}/edit`); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-lg bg-secondary/30 hover:bg-secondary/60 text-white transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          Düzenle
                        </button>
                      )}
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail modal */}
      {selectedIrsaliye && (
        <IrsaliyeDetailModal
          irsaliye={selectedIrsaliye}
          onClose={() => setSelectedIrsaliye(null)}
          onStatusChange={() => setSelectedIrsaliye(null)}
          onEdit={(id) => navigate(`/orders/shipments/${id}/edit`)}
        />
      )}
    </div>
  );
}
