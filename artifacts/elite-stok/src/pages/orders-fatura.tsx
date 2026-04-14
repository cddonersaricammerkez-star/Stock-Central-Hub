import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  FileText, Plus, Loader2, X, ChevronDown, ChevronUp,
  Building2, User, Calendar, AlertCircle, Trash2, Edit2,
  CheckCircle2, Clock, Ban, CreditCard, Link2, Package,
  Receipt, TrendingDown, TrendingUp,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("tr-TR");
}

function formatMoney(n: number) {
  return `₺${Number(n).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const TYPE_LABELS: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  alis: { label: "Alış", color: "text-blue-300", bg: "bg-blue-500/15 border-blue-500/30", icon: TrendingDown },
  satis: { label: "Satış", color: "text-emerald-300", bg: "bg-emerald-500/15 border-emerald-500/30", icon: TrendingUp },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  taslak: { label: "Taslak", color: "text-gray-300", bg: "bg-gray-500/20 border-gray-500/30", icon: Clock },
  kesildi: { label: "Kesildi", color: "text-yellow-300", bg: "bg-yellow-500/15 border-yellow-500/30", icon: Receipt },
  odendi: { label: "Ödendi", color: "text-green-300", bg: "bg-green-500/15 border-green-500/30", icon: CheckCircle2 },
  iptal: { label: "İptal", color: "text-red-300", bg: "bg-red-500/15 border-red-500/30", icon: Ban },
};

const VAT_RATES = [0, 1, 10, 20];

type Tab = "tumu" | "alis" | "satis";
type StatusFilter = "tumu" | "taslak" | "kesildi" | "odendi" | "iptal";

export default function OrdersFatura() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<Tab>("tumu");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("tumu");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [statusUpdating, setStatusUpdating] = useState<number | null>(null);
  const [statusMenuOpen, setStatusMenuOpen] = useState<number | null>(null);

  const { data: invoices = [], isLoading } = useQuery<any[]>({
    queryKey: ["invoices"],
    queryFn: () => fetch(`${BASE}/api/invoices`).then(r => r.json()),
  });

  const { data: detail, isLoading: detailLoading } = useQuery<any>({
    queryKey: ["invoice-detail", selectedId],
    queryFn: () => fetch(`${BASE}/api/invoices/${selectedId}`).then(r => r.json()),
    enabled: selectedId !== null,
  });

  const filtered = invoices.filter((inv: any) => {
    if (activeTab !== "tumu" && inv.invoiceType !== activeTab) return false;
    if (statusFilter !== "tumu" && inv.status !== statusFilter) return false;
    return true;
  });

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Bu faturayı silmek istediğinize emin misiniz?")) return;
    setDeleting(id);
    try {
      await fetch(`${BASE}/api/invoices/${id}`, { method: "DELETE" });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      if (selectedId === id) setSelectedId(null);
    } finally {
      setDeleting(null);
    }
  };

  const handleStatusChange = async (id: number, newStatus: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setStatusUpdating(id);
    setStatusMenuOpen(null);
    try {
      await fetch(`${BASE}/api/invoices/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["invoice-detail", id] });
    } finally {
      setStatusUpdating(null);
    }
  };

  // Summary counts
  const countByType = (type: string) => invoices.filter((i: any) => i.invoiceType === type).length;
  const totalByType = (type: string) => invoices
    .filter((i: any) => i.invoiceType === type && i.status !== "iptal")
    .reduce((s: number, i: any) => s + Number(i.grandTotal || 0), 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
              <FileText className="w-5 h-5 text-indigo-400" />
            </div>
            Faturalar
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Alış ve satış faturalarınızı yönetin</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/faturalar/new?type=alis")}
            className="flex items-center gap-2 px-4 py-2.5 border border-blue-500/40 text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 rounded-xl text-sm font-medium transition-colors"
          >
            <TrendingDown className="w-4 h-4" />
            Yeni Alış Faturası
          </button>
          <button
            onClick={() => navigate("/faturalar/new?type=satis")}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25"
          >
            <TrendingUp className="w-4 h-4" />
            Yeni Satış Faturası
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Toplam Fatura", value: invoices.length, sub: "Tüm türler", color: "text-white", icon: FileText },
          { label: "Alış Faturaları", value: countByType("alis"), sub: formatMoney(totalByType("alis")), color: "text-blue-300", icon: TrendingDown },
          { label: "Satış Faturaları", value: countByType("satis"), sub: formatMoney(totalByType("satis")), color: "text-emerald-300", icon: TrendingUp },
          { label: "Ödenmemiş", value: invoices.filter((i: any) => i.status === "kesildi").length, sub: "Bekleyen fatura", color: "text-yellow-300", icon: Clock },
        ].map(card => (
          <div key={card.label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-secondary/60 flex items-center justify-center flex-shrink-0">
              <card.icon className={`w-5 h-5 ${card.color}`} />
            </div>
            <div>
              <div className={`text-xl font-bold ${card.color}`}>{card.value}</div>
              <div className="text-xs text-muted-foreground">{card.label}</div>
              <div className="text-xs text-muted-foreground">{card.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs + Filters */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-xl">
        <div className="border-b border-border px-6 pt-5 flex flex-col md:flex-row md:items-center gap-4">
          {/* Type tabs */}
          <div className="flex gap-1">
            {([["tumu", "Tümü"], ["alis", "Alış"], ["satis", "Satış"]] as [Tab, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === key
                    ? "bg-primary text-primary-foreground shadow"
                    : "text-muted-foreground hover:text-white hover:bg-secondary/60"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Status filter */}
          <div className="flex gap-1 flex-wrap md:ml-auto">
            {([["tumu", "Tümü"], ["taslak", "Taslak"], ["kesildi", "Kesildi"], ["odendi", "Ödendi"], ["iptal", "İptal"]] as [StatusFilter, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                  statusFilter === key
                    ? "bg-secondary border-primary/60 text-white"
                    : "border-transparent text-muted-foreground hover:text-white hover:bg-secondary/40"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 border-b border-border">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Fatura No</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Tür</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Tedarikçi / Müşteri</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Fatura Tarihi</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-muted-foreground">Vade</th>
                <th className="px-5 py-3.5 text-right text-xs font-semibold text-muted-foreground">KDV Dahil Toplam</th>
                <th className="px-5 py-3.5 text-center text-xs font-semibold text-muted-foreground">Durum</th>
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
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-muted-foreground">
                    <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>Henüz fatura bulunmuyor. Yukarıdan yeni fatura oluşturun.</p>
                  </td>
                </tr>
              ) : filtered.map((inv: any) => {
                const typeInfo = TYPE_LABELS[inv.invoiceType] || TYPE_LABELS.alis;
                const statusInfo = STATUS_CONFIG[inv.status] || STATUS_CONFIG.taslak;
                const StatusIcon = statusInfo.icon;
                const TypeIcon = typeInfo.icon;
                const counterparty = inv.invoiceType === "alis"
                  ? inv.supplierName || "—"
                  : inv.customerName || "—";

                return (
                  <tr
                    key={inv.id}
                    className="hover:bg-secondary/20 transition-colors cursor-pointer"
                    onClick={() => setSelectedId(inv.id === selectedId ? null : inv.id)}
                  >
                    <td className="px-5 py-4">
                      <span className="font-mono font-bold text-white text-sm">{inv.invoiceNo}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${typeInfo.bg} ${typeInfo.color}`}>
                        <TypeIcon className="w-3 h-3" />
                        {typeInfo.label}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        {inv.invoiceType === "alis"
                          ? <Building2 className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                          : <User className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                        <span className="text-sm text-white truncate max-w-[180px]">{counterparty}</span>
                      </div>
                      {inv.orderNo && (
                        <div className="flex items-center gap-1 mt-0.5 text-xs text-purple-300">
                          <Link2 className="w-3 h-3" />
                          {inv.orderNo}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {formatDate(inv.invoiceDate)}
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {inv.dueDate ? (
                        <span className={new Date(inv.dueDate) < new Date() && inv.status === "kesildi" ? "text-red-400 font-semibold" : ""}>
                          {formatDate(inv.dueDate)}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-5 py-4 text-right font-bold text-white">
                      {formatMoney(inv.grandTotal || 0)}
                      {inv.vatTotal > 0 && (
                        <div className="text-xs text-muted-foreground font-normal">
                          KDV: {formatMoney(inv.vatTotal)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="relative flex justify-center">
                        <button
                          onClick={(e) => { e.stopPropagation(); setStatusMenuOpen(statusMenuOpen === inv.id ? null : inv.id); }}
                          disabled={statusUpdating === inv.id || inv.status === "odendi" || inv.status === "iptal"}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border transition-colors ${statusInfo.bg} ${statusInfo.color} ${inv.status !== "odendi" && inv.status !== "iptal" ? "hover:opacity-80 cursor-pointer" : "cursor-default"}`}
                        >
                          {statusUpdating === inv.id
                            ? <Loader2 className="w-3 h-3 animate-spin" />
                            : <StatusIcon className="w-3 h-3" />}
                          {statusInfo.label}
                          {inv.status !== "odendi" && inv.status !== "iptal" && <ChevronDown className="w-3 h-3" />}
                        </button>
                        {statusMenuOpen === inv.id && (
                          <div className="absolute top-full mt-1 right-0 z-50 bg-card border border-border rounded-xl shadow-2xl overflow-hidden min-w-[140px]">
                            {Object.entries(STATUS_CONFIG).filter(([k]) => k !== inv.status).map(([key, cfg]) => {
                              const Icon = cfg.icon;
                              return (
                                <button
                                  key={key}
                                  onClick={(e) => handleStatusChange(inv.id, key, e)}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-secondary/60 transition-colors text-left"
                                >
                                  <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
                                  <span className={cfg.color}>{cfg.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        {inv.status !== "odendi" && inv.status !== "iptal" && (
                          <button
                            onClick={(e) => { e.stopPropagation(); navigate(`/faturalar/${inv.id}/edit`); }}
                            className="p-1.5 rounded-lg hover:bg-secondary/60 text-muted-foreground hover:text-white transition-colors"
                            title="Düzenle"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={(e) => handleDelete(inv.id, e)}
                          disabled={deleting === inv.id || inv.status === "odendi"}
                          className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors disabled:opacity-40"
                          title="Sil"
                        >
                          {deleting === inv.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Panel */}
      {selectedId !== null && (
        <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
          <div className="px-6 py-5 border-b border-border flex items-center justify-between bg-gradient-to-r from-indigo-500/10 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
                <FileText className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground font-semibold uppercase tracking-widest">Fatura Detayı</div>
                <div className="font-bold text-white font-mono">
                  {detailLoading ? "Yükleniyor..." : detail?.invoiceNo}
                </div>
              </div>
            </div>
            <button onClick={() => setSelectedId(null)} className="p-2 rounded-lg hover:bg-secondary/60 text-muted-foreground hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          {detailLoading ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : detail ? (
            <div className="p-6 flex flex-col gap-6">
              {/* Info Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Tür</span>
                  {(() => {
                    const ti = TYPE_LABELS[detail.invoiceType] || TYPE_LABELS.alis;
                    const TI = ti.icon;
                    return (
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border w-fit ${ti.bg} ${ti.color}`}>
                        <TI className="w-3 h-3" /> {ti.label}
                      </span>
                    );
                  })()}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Durum</span>
                  {(() => {
                    const si = STATUS_CONFIG[detail.status] || STATUS_CONFIG.taslak;
                    const SI = si.icon;
                    return (
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border w-fit ${si.bg} ${si.color}`}>
                        <SI className="w-3 h-3" /> {si.label}
                      </span>
                    );
                  })()}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Fatura Tarihi</span>
                  <span className="text-sm text-white font-medium">{formatDate(detail.invoiceDate)}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Vade Tarihi</span>
                  <span className={`text-sm font-medium ${detail.dueDate && new Date(detail.dueDate) < new Date() && detail.status === "kesildi" ? "text-red-400" : "text-white"}`}>
                    {formatDate(detail.dueDate)}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">
                    {detail.invoiceType === "alis" ? "Tedarikçi" : "Müşteri"}
                  </span>
                  <span className="text-sm text-white font-medium">
                    {detail.invoiceType === "alis" ? (detail.supplierName || "—") : (detail.customerName || "—")}
                  </span>
                </div>
                {detail.customerAddress && (
                  <div className="flex flex-col gap-1 md:col-span-2">
                    <span className="text-xs text-muted-foreground">Adres</span>
                    <span className="text-sm text-white">{detail.customerAddress}</span>
                  </div>
                )}
                {detail.orderNo && (
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Bağlı Sipariş</span>
                    <span className="text-sm text-purple-300 font-mono font-bold">{detail.orderNo}</span>
                  </div>
                )}
              </div>

              {/* Items Table */}
              {detail.items && detail.items.length > 0 && (
                <div className="rounded-xl border border-border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-secondary/60">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Ürün</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">SKU</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground w-20">Miktar</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-28">Birim Fiyat</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground w-20">KDV %</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-28">KDV Dahil</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {detail.items.map((item: any) => {
                        const sub = Number(item.quantity) * Number(item.unitPrice);
                        const vatAmt = sub * (Number(item.vatRate) / 100);
                        return (
                          <tr key={item.id} className="hover:bg-secondary/20">
                            <td className="px-4 py-3 font-medium text-white">{item.productName}</td>
                            <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{item.sku || "—"}</td>
                            <td className="px-4 py-3 text-center">{Number(item.quantity)}</td>
                            <td className="px-4 py-3 text-right text-muted-foreground">{formatMoney(Number(item.unitPrice))}</td>
                            <td className="px-4 py-3 text-center text-xs text-muted-foreground">%{Number(item.vatRate)}</td>
                            <td className="px-4 py-3 text-right font-bold text-primary">{formatMoney(sub + vatAmt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-secondary/40 border-t border-border">
                      <tr>
                        <td colSpan={5} className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Ara Toplam</td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-white">{formatMoney(detail.subtotal)}</td>
                      </tr>
                      <tr>
                        <td colSpan={5} className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">KDV Tutarı</td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-yellow-300">{formatMoney(detail.vatTotal)}</td>
                      </tr>
                      <tr>
                        <td colSpan={5} className="px-4 py-3 text-right text-sm font-bold text-white">Genel Toplam</td>
                        <td className="px-4 py-3 text-right text-lg font-extrabold text-primary">{formatMoney(detail.grandTotal)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}

              {detail.notes && (
                <div className="bg-secondary/20 border border-border rounded-xl px-4 py-3 text-sm text-muted-foreground">
                  <span className="font-semibold text-white mr-2">Notlar:</span>{detail.notes}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
