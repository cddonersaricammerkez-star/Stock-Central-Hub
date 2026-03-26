import { useState } from "react";
import { useListProducts, useCreateProduct, useUpdateProduct, useDeleteProduct, useListCategories, useListSuppliers, Product, useGetProductPlatformCodes, useUpsertProductPlatformCodes } from "@workspace/api-client-react";
import { Search, Plus, Edit2, Trash2, Link as LinkIcon, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function Products() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useListProducts({ search: search || undefined, page, limit: 15 });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [isPlatformOpen, setIsPlatformOpen] = useState(false);
  const [platformProductId, setPlatformProductId] = useState<number | null>(null);

  const deleteMutation = useDeleteProduct();

  const handleDelete = async (id: number) => {
    if (confirm("Bu ürünü silmek istediğinize emin misiniz?")) {
      await deleteMutation.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
    }
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  const openPlatforms = (id: number) => {
    setPlatformProductId(id);
    setIsPlatformOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Stok Kartları</h1>
          <p className="text-muted-foreground mt-1">Ürünlerinizi ve stok tanımlarınızı yönetin.</p>
        </div>
        <button
          onClick={() => { setEditingProduct(null); setIsFormOpen(true); }}
          className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Yeni Ürün Ekle
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-lg p-6 flex flex-col gap-4">
        <div className="flex items-center gap-4 bg-background border border-border rounded-xl px-4 py-3 w-full md:w-96 focus-within:ring-2 ring-primary/50 transition-all">
          <Search className="w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Barkod, SKU veya Ürün Adı ile ara..."
            className="bg-transparent border-none outline-none w-full text-white placeholder:text-muted-foreground"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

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
              ) : data?.data.map((product) => (
                <tr key={product.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs text-muted-foreground">{product.sku}</div>
                    {(product as any).barcode && <div className="font-mono text-xs text-primary/70 mt-0.5">{(product as any).barcode}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{product.name}</div>
                    {(product as any).color && <div className="text-xs text-muted-foreground mt-0.5">Renk: {(product as any).color}</div>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {(product as any).brand && <div className="font-medium text-white/80">{(product as any).brand}</div>}
                    {(product as any).model && <div>{(product as any).model}</div>}
                    {!(product as any).brand && !(product as any).model && '-'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{product.categoryName || '-'}</td>
                  <td className="px-4 py-3 text-right">{product.salePrice ? `₺${Number(product.salePrice).toFixed(2)}` : '-'}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`font-bold ${product.currentStock <= product.criticalStockLevel ? 'text-destructive' : 'text-emerald-400'}`}>
                      {product.currentStock} {product.unit}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-1 rounded-md text-xs font-semibold ${product.isActive ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/15 text-red-400 border border-red-500/30'}`}>
                      {product.isActive ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 flex items-center justify-center gap-2">
                    <button onClick={() => openPlatforms(product.id)} className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors" title="Platform Kodları">
                      <LinkIcon className="w-4 h-4" />
                    </button>
                    <button onClick={() => openEdit(product)} className="p-1.5 text-muted-foreground hover:text-white hover:bg-secondary rounded-lg transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(product.id)} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {!isLoading && data?.data.length === 0 && (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Ürün bulunamadı.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {data && data.totalPages > 1 && (
          <div className="flex justify-between items-center mt-2 text-sm text-muted-foreground">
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

      {isFormOpen && (
        <ProductFormDialog
          product={editingProduct}
          onClose={() => setIsFormOpen(false)}
        />
      )}

      {isPlatformOpen && platformProductId && (
        <PlatformCodesDialog
          productId={platformProductId}
          onClose={() => setIsPlatformOpen(false)}
        />
      )}
    </div>
  );
}

function Field({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        {label}{required && <span className="text-destructive ml-1">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls = "bg-background border border-border rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all placeholder:text-muted-foreground/50 w-full";
const selectCls = "bg-background border border-border rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all w-full";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mt-2">
      <h3 className="text-xs font-bold uppercase tracking-widest text-primary/80 whitespace-nowrap">{children}</h3>
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}

function ProductFormDialog({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const isEdit = !!product;
  const createMut = useCreateProduct();
  const updateMut = useUpdateProduct();
  const { data: categories } = useListCategories();
  const { data: suppliers } = useListSuppliers();

  const p = product as any;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: any = {
      sku: fd.get("sku") as string,
      barcode: fd.get("barcode") as string || undefined,
      name: fd.get("name") as string,
      brand: fd.get("brand") as string || undefined,
      model: fd.get("model") as string || undefined,
      color: fd.get("color") as string || undefined,
      categoryId: Number(fd.get("categoryId")) || undefined,
      subCategoryId: Number(fd.get("subCategoryId")) || undefined,
      supplierId: Number(fd.get("supplierId")) || undefined,
      unit: fd.get("unit") as string,
      criticalStockLevel: Number(fd.get("criticalStockLevel")),
      purchasePrice: Number(fd.get("purchasePrice")) || undefined,
      salePrice: Number(fd.get("salePrice")) || undefined,
      description: fd.get("description") as string || undefined,
    };

    try {
      if (isEdit) {
        await updateMut.mutateAsync({ id: product.id, data });
      } else {
        await createMut.mutateAsync({ data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Hata oluştu, lütfen tekrar deneyin.");
    }
  };

  const isPending = createMut.isPending || updateMut.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-border bg-secondary/20 rounded-t-2xl shrink-0">
          <div>
            <h2 className="text-xl font-bold">{isEdit ? 'Stok Kartı Düzenle' : 'Yeni Stok Kartı'}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{isEdit ? `Düzenleniyor: ${product.sku}` : 'Tüm bilgileri doldurun'}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors text-muted-foreground hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">

          {/* Kimlik Bilgileri */}
          <SectionTitle>Kimlik Bilgileri</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Stok Kodu (SKU)" required>
              <input name="sku" defaultValue={p?.sku} required className={inputCls} placeholder="Örn: ELK-001" />
            </Field>
            <Field label="Barkod">
              <input name="barcode" defaultValue={p?.barcode} className={inputCls} placeholder="EAN-13 / QR kod" />
            </Field>
          </div>
          <Field label="Stok Adı" required>
            <input name="name" defaultValue={p?.name} required className={inputCls} placeholder="Ürünün tam adını girin" />
          </Field>

          {/* Sınıflandırma */}
          <SectionTitle>Sınıflandırma</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Ana Grup (Kategori)">
              <select name="categoryId" defaultValue={p?.categoryId ?? ""} className={selectCls}>
                <option value="">— Seçiniz —</option>
                {categories?.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Alt Kategori">
              <select name="subCategoryId" defaultValue={p?.subCategoryId ?? ""} className={selectCls}>
                <option value="">— Seçiniz —</option>
                {categories?.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Tedarikçi">
              <select name="supplierId" defaultValue={p?.supplierId ?? ""} className={selectCls}>
                <option value="">— Seçiniz —</option>
                {suppliers?.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Birim" required>
              <select name="unit" defaultValue={p?.unit || "Adet"} required className={selectCls}>
                <option value="Adet">Adet</option>
                <option value="Kg">Kg</option>
                <option value="Lt">Lt</option>
                <option value="Mt">Mt</option>
                <option value="Kutu">Kutu</option>
                <option value="Paket">Paket</option>
                <option value="Set">Set</option>
                <option value="Çift">Çift</option>
              </select>
            </Field>
          </div>

          {/* Ürün Özellikleri */}
          <SectionTitle>Ürün Özellikleri</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Marka">
              <input name="brand" defaultValue={p?.brand} className={inputCls} placeholder="Örn: Samsung, Nike..." />
            </Field>
            <Field label="Model">
              <input name="model" defaultValue={p?.model} className={inputCls} placeholder="Örn: Galaxy S24, Air Max..." />
            </Field>
            <Field label="Renk">
              <input name="color" defaultValue={p?.color} className={inputCls} placeholder="Örn: Siyah, Kırmızı..." />
            </Field>
          </div>

          {/* Fiyat & Stok */}
          <SectionTitle>Fiyat & Stok</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Alış Fiyatı (₺)">
              <input name="purchasePrice" type="number" step="0.01" min="0" defaultValue={p?.purchasePrice ?? ""} className={inputCls} placeholder="0.00" />
            </Field>
            <Field label="Satış Fiyatı (₺)">
              <input name="salePrice" type="number" step="0.01" min="0" defaultValue={p?.salePrice ?? ""} className={inputCls} placeholder="0.00" />
            </Field>
            <Field label="Kritik Stok Seviyesi" required>
              <input name="criticalStockLevel" type="number" min="0" defaultValue={p?.criticalStockLevel ?? 5} required className={inputCls} />
            </Field>
          </div>

          {/* Açıklama */}
          <SectionTitle>Açıklama</SectionTitle>
          <Field label="Ürün Açıklaması">
            <textarea
              name="description"
              defaultValue={p?.description}
              rows={3}
              className={`${inputCls} resize-none`}
              placeholder="Ürün hakkında ek bilgi..."
            />
          </Field>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-medium hover:bg-secondary transition-colors text-white">
              İptal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 disabled:opacity-60 flex items-center gap-2"
            >
              {isPending && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              {isEdit ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PlatformCodesDialog({ productId, onClose }: { productId: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: codes, isLoading } = useGetProductPlatformCodes(productId);
  const upsertMut = useUpsertProductPlatformCodes();

  const platforms = [
    { id: 'trendyol', name: 'Trendyol', colorClass: 'bg-[#F27A1A]/10 text-[#F27A1A] border-[#F27A1A]/30' },
    { id: 'hepsiburada', name: 'Hepsiburada', colorClass: 'bg-[#FF6000]/10 text-[#FF6000] border-[#FF6000]/30' },
    { id: 'amazon', name: 'Amazon', colorClass: 'bg-[#FF9900]/10 text-[#FF9900] border-[#FF9900]/30' },
    { id: 'tsoft', name: 'T-Soft', colorClass: 'bg-[#00509E]/10 text-[#4ea1f1] border-[#00509E]/30' },
  ];

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: any[] = [];

    platforms.forEach(p => {
      const code = fd.get(`${p.id}-code`) as string;
      const name = fd.get(`${p.id}-name`) as string;
      if (code || name) {
        payload.push({ platform: p.id, platformProductCode: code || '', platformProductName: name || '' });
      }
    });

    try {
      await upsertMut.mutateAsync({ id: productId, data: payload });
      queryClient.invalidateQueries({ queryKey: [`/api/products/${productId}/platform-codes`] });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Hata oluştu.");
    }
  };

  const getCode = (pid: string) => codes?.find((c: any) => c.platform === pid)?.platformProductCode || '';
  const getName = (pid: string) => codes?.find((c: any) => c.platform === pid)?.platformProductName || '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in zoom-in-95 duration-200">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-6 border-b border-border bg-secondary/30">
          <div>
            <h2 className="text-xl font-bold">Platform Entegrasyonları</h2>
            <p className="text-sm text-muted-foreground mt-1">E-ticaret platformlarındaki karşılık kodlarını girin.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-5 h-5" /></button>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Yükleniyor...</div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
            {platforms.map(p => (
              <div key={p.id} className="p-4 rounded-xl border border-border bg-background/50 flex flex-col md:flex-row gap-4 items-start md:items-center">
                <div className={`w-32 shrink-0 px-3 py-1.5 rounded-lg border font-semibold text-sm text-center ${p.colorClass}`}>
                  {p.name}
                </div>
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Platform Ürün Kodu</label>
                    <input name={`${p.id}-code`} defaultValue={getCode(p.id)} className={inputCls} placeholder={`${p.name} kodu / barkod`} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Platform Ürün Adı</label>
                    <input name={`${p.id}-name`} defaultValue={getName(p.id)} className={inputCls} placeholder={`${p.name} özel adı`} />
                  </div>
                </div>
              </div>
            ))}

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-medium hover:bg-secondary transition-colors text-white">İptal</button>
              <button type="submit" disabled={upsertMut.isPending} className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 disabled:opacity-60">
                {upsertMut.isPending ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
