import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Save, Loader2, AlertCircle, FileText,
  Building2, User, MapPin, StickyNote, CheckCircle2,
  Plus, Trash2, Package, TrendingDown, TrendingUp,
  Calendar, Link2, Hash, ChevronDown, Search,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const TODAY = new Date().toISOString().slice(0, 10);
const VAT_RATES = [0, 1, 10, 20];

interface FaturaItem {
  productId: number | null;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
}

interface Props {
  faturaId?: number;
}

export default function FaturaForm({ faturaId }: Props) {
  const [, navigate] = useLocation();
  const search = useSearch();
  const searchParams = new URLSearchParams(search);
  const defaultType = searchParams.get("type") || "satis";
  const qc = useQueryClient();
  const isEdit = !!faturaId;

  // --- Form state ---
  const [invoiceType, setInvoiceType] = useState<"alis" | "satis">(defaultType as "alis" | "satis");
  const [status, setStatus] = useState("taslak");
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [orderId, setOrderId] = useState<number | "">("");
  const [invoiceDate, setInvoiceDate] = useState(TODAY);
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<FaturaItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(!isEdit);
  const [existingNo, setExistingNo] = useState("");
  const [existingStatus, setExistingStatus] = useState("taslak");
  const [productSearch, setProductSearch] = useState("");
  const [productSearchOpen, setProductSearchOpen] = useState<number | null>(null);
  const [orderDropdownOpen, setOrderDropdownOpen] = useState(false);

  // --- Fetch existing fatura (edit mode) ---
  const { data: existingData } = useQuery<any>({
    queryKey: ["fatura-detail", faturaId],
    queryFn: () => fetch(`${BASE}/api/invoices/${faturaId}`).then(r => r.json()),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!existingData || loaded) return;
    setInvoiceType(existingData.invoiceType as "alis" | "satis");
    setStatus(existingData.status);
    setSupplierId(existingData.supplierId ?? "");
    setCustomerName(existingData.customerName ?? "");
    setCustomerAddress(existingData.customerAddress ?? "");
    setOrderId(existingData.orderId ?? "");
    setInvoiceDate(existingData.invoiceDate?.slice(0, 10) ?? TODAY);
    setDueDate(existingData.dueDate?.slice(0, 10) ?? "");
    setNotes(existingData.notes ?? "");
    setExistingNo(existingData.invoiceNo ?? "");
    setExistingStatus(existingData.status ?? "taslak");
    setItems(
      (existingData.items ?? []).map((i: any) => ({
        productId: i.productId ?? null,
        productName: i.productName ?? "",
        sku: i.sku ?? "",
        quantity: Number(i.quantity),
        unitPrice: Number(i.unitPrice),
        vatRate: Number(i.vatRate),
      }))
    );
    setLoaded(true);
  }, [existingData, loaded]);

  // --- Fetch suppliers ---
  const { data: suppliersData } = useQuery<any[]>({
    queryKey: ["suppliers"],
    queryFn: () => fetch(`${BASE}/api/suppliers`).then(r => r.json()),
  });
  const suppliers: any[] = suppliersData ?? [];

  // --- Fetch processing orders (for satış) ---
  const { data: ordersData } = useQuery<any>({
    queryKey: ["orders-for-fatura"],
    queryFn: () => fetch(`${BASE}/api/orders?limit=100`).then(r => r.json()),
    enabled: invoiceType === "satis",
  });
  const orders: any[] = ordersData?.data ?? [];

  // --- Fetch products for search ---
  const { data: productsData } = useQuery<any>({
    queryKey: ["products-for-fatura"],
    queryFn: () => fetch(`${BASE}/api/products?limit=500`).then(r => r.json()),
  });
  const allProducts: any[] = productsData?.data ?? [];

  const filteredProducts = allProducts.filter(p =>
    !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase()) || (p.sku || "").toLowerCase().includes(productSearch.toLowerCase())
  ).slice(0, 20);

  const isLocked = existingStatus === "odendi" || existingStatus === "iptal";

  // --- Item management ---
  const addItem = () => {
    setItems(prev => [...prev, { productId: null, productName: "", sku: "", quantity: 1, unitPrice: 0, vatRate: 20 }]);
  };

  const removeItem = (idx: number) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const updateItem = (idx: number, field: keyof FaturaItem, value: any) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  };

  const selectProduct = (idx: number, product: any) => {
    setItems(prev => prev.map((it, i) => i === idx ? {
      ...it,
      productId: product.id,
      productName: product.name,
      sku: product.sku || "",
      unitPrice: Number(product.purchasePrice || product.salePrice || 0),
    } : it));
    setProductSearchOpen(null);
    setProductSearch("");
  };

  const handleOrderSelect = (order: any) => {
    setOrderId(order.id);
    setCustomerName(order.customerName ?? "");
    setCustomerAddress(order.customerAddress ?? "");
    if (order.items && order.items.length > 0) {
      setItems(order.items.map((i: any) => ({
        productId: i.productId ?? null,
        productName: i.productName ?? "",
        sku: i.sku ?? "",
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice ?? 0),
        vatRate: 20,
      })));
    }
    setOrderDropdownOpen(false);
  };

  // --- Totals ---
  const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
  const vatTotal = items.reduce((s, it) => s + it.quantity * it.unitPrice * (it.vatRate / 100), 0);
  const grandTotal = subtotal + vatTotal;

  // --- Validation ---
  const validate = () => {
    const errs: string[] = [];
    if (invoiceType === "alis" && !supplierId) errs.push("Alış faturası için tedarikçi seçilmelidir.");
    if (invoiceType === "satis" && !customerName.trim()) errs.push("Satış faturası için müşteri adı girilmelidir.");
    if (items.length === 0) errs.push("En az bir kalem eklenmelidir.");
    items.forEach((it, i) => {
      if (!it.productName.trim()) errs.push(`${i + 1}. kalemde ürün adı boş olamaz.`);
      if (it.quantity <= 0) errs.push(`${i + 1}. kalemde miktar sıfırdan büyük olmalıdır.`);
      if (it.unitPrice < 0) errs.push(`${i + 1}. kalemde birim fiyat negatif olamaz.`);
    });
    return errs;
  };

  const handleSave = async (saveStatus: string) => {
    const errs = validate();
    if (errs.length) { setErrors(errs); return; }
    setErrors([]);
    setSaving(true);
    try {
      const body = {
        invoiceType,
        status: saveStatus,
        supplierId: supplierId || null,
        customerName: customerName || null,
        customerAddress: customerAddress || null,
        orderId: orderId || null,
        invoiceDate,
        dueDate: dueDate || null,
        notes,
        items: items.map(it => ({
          productId: it.productId,
          productName: it.productName,
          sku: it.sku,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          vatRate: it.vatRate,
        })),
      };

      const url = isEdit ? `${BASE}/api/invoices/${faturaId}` : `${BASE}/api/invoices`;
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Kaydedilemedi");
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["fatura-detail", faturaId] });
      navigate("/orders/invoices");
    } catch {
      setErrors(["Kayıt sırasında hata oluştu. Lütfen tekrar deneyin."]);
    } finally {
      setSaving(false);
    }
  };

  if (isEdit && !loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const TypeIcon = invoiceType === "alis" ? TrendingDown : TrendingUp;
  const typeColor = invoiceType === "alis" ? "blue" : "emerald";

  const selectedOrder = orders.find(o => o.id === orderId);

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate("/orders/invoices")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Faturalara Dön
        </button>
        {!isLocked && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleSave("taslak")}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary/60 transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Taslak Kaydet
            </button>
            <button
              onClick={() => handleSave("kesildi")}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Kes & Kaydet
            </button>
          </div>
        )}
        {isLocked && (
          <div className="flex items-center gap-2 px-4 py-2 bg-secondary/40 border border-border rounded-xl text-sm text-muted-foreground font-semibold">
            Düzenleme yapılamaz
          </div>
        )}
      </div>

      {/* Error box */}
      {errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex gap-3 items-start animate-in slide-in-from-top-2">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            {errors.map((e, i) => <span key={i} className="text-sm text-red-300">{e}</span>)}
          </div>
        </div>
      )}

      {/* ─── FİŞ ──────────────────── */}
      <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">

        {/* Fiş Header */}
        <div className={`bg-gradient-to-r ${invoiceType === "alis" ? "from-blue-500/20 via-blue-500/10" : "from-emerald-500/20 via-emerald-500/10"} to-transparent border-b border-border px-8 py-6`}>
          <div className="flex items-start justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl ${invoiceType === "alis" ? "bg-blue-500/20 border-blue-500/30" : "bg-emerald-500/20 border-emerald-500/30"} border flex items-center justify-center`}>
                <TypeIcon className={`w-6 h-6 ${invoiceType === "alis" ? "text-blue-400" : "text-emerald-400"}`} />
              </div>
              <div>
                <div className="text-xs text-muted-foreground font-semibold uppercase tracking-widest mb-1">
                  {invoiceType === "alis" ? "Alış Faturası" : "Satış Faturası"}
                </div>
                <h1 className="text-2xl font-bold text-white">
                  {isEdit ? existingNo || "Fatura Düzenle" : "Yeni Fatura"}
                </h1>
              </div>
            </div>

            {/* Type toggle (only for new) + Date */}
            <div className="flex flex-col items-end gap-3">
              {!isEdit && (
                <div className="flex gap-1 bg-secondary/40 border border-border rounded-xl p-1">
                  <button
                    onClick={() => setInvoiceType("alis")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${invoiceType === "alis" ? "bg-blue-500/20 border border-blue-500/40 text-blue-300" : "text-muted-foreground hover:text-white"}`}
                  >
                    <TrendingDown className="w-4 h-4" /> Alış
                  </button>
                  <button
                    onClick={() => setInvoiceType("satis")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${invoiceType === "satis" ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300" : "text-muted-foreground hover:text-white"}`}
                  >
                    <TrendingUp className="w-4 h-4" /> Satış
                  </button>
                </div>
              )}
              <div className="text-right">
                <div className="text-xs text-muted-foreground mb-1">Fatura Tarihi</div>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={e => setInvoiceDate(e.target.value)}
                  disabled={isLocked}
                  className="bg-secondary/30 border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary outline-none text-right disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
              <div className="text-right">
                <div className="text-xs text-muted-foreground mb-1">Vade Tarihi</div>
                <input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  disabled={isLocked}
                  min={invoiceDate}
                  className="bg-secondary/30 border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary outline-none text-right disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tedarikçi / Müşteri Bilgileri */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
            {invoiceType === "alis" ? <Building2 className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
            {invoiceType === "alis" ? "Tedarikçi Bilgileri" : "Müşteri Bilgileri"}
          </div>

          {invoiceType === "alis" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Tedarikçi *</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <select
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value ? Number(e.target.value) : "")}
                    disabled={isLocked}
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none appearance-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">Tedarikçi seçin...</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Order link */}
              <div className="md:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-purple-400" /> Bağlı Sipariş (opsiyonel)
                </label>
                <div className="relative">
                  <button
                    onClick={() => setOrderDropdownOpen(!orderDropdownOpen)}
                    disabled={isLocked}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm transition-colors ${
                      selectedOrder
                        ? "border-purple-500/40 bg-purple-500/10 text-white"
                        : "border-border bg-secondary/20 text-muted-foreground hover:bg-secondary/40"
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {selectedOrder ? (
                      <div className="flex items-center gap-2">
                        <Hash className="w-4 h-4 text-purple-400" />
                        <span className="font-mono font-bold text-purple-300">{selectedOrder.orderNo}</span>
                        <span className="text-muted-foreground">{selectedOrder.customerName}</span>
                      </div>
                    ) : (
                      <span>Sipariş seç (opsiyonel)...</span>
                    )}
                    <ChevronDown className={`w-4 h-4 transition-transform ${orderDropdownOpen ? "rotate-180" : ""}`} />
                  </button>
                  {orderDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-card border border-border rounded-xl shadow-2xl overflow-hidden max-h-52 overflow-y-auto">
                      <button onClick={() => { setOrderId(""); setOrderDropdownOpen(false); }} className="w-full px-4 py-2.5 text-left text-xs text-muted-foreground hover:bg-secondary/60 border-b border-border/50">
                        — Sipariş bağlantısı yok
                      </button>
                      {orders.map(o => (
                        <button key={o.id} onClick={() => handleOrderSelect(o)} className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-secondary/60 text-left border-b border-border/50 last:border-0">
                          <div>
                            <span className="font-mono font-bold text-primary text-sm">{o.orderNo}</span>
                            <span className="text-xs text-muted-foreground ml-3">{o.customerName}</span>
                          </div>
                          <span className="text-xs text-muted-foreground">{o.items?.length} ürün</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Müşteri Adı *</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    disabled={isLocked}
                    placeholder="Müşteri adı..."
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
              <div className="md:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Müşteri Adresi
                </label>
                <textarea
                  value={customerAddress}
                  onChange={e => setCustomerAddress(e.target.value)}
                  disabled={isLocked}
                  placeholder="Fatura adresi..."
                  rows={2}
                  className="w-full px-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none resize-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          )}
        </div>

        {/* Kalemler */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="flex items-center justify-between mb-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Package className="w-3.5 h-3.5" /> Fatura Kalemleri
            </div>
            {!isLocked && (
              <button
                onClick={addItem}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 rounded-lg text-xs font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Kalem Ekle
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground border border-dashed border-border/60 rounded-xl">
              <Package className="w-10 h-10 mx-auto mb-2 opacity-20" />
              <p className="text-sm">Henüz kalem yok. "Kalem Ekle" ile ürün ekleyin.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-visible">
              <table className="w-full text-sm">
                <thead className="bg-secondary/60">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Ürün</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground w-28">SKU</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground w-24">Miktar</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-32">Birim Fiyat</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground w-24">KDV %</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-32">KDV Dahil</th>
                    {!isLocked && <th className="px-4 py-3 w-10"></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {items.map((item, idx) => {
                    const lineSubtotal = item.quantity * item.unitPrice;
                    const lineTotal = lineSubtotal * (1 + item.vatRate / 100);
                    return (
                      <tr key={idx} className="hover:bg-secondary/20 transition-colors">
                        {/* Product name with search */}
                        <td className="px-4 py-3 relative">
                          {isLocked ? (
                            <span className="font-medium text-white">{item.productName}</span>
                          ) : (
                            <div className="relative">
                              <input
                                type="text"
                                value={item.productName}
                                onChange={e => {
                                  updateItem(idx, "productName", e.target.value);
                                  setProductSearch(e.target.value);
                                  setProductSearchOpen(idx);
                                }}
                                onFocus={() => { setProductSearch(item.productName); setProductSearchOpen(idx); }}
                                placeholder="Ürün adı ara veya yaz..."
                                className="w-full bg-secondary/40 border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary outline-none min-w-[180px]"
                              />
                              {productSearchOpen === idx && filteredProducts.length > 0 && (
                                <div className="absolute top-full left-0 z-50 mt-1 bg-card border border-border rounded-xl shadow-2xl overflow-hidden max-h-48 overflow-y-auto min-w-[260px]">
                                  {filteredProducts.map(p => (
                                    <button
                                      key={p.id}
                                      onMouseDown={() => selectProduct(idx, p)}
                                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-secondary/60 text-left border-b border-border/50 last:border-0"
                                    >
                                      <div>
                                        <div className="text-sm font-medium text-white">{p.name}</div>
                                        <div className="text-xs text-muted-foreground font-mono">{p.sku}</div>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        {/* SKU */}
                        <td className="px-4 py-3">
                          {isLocked ? (
                            <span className="text-xs text-muted-foreground font-mono">{item.sku || "—"}</span>
                          ) : (
                            <input
                              type="text"
                              value={item.sku}
                              onChange={e => updateItem(idx, "sku", e.target.value)}
                              placeholder="SKU"
                              className="w-full bg-secondary/40 border border-border rounded-lg px-2 py-1.5 text-xs font-mono focus:border-primary outline-none"
                            />
                          )}
                        </td>
                        {/* Quantity */}
                        <td className="px-4 py-3">
                          {isLocked ? (
                            <span className="block text-center font-bold">{item.quantity}</span>
                          ) : (
                            <input
                              type="number"
                              min={0.01}
                              step={0.01}
                              value={item.quantity}
                              onChange={e => updateItem(idx, "quantity", Math.max(0.01, parseFloat(e.target.value) || 0))}
                              className="w-20 mx-auto block text-center bg-secondary/40 border border-border rounded-lg px-2 py-1.5 text-sm focus:border-primary outline-none"
                            />
                          )}
                        </td>
                        {/* Unit Price */}
                        <td className="px-4 py-3">
                          {isLocked ? (
                            <span className="block text-right text-muted-foreground">₺{Number(item.unitPrice).toFixed(2)}</span>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step={0.01}
                              value={item.unitPrice}
                              onChange={e => updateItem(idx, "unitPrice", parseFloat(e.target.value) || 0)}
                              className="w-28 ml-auto block text-right bg-secondary/40 border border-border rounded-lg px-2 py-1.5 text-sm focus:border-primary outline-none"
                            />
                          )}
                        </td>
                        {/* VAT Rate */}
                        <td className="px-4 py-3">
                          {isLocked ? (
                            <span className="block text-center text-muted-foreground">%{item.vatRate}</span>
                          ) : (
                            <select
                              value={item.vatRate}
                              onChange={e => updateItem(idx, "vatRate", Number(e.target.value))}
                              className="w-20 mx-auto block text-center bg-secondary/40 border border-border rounded-lg px-2 py-1.5 text-sm focus:border-primary outline-none"
                            >
                              {VAT_RATES.map(v => <option key={v} value={v}>%{v}</option>)}
                            </select>
                          )}
                        </td>
                        {/* Line total */}
                        <td className="px-4 py-3 text-right font-bold text-primary">
                          ₺{lineTotal.toFixed(2)}
                          {item.vatRate > 0 && (
                            <div className="text-xs text-muted-foreground font-normal">
                              KDV: ₺{(lineSubtotal * item.vatRate / 100).toFixed(2)}
                            </div>
                          )}
                        </td>
                        {/* Remove */}
                        {!isLocked && (
                          <td className="px-4 py-3">
                            <button onClick={() => removeItem(idx)} className="p-1 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Notlar */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <StickyNote className="w-3.5 h-3.5" /> Notlar
          </div>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            disabled={isLocked}
            placeholder="İç not, ödeme bilgisi, açıklama..."
            rows={2}
            className="w-full px-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none resize-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>

        {/* Totals footer */}
        <div className="px-8 py-6 bg-secondary/10">
          <div className="flex items-end justify-between">
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">{items.length}</span> kalem
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex items-center justify-between gap-12 text-sm">
                <span className="text-muted-foreground">Ara Toplam</span>
                <span className="font-semibold text-white">₺{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between gap-12 text-sm">
                <span className="text-muted-foreground">KDV Tutarı</span>
                <span className="font-semibold text-yellow-300">₺{vatTotal.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between gap-12 border-t border-border pt-2 mt-1">
                <span className="text-sm font-bold text-white">Genel Toplam</span>
                <span className="text-xl font-extrabold text-primary">₺{grandTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
