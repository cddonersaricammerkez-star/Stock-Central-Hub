import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Plus, Warehouse, CheckCircle2, Clock, XCircle, Trash2, ChevronRight, Loader2 } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  taslak:      { label: "Taslak",     cls: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30" },
  devam:       { label: "Devam Ediyor", cls: "bg-blue-500/15 text-blue-300 border-blue-500/30" },
  tamamlandı:  { label: "Tamamlandı", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  iptal:       { label: "İptal",      cls: "bg-red-500/15 text-red-400 border-red-500/30" },
};

function NewCountModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: number) => void }) {
  const [warehouseId, setWarehouseId] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { data: warehouses } = useQuery({
    queryKey: ["/api/warehouses"],
    queryFn: () => fetch(`${BASE}/api/warehouses`).then(r => r.json()),
  });

  const handleCreate = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${BASE}/api/stock-counts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ warehouseId: warehouseId ? Number(warehouseId) : null, notes: notes || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Oluşturulamadı");
      onCreated(data.id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold">Yeni Stok Sayımı</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-white">✕</button>
        </div>
        <div className="p-6 flex flex-col gap-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">Depo</label>
            <select
              value={warehouseId}
              onChange={e => setWarehouseId(e.target.value)}
              className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50"
            >
              <option value="">Tüm Depolar</option>
              {(warehouses || []).map((w: any) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">Notlar</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              placeholder="Sayım açıklaması..."
              className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50 resize-none"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <div className="flex justify-end gap-3 px-6 py-4 border-t border-border">
          <button onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground hover:text-white transition-colors">İptal</button>
          <button
            onClick={handleCreate}
            disabled={loading}
            className="px-5 py-2 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition-colors flex items-center gap-2"
          >
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Oluşturuluyor...</> : <><Plus className="w-4 h-4" /> Sayım Başlat</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StockCount() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [showNew, setShowNew] = useState(false);

  const { data: counts, isLoading } = useQuery({
    queryKey: ["/api/stock-counts"],
    queryFn: () => fetch(`${BASE}/api/stock-counts`).then(r => r.json()),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => fetch(`${BASE}/api/stock-counts/${id}`, { method: "DELETE" }).then(r => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/stock-counts"] }),
  });

  const handleDelete = (id: number, countNo: string) => {
    if (confirm(`"${countNo}" sayımı silinecektir. Emin misiniz?`)) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {showNew && (
        <NewCountModal
          onClose={() => setShowNew(false)}
          onCreated={(id) => { setShowNew(false); navigate(`/stock-count/${id}`); }}
        />
      )}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Stok Sayımı</h1>
          <p className="text-muted-foreground mt-1">Fiziksel stok sayımı yapın ve farklılıkları düzeltin.</p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Yeni Sayım
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-lg">
        {isLoading ? (
          <div className="p-10 text-center text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 opacity-40" />
            <p>Yükleniyor...</p>
          </div>
        ) : !counts || counts.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
            <p className="text-muted-foreground">Henüz sayım oluşturulmadı.</p>
            <button
              onClick={() => setShowNew(true)}
              className="mt-4 px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              İlk sayımı başlat
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-secondary/80 text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Sayım No</th>
                  <th className="px-5 py-3 font-medium">Depo</th>
                  <th className="px-5 py-3 font-medium">Durum</th>
                  <th className="px-5 py-3 font-medium text-right">İlerleme</th>
                  <th className="px-5 py-3 font-medium text-right">Tarih</th>
                  <th className="px-5 py-3 font-medium text-center">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {counts.map((c: any) => {
                  const st = STATUS_MAP[c.status] || STATUS_MAP.taslak;
                  const pct = c.totalItems > 0 ? Math.round((c.countedItems / c.totalItems) * 100) : 0;
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-secondary/30 transition-colors cursor-pointer"
                      onClick={() => navigate(`/stock-count/${c.id}`)}
                    >
                      <td className="px-5 py-3">
                        <div className="font-mono text-sm font-medium text-white">{c.countNo}</div>
                        {c.notes && <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-[180px]">{c.notes}</div>}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <Warehouse className="w-3.5 h-3.5 shrink-0" />
                          {c.warehouseName || "Tüm Depolar"}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="text-xs text-muted-foreground mb-1">{c.countedItems}/{c.totalItems} ürün</div>
                        <div className="w-24 h-1.5 bg-secondary rounded-full ml-auto overflow-hidden">
                          <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right text-muted-foreground text-xs">
                        {c.completedAt
                          ? new Date(c.completedAt).toLocaleDateString("tr-TR")
                          : new Date(c.createdAt).toLocaleDateString("tr-TR")}
                      </td>
                      <td className="px-5 py-3 text-center" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => navigate(`/stock-count/${c.id}`)}
                            className="p-1.5 text-muted-foreground hover:text-white hover:bg-secondary rounded-lg transition-colors"
                            title="Aç"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          {c.status !== "tamamlandı" && (
                            <button
                              onClick={() => handleDelete(c.id, c.countNo)}
                              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                              title="Sil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
