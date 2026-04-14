import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Tag, Search, CheckSquare, Square, ChevronLeft, ChevronRight,
  Loader2, CheckCircle2, TrendingUp, TrendingDown, DollarSign,
  AlertTriangle, FolderOpen, History, ShoppingBag, Info
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type UpdateField = "salePrice" | "purchasePrice" | "both";
type UpdateType = "fixed" | "percent_increase" | "percent_decrease";

const FIELD_OPTIONS: { value: UpdateField; label: string }[] = [
  { value: "salePrice",     label: "Satış Fiyatı" },
  { value: "purchasePrice", label: "Alış Fiyatı" },
  { value: "both",          label: "Her İkisi" },
];

const TYPE_OPTIONS: { value: UpdateType; label: string; icon: any; color: string }[] = [
  { value: "fixed",            label: "Sabit Fiyat Belirle",  icon: DollarSign,  color: "text-blue-400" },
  { value: "percent_increase", label: "Yüzde Artır (%)",      icon: TrendingUp,  color: "text-emerald-400" },
  { value: "percent_decrease", label: "Yüzde Düşür (%)",      icon: TrendingDown, color: "text-red-400" },
];

const PLATFORMS = [
  { id: "trendyol",    label: "Trendyol",    color: "#F27A1A" },
  { id: "hepsiburada", label: "Hepsiburada", color: "#FF6000" },
  { id: "amazon",      label: "Amazon",      color: "#FF9900" },
  { id: "tsoft",       label: "TSoft",       color: "#00509E" },
];

function previewPrice(current: number, type: UpdateType, value: number): number {
  if (type === "fixed") return Math.round(value * 100) / 100;
  if (type === "percent_increase") return Math.round(current * (1 + value / 100) * 100) / 100;
  if (type === "percent_decrease") return Math.round(current * (1 - value / 100) * 100) / 100;
  return current;
}

