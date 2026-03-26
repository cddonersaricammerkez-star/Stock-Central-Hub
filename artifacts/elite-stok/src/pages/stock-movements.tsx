import { useState } from "react";
import { useListStockMovements, useCreateStockMovement, useListProducts, useListWarehouses } from "@workspace/api-client-react";
import { Search, Plus, ArrowUpRight, ArrowDownRight, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearch } from "wouter";

export default function StockMovements() {
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const initialType = searchParams.get("type") as "in" | "out" | undefined;

  const [typeFilter, setTypeFilter] = useState<"in"|"out"|undefined>(initialType);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const { data, isLoading } = useListStockMovements({ movementType: typeFilter, limit: 20 });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Stok Hareketleri</h1>
          <p className="text-muted-foreground mt-1">Depolara giren ve çıkan stok kayıtları.</p>
        </div>
        <button 
          onClick={() => setIsFormOpen(true)}
          className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Yeni Hareket Ekle
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-lg p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2 border-b border-border pb-4">
          <button 
            onClick={() => setTypeFilter(undefined)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${!typeFilter ? 'bg-secondary text-white' : 'text-muted-foreground hover:bg-secondary/50'}`}
          >
            Tümü
          </button>
          <button 
            onClick={() => setTypeFilter("in")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${typeFilter === 'in' ? 'bg-emerald-500/20 text-emerald-400' : 'text-muted-foreground hover:bg-secondary/50'}`}
          >
            Sadece Girişler
          </button>
          <button 
            onClick={() => setTypeFilter("out")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${typeFilter === 'out' ? 'bg-red-500/20 text-red-400' : 'text-muted-foreground hover:bg-secondary/50'}`}
          >
            Sadece Çıkışlar
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border mt-2">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/80 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Tarih</th>
                <th className="px-4 py-3 font-medium">Tip</th>
                <th className="px-4 py-3 font-medium">Ürün (SKU)</th>
                <th className="px-4 py-3 font-medium">Depo</th>
                <th className="px-4 py-3 font-medium text-right">Miktar</th>
                <th className="px-4 py-3 font-medium">Referans / Açıklama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Yükleniyor...</td></tr>
              ) : data?.data.map((mov) => (
                <tr key={mov.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-4 py-3 text-muted-foreground">{new Date(mov.createdAt).toLocaleString('tr-TR')}</td>
                  <td className="px-4 py-3">
                    {mov.movementType === 'in' ? (
                       <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-semibold"><ArrowDownRight className="w-3 h-3"/> Giriş</span>
                    ) : (
                       <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-500/15 text-red-400 border border-red-500/30 text-xs font-semibold"><ArrowUpRight className="w-3 h-3"/> Çıkış</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{mov.productName}</div>
                    <div className="text-xs font-mono text-muted-foreground">{mov.productSku}</div>
                  </td>
                  <td className="px-4 py-3 text-white">{mov.warehouseName}</td>
                  <td className={`px-4 py-3 text-right font-bold ${mov.movementType === 'in' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {mov.movementType === 'in' ? '+' : '-'}{mov.quantity}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    <div className="font-semibold text-white">{mov.referenceNo || '-'}</div>
                    <div>{mov.description}</div>
                  </td>
                </tr>
              ))}
              {!isLoading && data?.data.length === 0 && (
                 <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Kayıt bulunamadı.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isFormOpen && <MovementFormDialog onClose={() => setIsFormOpen(false)} />}
    </div>
  );
}

function MovementFormDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const createMut = useCreateStockMovement();
  const { data: products } = useListProducts({ limit: 100 });
  const { data: warehouses } = useListWarehouses();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      productId: Number(fd.get("productId")),
      warehouseId: Number(fd.get("warehouseId")),
      movementType: fd.get("movementType") as "in" | "out",
      quantity: Number(fd.get("quantity")),
      referenceNo: fd.get("referenceNo") as string,
      description: fd.get("description") as string,
      platform: "manual" as const
    };

    try {
      await createMut.mutateAsync({ data });
      queryClient.invalidateQueries({ queryKey: ["/api/stock-movements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Hata oluştu. Lütfen bilgileri kontrol edin.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
        <div className="flex justify-between items-center p-6 border-b border-border bg-secondary/30">
          <h2 className="text-xl font-bold">Yeni Stok Hareketi</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-5">
            <div className="flex flex-col gap-2 col-span-2">
              <label className="text-sm font-medium text-muted-foreground">İşlem Tipi *</label>
              <div className="flex gap-4">
                <label className="flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border border-border bg-background cursor-pointer hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary/10 transition-colors">
                  <input type="radio" name="movementType" value="in" required className="hidden" />
                  <ArrowDownRight className="w-5 h-5 text-emerald-400" />
                  <span className="font-semibold text-white">Stok Girişi</span>
                </label>
                <label className="flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border border-border bg-background cursor-pointer hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary/10 transition-colors">
                  <input type="radio" name="movementType" value="out" required className="hidden" />
                  <ArrowUpRight className="w-5 h-5 text-red-400" />
                  <span className="font-semibold text-white">Stok Çıkışı</span>
                </label>
              </div>
            </div>
            <div className="flex flex-col gap-2 col-span-2">
              <label className="text-sm font-medium text-muted-foreground">Ürün *</label>
              <select name="productId" required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white">
                <option value="">Seçiniz...</option>
                {products?.data.map(p => <option key={p.id} value={p.id}>{p.sku} - {p.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-2 col-span-2">
              <label className="text-sm font-medium text-muted-foreground">Depo *</label>
              <select name="warehouseId" required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white">
                <option value="">Seçiniz...</option>
                {warehouses?.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Miktar *</label>
              <input name="quantity" type="number" min="1" required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Referans No</label>
              <input name="referenceNo" className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" placeholder="Fatura/İrsaliye no..." />
            </div>
            <div className="flex flex-col gap-2 col-span-2">
              <label className="text-sm font-medium text-muted-foreground">Açıklama</label>
              <textarea name="description" rows={2} className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white resize-none" />
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-medium hover:bg-secondary transition-colors text-white">İptal</button>
            <button type="submit" disabled={createMut.isPending} className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20">
              Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
