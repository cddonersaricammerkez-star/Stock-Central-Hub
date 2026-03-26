import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft, Save, Plus, Trash2, PackagePlus, PackageMinus,
  Loader2, Search, X, ArrowRight
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const ENTRY_TYPES_IN  = ["purchase", "return", "count", "transfer", "other"] as const;
const ENTRY_TYPES_OUT = ["sale",     "return", "count", "transfer", "other"] as const;
const ENTRY_LABELS: Record<string, string> = {
  purchase: "Alım", return: "İade", count: "Sayım",
  transfer: "Transfer", other: "Diğer", sale: "Satış",
};

const labelCls = "block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5";
const inputCls = "w-full px-3 py-2.5 rounded-xl border border-border bg-input text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition";
const selectCls = `${inputCls} cursor-pointer`;

interface Item { productId: number; productName: string; productSku: string; quantity: number; unitPrice: string; notes: string; }

interface Props {
  mode: "new" | "edit";
  receiptType: "in" | "out";
  receiptId?: number;
}

export default function WarehouseReceiptForm({ mode, receiptType, receiptId }: Props) {
  const [, navigate] = useLocation();
  const isIn = receiptType === "in";

  const [form, setForm] = useState({
    warehouseId: "",
    targetWarehouseId: "",
    supplierId: "",
    receiptDate: new Date().toISOString().slice(0, 10),
    entryType: isIn ? "purchase" : "sale",
    status: "draft",
    notes: "",
  });
  const [items, setItems] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [suppliers, setSuppliers]   = useState<any[]>([]);
  const [products, setProducts]     = useState<any[]>([]);
  const [receiptNo, setReceiptNo]   = useState<string>("");
  const [saving, setSaving]         = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [showProductSearch, setShowProductSearch] = useState(false);

  const isTransfer = form.entryType === "transfer";

  useEffect(() => {
    Promise.all([
      fetch(`${BASE}/api/warehouses`).then(r => r.json()),
      fetch(`${BASE}/api/suppliers`).then(r => r.json()),
      fetch(`${BASE}/api/products?limit=200`).then(r => r.json()),
    ]).then(([wh, sup, prod]) => {
      setWarehouses(Array.isArray(wh) ? wh : []);
      setSuppliers(Array.isArray(sup) ? sup : []);
      // Products API returns { data: [...], total, ... } — extract the array
      const prodArr = Array.isArray(prod) ? prod : (prod?.data || []);
      setProducts(prodArr);
    });

    if (mode === "edit" && receiptId) {
      fetch(`${BASE}/api/warehouse-receipts/${receiptId}`)
        .then(r => r.json())
        .then(d => {
          setReceiptNo(d.receiptNo || "");
          setForm({
            warehouseId: String(d.warehouseId || ""),
            targetWarehouseId: String(d.targetWarehouseId || ""),
            supplierId: String(d.supplierId || ""),
            receiptDate: d.receiptDate?.slice(0, 10) || new Date().toISOString().slice(0, 10),
            entryType: d.entryType || (isIn ? "purchase" : "sale"),
            status: d.status || "draft",
            notes: d.notes || "",
          });
          setItems((d.items || []).map((it: any) => ({
            productId: it.productId,
            productName: it.productName || "",
            productSku: it.productSku || "",
            quantity: it.quantity,
            unitPrice: it.unitPrice || "",
            notes: it.notes || "",
          })));
        });
    }
  }, []);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const addProduct = (p: any) => {
    if (items.some(it => it.productId === p.id)) return;
    setItems(prev => [...prev, {
      productId: p.id,
      productName: p.name,
      productSku: p.sku,
      quantity: 1,
      unitPrice: p.purchasePrice || p.salePrice || "",
      notes: "",
    }]);
    setProductSearch("");
    setShowProductSearch(false);
  };

  const updateItem = (idx: number, k: keyof Item, v: any) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [k]: v } : it));
  };

  const removeItem = (idx: number) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const totalQty   = items.reduce((s, it) => s + Number(it.quantity), 0);
  const totalValue = items.reduce((s, it) => s + (Number(it.quantity) * Number(it.unitPrice || 0)), 0);

  const filteredProducts = products.filter(p => {
    const s = productSearch.toLowerCase();
    return !s || p.name?.toLowerCase().includes(s) || p.sku?.toLowerCase().includes(s);
  }).slice(0, 10);

  const handleSave = async (statusOverride?: string) => {
    if (!form.warehouseId) return alert("Depo seçiniz.");
    if (isTransfer && !form.targetWarehouseId) return alert(isIn ? "Kaynak depo seçiniz." : "Hedef depo seçiniz.");
    if (items.length === 0) return alert("En az bir ürün eklemelisiniz.");
    setSaving(true);
    try {
      const body = {
        receiptType,
        warehouseId: form.warehouseId,
        targetWarehouseId: isTransfer ? (form.targetWarehouseId || null) : null,
        supplierId: !isTransfer ? (form.supplierId || null) : null,
        receiptDate: form.receiptDate,
        entryType: form.entryType,
        status: statusOverride || form.status,
        notes: form.notes || null,
        items: items.map(it => ({
          productId: it.productId,
          quantity: Number(it.quantity),
          unitPrice: it.unitPrice || null,
          notes: it.notes || null,
        })),
      };
      const url = mode === "edit" ? `${BASE}/api/warehouse-receipts/${receiptId}` : `${BASE}/api/warehouse-receipts`;
      const res = await fetch(url, {
        method: mode === "edit" ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Kayıt başarısız");
      navigate(isIn ? "/warehouse-receipts/in" : "/warehouse-receipts/out");
    } catch (e) {
      alert("Kayıt sırasında hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const Title = isIn ? "Depo Giriş Fişi" : "Depo Çıkış Fişi";
  const Icon  = isIn ? PackagePlus : PackageMinus;
  const accentColor = isIn ? "text-emerald-400" : "text-orange-400";
  const backPath = isIn ? "/warehouse-receipts/in" : "/warehouse-receipts/out";

  // Warehouses available for source/target (exclude the selected main warehouse)
  const otherWarehouses = warehouses.filter(w => String(w.id) !== form.warehouseId);

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(backPath)} className="p-2 rounded-xl border border-border hover:bg-secondary/60 text-muted-foreground hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
              <Icon className={`w-5 h-5 ${accentColor}`} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">
                {mode === "edit" ? receiptNo : `Yeni ${Title}`}
              </h1>
              <p className="text-xs text-muted-foreground">{Title} {mode === "edit" ? "— Düzenleme" : "— Yeni Fiş"}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSave("draft")}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm font-semibold hover:bg-secondary/70 text-white transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Taslak Kaydet
          </button>
          <button
            onClick={() => handleSave("confirmed")}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/25"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Onayla & Kaydet
          </button>
        </div>
      </div>

      {/* Fiş Bilgileri */}
      <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Fiş Bilgileri</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {receiptNo && (
            <div>
              <label className={labelCls}>Fiş No</label>
              <div className="h-10 flex items-center px-3 rounded-xl border border-border bg-secondary/30 font-mono text-sm text-primary font-semibold">{receiptNo}</div>
            </div>
          )}
          <div>
            <label className={labelCls}>Tarih *</label>
            <input type="date" value={form.receiptDate} onChange={e => set("receiptDate", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{isIn ? "Giriş Türü" : "Çıkış Türü"}</label>
            <select value={form.entryType} onChange={e => set("entryType", e.target.value)} className={selectCls}>
              {(isIn ? ENTRY_TYPES_IN : ENTRY_TYPES_OUT).map(t => (
                <option key={t} value={t}>{ENTRY_LABELS[t]}</option>
              ))}
            </select>
          </div>

          {/* Transfer layout: show warehouses in a from→to layout */}
          {isTransfer ? (
            <div className="md:col-span-3">
              <label className={labelCls}>Depo Transferi *</label>
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground/70 mb-1 block">{isIn ? "Hedef Depo (Bu Depo)" : "Kaynak Depo (Bu Depo)"}</label>
                  <select value={form.warehouseId} onChange={e => set("warehouseId", e.target.value)} className={selectCls}>
                    <option value="">— Seçiniz —</option>
                    {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col items-center gap-1 pt-5">
                  <ArrowRight className={`w-5 h-5 ${isIn ? "rotate-180 text-emerald-400" : "text-orange-400"}`} />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground/70 mb-1 block">{isIn ? "Kaynak Depo" : "Hedef Depo"}</label>
                  <select value={form.targetWarehouseId} onChange={e => set("targetWarehouseId", e.target.value)} className={selectCls}>
                    <option value="">— Seçiniz —</option>
                    {warehouses
                      .filter(w => String(w.id) !== form.warehouseId)
                      .map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className={labelCls}>Depo *</label>
                <select value={form.warehouseId} onChange={e => set("warehouseId", e.target.value)} className={selectCls}>
                  <option value="">— Seçiniz —</option>
                  {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              {isIn && (
                <div>
                  <label className={labelCls}>Tedarikçi</label>
                  <select value={form.supplierId} onChange={e => set("supplierId", e.target.value)} className={selectCls}>
                    <option value="">— Seçiniz —</option>
                    {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
            </>
          )}
        </div>
        <div>
          <label className={labelCls}>Not</label>
          <textarea
            value={form.notes}
            onChange={e => set("notes", e.target.value)}
            rows={2}
            className={`${inputCls} resize-none`}
            placeholder="Fiş açıklaması..."
          />
        </div>
      </div>

      {/* Ürün Listesi */}
      <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Ürünler</h2>
          <button
            type="button"
            onClick={() => setShowProductSearch(v => !v)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border bg-secondary/40 text-xs font-semibold hover:bg-secondary/70 text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Ürün Ekle
          </button>
        </div>

        {/* Product search panel */}
        {showProductSearch && (
          <div className="flex flex-col gap-2 border border-primary/30 rounded-xl p-3 bg-secondary/20">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  autoFocus
                  value={productSearch}
                  onChange={e => setProductSearch(e.target.value)}
                  placeholder="Ürün adı veya SKU ile ara..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-primary/50 bg-secondary/40 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <button
                type="button"
                onClick={() => { setShowProductSearch(false); setProductSearch(""); }}
                className="p-2 rounded-xl text-muted-foreground hover:text-white hover:bg-secondary/60 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto rounded-xl border border-border bg-card divide-y divide-border">
              {filteredProducts.length === 0 ? (
                <div className="px-4 py-3 text-sm text-muted-foreground text-center">
                  {products.length === 0 ? "Ürünler yükleniyor..." : "Ürün bulunamadı."}
                </div>
              ) : filteredProducts.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProduct(p)}
                  disabled={items.some(it => it.productId === p.id)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-secondary/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-left"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{p.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{p.sku}</div>
                  </div>
                  {items.some(it => it.productId === p.id) ? (
                    <span className="text-xs text-muted-foreground bg-secondary/60 px-2 py-0.5 rounded-md">Eklendi</span>
                  ) : (
                    <span className="text-xs text-primary opacity-0 group-hover:opacity-100">
                      <Plus className="w-4 h-4" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Items table */}
        {items.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-border rounded-xl text-muted-foreground text-sm">
            Henüz ürün eklenmedi. "Ürün Ekle" butonuna tıklayın.
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full text-sm text-left">
                <thead className="bg-secondary/60 text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Ürün</th>
                    <th className="px-4 py-3 font-semibold w-28 text-right">Miktar</th>
                    <th className="px-4 py-3 font-semibold w-36 text-right">Birim Fiyat (₺)</th>
                    <th className="px-4 py-3 font-semibold w-32 text-right">Toplam (₺)</th>
                    <th className="px-4 py-3 font-semibold w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((it, idx) => (
                    <tr key={idx} className="hover:bg-secondary/10">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-white">{it.productName}</div>
                        <div className="text-xs text-muted-foreground font-mono">{it.productSku}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number" min="1" value={it.quantity}
                          onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                          className="w-full text-right px-2 py-1.5 rounded-lg border border-border bg-secondary/40 text-white text-sm focus:outline-none focus:ring-1 focus:ring-primary/50"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number" min="0" step="0.0001" value={it.unitPrice} placeholder="0.0000"
                          onChange={e => updateItem(idx, "unitPrice", e.target.value)}
                          className="w-full text-right px-2 py-1.5 rounded-lg border border-border bg-secondary/40 text-white text-sm focus:outline-none focus:ring-1 focus:ring-primary/50"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-primary">
                        ₺{(Number(it.quantity) * Number(it.unitPrice || 0)).toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="bg-secondary/30 border border-border rounded-xl px-6 py-4 flex gap-8 text-sm">
                <div className="text-center">
                  <div className="text-xs text-muted-foreground mb-1">Ürün Sayısı</div>
                  <div className="text-xl font-bold text-white">{items.length}</div>
                </div>
                <div className="text-center">
                  <div className="text-xs text-muted-foreground mb-1">Toplam Adet</div>
                  <div className="text-xl font-bold text-white">{totalQty.toLocaleString("tr-TR")}</div>
                </div>
                {totalValue > 0 && (
                  <div className="text-center">
                    <div className="text-xs text-muted-foreground mb-1">Toplam Tutar</div>
                    <div className="text-xl font-bold text-primary">₺{totalValue.toFixed(2)}</div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
