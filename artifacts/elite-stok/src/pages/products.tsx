import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useListProducts, useDeleteProduct } from "@workspace/api-client-react";
import { Search, Plus, Edit2, Trash2, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle, XCircle, LayoutGrid, Upload, Download, X, FileSpreadsheet, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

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

const CSV_HEADERS = ["SKU", "Ürün Adı", "Barkod", "Marka", "Model", "Renk", "Birim", "Alış Fiyatı", "Satış Fiyatı", "KDV Oranı", "Kritik Stok", "Açıklama"];
const CSV_FIELD_MAP: Record<string, string> = {
  "SKU": "sku",
  "Ürün Adı": "name",
  "Barkod": "barcode",
  "Marka": "brand",
  "Model": "model",
  "Renk": "color",
  "Birim": "unit",
  "Alış Fiyatı": "purchasePrice",
  "Satış Fiyatı": "salePrice",
  "KDV Oranı": "vatRate",
  "Kritik Stok": "criticalStockLevel",
  "Açıklama": "description",
};

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];

  const raw_headers = lines[0].split(";");
  const headers = raw_headers.map(h => h.trim().replace(/^"|"$/g, ""));

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(";").map(v => v.trim().replace(/^"|"$/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      const fieldName = CSV_FIELD_MAP[h] || h;
      row[fieldName] = values[idx] ?? "";
    });
    if (row.sku && row.name) rows.push(row);
  }
  return rows;
}

function downloadTemplate() {
  const exampleRow = ["STK-001", "Örnek Ürün", "8680000000001", "Marka Adı", "Model X", "Kırmızı", "adet", "50.00", "99.90", "20", "5", "Ürün açıklaması"];
  const csvContent = [CSV_HEADERS.join(";"), exampleRow.join(";")].join("\n");
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "stok_karti_sablonu.csv";
  a.click();
  URL.revokeObjectURL(url);
}

type ImportResult = { created: number; updated: number; errors: string[] };

function ImportModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [step, setStep] = useState<"upload" | "preview" | "done">("upload");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    setError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = parseCSV(text);
      if (parsed.length === 0) {
        setError("CSV dosyasında geçerli satır bulunamadı. SKU ve Ürün Adı sütunları zorunludur.");
        return;
      }
      setRows(parsed);
      setStep("preview");
    };
    reader.readAsText(file, "utf-8");
  };

  const handleImport = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${BASE}/api/products/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "İçe aktarma başarısız");
      setResult(data);
      setStep("done");
      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">CSV / Excel İçe Aktarma</h2>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === "upload" && (
            <div className="flex flex-col gap-6">
              {/* Template download */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 flex items-start gap-3">
                <Download className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-blue-300">Önce şablonu indirin</p>
                  <p className="text-xs text-blue-400/70 mt-0.5">Hazır CSV şablonunu indirip doldurun, ardından yükleyin.</p>
                  <button
                    onClick={downloadTemplate}
                    className="mt-2 px-3 py-1.5 bg-blue-500 text-white text-xs font-medium rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    stok_karti_sablonu.csv
                  </button>
                </div>
              </div>

              {/* Column info */}
              <div>
                <p className="text-sm font-medium text-white mb-2">CSV Sütun Düzeni</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CSV_HEADERS.map((h, i) => (
                    <div key={h} className={`text-xs px-2 py-1 rounded-md ${i < 2 ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-secondary text-muted-foreground'}`}>
                      {h} {i < 2 && <span className="text-primary/70 ml-1">(zorunlu)</span>}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">Ayraç: noktalı virgül (;) · Kodlama: UTF-8</p>
              </div>

              {/* Drop zone */}
              <div
                className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 hover:bg-primary/5 transition-colors cursor-pointer"
                onClick={() => fileRef.current?.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
              >
                <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                <p className="text-sm font-medium text-white">CSV dosyası seçin veya sürükleyin</p>
                <p className="text-xs text-muted-foreground mt-1">.csv formatında dosyalar desteklenir</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
                />
              </div>

              {error && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 text-sm text-destructive flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" /> {error}
                </div>
              )}
            </div>
          )}

          {step === "preview" && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  <span className="text-white font-medium">{rows.length}</span> satır yüklenmeye hazır
                </p>
                <button onClick={() => { setStep("upload"); setRows([]); }} className="text-xs text-muted-foreground hover:text-white transition-colors">
                  ← Farklı dosya seç
                </button>
              </div>

              {/* Preview table */}
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-secondary/80 text-muted-foreground">
                    <tr>
                      {["SKU", "Ürün Adı", "Marka", "Birim", "Satış Fiyatı"].map(h => (
                        <th key={h} className="px-3 py-2 text-left font-medium whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.slice(0, 8).map((row, i) => (
                      <tr key={i} className="hover:bg-secondary/30">
                        <td className="px-3 py-2 font-mono text-primary/80">{row.sku}</td>
                        <td className="px-3 py-2 text-white max-w-[180px] truncate">{row.name}</td>
                        <td className="px-3 py-2 text-muted-foreground">{row.brand || '-'}</td>
                        <td className="px-3 py-2 text-muted-foreground">{row.unit || 'adet'}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{row.salePrice ? `₺${row.salePrice}` : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 8 && (
                <p className="text-xs text-muted-foreground text-center">...ve {rows.length - 8} satır daha</p>
              )}

              {error && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 text-sm text-destructive flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" /> {error}
                </div>
              )}
            </div>
          )}

          {step === "done" && result && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-center">
                  <div className="text-3xl font-bold text-emerald-400">{result.created}</div>
                  <div className="text-sm text-emerald-400/70 mt-1">Yeni ürün oluşturuldu</div>
                </div>
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 text-center">
                  <div className="text-3xl font-bold text-blue-400">{result.updated}</div>
                  <div className="text-sm text-blue-400/70 mt-1">Mevcut ürün güncellendi</div>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-4">
                  <p className="text-sm font-medium text-destructive mb-2">{result.errors.length} hata oluştu</p>
                  <ul className="space-y-1 max-h-32 overflow-y-auto">
                    {result.errors.map((e, i) => (
                      <li key={i} className="text-xs text-destructive/80">• {e}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <p className="text-sm text-emerald-400">İçe aktarma tamamlandı. Stok kartları güncellendi.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          {step === "done" ? (
            <button onClick={onClose} className="px-5 py-2 bg-primary text-white rounded-xl font-medium text-sm hover:bg-primary/90 transition-colors">
              Kapat
            </button>
          ) : step === "preview" ? (
            <>
              <button onClick={onClose} className="px-5 py-2 text-muted-foreground hover:text-white text-sm transition-colors">İptal</button>
              <button
                onClick={handleImport}
                disabled={loading}
                className="px-5 py-2 bg-primary text-white rounded-xl font-medium text-sm hover:bg-primary/90 disabled:opacity-60 transition-colors flex items-center gap-2"
              >
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> İçe Aktarılıyor...</> : <><Upload className="w-4 h-4" /> {rows.length} Ürünü İçe Aktar</>}
              </button>
            </>
          ) : (
            <button onClick={onClose} className="px-5 py-2 text-muted-foreground hover:text-white text-sm transition-colors">İptal</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Products() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [page, setPage] = useState(1);
  const [showImport, setShowImport] = useState(false);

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
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/products"] });
          }}
        />
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Stok Kartları</h1>
          <p className="text-muted-foreground mt-1">Ürünlerinizi ve stok tanımlarınızı yönetin.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowImport(true)}
            className="px-4 py-2.5 bg-secondary text-white rounded-xl font-medium border border-border hover:bg-secondary/80 transition-all flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-muted-foreground" />
            CSV İçe Aktar
          </button>
          <button
            onClick={() => navigate("/products/new")}
            className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Yeni Ürün Ekle
          </button>
        </div>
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
