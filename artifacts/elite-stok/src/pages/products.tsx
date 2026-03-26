import { useState } from "react";
import { useLocation } from "wouter";
import { useListProducts, useDeleteProduct } from "@workspace/api-client-react";
import { Search, Plus, Edit2, Trash2, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle, XCircle, LayoutGrid } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

type FilterType = "all" | "active" | "passive" | "critical";

const FILTERS: { id: FilterType; label: string; colorCls: string; activeCls: string }[] = [
  { id: "all",      label: "Tümü",        colorCls: "border-orange-500/40 text-orange-400 hover:bg-orange-500/10",    activeCls: "bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-500/25" },
  { id: "active",   label: "Aktif",       colorCls: "border-blue-500/40 text-blue-400 hover:bg-blue-500/10",          activeCls: "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-500/25" },
  { id: "passive",  label: "Pasif",       colorCls: "border-zinc-500/40 text-zinc-400 hover:bg-zinc-500/10",          activeCls: "bg-zinc-600 text-white border-zinc-600 shadow-lg shadow-zinc-500/25" },
  { id: "critical", label: "Kritik Stok", colorCls: "border-red-500/40 text-red-400 hover:bg-red-500/10",             activeCls: "bg-red-600 text-white border-red-600 shadow-lg shadow-red-500/25" },
];

const ICONS: Record<FilterType, React.ReactNode> = {
  all:      <LayoutGrid className="w-3.5 h-3.5" />,
  active:   <CheckCircle className="w-3.5 h-3.5" />,
  passive:  <XCircle className="w-3.5 h-3.5" />,
  critical: <AlertTriangle className="w-3.5 h-3.5" />,
};

export default function Products() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [page, setPage] = useState(1);

  const queryParams: any = { page, limit: 15 };
  if (search) queryParams.search = search;
  if (filter === "active") queryParams.isActive = "true";
  if (filter === "passive") queryParams.isActive = "false";
  if (filter === "critical") queryParams.criticalOnly = "true";

  const { data, isLoading } = useListProducts(queryParams);

  const deleteMutation = useDeleteProduct();

  const handleDelete = async (id: number, name: string) => {
    if (confirm(`"${name}" ürünü silinecektir. Emin misiniz?`)) {
      await deleteMutation.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
    }
  };

  const handleFilterChange = (f: FilterType) => {
    setFilter(f);
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Stok Kartları</h1>
          <p className="text-muted-foreground mt-1">Ürünlerinizi ve stok tanımlarınızı yönetin.</p>
        </div>
        <button
          onClick={() => navigate("/products/new")}
          className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Yeni Ürün Ekle
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-lg p-6 flex flex-col gap-4">
        {/* Filter buttons + search */}
        <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
          {/* Filter buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {FILTERS.map(f => (
              <button
                key={f.id}
                onClick={() => handleFilterChange(f.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                  filter === f.id ? f.activeCls : f.colorCls
                }`}
              >
                {ICONS[f.id]}
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex-1 flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-2.5 focus-within:ring-2 ring-primary/50 transition-all md:max-w-xs ml-auto">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              type="text"
              placeholder="Barkod, SKU veya ürün adı..."
              className="bg-transparent border-none outline-none w-full text-white placeholder:text-muted-foreground text-sm"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/80 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Barkod / SKU</th>
                <th className="px-4 py-3 font-medium">Ürün Adı</th>
                <th className="px-4 py-3 font-medium">Marka / Model</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                <th className="px-4 py-3 font-medium text-right">Satış Fiyatı</th>
                <th className="px-4 py-3 font-medium text-right">Stok</th>
                <th className="px-4 py-3 font-medium text-center">Durum</th>
                <th className="px-4 py-3 font-medium text-center">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Yükleniyor...</td></tr>
              ) : data?.data?.map((product: any) => (
                <tr key={product.id} className="hover:bg-secondary/30 transition-colors cursor-pointer" onClick={() => navigate(`/products/${product.id}/edit`)}>
                  <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                    <div className="font-mono text-xs text-muted-foreground">{product.sku}</div>
                    {product.barcode && <div className="font-mono text-xs text-primary/70 mt-0.5">{product.barcode}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{product.name}</div>
                    {product.color && <div className="text-xs text-muted-foreground mt-0.5">Renk: {product.color}</div>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {product.brand && <div className="font-medium text-white/80">{product.brand}</div>}
                    {product.model && <div>{product.model}</div>}
                    {!product.brand && !product.model && '-'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{product.categoryName || '-'}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {product.salePrice ? `₺${Number(product.salePrice).toFixed(2)}` : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className={`font-bold ${product.currentStock <= product.criticalStockLevel ? 'text-destructive' : 'text-emerald-400'}`}>
                      {product.currentStock} {product.unit}
                    </span>
                    {product.currentStock <= product.criticalStockLevel && (
                      <div className="text-xs text-destructive/70 mt-0.5">⚠ Kritik</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                    <span className={`px-2 py-1 rounded-md text-xs font-semibold ${product.isActive ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-500/15 text-zinc-400 border border-zinc-500/30'}`}>
                      {product.isActive ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => navigate(`/products/${product.id}/edit`)}
                        className="p-1.5 text-muted-foreground hover:text-white hover:bg-secondary rounded-lg transition-colors"
                        title="Düzenle"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(product.id, product.name)}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                        title="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && (!data?.data || data.data.length === 0) && (
                <tr>
                  <td colSpan={8} className="p-10 text-center">
                    <div className="text-muted-foreground">
                      <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
                      <p>Bu kritere uygun ürün bulunamadı.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex justify-between items-center mt-1 text-sm text-muted-foreground">
            <span>Toplam <span className="text-white font-medium">{data.total}</span> kayıt</span>
            <div className="flex items-center gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="p-1.5 bg-secondary rounded-lg hover:bg-secondary/80 disabled:opacity-40 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3">{page} / {data.totalPages}</span>
              <button disabled={page === data.totalPages} onClick={() => setPage(p => p + 1)} className="p-1.5 bg-secondary rounded-lg hover:bg-secondary/80 disabled:opacity-40 transition-colors">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
