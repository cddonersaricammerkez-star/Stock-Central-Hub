import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Warehouse, CheckCircle2, Save, AlertTriangle, ChevronDown, Search, Loader2, Play, Check } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  taslak:      { label: "Taslak",       cls: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30" },
  devam:       { label: "Devam Ediyor", cls: "bg-blue-500/15 text-blue-300 border-blue-500/30" },
  tamamlandı:  { label: "Tamamlandı",   cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  iptal:       { label: "İptal",        cls: "bg-red-500/15 text-red-400 border-red-500/30" },
};

function DiffBadge({ expected, counted }: { expected: number; counted: number | null }) {
  if (counted === null) return <span className="text-muted-foreground text-xs">—</span>;
  const diff = counted - expected;
  if (diff === 0) return <span className="text-emerald-400 text-xs font-medium">= Eşit</span>;
  return (
    <span className={`text-xs font-semibold ${diff > 0 ? "text-blue-400" : "text-red-400"}`}>
      {diff > 0 ? "+" : ""}{diff.toFixed(0)}
    </span>
  );
}

export default function StockCountDetail({ countId }: { countId: number }) {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "counted" | "uncounted" | "diff">("all");
  const [savingId, setSavingId] = useState<number | null>(null);
  const [localValues, setLocalValues] = useState<Record<number, string>>({});
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<{ applied: number; message: string } | null>(null);

  const { data: count, isLoading } = useQuery({
    queryKey: ["/api/stock-counts", countId],
    queryFn: () => fetch(`${BASE}/api/stock-counts/${countId}`).then(r => r.json()),
  });

  const updateItem = useCallback(async (itemId: number, countedQty: string) => {
    setSavingId(itemId);
    try {
      await fetch(`${BASE}/api/stock-counts/${countId}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countedQty: countedQty !== "" ? Number(countedQty) : null }),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/stock-counts", countId] });
    } finally {
      setSavingId(null);
    }
  }, [countId, queryClient]);

  const updateStatus = useMutation({
    mutationFn: (status: string) => fetch(`${BASE}/api/stock-counts/${countId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then(r => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/stock-counts", countId] }),
  });

  const handleApply = async () => {
    if (!confirm("Sayım tamamlanacak ve stok miktarları güncelleneceketir. Emin misiniz?")) return;
    setApplying(true);
    try {
      const res = await fetch(`${BASE}/api/stock-counts/${countId}/apply`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setApplyResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/stock-counts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stock-counts", countId] });
    } catch (err: any) {
      alert(err.message);
    } finally {
      setApplying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!count || count.error) {
    return <div className="text-destructive p-8">Sayım bulunamadı.</div>;
  }

  const st = STATUS_MAP[count.status] || STATUS_MAP.taslak;
  const isDone = count.status === "tamamlandı";
  const items: any[] = count.items || [];

  const filtered = items.filter(item => {
    if (search) {
      const q = search.toLowerCase();
      if (!item.productName?.toLowerCase().includes(q) && !item.productSku?.toLowerCase().includes(q)) return false;
    }
    const counted = localValues[item.id] !== undefined
      ? (localValues[item.id] !== "" ? Number(localValues[item.id]) : null)
      : (item.countedQty !== null ? Number(item.countedQty) : null);

    if (filter === "counted") return counted !== null;
    if (filter === "uncounted") return counted === null;
    if (filter === "diff") return counted !== null && counted !== Number(item.expectedQty);
    return true;
  });

  const totalCounted = items.filter(i => i.countedQty !== null).length;
  const diffCount = items.filter(i => i.countedQty !== null && Number(i.countedQty) !== Number(i.expectedQty)).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <button onClick={() => navigate("/stock-count")} className="flex items-center gap-2 text-muted-foreground hover:text-white text-sm transition-colors w-fit">
          <ArrowLeft className="w-4 h-4" />
          Sayım Listesi
        </button>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold font-mono">{count.countNo}</h1>
              <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${st.cls}`}>{st.label}</span>
            </div>
            <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Warehouse className="w-3.5 h-3.5" />
                {count.warehouseName || "Tüm Depolar"}
              </span>
              <span>{new Date(count.createdAt).toLocaleDateString("tr-TR")}</span>
            </div>
          </div>

          {!isDone && (
            <div className="flex items-center gap-2">
              {count.status === "taslak" && (
                <button
                  onClick={() => updateStatus.mutate("devam")}
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Sayıma Başla
                </button>
              )}
              <button
                onClick={handleApply}
                disabled={applying || totalCounted === 0}
                className="px-5 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Sayımı Tamamla & Uygula
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Apply result banner */}
      {applyResult && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex items-center gap-3">
          <Check className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-emerald-400 text-sm">{applyResult.message}. Stok kayıtları güncellendi.</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-white">{items.length}</div>
          <div className="text-xs text-muted-foreground mt-1">Toplam Ürün</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-blue-400">{totalCounted}</div>
          <div className="text-xs text-muted-foreground mt-1">Sayılan</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-zinc-400">{items.length - totalCounted}</div>
          <div className="text-xs text-muted-foreground mt-1">Sayılmayan</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4 text-center">
          <div className={`text-2xl font-bold ${diffCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>{diffCount}</div>
          <div className="text-xs text-muted-foreground mt-1">Farklılık</div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-2xl shadow-lg p-4 flex flex-col gap-3">
        {/* Filters */}
        <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
          <div className="flex gap-2 flex-wrap">
            {[["all", "Tümü"], ["uncounted", "Sayılmayan"], ["counted", "Sayılan"], ["diff", "Farklı"]] .map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  filter === id
                    ? "bg-primary text-white border-primary"
                    : "border-border text-muted-foreground hover:border-primary/40 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 bg-background border border-border rounded-xl px-3 py-2 focus-within:ring-2 ring-primary/50 md:max-w-64 ml-auto w-full md:w-auto">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              type="text"
              placeholder="SKU veya ürün adı..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="bg-transparent border-none outline-none text-sm text-white placeholder:text-muted-foreground w-full"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/80 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Ürün Adı</th>
                <th className="px-4 py-3 font-medium text-right">Sistem Stok</th>
                <th className="px-4 py-3 font-medium text-right">Sayılan Miktar</th>
                <th className="px-4 py-3 font-medium text-right">Fark</th>
                <th className="px-4 py-3 font-medium text-center w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">Bu filtreye uygun ürün yok.</td>
                </tr>
              )}
              {filtered.map((item: any) => {
                const expected = Number(item.expectedQty);
                const savedCounted = item.countedQty !== null ? Number(item.countedQty) : null;
                const localVal = localValues[item.id];
                const displayVal = localVal !== undefined ? localVal : (item.countedQty !== null ? String(Number(item.countedQty)) : "");
                const effectiveCounted = localVal !== undefined
                  ? (localVal !== "" ? Number(localVal) : null)
                  : savedCounted;
                const isDiff = effectiveCounted !== null && effectiveCounted !== expected;

                return (
                  <tr key={item.id} className={`hover:bg-secondary/20 transition-colors ${isDiff ? "bg-amber-500/5" : ""}`}>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{item.productSku}</td>
                    <td className="px-4 py-3 text-white">{item.productName}</td>
                    <td className="px-4 py-3 text-right font-medium text-white">
                      {expected} <span className="text-muted-foreground text-xs">{item.productUnit || "adet"}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isDone ? (
                        <span className="text-white">{item.countedQty !== null ? Number(item.countedQty) : "—"}</span>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={displayVal}
                          onChange={e => setLocalValues(prev => ({ ...prev, [item.id]: e.target.value }))}
                          onBlur={e => {
                            const val = e.target.value;
                            if (val !== (item.countedQty !== null ? String(Number(item.countedQty)) : "")) {
                              updateItem(item.id, val);
                            }
                          }}
                          onKeyDown={e => {
                            if (e.key === "Enter") {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          placeholder="0"
                          className="w-28 bg-background border border-border rounded-lg px-3 py-1.5 text-sm text-white text-right focus:outline-none focus:ring-2 ring-primary/50 placeholder:text-muted-foreground"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DiffBadge expected={expected} counted={effectiveCounted} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      {savingId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground mx-auto" />
                      ) : effectiveCounted !== null ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mx-auto" />
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {items.length > 0 && (
          <p className="text-xs text-muted-foreground text-center">
            {filtered.length} / {items.length} ürün gösteriliyor · Miktarı girin ve Enter veya dışına tıklayın
          </p>
        )}
      </div>
    </div>
  );
}