export default function BulkPrice() {
  const queryClient = useQueryClient();

  // Filters
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [page, setPage] = useState(1);

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [useCategory, setUseCategory] = useState(false); // if true, update entire category

  // Update settings
  const [field, setField] = useState<UpdateField>("salePrice");
  const [type, setType] = useState<UpdateType>("percent_increase");
  const [value, setValue] = useState<string>("");
  const [note, setNote] = useState<string>("");

  // Platform settings
  const [updatePlatforms, setUpdatePlatforms] = useState(false);
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<string>>(new Set(["trendyol", "hepsiburada", "amazon", "tsoft"]));

  // State
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ updated: number; platformsUpdated: number; historyRecorded: number } | null>(null);
  const [error, setError] = useState("");

  const { data: categoriesData } = useQuery({
    queryKey: ["/api/categories"],
    queryFn: () => fetch(`${BASE}/api/categories`).then(r => r.json()),
  });
  const categories: any[] = categoriesData || [];

  const { data, isLoading } = useQuery({
    queryKey: ["/api/products", { search, categoryId, page, limit: 20 }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) params.set("search", search);
      if (categoryId) params.set("categoryId", categoryId);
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

  const togglePlatform = (platform: string) => {
    setSelectedPlatforms(prev => { const n = new Set(prev); n.has(platform) ? n.delete(platform) : n.add(platform); return n; });
  };

  const handleCategorySelect = (catId: string) => {
    setCategoryId(catId);
    setPage(1);
    setSelectedIds(new Set());
    if (catId) setUseCategory(true);
    else setUseCategory(false);
  };

  const numVal = parseFloat(value);
  const isValid = !isNaN(numVal) && numVal >= 0;
  const allOnPage = products.length > 0 && products.every(p => selectedIds.has(p.id));
  const canUpdate = isValid && value !== "" && (useCategory ? !!categoryId : selectedIds.size > 0);

  const selectionLabel = useCategory
    ? categories.find((c: any) => String(c.id) === categoryId)?.name || "Kategori"
    : `${selectedIds.size} ürün`;

  const handleUpdate = async () => {
    const numVal = parseFloat(value);
    if (isNaN(numVal) || numVal < 0) { setError("Geçerli bir değer girin"); return; }

    setLoading(true);
    setError("");
    setResult(null);
    try {
      const body: any = { field, type, value: numVal, note: note || undefined };
      if (useCategory && categoryId) {
        body.categoryId = Number(categoryId);
      } else {
        body.ids = Array.from(selectedIds);
      }
      if (updatePlatforms && selectedPlatforms.size > 0) {
        body.updatePlatforms = true;
        body.platforms = Array.from(selectedPlatforms);
      }

      const res = await fetch(`${BASE}/api/products/bulk-price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Güncelleme başarısız");
      setResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      if (!useCategory) setSelectedIds(new Set());
      setValue("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold">Toplu Fiyat Güncelleme</h1>
        <p className="text-muted-foreground mt-1">Kategori veya seçime göre birden fazla ürünün fiyatını güncelleyin.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Product List */}
        <div className="lg:col-span-2 flex flex-col gap-3">

          {/* Category + Search filters */}
          <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Ürün Seçimi</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Category dropdown */}
              <div>
                <label className="block text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5" />
                  Kategoriye Göre Filtrele
                </label>
                <select
                  value={categoryId}
                  onChange={e => handleCategorySelect(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50"
                >
                  <option value="">Tüm Kategoriler</option>
                  {categories.map((c: any) => (
                    <option key={c.id} value={String(c.id)}>{c.name}</option>
                  ))}
                </select>
              </div>
              {/* Search */}
              <div>
                <label className="block text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  Ürün Ara
                </label>
                <div className="flex items-center gap-2 bg-background border border-border rounded-xl px-3 py-2.5 focus-within:ring-2 ring-primary/50">
                  <input
                    type="text"
                    placeholder="SKU, barkod veya ürün adı..."
                    value={search}
                    onChange={e => { setSearch(e.target.value); setPage(1); }}
                    className="bg-transparent border-none outline-none w-full text-sm text-white placeholder:text-muted-foreground"
                  />
                </div>
              </div>
            </div>

            {/* Category mode banner */}
            {useCategory && categoryId && (
              <div className="flex items-center justify-between bg-blue-500/10 border border-blue-500/30 rounded-xl px-4 py-2.5">
                <span className="text-sm text-blue-300 flex items-center gap-2">
                  <FolderOpen className="w-4 h-4" />
                  <strong>{categories.find((c: any) => String(c.id) === categoryId)?.name}</strong> kategorisindeki tüm ürünler güncellenecek
                </span>
                <button
                  onClick={() => { setUseCategory(false); setCategoryId(""); }}
                  className="text-xs text-blue-400/70 hover:text-blue-300 transition-colors"
                >
                  Kaldır
                </button>
              </div>
            )}

            {/* Manual selection banner */}
            {!useCategory && selectedIds.size > 0 && (
              <div className="flex items-center justify-between bg-primary/10 border border-primary/30 rounded-xl px-4 py-2">
                <span className="text-sm text-primary font-medium flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4" />
                  {selectedIds.size} ürün seçildi
                </span>
                <button onClick={() => setSelectedIds(new Set())} className="text-xs text-muted-foreground hover:text-white transition-colors">
                  Seçimi Temizle
                </button>
              </div>
            )}
          </div>

          {/* Product Table */}
          <div className="bg-card border border-border rounded-2xl shadow-lg p-4 flex flex-col gap-3">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm text-left">
                <thead className="bg-secondary/80 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 w-10">
                      <button onClick={toggleAll} title="Sayfadakilerin hepsini seç">
                        {allOnPage
                          ? <CheckSquare className="w-4 h-4 text-primary" />
                          : <Square className="w-4 h-4" />}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium">SKU</th>
                    <th className="px-4 py-3 font-medium">Ürün Adı</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Kategori</th>
                    <th className="px-4 py-3 font-medium text-right">Alış</th>
                    <th className="px-4 py-3 font-medium text-right">Satış</th>
                    {isValid && value && (
                      <th className="px-4 py-3 font-medium text-right text-primary">Yeni Fiyat</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading ? (
                    <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 opacity-40" />Yükleniyor...
                    </td></tr>
                  ) : products.length === 0 ? (
                    <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Ürün bulunamadı.</td></tr>
                  ) : products.map((p: any) => {
                    const selected = selectedIds.has(p.id);
                    const inCat = useCategory && categoryId && String(p.categoryId) === categoryId;
                    const highlighted = selected || inCat;
                    const curSale = Number(p.salePrice ?? 0);
                    const curPurchase = Number(p.purchasePrice ?? 0);
                    const newSale = isValid && value ? previewPrice(curSale, type, numVal) : null;
                    const newPurchase = isValid && value ? previewPrice(curPurchase, type, numVal) : null;

                    return (
                      <tr
                        key={p.id}
                        onClick={() => { if (!useCategory) toggle(p.id); }}
                        className={`transition-colors ${!useCategory ? "cursor-pointer" : ""} ${
                          highlighted ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-secondary/30"
                        }`}
                      >
                        <td className="px-4 py-3">
                          {inCat
                            ? <CheckSquare className="w-4 h-4 text-blue-400" />
                            : selected
                              ? <CheckSquare className="w-4 h-4 text-primary" />
                              : <Square className="w-4 h-4 text-muted-foreground" />
                          }
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{p.sku}</td>
                        <td className="px-4 py-3 text-white text-sm font-medium">{p.name}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{p.categoryName || "—"}</td>
                        <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                          {p.purchasePrice ? `₺${Number(p.purchasePrice).toFixed(2)}` : "—"}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-white">
                          {p.salePrice ? `₺${Number(p.salePrice).toFixed(2)}` : "—"}
                        </td>
                        {isValid && value && (
                          <td className="px-4 py-3 text-right text-sm font-bold text-primary">
                            {field !== "purchasePrice" && newSale !== null
                              ? `₺${newSale.toFixed(2)}`
                              : field !== "salePrice" && newPurchase !== null
                                ? `₺${newPurchase.toFixed(2)}`
                                : "—"}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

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
        </div>

        {/* Right: Update Settings Panel */}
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
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                {type === "fixed" ? "Yeni fiyat (₺)" : "Oran (%)"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step={type === "fixed" ? "0.01" : "0.1"}
                  value={value}
                  onChange={e => setValue(e.target.value)}
                  placeholder={type === "fixed" ? "0.00" : "10"}
                  className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50 pr-10"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">
                  {type === "fixed" ? "₺" : "%"}
                </span>
              </div>
            </div>

            {/* Marketplace platforms */}
            <div>
              <button
                type="button"
                onClick={() => setUpdatePlatforms(p => !p)}
                aria-pressed={updatePlatforms}
                className="flex items-center justify-between w-full mb-2 group"
              >
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 group-hover:text-white transition-colors">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Pazaryeri Fiyatlarını da Güncelle
                </span>
                <span
                  className={`relative flex-shrink-0 w-10 h-5 rounded-full transition-colors ${updatePlatforms ? "bg-primary" : "bg-secondary"}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow ${updatePlatforms ? "translate-x-5" : ""}`} />
                </span>
              </button>
              {updatePlatforms && (
                <div className="flex flex-col gap-1.5 pl-1">
                  {PLATFORMS.map(pl => (
                    <label
                      key={pl.id}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs border transition-all cursor-pointer ${
                        selectedPlatforms.has(pl.id)
                          ? "border-primary/50 bg-primary/10"
                          : "border-border text-muted-foreground hover:border-border/80"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedPlatforms.has(pl.id)}
                        onChange={() => togglePlatform(pl.id)}
                        className="sr-only"
                      />
                      <div className={`w-3 h-3 rounded border-2 flex items-center justify-center ${selectedPlatforms.has(pl.id) ? "border-primary bg-primary" : "border-muted-foreground"}`}>
                        {selectedPlatforms.has(pl.id) && <div className="w-1.5 h-1.5 bg-white rounded-sm" />}
                      </div>
                      <span style={{ color: selectedPlatforms.has(pl.id) ? pl.color : undefined }} className="font-medium">
                        {pl.label}
                      </span>
                    </label>
                  ))}
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Info className="w-3 h-3 shrink-0" />
                    Sadece o platformda aktif kayıtlı ürünler güncellenir
                  </p>
                </div>
              )}
            </div>

            {/* Note */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Fiyat Geçmişi Notu (isteğe bağlı)
              </label>
              <input
                type="text"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Örn: Yaz kampanyası fiyat artışı"
                className="w-full bg-background border border-border rounded-xl px-3 py-2 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
              />
            </div>

            {/* Preview */}
            {canUpdate && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                <div className="flex items-center gap-1.5 text-amber-400 text-xs font-medium mb-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Önizleme
                </div>
                <p className="text-xs text-amber-300/80">
                  <strong>{selectionLabel}</strong> için {FIELD_OPTIONS.find(f => f.value === field)?.label}
                  {type === "fixed" ? ` ₺${numVal.toFixed(2)} olarak sabitlenecek` :
                   type === "percent_increase" ? ` %${numVal} artırılacak` :
                   ` %${numVal} düşürülecek`}.
                  {updatePlatforms && selectedPlatforms.size > 0 && ` ${Array.from(selectedPlatforms).join(", ")} fiyatları da güncellenir.`}
                </p>
              </div>
            )}

            {error && (
              <p className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl p-3">{error}</p>
            )}

            {result && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <p className="text-sm text-emerald-400 font-medium">{result.updated} ürün güncellendi</p>
                </div>
                {result.platformsUpdated > 0 && (
                  <p className="text-xs text-emerald-400/70 pl-6">{result.platformsUpdated} pazaryeri kaydı güncellendi</p>
                )}
                {result.historyRecorded > 0 && (
                  <p className="text-xs text-emerald-400/70 pl-6">{result.historyRecorded} fiyat geçmişi kaydı oluşturuldu</p>
                )}
              </div>
            )}

            <button
              onClick={handleUpdate}
              disabled={loading || !canUpdate}
              className="w-full py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Güncelleniyor...</>
              ) : (
                <><Tag className="w-4 h-4" />
                  {canUpdate
                    ? (useCategory
                        ? `${categories.find((c: any) => String(c.id) === categoryId)?.name || "Kategori"} Ürünlerini Güncelle`
                        : selectedIds.size > 0
                          ? `${selectedIds.size} Ürünü Güncelle`
                          : "Ürün veya Kategori Seçin")
                    : "Ürün veya Kategori Seçin"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
