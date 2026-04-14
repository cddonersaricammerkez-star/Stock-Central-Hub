import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Tag, Search, CheckSquare, Square, ChevronLeft, ChevronRight, Loader2, CheckCircle2, TrendingUp, TrendingDown, DollarSign, AlertTriangle } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type UpdateField = "salePrice" | "purchasePrice" | "both";
type UpdateType = "fixed" | "percent_increase" | "percent_decrease";

const FIELD_OPTIONS: { value: UpdateField; label: string }[] = [
  { value: "salePrice",     label: "Satış Fiyatı" },
  { value: "purchasePrice", label: "Alış Fiyatı" },
  { value: "both",          label: "Her İkisi" },
];

const TYPE_OPTIONS: { value: UpdateType; label: string; icon: any; color: string }[] = [
  { value: "fixed",            label: "Sabit Fiyat Belirle",  icon: DollarSign,   color: "text-blue-400" },
  { value: "percent_increase", label: "Yüzde Artır (%)",     icon: TrendingUp,    color: "text-emerald-400" },
  { value: "percent_decrease", label: "Yüzde Düşür (%)",     icon: TrendingDown,  color: "text-red-400" },
];

function previewPrice(current: number, type: UpdateType, value: number): number {
  if (type === "fixed") return value;
  if (type === "percent_increase") return Math.round(current * (1 + value / 100) * 100) / 100;
  if (type === "percent_decrease") return Math.round(current * (1 - value / 100) * 100) / 100;
  return current;
}

