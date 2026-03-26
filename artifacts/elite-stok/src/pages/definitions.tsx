import { useState } from "react";
import { useListCategories, useCreateCategory, useListSuppliers, useCreateSupplier } from "@workspace/api-client-react";
import { Plus, Tags, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export function Categories() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useListCategories();
  const createMut = useCreateCategory();
  const [isOpen, setIsOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await createMut.mutateAsync({ data: { name: fd.get("name") as string, description: fd.get("description") as string } });
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      setIsOpen(false);
    } catch (err) {}
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold flex items-center gap-3"><Tags className="text-primary"/> Kategoriler</h1>
        <button onClick={() => setIsOpen(true)} className="px-4 py-2 bg-primary text-white rounded-lg font-medium shadow-lg hover:-translate-y-0.5 transition-all text-sm">Yeni Ekle</button>
      </div>
      
      {isOpen && (
        <form onSubmit={handleSubmit} className="bg-card p-4 rounded-xl border border-border flex gap-4 items-end">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground mb-1 block">Kategori Adı *</label>
            <input name="name" required className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="flex-1">
            <label className="text-xs text-muted-foreground mb-1 block">Açıklama</label>
            <input name="description" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium">Kaydet</button>
          <button type="button" onClick={() => setIsOpen(false)} className="px-4 py-2 bg-secondary text-white rounded-lg text-sm font-medium">İptal</button>
        </form>
      )}

      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-secondary/50 text-muted-foreground">
            <tr>
              <th className="px-6 py-3 font-medium">ID</th>
              <th className="px-6 py-3 font-medium">Kategori Adı</th>
              <th className="px-6 py-3 font-medium">Açıklama</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.map(c => (
              <tr key={c.id} className="hover:bg-secondary/20">
                <td className="px-6 py-3 text-muted-foreground">#{c.id}</td>
                <td className="px-6 py-3 font-bold text-white">{c.name}</td>
                <td className="px-6 py-3 text-muted-foreground">{c.description || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function Suppliers() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useListSuppliers();
  const createMut = useCreateSupplier();
  const [isOpen, setIsOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await createMut.mutateAsync({ data: { 
        name: fd.get("name") as string, 
        contactName: fd.get("contactName") as string,
        phone: fd.get("phone") as string
      }});
      queryClient.invalidateQueries({ queryKey: ["/api/suppliers"] });
      setIsOpen(false);
    } catch (err) {}
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold flex items-center gap-3"><Users className="text-primary"/> Tedarikçiler</h1>
        <button onClick={() => setIsOpen(true)} className="px-4 py-2 bg-primary text-white rounded-lg font-medium shadow-lg hover:-translate-y-0.5 transition-all text-sm">Yeni Ekle</button>
      </div>
      
      {isOpen && (
        <form onSubmit={handleSubmit} className="bg-card p-4 rounded-xl border border-border flex gap-4 items-end">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground mb-1 block">Tedarikçi Adı *</label>
            <input name="name" required className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="flex-1">
            <label className="text-xs text-muted-foreground mb-1 block">Yetkili</label>
            <input name="contactName" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="flex-1">
            <label className="text-xs text-muted-foreground mb-1 block">Telefon</label>
            <input name="phone" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium">Kaydet</button>
          <button type="button" onClick={() => setIsOpen(false)} className="px-4 py-2 bg-secondary text-white rounded-lg text-sm font-medium">İptal</button>
        </form>
      )}

      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-secondary/50 text-muted-foreground">
            <tr>
              <th className="px-6 py-3 font-medium">Tedarikçi Adı</th>
              <th className="px-6 py-3 font-medium">Yetkili Kişi</th>
              <th className="px-6 py-3 font-medium">Telefon</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.map(s => (
              <tr key={s.id} className="hover:bg-secondary/20">
                <td className="px-6 py-3 font-bold text-white">{s.name}</td>
                <td className="px-6 py-3 text-muted-foreground">{s.contactName || '-'}</td>
                <td className="px-6 py-3 text-muted-foreground">{s.phone || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
