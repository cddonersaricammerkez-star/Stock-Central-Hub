import { useState } from "react";
import { useListWarehouses, useCreateWarehouse, useUpdateWarehouse, useDeleteWarehouse, Warehouse } from "@workspace/api-client-react";
import { Plus, Edit2, Trash2, X, MapPin } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function Warehouses() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useListWarehouses();
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Warehouse | null>(null);

  const deleteMutation = useDeleteWarehouse();

  const handleDelete = async (id: number) => {
    if (confirm("Bu depoyu silmek istediğinize emin misiniz? İşlem geri alınamaz.")) {
      await deleteMutation.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ["/api/warehouses"] });
    }
  };

  const openEdit = (item: Warehouse) => {
    setEditingItem(item);
    setIsFormOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Depo Yönetimi</h1>
          <p className="text-muted-foreground mt-1">Fiziksel ve sanal depolarınızı yönetin.</p>
        </div>
        <button 
          onClick={() => { setEditingItem(null); setIsFormOpen(true); }}
          className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Yeni Depo Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          [1,2,3].map(i => <div key={i} className="h-48 bg-card rounded-2xl animate-pulse" />)
        ) : data?.map(warehouse => (
          <div key={warehouse.id} className="bg-card border border-border rounded-2xl shadow-lg p-6 flex flex-col relative group">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="px-2.5 py-1 rounded-md bg-secondary text-white text-xs font-mono font-medium border border-border">{warehouse.code}</span>
                <h3 className="font-bold text-xl text-white mt-3">{warehouse.name}</h3>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => openEdit(warehouse)} className="p-1.5 text-muted-foreground hover:text-white hover:bg-secondary rounded-lg transition-colors">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(warehouse.id)} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <div className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{warehouse.address ? `${warehouse.address}, ${warehouse.city}` : 'Adres girilmemiş'}</span>
            </div>

            <div className="mt-auto pt-6">
              <div className="w-full bg-background rounded-full h-2 mb-2 overflow-hidden border border-border">
                <div 
                  className="bg-primary h-2 rounded-full" 
                  style={{ width: `${warehouse.capacity ? Math.min(100, ((warehouse.currentOccupancy || 0) / warehouse.capacity) * 100) : 0}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Doluluk: {warehouse.currentOccupancy || 0}</span>
                <span>Kapasite: {warehouse.capacity || 'Sınırsız'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {isFormOpen && (
        <WarehouseFormDialog 
          warehouse={editingItem} 
          onClose={() => setIsFormOpen(false)} 
        />
      )}
    </div>
  );
}

function WarehouseFormDialog({ warehouse, onClose }: { warehouse: Warehouse | null, onClose: () => void }) {
  const queryClient = useQueryClient();
  const isEdit = !!warehouse;
  const createMut = useCreateWarehouse();
  const updateMut = useUpdateWarehouse();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      code: fd.get("code") as string,
      name: fd.get("name") as string,
      city: fd.get("city") as string,
      address: fd.get("address") as string,
      capacity: Number(fd.get("capacity")) || undefined,
    };

    try {
      if (isEdit) {
        await updateMut.mutateAsync({ id: warehouse.id, data });
      } else {
        await createMut.mutateAsync({ data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/warehouses"] });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Hata oluştu");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
        <div className="flex justify-between items-center p-6 border-b border-border bg-secondary/30">
          <h2 className="text-xl font-bold">{isEdit ? 'Depo Düzenle' : 'Yeni Depo Ekle'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Depo Kodu *</label>
              <input name="code" defaultValue={warehouse?.code} required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Depo Adı *</label>
              <input name="name" defaultValue={warehouse?.name} required className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-muted-foreground">Şehir</label>
            <input name="city" defaultValue={warehouse?.city} className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-muted-foreground">Adres</label>
            <textarea name="address" defaultValue={warehouse?.address} rows={2} className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white resize-none" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-muted-foreground">Kapasite (Opsiyonel)</label>
            <input name="capacity" type="number" defaultValue={warehouse?.capacity} className="bg-background border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-white" />
          </div>
          <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-border">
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