export default function BulkPrice() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [field, setField] = useState<UpdateField>("salePrice");
  const [type, setType] = useState<UpdateType>("percent_increase");
  const [value, setValue] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ updated: number } | null>(null);
  const [error, setError] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/products", { search, page, limit: 20 }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) params.set("search", search);
      return fetch(`${BASE}/api/products?${params}`).then(r => r.json());
    },
  });

  const products: any[] = data?.data || [];

  const toggleAll = () => {
    if (products.every(p => selectedIds.has(p.id))) {
      setSelectedIds(prev => { const n = new Set(prev); products.forEach(p => n.delete(p.id)); return n; });
    } else {
      setSelectedIds(prev => { const n = new Set(prev); products.forEach(p => n.add(p.id)); return n; });
    }
  };

  const toggle = (id: number) => {
    setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  const handleUpdate = async () => {
    if (selectedIds.size === 0) { setError("En az bir ürün seçin"); return; }
    const numVal = parseFloat(value);
    if (isNaN(numVal) || numVal < 0) { setError("Geçerli bir değer girin"); return; }

    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch(`${BASE}/api/products/bulk-price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds), field, type, value: numVal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Güncelleme başarısız");
      setResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      setSelectedIds(new Set());
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const numVal = parseFloat(value);
  const isValid = !isNaN(numVal) && numVal >= 0;
  const allOnPage = products.length > 0 && products.every(p => selectedIds.has(p.id));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold">Toplu Fiyat Güncelleme</h1>
        <p className="text-muted-foreground mt-1">Birden fazla ürünün fiyatını aynı anda güncelleyin.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product List */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl shadow-lg p-4 flex flex-col gap-3">
          {/* Search */}
          <div className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-2.5 focus-within:ring-2 ring-primary/50 transition-all">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              type="text"
              placeholder="Ürün adı, SKU veya barkod..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); setSelectedIds(new Set()); }}
              className="bg-transparent border-none outline-none w-full text-white placeholder:text-muted-foreground text-sm"
            />
          </div>

          {/* Selection info */}
          {selectedIds.size > 0 && (
            <div className="flex items-center justify-between bg-primary/10 border border-primary/30 rounded-xl px-4 py-2">
              <span className="text-sm text-primary font-medium">
                <CheckSquare className="w-4 h-4 inline mr-1.5" />
                {selectedIds.size} ürün seçildi
              </span>
              <button onClick={() => setSelectedIds(new Set())} className="text-xs text-muted-foreground hover:text-white transition-colors">
                Seçimi Temizle
              </button>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm text-left">
              <thead className="bg-secondary/80 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <button onClick={toggleAll} className="flex items-center">
                      {allOnPage
                        ? <CheckSquare className="w-4 h-4 text-primary" />
                        : <Square className="w-4 h-4" />
                      }
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Ürün Adı</th>
                  <th className="px-4 py-3 font-medium text-right">Alış</th>
                  <th className="px-4 py-3 font-medium text-right">Satış</th>
                  {isValid && value && (
                    <th className="px-4 py-3 font-medium text-right text-primary">Yeni Fiyat</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 opacity-40" />Yükleniyor...
                  </td></tr>
                ) : products.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Ürün bulunamadı.</td></tr>
                ) : products.map((p: any) => {
                  const selected = selectedIds.has(p.id);
                  const curSale = Number(p.salePrice ?? 0);
                  const curPurchase = Number(p.purchasePrice ?? 0);
                  const newSale = isValid && value ? previewPrice(curSale, type, numVal) : null;
                  const newPurchase = isValid && value ? previewPrice(curPurchase, type, numVal) : null;

                  return (
                    <tr
                      key={p.id}
                      onClick={() => toggle(p.id)}
                      className={`cursor-pointer transition-colors ${selected ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-secondary/30"}`}
                    >
                      <td className="px-4 py-3">
                        {selected
                          ? <CheckSquare className="w-4 h-4 text-primary" />
                          : <Square className="w-4 h-4 text-muted-foreground" />
                        }
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{p.sku}</td>
                      <td className="px-4 py-3 text-white text-sm">{p.name}</td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                        {p.purchasePrice ? `₺${Number(p.purchasePrice).toFixed(2)}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-medium">
                        {p.salePrice ? `₺${Number(p.salePrice).toFixed(2)}` : "—"}
                      </td>
                      {isValid && value && (
                        <td className="px-4 py-3 text-right text-sm font-semibold text-primary">
                          {field !== "purchasePrice" && newSale !== null ? `₺${newSale.toFixed(2)}` :
                           field !== "salePrice" && newPurchase !== null ? `₺${newPurchase.toFixed(2)}` : "—"}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {data && data.totalPages > 1 && (
            <div className="flex justify-between items-center text-sm text-muted-foreground">
              <span>Toplam <span className="text-white font-medium">{data.total}</span> kayıt</span>
              <div className="flex items-center gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="p-1.5 bg-secondary rounded-lg disabled:opacity-40 hover:bg-secondary/80">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span>{page} / {data.totalPages}</span>
                <button disabled={page === data.totalPages} onClick={() => setPage(p => p + 1)} className="p-1.5 bg-secondary rounded-lg disabled:opacity-40 hover:bg-secondary/80">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Update Panel */}
        <div className="flex flex-col gap-4">
          <div className="bg-card border border-border rounded-2xl shadow-lg p-5 flex flex-col gap-5">
            <div className="flex items-center gap-2">
              <Tag className="w-5 h-5 text-primary" />
              <h2 className="font-semibold text-white">Güncelleme Ayarları</h2>
            </div>

            {/* Field */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-2">Hangi fiyat güncellensin?</label>
              <div className="flex flex-col gap-1.5">
                {FIELD_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setField(opt.value)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm border transition-all text-left ${
                      field === opt.value
                        ? "bg-primary/15 border-primary text-primary font-medium"
                        : "border-border text-muted-foreground hover:border-primary/30 hover:text-white"
                    }`}
                  >
                    <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${field === opt.value ? "border-primary" : "border-muted-foreground"}`}>
                      {field === opt.value && <div className="w-1.5 h-1.5 bg-primary rounded-full" />}
                    </div>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Type */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-2">Güncelleme türü</label>
              <div className="flex flex-col gap-1.5">
                {TYPE_OPTIONS.map(opt => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => setType(opt.value)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm border transition-all text-left ${
                        type === opt.value
                          ? "bg-primary/15 border-primary text-white font-medium"
                          : "border-border text-muted-foreground hover:border-primary/30 hover:text-white"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${type === opt.value ? opt.color : "text-muted-foreground"}`} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Value */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-2">
                {type === "fixed" ? "Yeni fiyat (₺)" : "Oran (%)"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={value}
                  onChange={e => setValue(e.target.value)}
                  placeholder={type === "fixed" ? "0.00" : "10"}
                  className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50 pr-10"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                  {type === "fixed" ? "₺" : "%"}
                </span>
              </div>
            </div>

            {/* Preview */}
            {isValid && value && selectedIds.size > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-medium mb-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Önizleme
                </div>
                <p className="text-xs text-amber-300/80">
                  {selectedIds.size} ürünün {FIELD_OPTIONS.find(f => f.value === field)?.label} değeri
                  {type === "fixed" ? ` ₺${numVal.toFixed(2)} olarak sabitlenecek` :
                   type === "percent_increase" ? ` %${numVal} artırılacak` :
                   ` %${numVal} düşürülecek`}.
                </p>
              </div>
            )}

            {error && (
              <p className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl p-3">{error}</p>
            )}

            {result && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <p className="text-sm text-emerald-400">{result.updated} ürün güncellendi.</p>
              </div>
            )}

            <button
              onClick={handleUpdate}
              disabled={loading || selectedIds.size === 0 || !isValid || !value}
              className="w-full py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Güncelleniyor...</>
              ) : (
                <><Tag className="w-4 h-4" /> {selectedIds.size > 0 ? `${selectedIds.size} Ürünü Güncelle` : "Ürün Seçin"}</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
