import { useState, useEffect } from "react";
import { Link } from "wouter";
import {
  Plus, Search, Eye, Pencil, Trash2, CheckCircle2, XCircle,
  ClipboardList, PackagePlus, PackageMinus, Filter
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  draft:     { label: "Taslak",     cls: "bg-blue-500/15 text-blue-400 border border-blue-500/30" },
  confirmed: { label: "Onaylandı", cls: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" },
  cancelled: { label: "İptal",     cls: "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30" },
};

const ENTRY_TYPE_LABELS: Record<string, string> = {
  purchase: "Alım",
  return:   "İade",
  count:    "Sayım",
  transfer: "Transfer",
  other:    "Diğer",
  sale:     "Satış",
};

interface Props { receiptType: "in" | "out" }

export default function WarehouseReceiptsList({ receiptType }: Props) {
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);

  const isIn = receiptType === "in";
  const title = isIn ? "Depo Girişleri" : "Depo Çıkışları";
  const newPath = isIn ? "/warehouse-receipts/in/new" : "/warehouse-receipts/out/new";
  const Icon = isIn ? PackagePlus : PackageMinus;
  const accentColor = isIn ? "text-emerald-400" : "text-orange-400";

  const load = () => {
    setLoading(true);
    fetch(`${BASE}/api/warehouse-receipts?type=${receiptType}`)
      .then(r => r.json())
      .then(d => { setReceipts(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, [receiptType]);

  const handleDelete = async (id: number, status: string) => {
    const msg = status === "confirmed"
      ? "Bu onaylanmış fişi silmek istediğinizden emin misiniz?\n\nSTOK HAREKETLERİ OTOMATIK GERİ ALINACAK."
      : "Bu fişi silmek istediğinizden emin misiniz?";
    if (!confirm(msg)) return;
    setDeleting(id);
    await fetch(`${BASE}/api/warehouse-receipts/${id}`, { method: "DELETE" });
    setDeleting(null);
    load();
  };

  const handleConfirm = async (id: number) => {
    setConfirming(id);
    await fetch(`${BASE}/api/warehouse-receipts/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "confirmed" }),
    });
    setConfirming(null);
    load();
  };

  const filtered = receipts.filter(r => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (search) {
      const s = search.toLowerCase();
      return (
        r.receiptNo?.toLowerCase().includes(s) ||
        r.warehouseName?.toLowerCase().includes(s) ||
        r.supplierName?.toLowerCase().includes(s) ||
        r.targetWarehouseName?.toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl bg-secondary flex items-center justify-center`}>
            <Icon className={`w-5 h-5 ${accentColor}`} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{title}</h1>
            <p className="text-sm text-muted-foreground">{filtered.length} fiş</p>
          </div>
        </div>
        <Link href={newPath}>
          <button className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/25">
            <Plus className="w-4 h-4" />
            Yeni {isIn ? "Giriş" : "Çıkış"} Fişi
          </button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Status filter tabs */}
        <div className="flex items-center gap-1 bg-secondary/40 rounded-xl p-1 border border-border">
          {[
            { value: "all",       label: "Tümü",       activeCls: "bg-orange-500 text-white shadow" },
            { value: "draft",     label: "Taslak",     activeCls: "bg-blue-600 text-white shadow" },
            { value: "confirmed", label: "Onaylandı",  activeCls: "bg-emerald-600 text-white shadow" },
            { value: "cancelled", label: "İptal",      activeCls: "bg-zinc-600 text-white shadow" },
          ].map(f => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                statusFilter === f.value
                  ? f.activeCls
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              {f.label}
              {f.value !== "all" && (
                <span className="ml-1.5 opacity-70">
                  ({receipts.filter(r => r.status === f.value).length})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-48 max-w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Fiş no, depo, tedarikçi..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-border bg-secondary/40 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border overflow-hidden bg-card">
        {loading ? (
          <div className="p-12 text-center text-muted-foreground text-sm animate-pulse">Yükleniyor...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">
              {search || statusFilter !== "all" ? "Filtreye uyan fiş bulunamadı." : `Henüz ${isIn ? "giriş" : "çıkış"} fişi oluşturulmamış.`}
            </p>
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/60 text-muted-foreground border-b border-border">
              <tr>
                <th className="px-4 py-3 font-semibold">Fiş No</th>
                <th className="px-4 py-3 font-semibold">Tarih</th>
                <th className="px-4 py-3 font-semibold">Depo</th>
                <th className="px-4 py-3 font-semibold">{isIn ? "Giriş Türü" : "Çıkış Türü"}</th>
                <th className="px-4 py-3 font-semibold">{isIn ? "Tedarikçi / Depo" : "Hedef Depo"}</th>
                <th className="px-4 py-3 font-semibold text-center">Ürün Sayısı</th>
                <th className="px-4 py-3 font-semibold text-right">Toplam Adet</th>
                <th className="px-4 py-3 font-semibold text-center">Durum</th>
                <th className="px-4 py-3 font-semibold text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(r => (
                <tr key={r.id} className="hover:bg-secondary/20 transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs font-semibold text-primary">{r.receiptNo}</span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {r.receiptDate ? new Date(r.receiptDate).toLocaleDateString("tr-TR") : "-"}
                  </td>
                  <td className="px-4 py-3 font-medium text-white">{r.warehouseName || "-"}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-md bg-secondary/60 text-xs font-medium text-muted-foreground">
                      {ENTRY_TYPE_LABELS[r.entryType] || r.entryType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.entryType === "transfer"
                      ? (r.targetWarehouseName
                          ? <span className="flex items-center gap-1 text-blue-400"><span className="font-mono text-xs bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.5 rounded">TRF</span>{r.targetWarehouseName}</span>
                          : "—")
                      : (r.supplierName || "—")}
                  </td>
                  <td className="px-4 py-3 text-center font-semibold">{r.productCount}</td>
                  <td className="px-4 py-3 text-right font-bold text-white">{r.totalQty.toLocaleString("tr-TR")}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${STATUS_LABELS[r.status]?.cls}`}>
                      {STATUS_LABELS[r.status]?.label || r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {r.status === "draft" && (
                        <button
                          onClick={() => handleConfirm(r.id)}
                          disabled={confirming === r.id}
                          title="Onayla"
                          className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      <Link href={`/warehouse-receipts/${receiptType}/${r.id}/edit`}>
                        <button title="Düzenle" className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-secondary/60 transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                      </Link>
                      <button
                        onClick={() => handleDelete(r.id, r.status)}
                        disabled={deleting === r.id}
                        title={r.status === "confirmed" ? "Sil (stok otomatik geri alınır)" : "Sil"}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
