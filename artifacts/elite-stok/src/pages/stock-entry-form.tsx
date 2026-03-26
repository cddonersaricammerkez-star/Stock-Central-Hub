import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft, Save, CheckCircle2, PackagePlus, PackageMinus,
  Plus, Trash2, Search, X, FileText
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Props {
  mode: "new" | "edit";
  entryType: "in" | "out";
  receiptId?: number;
}

interface Item {
  productId: number;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: string;
}

const ENTRY_IN_TYPES = [
  { value: "purchase", label: "Alım" },
  { value: "return",   label: "İade" },
  { value: "other",    label: "Diğer" },
];

const ENTRY_OUT_TYPES = [
  { value: "sale",   label: "Satış" },
  { value: "return", label: "İade" },
  { value: "other",  label: "Diğer" },
];

export default function StockEntryForm({ mode, entryType, receiptId }: Props) {
  const [, navigate] = useLocation();
  const isIn = entryType === "in";

  const [form, setForm] = useState({
    referenceNo: "",
    warehouseId: "",
    supplierId: "",
    receiptDate: new Date().toISOString().slice(0, 10),
    entryKind: isIn ? "purchase" : "sale",
    notes: "",
  });
  const [items, setItems] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState<any>(null);

  // Product search
  const [productSearch, setProductSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/warehouses`).then(r => r.json()).then(d => setWarehouses(Array.isArray(d) ? d : []));
    fetch(`${BASE}/api/suppliers`).then(r => r.json()).then(d => setSuppliers(Array.isArray(d) ? d : (d?.data || [])));
    fetch(`${BASE}/api/products?limit=500`).then(r => r.json()).then(d => setProducts(d?.data || []));
  }, []);

  useEffect(() => {
    if (mode === "edit" && receiptId) {
      fetch(`${BASE}/api/warehouse-receipts/${receiptId}`)
        .then(r => r.json())
        .then(data => {
          setExisting(data);
          setForm({
            referenceNo: data.referenceNo || "",
            warehouseId: String(data.warehouseId || ""),
            supplierId: String(data.supplierId || ""),
            receiptDate: data.receiptDate || new Date().toISOString().slice(0, 10),
            entryKind: data.entryType || (isIn ? "purchase" : "sale"),
            notes: data.notes || "",
          });
          if (data.items) {
            setItems(data.items.map((it: any) => ({
              productId: it.productId,
              productName: it.productName || "",
              sku: it.sku || "",
              quantity: it.quantity,
              unitPrice: it.unitPrice || "",
            })));
          }
        });
    }
  }, [mode, receiptId]);

  const filteredProducts = products.filter(p =>
    !productSearch || p.name?.toLowerCase().includes(productSearch.toLowerCase()) || p.sku?.toLowerCase().includes(productSearch.toLowerCase())
  ).slice(0, 30);

  const addProduct = (p: any) => {
    if (items.find(i => i.productId === p.id)) {
      setProductSearch("");
      setShowSearch(false);
      return;
    }
    setItems(prev => [...prev, {
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      quantity: 1,
      unitPrice: p.purchasePrice ? String(p.purchasePrice) : "",
    }]);
    setProductSearch("");
    setShowSearch(false);
  };

  const updateItem = (idx: number, field: keyof Item, value: any) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  };

  const removeItem = (idx: number) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const buildPayload = (status: string) => ({
    receiptType: entryType,
    module: "stock",
    referenceNo: form.referenceNo || null,
    warehouseId: Number(form.warehouseId),
    supplierId: form.supplierId ? Number(form.supplierId) : null,
    receiptDate: form.receiptDate,
    entryType: form.entryKind,
    status,
    notes: form.notes || null,
    items: items.map(it => ({
      productId: it.productId,
      quantity: it.quantity,
      unitPrice: it.unitPrice || null,
    })),
  });

  const save = async (status: string) => {
    if (!form.warehouseId) { alert("Lütfen depo seçiniz."); return; }
    if (items.length === 0) { alert("En az bir ürün ekleyin."); return; }
    setSaving(true);
    try {
      const url = mode === "edit" ? `${BASE}/api/warehouse-receipts/${receiptId}` : `${BASE}/api/warehouse-receipts`;
      const method = mode === "edit" ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(status)),
      });
      if (!res.ok) throw new Error(await res.text());
      navigate(isIn ? "/stock-entries/in" : "/stock-entries/out");
    } catch (e) {
      alert("Kaydedilirken hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const isConfirmed = existing?.status === "confirmed";
  const Icon = isIn ? PackagePlus : PackageMinus;
  const accentCls = isIn ? "text-emerald-400" : "text-orange-400";
  const entryTypes = isIn ? ENTRY_IN_TYPES : ENTRY_OUT_TYPES;

  const totalQty = items.reduce((s, it) => s + Number(it.quantity || 0), 0);
  const totalValue = items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.unitPrice || 0), 0);

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(isIn ? "/stock-entries/in" : "/stock-entries/out")}
            className="p-2 rounded-xl hover:bg-secondary/60 transition-colors text-muted-foreground hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
            <Icon className={`w-5 h-5 ${accentCls}`} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">
              {mode === "new" ? "Yeni" : "Düzenle"} — Stok {isIn ? "Giriş" : "Çıkış"} Fişi
            </h1>
            {existing && (
              <p className="text-xs font-mono text-primary mt-0.5">{existing.receiptNo}</p>
            )}
          </div>
        </div>

        {!isConfirmed && (
          <div className="flex items-center gap-2">
            <button onClick={() => save("draft")} disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm font-semibold text-white hover:bg-secondary transition-colors">
              <Save className="w-4 h-4" />
              Taslak Kaydet
            </button>
            <button onClick={() => save("confirmed")} disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-600/20">
              <CheckCircle2 className="w-4 h-4" />
              Onayla & Kaydet
            </button>
          </div>
        )}

        {isConfirmed && (
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-sm font-semibold">
            ✓ Onaylandı — Stok güncellendi
          </span>
        )}
      </div>

      {/* Fiş Bilgileri */}
      <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-5">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Fiş Bilgileri</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* İrsaliye / Fatura No */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              İrsaliye / Fatura No
            </label>
            <input
              value={form.referenceNo}
              onChange={e => setForm(f => ({ ...f, referenceNo: e.target.value }))}
              disabled={isConfirmed}
              placeholder="Örn: FAT-2024-001, İRS-0045..."
              className="bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            />
          </div>

          {/* Tarih */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tarih *</label>
            <input
              type="date"
              value={form.receiptDate}
              onChange={e => setForm(f => ({ ...f, receiptDate: e.target.value }))}
              disabled={isConfirmed}
              className="bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            />
          </div>

          {/* Giriş Türü */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{isIn ? "Giriş" : "Çıkış"} Türü</label>
            <select
              value={form.entryKind}
              onChange={e => setForm(f => ({ ...f, entryKind: e.target.value }))}
              disabled={isConfirmed}
              className="bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            >
              {entryTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>

          {/* Depo */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{isIn ? "Giriş" : "Çıkış"} Deposu *</label>
            <select
              value={form.warehouseId}
              onChange={e => setForm(f => ({ ...f, warehouseId: e.target.value }))}
              disabled={isConfirmed}
              className="bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            >
              <option value="">— Seçiniz —</option>
              {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>

          {/* Tedarikçi (only for entries) */}
          {isIn && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tedarikçi</label>
              <select
                value={form.supplierId}
                onChange={e => setForm(f => ({ ...f, supplierId: e.target.value }))}
                disabled={isConfirmed}
                className="bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
              >
                <option value="">— Seçiniz —</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}

          {/* Not */}
          <div className={`flex flex-col gap-1.5 ${isIn ? "lg:col-span-1" : "lg:col-span-2"}`}>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Not</label>
            <input
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              disabled={isConfirmed}
              placeholder="Açıklama..."
              className="bg-background border border-border rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            />
          </div>
        </div>
      </div>

      {/* Ürünler */}
      <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Ürünler</h2>
          {!isConfirmed && (
            <button
              onClick={() => setShowSearch(s => !s)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20 text-primary text-sm font-semibold hover:bg-primary/20 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Ürün Ekle
            </button>
          )}
        </div>

        {/* Product search panel */}
        {showSearch && !isConfirmed && (
          <div className="border border-border rounded-xl bg-background overflow-hidden">
            <div className="flex items-center gap-2 p-3 border-b border-border">
              <Search className="w-4 h-4 text-muted-foreground shrink-0" />
              <input
                autoFocus
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                placeholder="SKU veya ürün adı ile ara..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-muted-foreground focus:outline-none"
              />
              <button onClick={() => { setShowSearch(false); setProductSearch(""); }}
                className="p-1 rounded hover:bg-secondary/60 text-muted-foreground hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-52 overflow-y-auto divide-y divide-border">
              {filteredProducts.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground text-center">Ürün bulunamadı.</p>
              ) : filteredProducts.map(p => (
                <button
                  key={p.id}
                  onClick={() => addProduct(p)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-secondary/40 transition-colors text-left"
                >
                  <div>
                    <span className="font-medium text-white text-sm">{p.name}</span>
                    <span className="ml-2 text-xs font-mono text-muted-foreground">{p.sku}</span>
                  </div>
                  {items.find(i => i.productId === p.id) && (
                    <span className="text-xs text-emerald-400 font-semibold">Eklendi</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Items table */}
        {items.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Ürün</th>
                  <th className="px-4 py-2.5 text-right font-semibold w-28">Miktar</th>
                  <th className="px-4 py-2.5 text-right font-semibold w-36">
                    {isIn ? "Alış Fiyatı (₺)" : "Çıkış Fiyatı (₺)"}
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold w-32">Toplam</th>
                  {!isConfirmed && <th className="px-4 py-2.5 w-10"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((it, idx) => (
                  <tr key={idx} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-white">{it.productName}</div>
                      <div className="text-xs font-mono text-muted-foreground">{it.sku}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <input
                        type="number"
                        min="1"
                        value={it.quantity}
                        onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                        disabled={isConfirmed}
                        className="w-20 text-right bg-secondary/40 border border-border rounded-lg px-2 py-1 text-white text-sm focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={it.unitPrice}
                        onChange={e => updateItem(idx, "unitPrice", e.target.value)}
                        disabled={isConfirmed}
                        placeholder="0.00"
                        className="w-28 text-right bg-secondary/40 border border-border rounded-lg px-2 py-1 text-white text-sm focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-white">
                      {(Number(it.quantity || 0) * Number(it.unitPrice || 0)).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                    </td>
                    {!isConfirmed && (
                      <td className="px-4 py-2.5 text-center">
                        <button onClick={() => removeItem(idx)}
                          className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="border border-dashed border-border rounded-xl p-8 text-center text-muted-foreground text-sm">
            Henüz ürün eklenmedi. "Ürün Ekle" butonuna tıklayın.
          </div>
        )}

        {/* Totals */}
        {items.length > 0 && (
          <div className="flex items-center justify-end gap-6 pt-3 border-t border-border">
            <div className="text-sm text-muted-foreground">
              Toplam Adet: <strong className="text-white">{totalQty.toLocaleString("tr-TR")}</strong>
            </div>
            <div className="text-sm text-muted-foreground">
              Toplam Tutar: <strong className={`text-lg ${isIn ? "text-emerald-400" : "text-orange-400"}`}>
                {totalValue.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
              </strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
