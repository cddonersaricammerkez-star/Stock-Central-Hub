import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users, Plus, Search, Pencil, Trash2, ToggleLeft, ToggleRight,
  CheckCircle2, AlertTriangle, Loader2, X, Shield, Eye, Warehouse,
  Settings, Crown, UserCircle, Mail, Phone, Building2
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const ROLES: Record<string, { label: string; color: string; icon: any; desc: string }> = {
  admin:     { label: "Admin",     color: "text-red-400 bg-red-500/15 border-red-500/30",       icon: Crown,    desc: "Tüm yetkiler — kullanıcı yönetimi dahil" },
  manager:   { label: "Yönetici", color: "text-amber-400 bg-amber-500/15 border-amber-500/30", icon: Shield,   desc: "Stok, sipariş, raporlar — kullanıcı yönetimi hariç" },
  warehouse: { label: "Depocu",   color: "text-blue-400 bg-blue-500/15 border-blue-500/30",    icon: Warehouse, desc: "Depo işlemleri ve stok hareketleri" },
  viewer:    { label: "İzleyici", color: "text-muted-foreground bg-secondary border-border",   icon: Eye,      desc: "Yalnızca görüntüleme yetkisi" },
};

function RoleBadge({ role }: { role: string }) {
  const r = ROLES[role] || ROLES.viewer;
  const Icon = r.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium ${r.color}`}>
      <Icon className="w-3 h-3" />
      {r.label}
    </span>
  );
}

const EMPTY_FORM = { name: "", email: "", role: "viewer" as const, phone: "", department: "", isActive: true };

export default function UserManagement() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);
  const [toggling, setToggling] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<any | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["/api/users", search],
    queryFn: () => {
      const params = new URLSearchParams({ limit: "100" });
      if (search) params.set("search", search);
      return fetch(`${BASE}/api/users?${params}`).then(r => r.json());
    },
  });

  const users: any[] = data?.data || [];
  const total = data?.total || 0;

  const openCreate = () => {
    setEditUser(null);
    setForm({ ...EMPTY_FORM });
    setError("");
    setShowModal(true);
  };

  const openEdit = (u: any) => {
    setEditUser(u);
    setForm({ name: u.name, email: u.email, role: u.role, phone: u.phone || "", department: u.department || "", isActive: u.isActive });
    setError("");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.email.trim()) { setError("Ad ve e-posta zorunludur."); return; }
    setSaving(true);
    setError("");
    try {
      const url = editUser ? `${BASE}/api/users/${editUser.id}` : `${BASE}/api/users`;
      const method = editUser ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "İşlem başarısız");
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setShowModal(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (u: any) => {
    setToggling(u.id);
    try {
      await fetch(`${BASE}/api/users/${u.id}/toggle`, { method: "PATCH" });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
    } finally {
      setToggling(null);
    }
  };

  const handleDelete = async (u: any) => {
    setDeleting(u.id);
    setConfirmDelete(null);
    try {
      await fetch(`${BASE}/api/users/${u.id}`, { method: "DELETE" });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
    } finally {
      setDeleting(null);
    }
  };

  const formatDate = (d: string | null) => {
    if (!d) return "Hiç giriş yapmadı";
    return new Date(d).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  };

  // Role counts
  const roleCounts = Object.keys(ROLES).reduce((acc, role) => {
    acc[role] = users.filter(u => u.role === role).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Users className="w-8 h-8 text-primary" />
            Kullanıcı Yönetimi
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">Sistem kullanıcılarını ve erişim yetkilerini yönetin</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Yeni Kullanıcı
        </button>
      </div>

      {/* Role Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Object.entries(ROLES).map(([role, meta]) => {
          const Icon = meta.icon;
          return (
            <div key={role} className={`rounded-2xl p-4 border flex flex-col gap-1 ${meta.color.includes("red") ? "border-red-500/20 bg-red-500/5" : meta.color.includes("amber") ? "border-amber-500/20 bg-amber-500/5" : meta.color.includes("blue") ? "border-blue-500/20 bg-blue-500/5" : "border-border bg-secondary/20"}`}>
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`w-4 h-4 ${meta.color.split(" ")[0]}`} />
                <span className={`text-xs font-semibold ${meta.color.split(" ")[0]}`}>{meta.label}</span>
              </div>
              <p className="text-2xl font-bold text-white">{roleCounts[role] || 0}</p>
              <p className="text-xs text-muted-foreground">{meta.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Search */}
      <div className="bg-card border border-border rounded-2xl p-4">
        <div className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-2.5 focus-within:ring-2 ring-primary/50">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            placeholder="Ad, e-posta veya departman ara..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none w-full text-sm text-white placeholder:text-muted-foreground"
          />
          {search && <button onClick={() => setSearch("")}><X className="w-4 h-4 text-muted-foreground hover:text-white" /></button>}
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <span className="text-sm text-muted-foreground">
            Toplam <span className="text-white font-semibold">{total}</span> kullanıcı
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/60 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Kullanıcı</th>
                <th className="px-4 py-3 font-medium">Departman / Telefon</th>
                <th className="px-4 py-3 font-medium">Rol</th>
                <th className="px-4 py-3 font-medium">Son Giriş</th>
                <th className="px-4 py-3 font-medium text-center">Durum</th>
                <th className="px-4 py-3 font-medium text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="p-10 text-center text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 opacity-40" />Yükleniyor...
                </td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="p-12 text-center">
                  <UserCircle className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p className="text-muted-foreground">Henüz kullanıcı eklenmemiş.</p>
                  <button onClick={openCreate} className="mt-3 text-primary text-sm hover:underline">İlk kullanıcıyı ekle</button>
                </td></tr>
              ) : users.map((u: any) => (
                <tr key={u.id} className={`hover:bg-secondary/20 transition-colors ${!u.isActive ? "opacity-50" : ""}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                        {u.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-white">{u.name}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Mail className="w-3 h-3" />{u.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {u.department && <p className="text-xs text-white flex items-center gap-1"><Building2 className="w-3 h-3 text-muted-foreground" />{u.department}</p>}
                    {u.phone && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3" />{u.phone}</p>}
                    {!u.department && !u.phone && <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDate(u.lastLoginAt)}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleToggle(u)}
                      disabled={toggling === u.id}
                      className="text-muted-foreground hover:text-white transition-colors"
                      title={u.isActive ? "Pasifleştir" : "Aktifleştir"}
                    >
                      {toggling === u.id ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : u.isActive ? (
                        <ToggleRight className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <ToggleLeft className="w-5 h-5 text-muted-foreground" />
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(u)} className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-muted-foreground hover:text-white" title="Düzenle">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setConfirmDelete(u)} className="p-1.5 rounded-lg bg-secondary hover:bg-red-500/20 transition-colors text-muted-foreground hover:text-red-400" title="Sil">
                        {deleting === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-bold text-white text-lg">{editUser ? "Kullanıcıyı Düzenle" : "Yeni Kullanıcı"}</h2>
              <button onClick={() => setShowModal(false)} className="text-muted-foreground hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Ad Soyad *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Ahmet Yılmaz"
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">E-Posta *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="ahmet@sirket.com"
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Rol *</label>
                <select
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value as any }))}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ring-primary/50"
                >
                  {Object.entries(ROLES).map(([role, { label, desc }]) => (
                    <option key={role} value={role}>{label} — {desc}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">Telefon</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                    placeholder="0555 123 4567"
                    className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">Departman</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                    placeholder="Depo, Satış..."
                    className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 ring-primary/50"
                  />
                </div>
              </div>

              {/* Role info box */}
              {form.role && ROLES[form.role] && (
                <div className={`rounded-xl p-3 border text-xs ${ROLES[form.role].color.includes("red") ? "bg-red-500/5 border-red-500/20 text-red-300" : ROLES[form.role].color.includes("amber") ? "bg-amber-500/5 border-amber-500/20 text-amber-300" : ROLES[form.role].color.includes("blue") ? "bg-blue-500/5 border-blue-500/20 text-blue-300" : "bg-secondary border-border text-muted-foreground"}`}>
                  {ROLES[form.role].desc}
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl p-3">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {error}
                </div>
              )}
            </div>
            <div className="flex gap-3 p-5 pt-0">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium text-muted-foreground hover:text-white transition-colors">
                İptal
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {editUser ? "Güncelle" : "Oluştur"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3 text-destructive">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-lg">Kullanıcıyı Sil</h3>
            </div>
            <p className="text-muted-foreground text-sm">
              <span className="text-white font-medium">{confirmDelete.name}</span> adlı kullanıcıyı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium text-muted-foreground hover:text-white transition-colors">
                İptal
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="flex-1 py-2.5 bg-destructive text-white rounded-xl text-sm font-semibold hover:bg-destructive/90 flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
