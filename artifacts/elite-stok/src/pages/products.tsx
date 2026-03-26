import { useState } from "react";
import { useListProducts, useCreateProduct, useUpdateProduct, useDeleteProduct, Product, useGetProductPlatformCodes, useUpsertProductPlatformCodes } from "@workspace/api-client-react";
import { Search, Plus, Edit2, Trash2, Link as LinkIcon, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function Products() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useListProducts({ search: search || undefined, page, limit: 10 });
  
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
            placeholder="SKU veya Ürün Adı ile ara..." 
            className="bg-transparent border-none outline-none w-full text-white placeholder:text-muted-foreground"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-border mt-2">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/80 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Ürün Adı</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                <th className="px-4 py-3 font-medium text-right">Fiyat</th>
                <th className="px-4 py-3 font-medium text-right">Stok</th>
                <th className="px-4 py-3 font-medium text-center">Durum</th>
                <th className="px-4 py-3 font-medium text-center">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Yükleniyor...</td></tr>
              ) : data?.data.map((product) => (
                <tr key={product.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-muted-foreground">{product.sku}</td>
                  <td className="px-4 py-3 font-medium text-white">{product.name}</td>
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
                 <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Ürün bulunamadı.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination placeholder */}
        {data && data.totalPages > 1 && (
          <div className="flex justify-between items-center mt-4 text-sm text-muted-foreground">
            <span>Toplam {data.total} kayıt</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p-1)} className="px-3 py-1 bg-secondary rounded hover:bg-secondary/80 disabled:opacity-50">Önceki</button>
              <button disabled={page === data.totalPages} onClick={() => setPage(p => p+1)} className="px-3 py-1 bg-secondary rounded hover:bg-secondary/80 disabled:opacity-50">Sonraki</button>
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

function ProductFormDialog({ product, onClose }: { product: Product | null, onClose: () => void }) {
  const queryClient = useQueryClient();
  const isEdit = !!product;
  const createMut = useCreateProduct();
  const updateMut = useUpdateProduct();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      sku: fd.get("sku") as string,
      name: fd.get("name") as string,
      unit: fd.get("unit") as string,
      criticalStockLevel: Number(fd.get("criticalStockLevel")),
      purchasePrice: Number(fd.get("purchasePrice")) || 0,
      salePrice: Number(fd.get("salePrice")) || 0,
      description: fd.get("description") as string,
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
      alert("Hata oluştu");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-6 border-b border-border bg-secondary/30">
          <h2 className="text-xl font-bold">{isEdit ? 'Ürün Düzenle' : 'Yeni Ürün Ekle'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-5">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">SKU *</label>
              <input name="sku" defaultValue={product?.sku} required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-white" />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Ürün Adı *</label>
              <input name="name" defaultValue={product?.name} required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-white" />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Birim *</label>
              <select name="unit" defaultValue={product?.unit || 'Adet'} required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white">
                <option value="Adet">Adet</option>
                <option value="Kg">Kg</option>
                <option value="Lt">Lt</option>
                <option value="Mt">Mt</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Kritik Stok Seviyesi *</label>
              <input name="criticalStockLevel" type="number" defaultValue={product?.criticalStockLevel || 10} required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Alış Fiyatı (₺)</label>
              <input name="purchasePrice" type="number" step="0.01" defaultValue={product?.purchasePrice} className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Satış Fiyatı (₺)</label>
              <input name="salePrice" type="number" step="0.01" defaultValue={product?.salePrice} className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-muted-foreground">Açıklama</label>
            <textarea name="description" defaultValue={product?.description} rows={3} className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white resize-none" />
          </div>
          <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-medium hover:bg-secondary transition-colors text-white">İptal</button>
            <button type="submit" disabled={createMut.isPending || updateMut.isPending} className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20">
              {isEdit ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PlatformCodesDialog({ productId, onClose }: { productId: number, onClose: () => void }) {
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
        payload.push({
          platform: p.id,
          platformProductCode: code || '',
          platformProductName: name || ''
        });
      }
    });

    try {
      await upsertMut.mutateAsync({ id: productId, data: payload });
      queryClient.invalidateQueries({ queryKey: [`/api/products/${productId}/platform-codes`] });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Hata");
    }
  };

  const getCode = (pid: string) => codes?.find(c => c.platform === pid)?.platformProductCode || '';
  const getName = (pid: string) => codes?.find(c => c.platform === pid)?.platformProductName || '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in zoom-in-95 duration-200">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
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
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
            <div className="grid grid-cols-1 gap-4">
              {platforms.map(p => (
                <div key={p.id} className="p-4 rounded-xl border border-border bg-background/50 flex flex-col md:flex-row gap-4 items-start md:items-center">
                  <div className={`w-32 px-3 py-1.5 rounded-lg border font-semibold text-sm text-center ${p.colorClass}`}>
                    {p.name}
                  </div>
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Platform Ürün Kodu (Barkod)</label>
                      <input 
                        name={`${p.id}-code`} 
                        defaultValue={getCode(p.id)}
                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none" 
                        placeholder={`${p.name} kodu`}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Platform Ürün Adı</label>
                      <input 
                        name={`${p.id}-name`} 
                        defaultValue={getName(p.id)}
                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none" 
                        placeholder={`${p.name} özel adı`}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-medium hover:bg-secondary transition-colors text-white">İptal</button>
              <button type="submit" disabled={upsertMut.isPending} className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20">
                Kaydet
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
