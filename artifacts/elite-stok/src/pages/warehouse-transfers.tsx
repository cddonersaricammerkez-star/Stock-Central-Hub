import { useState, useEffect } from "react";
import { ArrowRightLeft, PackagePlus, PackageMinus, RefreshCw } from "lucide-react";
import { Link } from "wouter";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  draft:     { label: "Taslak",    cls: "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30" },
  confirmed: { label: "Onaylandı", cls: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" },
  cancelled: { label: "İptal",     cls: "bg-red-500/15 text-red-400 border border-red-500/30" },
};

export default function WarehouseTransfers() {
  const [receiptsIn, setReceiptsIn]   = useState<any[]>([]);
  const [receiptsOut, setReceiptsOut] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.all([
      fetch(`${BASE}/api/warehouse-receipts?type=in`).then(r => r.json()),
      fetch(`${BASE}/api/warehouse-receipts?type=out`).then(r => r.json()),
    ]).then(([inList, outList]) => {
      setReceiptsIn(Array.isArray(inList) ? inList.filter((r: any) => r.entryType === "transfer") : []);
      setReceiptsOut(Array.isArray(outList) ? outList.filter((r: any) => r.entryType === "transfer") : []);
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const allTransfers = [
    ...receiptsIn.map(r => ({ ...r, dir: "in" })),
    ...receiptsOut.map(r => ({ ...r, dir: "out" })),
  ].sort((a, b) => new Date(b.receiptDate).getTime() - new Date(a.receiptDate).getTime());

  const totalIn  = receiptsIn.reduce((s, r) => s + r.totalQty, 0);
  const totalOut = receiptsOut.reduce((s, r) => s + r.totalQty, 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
            <ArrowRightLeft className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Depolar Arası Transfer Raporu</h1>
            <p className="text-sm text-muted-foreground">Giriş/çıkış fişlerinden transfer tipinde olanlar</p>
          </div>
        </div>
        <button onClick={load} className="p-2 rounded-xl border border-border hover:bg-secondary/60 text-muted-foreground hover:text-white transition-colors">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <PackagePlus className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Transfer Girişleri</div>
            <div className="text-2xl font-bold text-white">{receiptsIn.length}</div>
            <div className="text-xs text-muted-foreground">{totalIn.toLocaleString("tr-TR")} adet</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-500/10 flex items-center justify-center">
            <PackageMinus className="w-6 h-6 text-orange-400" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Transfer Çıkışları</div>
            <div className="text-2xl font-bold text-white">{receiptsOut.length}</div>
            <div className="text-xs text-muted-foreground">{totalOut.toLocaleString("tr-TR")} adet</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <ArrowRightLeft className="w-6 h-6 text-primary" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Toplam Transfer Fişi</div>
            <div className="text-2xl font-bold text-white">{allTransfers.length}</div>
          </div>
        </div>
      </div>

      {/* Transfer list */}
      <div className="rounded-2xl border border-border overflow-hidden bg-card">
        {loading ? (
          <div className="p-12 text-center text-muted-foreground text-sm animate-pulse">Yükleniyor...</div>
        ) : allTransfers.length === 0 ? (
          <div className="p-12 text-center">
            <ArrowRightLeft className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">Henüz transfer fişi bulunmuyor.</p>
            <p className="text-xs text-muted-foreground mt-1">
              <Link href="/warehouse-receipts/in/new" className="text-primary hover:underline">Giriş Fişi</Link> veya{" "}
              <Link href="/warehouse-receipts/out/new" className="text-primary hover:underline">Çıkış Fişi</Link> oluşturup Tür olarak "Transfer" seçebilirsiniz.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/60 text-muted-foreground border-b border-border">
              <tr>
                <th className="px-4 py-3 font-semibold">Fiş No</th>
                <th className="px-4 py-3 font-semibold">Tarih</th>
                <th className="px-4 py-3 font-semibold">Yön</th>
                <th className="px-4 py-3 font-semibold">Depo</th>
                <th className="px-4 py-3 font-semibold text-center">Ürün</th>
                <th className="px-4 py-3 font-semibold text-right">Toplam Adet</th>
                <th className="px-4 py-3 font-semibold text-center">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {allTransfers.map(r => (
                <tr key={`${r.dir}-${r.id}`} className="hover:bg-secondary/20 transition-colors">
                  <td className="px-4 py-3">
                    <Link href={`/warehouse-receipts/${r.dir}/${r.id}/edit`}>
                      <span className="font-mono text-xs font-semibold text-primary hover:underline cursor-pointer">{r.receiptNo}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {r.receiptDate ? new Date(r.receiptDate).toLocaleDateString("tr-TR") : "-"}
                  </td>
                  <td className="px-4 py-3">
                    {r.dir === "in"
                      ? <span className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold"><PackagePlus className="w-3.5 h-3.5" />Giriş</span>
                      : <span className="flex items-center gap-1.5 text-orange-400 text-xs font-semibold"><PackageMinus className="w-3.5 h-3.5" />Çıkış</span>
                    }
                  </td>
                  <td className="px-4 py-3 font-medium text-white">{r.warehouseName || "-"}</td>
                  <td className="px-4 py-3 text-center font-semibold">{r.productCount}</td>
                  <td className="px-4 py-3 text-right font-bold text-white">{Number(r.totalQty).toLocaleString("tr-TR")}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${STATUS_LABELS[r.status]?.cls}`}>
                      {STATUS_LABELS[r.status]?.label || r.status}
                    </span>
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
