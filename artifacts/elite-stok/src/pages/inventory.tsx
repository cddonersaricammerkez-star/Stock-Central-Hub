import { useGetInventory, useGetCriticalStock } from "@workspace/api-client-react";
import { AlertOctagon, Boxes, ExternalLink, Search, X } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

export function Inventory() {
  const { data, isLoading } = useGetInventory({});
  const [search, setSearch] = useState("");

  const filtered = (data || []).filter(item => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      item.sku?.toLowerCase().includes(s) ||
      item.productName?.toLowerCase().includes(s) ||
      item.categoryName?.toLowerCase().includes(s) ||
      item.warehouseStocks?.some((w: any) => w.warehouseName?.toLowerCase().includes(s))
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">Stok Envanteri</h1>
          <p className="text-muted-foreground mt-1">Depo bazlı güncel stok miktarları ve durumları.</p>
        </div>

        {/* Search */}
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="SKU, ürün adı, kategori, depo..."
            className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-lg p-6">
        {/* Result count */}
        {!isLoading && (
          <div className="text-xs text-muted-foreground mb-3">
            {search
              ? `"${search}" için ${filtered.length} / ${data?.length ?? 0} sonuç`
              : `${filtered.length} ürün`}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/80 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Ürün Adı</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                <th className="px-4 py-3 font-medium text-right">Toplam Stok</th>
                <th className="px-4 py-3 font-medium">Depo Dağılımı</th>
                <th className="px-4 py-3 font-medium text-center">Durum</th>
                <th className="px-4 py-3 font-medium w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Yükleniyor...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground">
                    {search ? `"${search}" için sonuç bulunamadı.` : "Envanter verisi bulunamadı."}
                  </td>
                </tr>
              ) : filtered.map((item) => (
                <tr
                  key={item.productId}
                  className="hover:bg-secondary/40 transition-colors group cursor-pointer"
                >
                  <td className="px-4 py-3 font-mono text-muted-foreground">
                    <Link href={`/products/${item.productId}/edit`} className="block">{item.sku}</Link>
                  </td>
                  <td className="px-4 py-3 font-semibold text-white">
                    <Link href={`/products/${item.productId}/edit`} className="block hover:text-primary transition-colors">
                      {item.productName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <Link href={`/products/${item.productId}/edit`} className="block">{item.categoryName || '—'}</Link>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-white text-lg">
                    <Link href={`/products/${item.productId}/edit`} className="block">
                      {item.totalStock} <span className="text-xs font-normal text-muted-foreground">{item.unit}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {item.warehouseStocks.map((w: any) => (
                        <span key={w.warehouseId} className="px-2 py-0.5 bg-background border border-border rounded-md text-xs text-muted-foreground">
                          {w.warehouseName}: <strong className="text-white">{w.quantity}</strong>
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {item.stockStatus === 'critical' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-500/15 text-red-400 border border-red-500/30 text-xs font-semibold">
                        <AlertOctagon className="w-3 h-3"/> Kritik
                      </span>
                    )}
                    {item.stockStatus === 'warning' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-semibold">
                        Uyarı
                      </span>
                    )}
                    {item.stockStatus === 'normal' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
                        Normal
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/products/${item.productId}/edit`}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors inline-flex items-center justify-center opacity-0 group-hover:opacity-100"
                      title="Ürün kartına git"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function CriticalStock() {
  const { data, isLoading } = useGetCriticalStock();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <AlertOctagon className="w-8 h-8 text-destructive" />
          Kritik Stoklar
        </h1>
        <p className="text-muted-foreground mt-1">Stok seviyesi kritik sınırın altına düşmüş acil sipariş geçilmesi gereken ürünler.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {isLoading ? (
          [1,2,3,4].map(i => <div key={i} className="h-40 bg-card rounded-2xl animate-pulse" />)
        ) : data?.map(item => (
          <Link key={item.productId} href={`/products/${item.productId}/edit`}
            className="bg-card border border-destructive/30 rounded-2xl shadow-lg shadow-destructive/5 p-5 flex flex-col relative overflow-hidden group cursor-pointer hover:border-destructive/60 hover:-translate-y-1 hover:shadow-xl hover:shadow-destructive/10 transition-all duration-200">
            <div className="absolute top-0 left-0 w-1 h-full bg-destructive" />
            <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
              <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-xs font-mono text-muted-foreground">{item.sku}</span>
                <h3 className="font-bold text-lg text-white leading-tight mt-1">{item.productName}</h3>
              </div>
              <div className="w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
                <AlertOctagon className="w-4 h-4" />
              </div>
            </div>

            <div className="mt-auto grid grid-cols-2 gap-4 bg-background/50 rounded-xl p-3 border border-border">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Mevcut Stok</p>
                <p className="font-bold text-destructive text-xl">{item.currentStock} <span className="text-sm font-normal">{item.unit}</span></p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Sınır</p>
                <p className="font-bold text-white text-xl">{item.criticalStockLevel}</p>
              </div>
            </div>
            <div className="mt-3 text-xs text-muted-foreground">
              Açık (Eksik): <strong className="text-red-400">{item.shortage} {item.unit}</strong>
            </div>
          </Link>
        ))}
        {!isLoading && data?.length === 0 && (
          <div className="col-span-full p-12 bg-card rounded-2xl border border-border flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mb-4">
              <Boxes className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Harika! Kritik stok yok.</h3>
            <p className="text-muted-foreground">Tüm ürünlerinizin stok seviyesi güvende.</p>
          </div>
        )}
      </div>
    </div>
  );
}
