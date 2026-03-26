import { useState } from "react";
import {
  useListCategories, useCreateCategory, useUpdateCategory, useDeleteCategory,
  useListSuppliers, useCreateSupplier, useUpdateSupplier, useDeleteSupplier,
} from "@workspace/api-client-react";
import { Plus, Tags, Users, Edit2, Trash2, X, ChevronRight, FolderOpen, Folder, Check } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const inputCls = "w-full bg-background border border-border rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-sm placeholder:text-muted-foreground/50";
const selectCls = "w-full bg-background border border-border rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-sm";

type CategoryTab = "groups" | "subcategories";

export function Categories() {
  const queryClient = useQueryClient();
  const { data: allCategories = [], isLoading } = useListCategories() as { data: any[]; isLoading: boolean };
  const createMut = useCreateCategory();
  const updateMut = useUpdateCategory();
  const deleteMut = useDeleteCategory();

  const [tab, setTab] = useState<CategoryTab>("groups");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [formError, setFormError] = useState("");

  const topGroups = allCategories.filter((c: any) => !c.parentId);
  const subCategories = allCategories.filter((c: any) => !!c.parentId);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");
    const fd = new FormData(e.currentTarget);
    const name = fd.get("name") as string;
    const code = fd.get("code") as string;
    const description = fd.get("description") as string;
    const parentId = tab === "subcategories" ? (Number(fd.get("parentId")) || null) : null;

    if (!name.trim()) { setFormError("Kategori adı zorunludur."); return; }
    if (tab === "subcategories" && !parentId) { setFormError("Bir Ana Grup seçmelisiniz."); return; }

    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, data: { name, code, description, parentId } });
      } else {
        await createMut.mutateAsync({ data: { name, code, description, parentId } });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      setShowForm(false);
      setEditing(null);
    } catch (err) {
      setFormError("Bir hata oluştu. Lütfen tekrar deneyin.");
    }
  };

  const handleEdit = (item: any) => {
    setEditing(item);
    setTab(item.parentId ? "subcategories" : "groups");
    setShowForm(true);
    setFormError("");
  };

  const handleDelete = async (item: any) => {
    const label = item.parentId ? `"${item.name}" alt kategorisi` : `"${item.name}" ana grubu`;
    const hasChildren = !item.parentId && subCategories.some((s: any) => s.parentId === item.id);
    const warn = hasChildren ? "\n\nUYARI: Bu gruba bağlı alt kategoriler de etkilenecektir!" : "";
    if (confirm(`${label} silinecektir. Emin misiniz?${warn}`)) {
      await deleteMut.mutateAsync({ id: item.id });
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
    }
  };

  const openNew = () => { setEditing(null); setShowForm(true); setFormError(""); };
  const closeForm = () => { setShowForm(false); setEditing(null); setFormError(""); };

  const displayList = tab === "groups" ? topGroups : subCategories;

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Tags className="text-primary w-8 h-8" />
            Stok Grupları & Kategoriler
          </h1>
          <p className="text-muted-foreground mt-1">Ana grupları ve alt kategorileri tanımlayın.</p>
        </div>
        <button onClick={openNew}
          className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2">
          <Plus className="w-5 h-5" />
          {tab === "groups" ? "Yeni Ana Grup" : "Yeni Alt Kategori"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {([["groups", "Stok Grupları (Ana Grup)", topGroups.length], ["subcategories", "Alt Kategoriler", subCategories.length]] as const).map(([id, label, count]) => (
          <button key={id} onClick={() => { setTab(id); setShowForm(false); setEditing(null); }}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-white hover:border-border"
            }`}>
            {id === "groups" ? <FolderOpen className="w-4 h-4" /> : <Folder className="w-4 h-4" />}
            {label}
            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${tab === id ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"}`}>{count}</span>
          </button>
        ))}
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-2xl p-5 shadow-lg animate-in slide-in-from-top-2 duration-150">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-lg">
              {editing ? "Düzenle" : (tab === "groups" ? "Yeni Ana Grup Ekle" : "Yeni Alt Kategori Ekle")}
            </h3>
            <button onClick={closeForm} className="p-1.5 hover:bg-white/10 rounded-full transition-colors text-muted-foreground hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Kategori Adı *</label>
                <input name="name" defaultValue={editing?.name} required className={inputCls} placeholder="Örn: Elektronik" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Kısa Kod</label>
                <input name="code" defaultValue={editing?.code} className={inputCls} placeholder="Örn: ELK" />
              </div>
            </div>

            {tab === "subcategories" && (
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Ana Grup *</label>
                <select name="parentId" defaultValue={editing?.parentId || ""} className={selectCls}>
                  <option value="">— Ana Grup Seçin —</option>
                  {topGroups.map((g: any) => (
                    <option key={g.id} value={g.id}>{g.name}{g.code ? ` (${g.code})` : ""}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Açıklama</label>
              <input name="description" defaultValue={editing?.description} className={inputCls} placeholder="Opsiyonel açıklama..." />
            </div>

            {formError && <p className="text-destructive text-sm bg-destructive/10 px-4 py-2.5 rounded-xl">{formError}</p>}

            <div className="flex gap-3 justify-end pt-2 border-t border-border">
              <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl font-medium hover:bg-secondary transition-colors text-white">İptal</button>
              <button type="submit" disabled={createMut.isPending || updateMut.isPending}
                className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-60 flex items-center gap-2">
                {(createMut.isPending || updateMut.isPending) ? "Kaydediliyor..." : (editing ? "Güncelle" : "Kaydet")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* List */}
      {tab === "groups" ? (
        /* Ana Gruplar - tree view */
        <div className="flex flex-col gap-3">
          {isLoading ? (
            [1, 2, 3].map(i => <div key={i} className="h-24 bg-card rounded-2xl animate-pulse" />)
          ) : topGroups.length === 0 ? (
            <div className="bg-card border border-border border-dashed rounded-2xl p-10 text-center text-muted-foreground">
              <Tags className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p>Henüz ana grup tanımlanmamış. "Yeni Ana Grup" ile başlayın.</p>
            </div>
          ) : topGroups.map((group: any) => {
            const children = subCategories.filter((s: any) => s.parentId === group.id);
            return (
              <div key={group.id} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                {/* Group header */}
                <div className="flex items-center justify-between px-5 py-4 bg-secondary/20">
                  <div className="flex items-center gap-3">
                    <FolderOpen className="w-5 h-5 text-primary" />
                    <div>
                      <div className="font-bold text-white">{group.name}</div>
                      {group.code && <span className="text-xs text-muted-foreground font-mono">{group.code}</span>}
                    </div>
                    <span className="ml-2 text-xs bg-primary/15 text-primary px-2 py-0.5 rounded-full font-semibold">{children.length} alt kategori</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleEdit(group)} className="p-1.5 text-muted-foreground hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(group)} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {/* Sub-categories */}
                {children.length > 0 && (
                  <div className="divide-y divide-border/50">
                    {children.map((sub: any) => (
                      <div key={sub.id} className="flex items-center justify-between px-5 py-3 pl-12 hover:bg-secondary/10 transition-colors">
                        <div className="flex items-center gap-2">
                          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                          <Folder className="w-4 h-4 text-muted-foreground/60" />
                          <span className="text-sm text-white/80">{sub.name}</span>
                          {sub.code && <span className="text-xs text-muted-foreground font-mono">({sub.code})</span>}
                          {sub.description && <span className="text-xs text-muted-foreground">— {sub.description}</span>}
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => handleEdit(sub)} className="p-1 text-muted-foreground hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(sub)} className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {children.length === 0 && (
                  <div className="px-12 py-3 text-xs text-muted-foreground italic">Alt kategori yok — "Alt Kategoriler" sekmesinden ekleyebilirsiniz.</div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Alt Kategoriler - table */
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-lg">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/60 text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-semibold">Alt Kategori Adı</th>
                <th className="px-5 py-3 font-semibold">Ana Grup</th>
                <th className="px-5 py-3 font-semibold">Kod</th>
                <th className="px-5 py-3 font-semibold">Açıklama</th>
                <th className="px-5 py-3 font-semibold text-center">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Yükleniyor...</td></tr>
              ) : subCategories.length === 0 ? (
                <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">
                  <Folder className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p>Henüz alt kategori tanımlanmamış.</p>
                </td></tr>
              ) : subCategories.map((sub: any) => {
                const parent = topGroups.find((g: any) => g.id === sub.parentId);
                return (
                  <tr key={sub.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <Folder className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium text-white">{sub.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      {parent ? (
                        <div className="flex items-center gap-1.5">
                          <FolderOpen className="w-3.5 h-3.5 text-primary" />
                          <span className="text-primary/80 text-xs font-medium">{parent.name}</span>
                        </div>
                      ) : <span className="text-muted-foreground text-xs">Bağlantısız</span>}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{sub.code || '-'}</td>
                    <td className="px-5 py-3 text-muted-foreground text-xs">{sub.description || '-'}</td>
                    <td className="px-5 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => handleEdit(sub)} className="p-1.5 text-muted-foreground hover:text-white hover:bg-secondary rounded-lg transition-colors">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(sub)} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Suppliers() {
  const queryClient = useQueryClient();
  const { data = [], isLoading } = useListSuppliers() as { data: any[]; isLoading: boolean };
  const createMut = useCreateSupplier();
  const updateMut = useUpdateSupplier();
  const deleteMut = useDeleteSupplier();

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: any = {
      name: fd.get("name") as string,
      contactName: fd.get("contactName") as string,
      phone: fd.get("phone") as string,
      email: fd.get("email") as string,
      address: fd.get("address") as string,
    };
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, data: payload });
      } else {
        await createMut.mutateAsync({ data: payload });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/suppliers"] });
      setShowForm(false);
      setEditing(null);
    } catch (err) {
      alert("Hata oluştu.");
    }
  };

  const handleDelete = async (item: any) => {
    if (confirm(`"${item.name}" tedarikçisi silinecektir. Emin misiniz?`)) {
      await deleteMut.mutateAsync({ id: item.id });
      queryClient.invalidateQueries({ queryKey: ["/api/suppliers"] });
    }
  };

  const openEdit = (item: any) => { setEditing(item); setShowForm(true); };
  const closeForm = () => { setShowForm(false); setEditing(null); };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Users className="text-primary w-8 h-8" />
            Tedarikçiler
          </h1>
          <p className="text-muted-foreground mt-1">Tedarikçi firma ve iletişim bilgilerini yönetin.</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }}
          className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium shadow-lg shadow-primary/25 hover:-translate-y-0.5 transition-all flex items-center gap-2">
          <Plus className="w-5 h-5" /> Yeni Tedarikçi
        </button>
      </div>

      {showForm && (
        <div className="bg-card border border-border rounded-2xl p-5 shadow-lg animate-in slide-in-from-top-2 duration-150">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-lg">{editing ? "Tedarikçi Düzenle" : "Yeni Tedarikçi Ekle"}</h3>
            <button onClick={closeForm} className="p-1.5 hover:bg-white/10 rounded-full transition-colors text-muted-foreground hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Tedarikçi Adı *</label>
                <input name="name" defaultValue={editing?.name} required className={inputCls} placeholder="Firma adı" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Yetkili Kişi</label>
                <input name="contactName" defaultValue={editing?.contactName} className={inputCls} placeholder="Ad Soyad" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Telefon</label>
                <input name="phone" defaultValue={editing?.phone} className={inputCls} placeholder="+90 5xx xxx xx xx" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">E-posta</label>
                <input name="email" type="email" defaultValue={editing?.email} className={inputCls} placeholder="info@firma.com" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Adres</label>
              <input name="address" defaultValue={editing?.address} className={inputCls} placeholder="Firma adresi" />
            </div>
            <div className="flex gap-3 justify-end pt-2 border-t border-border">
              <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl font-medium hover:bg-secondary transition-colors text-white">İptal</button>
              <button type="submit" disabled={createMut.isPending || updateMut.isPending}
                className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-60">
                {editing ? "Güncelle" : "Kaydet"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-lg">
        <table className="w-full text-sm text-left">
          <thead className="bg-secondary/60 text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-semibold">Tedarikçi Adı</th>
              <th className="px-5 py-3 font-semibold">Yetkili Kişi</th>
              <th className="px-5 py-3 font-semibold">Telefon</th>
              <th className="px-5 py-3 font-semibold">E-posta</th>
              <th className="px-5 py-3 font-semibold text-center">İşlemler</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Yükleniyor...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">
                <Users className="w-10 h-10 mx-auto mb-2 opacity-20" />
                <p>Henüz tedarikçi eklenmemiş.</p>
              </td></tr>
            ) : data.map((s: any) => (
              <tr key={s.id} className="hover:bg-secondary/20 transition-colors">
                <td className="px-5 py-3 font-bold text-white">{s.name}</td>
                <td className="px-5 py-3 text-muted-foreground">{s.contactName || '-'}</td>
                <td className="px-5 py-3 text-muted-foreground">{s.phone || '-'}</td>
                <td className="px-5 py-3 text-muted-foreground">{s.email || '-'}</td>
                <td className="px-5 py-3 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <button onClick={() => openEdit(s)} className="p-1.5 text-muted-foreground hover:text-white hover:bg-secondary rounded-lg transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(s)} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
