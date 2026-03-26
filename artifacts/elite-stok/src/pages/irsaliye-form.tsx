import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Save, Loader2, AlertCircle, Truck, Package,
  User, MapPin, Warehouse, StickyNote, CheckCircle2, Link2,
  ChevronDown, FileText, Hash
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const TODAY = new Date().toISOString().slice(0, 10);

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("tr-TR");
}

interface IrsaliyeItem {
  productId: number;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number | null;
}

interface Props {
  irsaliyeId?: number;
}

export default function IrsaliyeForm({ irsaliyeId }: Props) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const isEdit = !!irsaliyeId;

  // --- Form state ---
  const [selectedOrderId, setSelectedOrderId] = useState<number | "">("");
  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [receiptDate, setReceiptDate] = useState(TODAY);
  const [notes, setNotes] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [items, setItems] = useState<IrsaliyeItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [orderDropdownOpen, setOrderDropdownOpen] = useState(false);
  const [loaded, setLoaded] = useState(!isEdit); // new form = already "loaded"
  const [existingReceiptNo, setExistingReceiptNo] = useState<string>("");
  const [existingStatus, setExistingStatus] = useState<string>("draft");

  // --- Fetch existing irsaliye (edit mode) ---
  const { data: existingData } = useQuery<any>({
    queryKey: ["irsaliye-detail", irsaliyeId],
    queryFn: () => fetch(`${BASE}/api/warehouse-receipts/${irsaliyeId}`).then(r => r.json()),
    enabled: isEdit,
  });

  // Populate form from existing data
  useEffect(() => {
    if (!existingData || loaded) return;
    setSelectedOrderId(existingData.orderId ?? "");
    setWarehouseId(existingData.warehouseId ?? "");
    setReceiptDate(existingData.receiptDate?.slice(0, 10) ?? TODAY);
    setNotes(existingData.notes ?? "");
    setCustomerName(existingData.customerName ?? "");
    setCustomerAddress(existingData.customerAddress ?? "");
    setExistingReceiptNo(existingData.receiptNo ?? "");
    setExistingStatus(existingData.status ?? "draft");
    setItems(
      (existingData.items ?? []).map((i: any) => ({
        productId: i.productId,
        productName: i.productName ?? "",
        sku: i.sku ?? "",
        quantity: i.quantity,
        unitPrice: i.unitPrice != null ? Number(i.unitPrice) : null,
      }))
    );
    setLoaded(true);
  }, [existingData, loaded]);

  // --- Fetch onaylanan (processing) siparişler ---
  const { data: ordersData } = useQuery<any>({
    queryKey: ["orders-confirmed-for-irsaliye"],
    queryFn: () => fetch(`${BASE}/api/orders?status=processing&limit=100`).then(r => r.json()),
  });
  const confirmedOrders: any[] = ordersData?.data ?? [];

  // --- Fetch warehouses ---
  const { data: warehousesData } = useQuery<any[]>({
    queryKey: ["warehouses"],
    queryFn: () => fetch(`${BASE}/api/warehouses`).then(r => r.json()),
  });
  const warehouses: any[] = warehousesData ?? [];

  // --- When order is selected, populate fields ---
  const handleOrderSelect = (order: any) => {
    setSelectedOrderId(order.id);
    setCustomerName(order.customerName ?? "");
    setCustomerAddress(order.customerAddress ?? "");
    setItems(order.items.map((i: any) => ({
      productId: i.productId,
      productName: i.productName,
      sku: i.sku,
      quantity: i.quantity,
      unitPrice: i.unitPrice ?? null,
    })));
    setOrderDropdownOpen(false);
  };

  const selectedOrder = confirmedOrders.find(o => o.id === selectedOrderId);

  // Build a label for the selected order when editing (order might not be in processing list anymore)
  const selectedOrderLabel = selectedOrder
    ? `${selectedOrder.orderNo} — ${selectedOrder.customerName}`
    : selectedOrderId
      ? `Sipariş #${selectedOrderId} (mevcut bağlantı)`
      : null;

  const updateItem = (idx: number, field: keyof IrsaliyeItem, value: any) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  };

  const total = items.reduce((s, it) => s + it.quantity * (it.unitPrice ?? 0), 0);

  const validate = () => {
    const errs: string[] = [];
    if (!warehouseId) errs.push("Çıkış deposu seçilmelidir.");
    if (items.length === 0) errs.push("En az bir ürün kalemi olmalıdır.");
    return errs;
  };

  const handleSaveDraft = () => handleSave("draft");
  const handleConfirm = () => handleSave("confirmed");

  const handleSave = async (status: "draft" | "confirmed") => {
    const errs = validate();
    if (errs.length) { setErrors(errs); return; }
    setErrors([]);
    setSaving(true);
    try {
      const body = {
        receiptType: "out",
        module: "irsaliye",
        entryType: "exit",
        orderId: selectedOrderId || null,
        customerName,
        customerAddress,
        warehouseId,
        receiptDate,
        notes,
        status,
        items: items.map(it => ({
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
      };

      const url = isEdit
        ? `${BASE}/api/warehouse-receipts/${irsaliyeId}`
        : `${BASE}/api/warehouse-receipts`;
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Kaydedilemedi");

      qc.invalidateQueries({ queryKey: ["irsaliyeler"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["irsaliye-detail", irsaliyeId] });
      navigate("/orders/shipments");
    } catch {
      setErrors(["Kayıt sırasında hata oluştu. Lütfen tekrar deneyin."]);
    } finally {
      setSaving(false);
    }
  };

  // Loading state for edit mode
  if (isEdit && !loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const isConfirmed = existingStatus === "confirmed";

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate("/orders/shipments")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          İrsaliyelere Dön
        </button>
        {!isConfirmed && (
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveDraft}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary/60 transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Taslak Kaydet
            </button>
            <button
              onClick={handleConfirm}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Onayla & Çıkış Yap
            </button>
          </div>
        )}
        {isConfirmed && (
          <div className="flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-xl text-sm text-green-400 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            Onaylandı — düzenleme yapılamaz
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

      {/* ─── FİŞ ──────────────────────────────────────────────────── */}
      <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">

        {/* Fiş Header */}
        <div className="bg-gradient-to-r from-purple-500/20 via-purple-500/10 to-transparent border-b border-border px-8 py-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
                <Truck className="w-6 h-6 text-purple-400" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground font-semibold uppercase tracking-widest mb-1 flex items-center gap-1.5">
                  <FileText className="w-3 h-3" /> Sevk İrsaliyesi
                </div>
                <h1 className="text-2xl font-bold text-white">
                  {isEdit ? existingReceiptNo || "İrsaliye Düzenle" : "Yeni İrsaliye"}
                </h1>
                {isEdit && (
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {isConfirmed
                      ? "Bu irsaliye onaylandı — kalemler salt okunur."
                      : "Taslak — düzenleyebilirsiniz."}
                  </div>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground mb-1">İrsaliye Tarihi</div>
              <input
                type="date"
                value={receiptDate}
                onChange={e => setReceiptDate(e.target.value)}
                disabled={isConfirmed}
                className="bg-secondary/30 border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary outline-none text-right disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <div className="text-xs text-muted-foreground mt-1">
                {isEdit ? existingReceiptNo : "No: Otomatik"}
              </div>
            </div>
          </div>
        </div>

        {/* Sipariş Bağlantısı */}
        <div className="px-8 py-6 border-b border-border/60 bg-secondary/5">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <Link2 className="w-3.5 h-3.5 text-purple-400" />
            Bağlı Sipariş {isConfirmed ? "(salt okunur)" : "(Onaylanmış)"}
          </div>

          {isConfirmed ? (
            /* Read-only order display */
            selectedOrderLabel ? (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-purple-500/30 bg-purple-500/10">
                <Hash className="w-4 h-4 text-purple-400" />
                <span className="font-mono font-bold text-purple-300">{selectedOrderLabel}</span>
              </div>
            ) : (
              <div className="px-4 py-3 text-sm text-muted-foreground">Bağlı sipariş yok</div>
            )
          ) : (
            /* Editable order dropdown */
            <div className="relative">
              <button
                onClick={() => setOrderDropdownOpen(!orderDropdownOpen)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm transition-colors ${
                  selectedOrder
                    ? "border-purple-500/40 bg-purple-500/10 text-white"
                    : "border-border bg-secondary/20 text-muted-foreground hover:bg-secondary/40"
                }`}
              >
                {selectedOrder ? (
                  <div className="flex items-center gap-3 text-left">
                    <Hash className="w-4 h-4 text-purple-400" />
                    <div>
                      <span className="font-mono font-bold text-purple-300">{selectedOrder.orderNo}</span>
                      <span className="text-muted-foreground ml-3">{selectedOrder.customerName}</span>
                    </div>
                    <span className="text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-md">
                      {selectedOrder.items?.length} kalem · {selectedOrder.items?.reduce((s: number, i: any) => s + i.quantity, 0)} adet
                    </span>
                  </div>
                ) : selectedOrderId ? (
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4 text-purple-400" />
                    <span className="text-purple-300">{selectedOrderLabel}</span>
                  </div>
                ) : (
                  <span>Onaylanmış sipariş seçin...</span>
                )}
                <ChevronDown className={`w-4 h-4 transition-transform ${orderDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {orderDropdownOpen && (
                <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-card border border-border rounded-xl shadow-2xl overflow-hidden max-h-64 overflow-y-auto">
                  {/* Clear option */}
                  <button
                    onClick={() => { setSelectedOrderId(""); setOrderDropdownOpen(false); }}
                    className="w-full px-4 py-2.5 text-left text-xs text-muted-foreground hover:bg-secondary/60 transition-colors border-b border-border/50"
                  >
                    — Sipariş bağlantısını kaldır
                  </button>
                  {confirmedOrders.length === 0 ? (
                    <div className="p-6 text-center text-muted-foreground text-sm">
                      Onaylanmış sipariş bulunmuyor
                    </div>
                  ) : confirmedOrders.map(o => (
                    <button
                      key={o.id}
                      onClick={() => handleOrderSelect(o)}
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-secondary/60 transition-colors text-left border-b border-border/50 last:border-0"
                    >
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-primary text-sm">{o.orderNo}</span>
                          <span className="text-xs text-muted-foreground uppercase bg-secondary/60 px-1.5 py-0.5 rounded">{o.platform}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">{o.customerName} · {formatDate(o.createdAt)}</span>
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <div>{o.items?.length} ürün</div>
                        <div className="text-primary font-semibold">₺{Number(o.totalAmount).toFixed(2)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Müşteri + Çıkış Deposu */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
            <User className="w-3.5 h-3.5" /> Alıcı Bilgileri & Çıkış Deposu
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Müşteri adı */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Alıcı Ad Soyad</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  disabled={isConfirmed}
                  placeholder="Sipariş seçilince otomatik dolar..."
                  className="w-full pl-10 pr-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
            </div>
            {/* Çıkış deposu */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Çıkış Deposu *</label>
              <div className="relative">
                <Warehouse className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <select
                  value={warehouseId}
                  onChange={e => setWarehouseId(e.target.value ? Number(e.target.value) : "")}
                  disabled={isConfirmed}
                  className="w-full pl-10 pr-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none appearance-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">Depo seçin...</option>
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} – {w.city}</option>
                  ))}
                </select>
              </div>
            </div>
            {/* Adres */}
            <div className="md:col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Teslimat Adresi
              </label>
              <textarea
                value={customerAddress}
                onChange={e => setCustomerAddress(e.target.value)}
                disabled={isConfirmed}
                placeholder="Sipariş seçilince otomatik dolar..."
                rows={2}
                className="w-full px-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none resize-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Kalemler */}
        <div className="px-8 py-6 border-b border-border/60">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
            <Package className="w-3.5 h-3.5" /> İrsaliye Kalemleri
          </div>

          {items.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground border border-dashed border-border/60 rounded-xl">
              <Truck className="w-10 h-10 mx-auto mb-2 opacity-20" />
              <p className="text-sm">Yukarıdan onaylı bir sipariş seçin — kalemler otomatik gelecek.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-secondary/60">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Ürün</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">SKU</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground w-24">Miktar</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-32">Birim Fiyat</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground w-32">Tutar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-4 py-3 font-medium text-white">{item.productName}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{item.sku}</td>
                      <td className="px-4 py-3">
                        {isConfirmed ? (
                          <span className="block text-center font-bold">{item.quantity}</span>
                        ) : (
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={e => updateItem(idx, "quantity", Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-20 mx-auto block text-center bg-secondary/40 border border-border rounded-lg px-2 py-1.5 text-sm focus:border-primary outline-none"
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground text-xs">
                        {item.unitPrice != null ? `₺${Number(item.unitPrice).toFixed(2)}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-primary">
                        {item.unitPrice != null
                          ? `₺${(item.quantity * item.unitPrice).toFixed(2)}`
                          : "—"}
                      </td>
                    </tr>
                  ))}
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
            disabled={isConfirmed}
            placeholder="Kargo firması, özel teslim talimatı, iç not..."
            rows={2}
            className="w-full px-4 py-2.5 bg-secondary/20 border border-border rounded-xl text-sm focus:border-primary outline-none resize-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>

        {/* Alt toplam + butonlar */}
        <div className="px-8 py-6 bg-secondary/10">
          <div className="flex items-end justify-between">
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">{items.length}</span> kalem ·{" "}
              <span className="font-medium">{items.reduce((s, it) => s + it.quantity, 0)}</span> adet ürün sevk edilecek
            </div>
            {total > 0 && (
              <div className="text-right">
                <div className="text-xs text-muted-foreground mb-1">İrsaliye Tutarı</div>
                <div className="text-3xl font-extrabold text-primary tracking-tight">₺{total.toFixed(2)}</div>
              </div>
            )}
          </div>

          {!isConfirmed && (
            <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-border/60">
              <button
                onClick={() => navigate("/orders/shipments")}
                className="px-5 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-secondary/60 transition-colors"
              >
                İptal
              </button>
              <button
                onClick={handleSaveDraft}
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary/60 transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                Taslak Kaydet
              </button>
              <button
                onClick={handleConfirm}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors shadow-lg shadow-primary/25 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Onayla & Stoktan Çıkar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
