import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Trash2, Save, ArrowLeft, Search, X, ShoppingCart,
  MapPin, User, Warehouse, StickyNote, Loader2, Package, AlertCircle,
  Printer, FileText, CheckCircle2
} from "lucide-react";
import { PLATFORMS } from "./orders-list";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface OrderItem {
  productId: number;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

function ProductSearchRow({
  onAdd,
  existingIds,
}: {
  onAdd: (item: Omit<OrderItem, "quantity">) => void;
  existingIds: number[];
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data } = useQuery<any>({
    queryKey: ["products-search", query],
    queryFn: () =>
      fetch(`${BASE}/api/products?limit=20&page=1${query ? `&search=${encodeURIComponent(query)}` : ""}`)
        .then(r => r.json()),
    enabled: open,
  });

  const products: any[] = data?.data ?? [];

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 border border-dashed border-border rounded-xl px-4 py-3 bg-secondary/10 hover:bg-secondary/20 transition-colors">
        <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        <input
          type="text"
          placeholder="Ürün adı veya SKU ile ara, ekle..."
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
        />
        {query && <button onClick={() => setQuery("")}><X className="w-3.5 h-3.5 text-muted-foreground" /></button>}
      </div>
      {open && products.length > 0 && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
          {products.filter(p => !existingIds.includes(p.id)).slice(0, 8).map(p => (
            <button
              key={p.id}
              onClick={() => {
                onAdd({ productId: p.id, productName: p.name, sku: p.sku, unitPrice: Number(p.salePrice || 0) });
                setQuery("");
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-secondary/60 transition-colors text-left border-b border-border/50 last:border-0"
            >
              <div>
                <div className="text-sm font-medium text-white">{p.name}</div>
                <div className="text-xs text-muted-foreground font-mono">{p.sku}</div>
              </div>
              <div className="text-sm font-semibold text-primary">₺{Number(p.salePrice || 0).toFixed(2)}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrderForm({ orderId }: { orderId?: number }) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  // Form state
  const [platform, setPlatform] = useState("manual");
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<OrderItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const isEdit = !!orderId;

  // Load warehouses
  const { data: warehousesData } = useQuery<any[]>({
    queryKey: ["warehouses"],
    queryFn: () => fetch(`${BASE}/api/warehouses`).then(r => r.json()),
  });
  const warehouses: any[] = warehousesData ?? [];

  // Load existing order if edit
  const { data: existingOrder } = useQuery<any>({
    queryKey: ["order", orderId],
    queryFn: () => fetch(`${BASE}/api/orders/${orderId}`).then(r => r.json()),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingOrder) {
      setPlatform(existingOrder.platform);
      setCustomerName(existingOrder.customerName ?? "");
      setCustomerAddress(existingOrder.customerAddress ?? "");
      setWarehouseId(existingOrder.warehouseId ?? "");
      setNotes(existingOrder.notes ?? "");
      setItems(existingOrder.items.map((i: any) => ({
        productId: i.productId,
        productName: i.productName,
        sku: i.sku,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
      })));
    }
  }, [existingOrder]);

  const addItem = (item: Omit<OrderItem, "quantity">) => {
    setItems(prev => [...prev, { ...item, quantity: 1 }]);
  };

  const updateItem = (idx: number, field: keyof OrderItem, value: any) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  };

  const removeItem = (idx: number) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const total = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);

  const validate = () => {
    const errs: string[] = [];
    if (!customerName.trim()) errs.push("Müşteri adı zorunludur.");
    if (items.length === 0) errs.push("En az bir ürün eklenmelidir.");
    if (items.some(it => it.quantity < 1)) errs.push("Ürün miktarları 1'den az olamaz.");
    if (items.some(it => it.unitPrice < 0)) errs.push("Birim fiyat 0'dan küçük olamaz.");
    return errs;
  };

  const handleSave = async () => {
    const errs = validate();
    if (errs.length) { setErrors(errs); return; }
    setErrors([]);
    setSaving(true);
    try {
      const body = {
        platform,
        customerName,
        customerAddress,
        warehouseId: warehouseId || null,
        notes,
        items: items.map(it => ({
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
      };
      const res = await fetch(
        isEdit ? `${BASE}/api/orders/${orderId}` : `${BASE}/api/orders`,
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) throw new Error("Kaydedilemedi");
      qc.invalidateQueries({ queryKey: ["orders"] });
      navigate("/orders");
    } catch (e) {
      setErrors(["Kayıt sırasında hata oluştu. Lütfen tekrar deneyin."]);
    } finally {
      setSaving(false);
    }
  };

  // Auto order number display
  const orderNo = isEdit && existingOrder ? existingOrder.orderNo : "Otomatik";
  const today = new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      {/* Breadcrumb / Back */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate("/orders")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Siparişlere Dön
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25 disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isEdit ? "Güncelle" : "Siparişi Kaydet"}
          </button>
        </div>
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex gap-3 items-start animate-in slide-in-from-top-2 duration-200">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            {errors.map((e, i) => <span key={i} className="text-sm text-red-300">{e}</span>)}
          </div>
        </div>
      )}

      {/* ─── FİŞ KARTI ──────────────────────────────────────────── */}
      <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">

        {/* Fiş Header */}
        <div className="bg-gradient-to-r from-primary/20 via-primary/10 to-transparent border-b border-border px-8 py-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center">
                <ShoppingCart className="w-6 h-6 text-primary" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground font-semibold uppercase tracking-widest mb-1">
                  {isEdit ? "Sipariş Düzenle" : "Yeni Sipariş Fişi"}
                </div>
                <h1 className="text-2xl font-bold text-white">
                  {isEdit ? existingOrder?.orderNo : "Sipariş Oluştur"}
                </h1>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Tarih</div>
              <div className="text-sm font-semibold text-white mt-1">{today}</div>
              <div className="text-xs text-muted-foreground mt-1">No: {orderNo}</div>
            </div>
          </div>
        </div>

        {/* Platform Seçimi */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <FileText className="w-3.5 h-3.5" /> Platform
          </div>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map(p => (
              <button
                key={p.key}
                onClick={() => setPlatform(p.key)}
                className="px-5 py-2 rounded-xl text-sm font-bold border transition-all"
                style={
                  platform === p.key
                    ? { background: p.color, color: p.textDark ? "#111" : "#fff", borderColor: p.color, boxShadow: `0 4px 14px ${p.color}55` }
                    : { background: `${p.color}15`, color: p.color, borderColor: `${p.color}40` }
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Müşteri Bilgileri */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
            <User className="w-3.5 h-3.5" /> Müşteri Bilgileri
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Müşteri Adı */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Ad Soyad *</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="Müşteri adı girin..."
                  className="w-full pl-10 pr-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary focus:bg-secondary/40 outline-none transition-colors"
                />
              </div>
            </div>
            {/* Depo */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Sipariş Deposu</label>
              <div className="relative">
                <Warehouse className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <select
                  value={warehouseId}
                  onChange={e => setWarehouseId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full pl-10 pr-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none appearance-none transition-colors"
                >
                  <option value="">Depo seçin (opsiyonel)</option>
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} – {w.city}</option>
                  ))}
                </select>
              </div>
            </div>
            {/* Adres — tam genişlik */}
            <div className="md:col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Teslimat Adresi
              </label>
              <textarea
                value={customerAddress}
                onChange={e => setCustomerAddress(e.target.value)}
                placeholder="Sokak, mahalle, ilçe, şehir..."
                rows={3}
                className="w-full px-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary focus:bg-secondary/40 outline-none resize-none transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Ürünler */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
            <Package className="w-3.5 h-3.5" /> Sipariş Kalemleri
          </div>

          {items.length > 0 && (
            <div className="rounded-xl border border-border overflow-hidden mb-4">
              <table className="w-full text-sm">
                <thead className="bg-secondary/60">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Ürün</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">SKU</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground w-24">Adet</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-32">Birim Fiyat</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-32">Toplam</th>
                    <th className="px-4 py-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-4 py-3 font-medium text-white">{item.productName}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{item.sku}</td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={e => updateItem(idx, "quantity", Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-20 mx-auto block text-center bg-secondary/40 border border-border rounded-lg px-2 py-1.5 text-sm focus:border-primary outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₺</span>
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={item.unitPrice}
                            onChange={e => updateItem(idx, "unitPrice", parseFloat(e.target.value) || 0)}
                            className="w-28 text-right pl-6 pr-2 py-1.5 bg-secondary/40 border border-border rounded-lg text-sm focus:border-primary outline-none"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-primary">
                        ₺{(item.quantity * item.unitPrice).toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => removeItem(idx)}
                          className="p-1.5 hover:bg-red-500/20 rounded-lg text-muted-foreground hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Product search / add */}
          <ProductSearchRow
            onAdd={addItem}
            existingIds={items.map(it => it.productId)}
          />

          {items.length === 0 && (
            <div className="mt-4 p-6 text-center text-muted-foreground text-sm rounded-xl border border-dashed border-border/60">
              <Package className="w-10 h-10 mx-auto mb-2 opacity-20" />
              <p>Henüz ürün eklenmedi. Yukarıdan ürün arayıp ekleyin.</p>
            </div>
          )}
        </div>

        {/* Notlar */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <StickyNote className="w-3.5 h-3.5" /> Sipariş Notları
          </div>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Müşteri isteği, özel talimat veya iç not girin..."
            rows={2}
            className="w-full px-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary focus:bg-secondary/40 outline-none resize-none transition-colors"
          />
        </div>

        {/* Fiş Altbilgi — Toplam */}
        <div className="px-8 py-6 bg-secondary/10">
          <div className="flex items-end justify-between">
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">{items.length}</span> kalem ·{" "}
              <span className="font-medium">{items.reduce((s, it) => s + it.quantity, 0)}</span> adet ürün
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground mb-1">Genel Toplam</div>
              <div className="text-3xl font-extrabold text-primary tracking-tight">
                ₺{total.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-border/60">
            <button
              onClick={() => navigate("/orders")}
              className="px-5 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-secondary/60 transition-colors"
            >
              İptal
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              {isEdit ? "Siparişi Güncelle" : "Siparişi Kaydet"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
