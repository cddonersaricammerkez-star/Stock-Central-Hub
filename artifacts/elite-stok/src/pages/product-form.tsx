import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useListCategories, useListSuppliers, useListWarehouses } from "@workspace/api-client-react";
import { ArrowLeft, Save, Package, FileText, DollarSign, Warehouse, Receipt, Image as ImageIcon, Globe, Loader2, Plus, X, Bold, Italic, Underline, List, ListOrdered, Link, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { ProductImageGallery } from "../components/product-image-gallery";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const TABS = [
  { id: "general", label: "Genel Bilgiler", icon: Package },
  { id: "description", label: "Açıklama", icon: FileText },
  { id: "pricing", label: "Fiyat Bilgileri", icon: DollarSign },
  { id: "warehouse", label: "Depo Durumu", icon: Warehouse },
  { id: "invoices", label: "Faturalar", icon: Receipt },
  { id: "gallery", label: "Foto Galeri", icon: ImageIcon },
  { id: "marketplace", label: "Pazaryerleri", icon: Globe },
] as const;

type TabId = typeof TABS[number]["id"];

const PLATFORMS = [
  { id: "trendyol", label: "Trendyol", color: "#F27A1A", bg: "bg-orange-500/10", border: "border-orange-500/30", text: "text-orange-400" },
  { id: "hepsiburada", label: "Hepsiburada", color: "#FF6000", bg: "bg-red-500/10", border: "border-red-500/30", text: "text-red-400" },
  { id: "amazon", label: "Amazon", color: "#FF9900", bg: "bg-yellow-500/10", border: "border-yellow-500/30", text: "text-yellow-400" },
  { id: "tsoft", label: "T-Soft", color: "#00509E", bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-400" },
];

const VAT_RATES = ["0", "1", "8", "10", "18", "20"];
const UNITS = ["Adet", "Kg", "Lt", "Mt", "Kutu", "Paket", "Set", "Çift", "Ton", "m²", "m³"];

interface PlatformCode { platform: string; platformProductCode: string; platformProductName: string; salePrice?: string; commissionRate?: string; images?: string[]; description?: string; }
interface ProductData { [key: string]: any }

const inputCls = "bg-background border border-border rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all placeholder:text-muted-foreground/50 w-full text-sm";
const selectCls = "bg-background border border-border rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all w-full text-sm";
const labelCls = "text-xs font-semibold text-muted-foreground uppercase tracking-wide block mb-1.5";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <h3 className="text-xs font-bold uppercase tracking-widest text-primary/80 whitespace-nowrap">{children}</h3>
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className={labelCls}>{label}{required && <span className="text-destructive ml-1">*</span>}</label>
      {children}
    </div>
  );
}

// Image Carousel with thumbnails, navigation, and delete
function ImageCarousel({ images, onRemove, onAdd }: { images: string[]; onRemove: (idx: number) => void; onAdd: (url: string) => void }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });
  const [thumbRef, thumbApi] = useEmblaCarousel({ containScroll: "keepSnaps", dragFree: true });
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [urlInput, setUrlInput] = useState("");

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    const idx = emblaApi.selectedScrollSnap();
    setSelectedIdx(idx);
    thumbApi?.scrollTo(idx);
  }, [emblaApi, thumbApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => { emblaApi.off("select", onSelect); };
  }, [emblaApi, onSelect]);

  // When images change (added/removed), reinit and jump to last
  useEffect(() => {
    emblaApi?.reInit();
    thumbApi?.reInit();
    if (images.length > 0) {
      setTimeout(() => emblaApi?.scrollTo(images.length - 1), 50);
    }
  }, [images.length]);

  const scrollTo = (idx: number) => { emblaApi?.scrollTo(idx); };

  const handleAdd = () => {
    const v = urlInput.trim();
    if (!v) return;
    onAdd(v);
    setUrlInput("");
  };

  const canPrev = selectedIdx > 0;
  const canNext = selectedIdx < images.length - 1;

  return (
    <div className="flex flex-col gap-4">
      {/* URL input */}
      <div className="flex gap-3">
        <input
          value={urlInput}
          onChange={e => setUrlInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAdd(); } }}
          className={`${inputCls} flex-1`}
          placeholder="https://example.com/urun-resmi.jpg"
        />
        <button type="button" onClick={handleAdd}
          className="px-4 py-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors flex items-center gap-2 whitespace-nowrap">
          <Plus className="w-4 h-4" /> Ekle
        </button>
      </div>

      {images.length === 0 ? (
        <div className="bg-secondary/20 rounded-2xl p-12 text-center text-muted-foreground border border-border border-dashed">
          <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-25" />
          <p className="text-sm">Henüz fotoğraf eklenmedi. URL girerek fotoğraf ekleyin.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Main slide */}
          <div className="relative group rounded-2xl overflow-hidden border border-border bg-secondary/20" style={{ height: 420 }}>
            <div ref={emblaRef} className="overflow-hidden h-full">
              <div className="flex h-full">
                {images.map((url, idx) => (
                  <div key={idx} className="min-w-0 shrink-0 grow-0 basis-full h-full flex items-center justify-center bg-black/40">
                    <img src={url} alt={`Fotoğraf ${idx + 1}`}
                      className="max-h-full max-w-full object-contain"
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Nav arrows */}
            <button onClick={() => scrollTo(selectedIdx - 1)} disabled={!canPrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/60 hover:bg-black/80 rounded-full text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button onClick={() => scrollTo(selectedIdx + 1)} disabled={!canNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/60 hover:bg-black/80 rounded-full text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Counter + Delete overlay */}
            <div className="absolute bottom-3 left-0 right-0 flex items-center justify-between px-4 pointer-events-none">
              <span className="bg-black/70 text-white text-xs px-3 py-1 rounded-full">
                {selectedIdx + 1} / {images.length}
              </span>
              <button
                type="button"
                onClick={() => onRemove(selectedIdx)}
                className="pointer-events-auto bg-destructive/90 hover:bg-destructive text-white text-xs px-3 py-1.5 rounded-full flex items-center gap-1.5 transition-colors opacity-0 group-hover:opacity-100">
                <Trash2 className="w-3.5 h-3.5" /> Kaldır
              </button>
            </div>
          </div>

          {/* Dot indicators */}
          {images.length > 1 && (
            <div className="flex justify-center gap-1.5">
              {images.map((_, idx) => (
                <button key={idx} type="button" onClick={() => scrollTo(idx)}
                  className={`rounded-full transition-all ${selectedIdx === idx ? 'w-6 h-2 bg-primary' : 'w-2 h-2 bg-border hover:bg-muted-foreground'}`}
                />
              ))}
            </div>
          )}

          {/* Thumbnail strip */}
          {images.length > 1 && (
            <div ref={thumbRef} className="overflow-hidden">
              <div className="flex gap-2">
                {images.map((url, idx) => (
                  <button key={idx} type="button" onClick={() => scrollTo(idx)}
                    className={`shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${selectedIdx === idx ? 'border-primary opacity-100' : 'border-border opacity-50 hover:opacity-80'}`}>
                    <img src={url} alt="" className="w-full h-full object-cover"
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Simple rich-text / HTML editor
function HtmlEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = value || "";
    }
  }, []);

  const exec = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    ref.current?.focus();
    if (ref.current) onChange(ref.current.innerHTML);
  };

  const toolbarBtn = (icon: React.ReactNode, cmd: string, title: string, val?: string) => (
    <button type="button" onMouseDown={(e) => { e.preventDefault(); exec(cmd, val); }}
      className="p-1.5 text-muted-foreground hover:text-white hover:bg-white/10 rounded transition-colors"
      title={title}>
      {icon}
    </button>
  );

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <div className="flex items-center gap-1 px-3 py-2 bg-secondary/60 border-b border-border">
        {toolbarBtn(<Bold className="w-4 h-4" />, "bold", "Kalın")}
        {toolbarBtn(<Italic className="w-4 h-4" />, "italic", "İtalik")}
        {toolbarBtn(<Underline className="w-4 h-4" />, "underline", "Altı Çizili")}
        <div className="w-px h-4 bg-border mx-1" />
        {toolbarBtn(<List className="w-4 h-4" />, "insertUnorderedList", "Madde İşaretli Liste")}
        {toolbarBtn(<ListOrdered className="w-4 h-4" />, "insertOrderedList", "Numaralı Liste")}
        <div className="w-px h-4 bg-border mx-1" />
        <button type="button" onMouseDown={(e) => { e.preventDefault(); const url = prompt("URL girin:"); if (url) exec("createLink", url); }}
          className="p-1.5 text-muted-foreground hover:text-white hover:bg-white/10 rounded transition-colors" title="Bağlantı">
          <Link className="w-4 h-4" />
        </button>
        <div className="flex-1" />
        <select onChange={(e) => exec("formatBlock", e.target.value)} className="text-xs bg-background border border-border rounded px-2 py-1 text-muted-foreground">
          <option value="p">Paragraf</option>
          <option value="h2">Başlık 2</option>
          <option value="h3">Başlık 3</option>
        </select>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={() => { if (ref.current) onChange(ref.current.innerHTML); }}
        className="min-h-[200px] max-h-[400px] overflow-y-auto p-4 text-sm text-white/90 focus:outline-none prose prose-invert prose-sm max-w-none"
        style={{ lineHeight: "1.7" }}
      />
    </div>
  );
}

export default function ProductFormPage({ mode, productId }: { mode: "new" | "edit"; productId?: number }) {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabId>("general");
  const [saving, setSaving] = useState(false);

  const { data: categories = [] } = useListCategories() as { data: any[] };
  const { data: suppliers = [] } = useListSuppliers() as { data: any[] };
  const { data: warehouses = [] } = useListWarehouses() as { data: any[] };

  const [form, setForm] = useState<ProductData>({
    sku: "", barcode: "", name: "", description: "", descriptionHtml: "",
    categoryId: "", subCategoryId: "", supplierId: "",
    brand: "", model: "", color: "",
    unit: "Adet", packageUnit: "Adet", packageQuantity: "",
    cost: "", purchasePrice: "", salePrice: "",
    currency: "TRY",
    vatRate: "18", wasteRate: "", criticalStockLevel: 5,
    images: [] as string[], imageUrl: "",
    isActive: true,
  });

  const [priceHistory, setPriceHistory] = useState<any[]>([]);
  const [platformPriceHistory, setPlatformPriceHistory] = useState<Record<string, any[]>>({});
  const [updatingPlatformPrice, setUpdatingPlatformPrice] = useState<Record<string, boolean>>({});
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});

  useEffect(() => {
    fetch(`${BASE}/api/exchange-rates`)
      .then(r => r.json())
      .then(d => { if (d.rates) setExchangeRates(d.rates); })
      .catch(() => {});
  }, []);

  const [platformCodes, setPlatformCodes] = useState<PlatformCode[]>(
    PLATFORMS.map(p => ({ platform: p.id, platformProductCode: "", platformProductName: "", salePrice: "", commissionRate: "", images: [], description: "" }))
  );

  const [warehouseData, setWarehouseData] = useState<any>(null);
  const [loadingWarehouse, setLoadingWarehouse] = useState(false);
  const [activePlatform, setActivePlatform] = useState("trendyol");

  const topCategories = categories.filter((c: any) => !c.parentId);
  const subCategories = categories.filter((c: any) => c.parentId && (!form.categoryId || c.parentId === Number(form.categoryId)));

  // Load product data if editing
  useEffect(() => {
    if (mode === "edit" && productId) {
      fetch(`${BASE}/api/products/${productId}`)
        .then(r => r.json())
        .then((data) => {
          setForm({
            sku: data.sku || "",
            barcode: data.barcode || "",
            name: data.name || "",
            description: data.description || "",
            descriptionHtml: data.descriptionHtml || "",
            categoryId: data.categoryId || "",
            subCategoryId: data.subCategoryId || "",
            supplierId: data.supplierId || "",
            brand: data.brand || "",
            model: data.model || "",
            color: data.color || "",
            unit: data.unit || "Adet",
            packageUnit: data.packageUnit || "Adet",
            packageQuantity: data.packageQuantity || "",
            cost: data.cost || "",
            purchasePrice: data.purchasePrice || "",
            salePrice: data.salePrice || "",
            currency: data.currency || "TRY",
            vatRate: data.vatRate || "18",
            wasteRate: data.wasteRate || "",
            criticalStockLevel: data.criticalStockLevel || 5,
            images: data.images || [],
            imageUrl: data.imageUrl || "",
            isActive: data.isActive ?? true,
          });
          if (data.platformCodes?.length) {
            setPlatformCodes(PLATFORMS.map(p => {
              const existing = data.platformCodes.find((c: any) => c.platform === p.id);
              return {
                platform: p.id,
                platformProductCode: existing?.platformProductCode || "",
                platformProductName: existing?.platformProductName || "",
                salePrice: existing?.salePrice || "",
                commissionRate: existing?.commissionRate != null ? String(existing.commissionRate) : "",
                images: existing?.images || [],
                description: existing?.description || "",
              };
            }));
          }
        });
    }
  }, [mode, productId]);

  // Load warehouse data when tab is selected
  useEffect(() => {
    if ((activeTab === "warehouse" || activeTab === "invoices" || activeTab === "pricing") && productId && mode === "edit") {
      setLoadingWarehouse(true);
      fetch(`${BASE}/api/products/${productId}/warehouse-movements`)
        .then(r => r.json())
        .then(data => { setWarehouseData(data); setLoadingWarehouse(false); })
        .catch(() => setLoadingWarehouse(false));
    }
  }, [activeTab, productId, mode]);

  // Load price history when pricing or marketplace tab is active
  useEffect(() => {
    if (!productId || mode !== "edit") return;
    if (activeTab === "pricing") {
      fetch(`${BASE}/api/products/${productId}/price-history`)
        .then(r => r.json())
        .then(data => setPriceHistory(Array.isArray(data) ? data.filter((h: any) => h.priceType === "main") : []));
    }
    if (activeTab === "marketplace") {
      fetch(`${BASE}/api/products/${productId}/price-history`)
        .then(r => r.json())
        .then(data => {
          if (!Array.isArray(data)) return;
          const grouped: Record<string, any[]> = {};
          PLATFORMS.forEach(p => {
            grouped[p.id] = data.filter((h: any) => h.priceType === p.id);
          });
          setPlatformPriceHistory(grouped);
        });
    }
  }, [activeTab, productId, mode]);

  const set = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.sku || !form.name) {
      alert("Stok Kodu ve Stok Adı zorunludur.");
      return;
    }
    setSaving(true);
    try {
      const body = { ...form, categoryId: form.categoryId || null, subCategoryId: form.subCategoryId || null, supplierId: form.supplierId || null };
      const url = mode === "edit" ? `${BASE}/api/products/${productId}` : `${BASE}/api/products`;
      const method = mode === "edit" ? "PUT" : "POST";
      const resp = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!resp.ok) throw new Error(await resp.text());
      const saved = await resp.json();

      // Save platform codes
      const codesPayload = platformCodes.filter(p => p.platformProductCode || p.platformProductName || p.commissionRate);
      await fetch(`${BASE}/api/products/${saved.id}/platform-codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(codesPayload),
      });

      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      navigate("/products");
    } catch (err) {
      console.error(err);
      alert("Kayıt sırasında hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const updatePlatform = (pid: string, field: string, value: any) => {
    setPlatformCodes(prev => prev.map(p => p.platform === pid ? { ...p, [field]: value } : p));
  };

  const handlePlatformPriceUpdate = async (platformId: string) => {
    if (!productId) return;
    const pc = platformCodes.find(p => p.platform === platformId);
    if (!pc?.salePrice) { alert("Fiyat giriniz."); return; }
    setUpdatingPlatformPrice(prev => ({ ...prev, [platformId]: true }));
    try {
      await fetch(`${BASE}/api/products/${productId}/price-history`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceType: platformId, price: Number(pc.salePrice), currency: "TRY", note: `${PLATFORMS.find(p => p.id === platformId)?.label} fiyatı güncellendi` }),
      });
      // Refresh platform history
      fetch(`${BASE}/api/products/${productId}/price-history`)
        .then(r => r.json())
        .then(data => {
          if (!Array.isArray(data)) return;
          const grouped: Record<string, any[]> = {};
          PLATFORMS.forEach(p => { grouped[p.id] = data.filter((h: any) => h.priceType === p.id); });
          setPlatformPriceHistory(grouped);
        });
    } catch {
      alert("Fiyat güncellenemedi.");
    } finally {
      setUpdatingPlatformPrice(prev => ({ ...prev, [platformId]: false }));
    }
  };


  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 mb-6 shrink-0">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate("/products")} className="p-2.5 rounded-xl border border-border hover:bg-secondary transition-colors text-muted-foreground hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">{mode === "new" ? "Yeni Stok Kartı" : (form.name || "Stok Kartı Düzenle")}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{mode === "edit" ? form.sku : "Tüm bilgileri doldurun ve kaydedin"}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <span className="text-sm text-muted-foreground">Aktif</span>
            <div
              onClick={() => set("isActive", !form.isActive)}
              className={`w-11 h-6 rounded-full transition-colors flex items-center px-0.5 ${form.isActive ? 'bg-primary' : 'bg-border'}`}
            >
              <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${form.isActive ? 'translate-x-5' : 'translate-x-0'}`} />
            </div>
          </label>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 disabled:opacity-60 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </div>

      {/* Tabs + Content */}
      <div className="flex flex-col flex-1 min-h-0">
        {/* Tab Bar */}
        <div className="flex gap-1 border-b border-border mb-6 overflow-x-auto shrink-0">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-white hover:border-border"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* ───── GENEL BİLGİLER ───── */}
          {activeTab === "general" && (
            <div className="flex flex-col gap-6 max-w-5xl">
              <SectionTitle>Kimlik Bilgileri</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Stok Kodu (SKU)" required>
                  <input value={form.sku} onChange={e => set("sku", e.target.value)} className={inputCls} placeholder="Örn: ELK-001" />
                </Field>
                <Field label="Barkod">
                  <input value={form.barcode} onChange={e => set("barcode", e.target.value)} className={inputCls} placeholder="EAN-13, QR..." />
                </Field>
              </div>
              <Field label="Stok Adı" required>
                <input value={form.name} onChange={e => set("name", e.target.value)} className={inputCls} placeholder="Ürünün tam adını girin" />
              </Field>

              <SectionTitle>Sınıflandırma</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Field label="Stok Grubu (Ana Kategori)">
                  <select value={form.categoryId} onChange={e => { set("categoryId", e.target.value); set("subCategoryId", ""); }} className={selectCls}>
                    <option value="">— Seçiniz —</option>
                    {topCategories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Stok Kategorisi (Alt Kategori)">
                  <select value={form.subCategoryId} onChange={e => set("subCategoryId", e.target.value)} className={selectCls}>
                    <option value="">— Seçiniz —</option>
                    {subCategories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    {subCategories.length === 0 && form.categoryId === "" && categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Tedarikçi">
                  <select value={form.supplierId} onChange={e => set("supplierId", e.target.value)} className={selectCls}>
                    <option value="">— Seçiniz —</option>
                    {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
              </div>

              <SectionTitle>Ürün Özellikleri</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Marka">
                  <input value={form.brand} onChange={e => set("brand", e.target.value)} className={inputCls} placeholder="Örn: Samsung, Nike..." />
                </Field>
                <Field label="Model">
                  <input value={form.model} onChange={e => set("model", e.target.value)} className={inputCls} placeholder="Örn: Galaxy S24..." />
                </Field>
                <Field label="Renk">
                  <input value={form.color} onChange={e => set("color", e.target.value)} className={inputCls} placeholder="Örn: Siyah, Kırmızı..." />
                </Field>
              </div>

              <SectionTitle>Stok Birimi</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Stok Birimi" required>
                  <select value={form.unit} onChange={e => set("unit", e.target.value)} className={selectCls}>
                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </Field>
                <Field label="Ambalaj Birimi">
                  <select value={form.packageUnit} onChange={e => set("packageUnit", e.target.value)} className={selectCls}>
                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </Field>
                <Field label="Ambalaj Miktarı">
                  <input type="number" step="0.001" min="0" value={form.packageQuantity} onChange={e => set("packageQuantity", e.target.value)} className={inputCls} placeholder="Örn: 12" />
                </Field>
              </div>
            </div>
          )}

          {/* ───── AÇIKLAMA ───── */}
          {activeTab === "description" && (
            <div className="flex flex-col gap-4 max-w-4xl">
              <p className="text-sm text-muted-foreground">Araç çubuğunu kullanarak zengin HTML içerik oluşturabilirsiniz. Bu açıklama pazaryerlerine ve kataloğa aktarılabilir.</p>
              <HtmlEditor value={form.descriptionHtml} onChange={v => set("descriptionHtml", v)} />
              <div className="mt-2">
                <label className={labelCls}>Kısa Açıklama (Düz Metin)</label>
                <textarea
                  value={form.description}
                  onChange={e => set("description", e.target.value)}
                  rows={3}
                  className={`${inputCls} resize-none`}
                  placeholder="Kısa ürün özeti..."
                />
              </div>
            </div>
          )}

          {/* ───── FİYAT BİLGİLERİ ───── */}
          {activeTab === "pricing" && (
            <div className="flex flex-col gap-6 max-w-3xl">
              <SectionTitle>Satış & Maliyet</SectionTitle>
              {/* ── Satış Fiyatı satırı ── */}
              <div className="flex items-end gap-3">
                <div className="w-28 flex-shrink-0">
                  <label className={labelCls}>Satış Birimi</label>
                  <select value={form.currency} onChange={e => set("currency", e.target.value)} className={selectCls}>
                    {["TRY","USD","EUR","GBP","AED","SAR"].map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="w-52 flex-shrink-0">
                  <label className={labelCls}>Satış Fiyatı</label>
                  <input type="number" step="0.01" min="0" value={form.salePrice} onChange={e => set("salePrice", e.target.value)} className={inputCls} placeholder="0.00" />
                </div>
                {form.currency !== "TRY" && exchangeRates[form.currency] && form.salePrice && (
                  <div className="pb-0.5 text-xs text-muted-foreground leading-snug">
                    ≈ <span className="font-semibold text-primary">₺{(Number(form.salePrice) * exchangeRates[form.currency]).toFixed(2)}</span><br />
                    <span className="opacity-60">TCMB: 1 {form.currency} = ₺{exchangeRates[form.currency].toFixed(4)}</span>
                  </div>
                )}
              </div>

              {/* ── Ortalama Maliyet satırı ── */}
              <div className="flex items-end gap-3">
                <div className="w-28 flex-shrink-0">
                  <label className={labelCls}>Maliyet Birimi</label>
                  <div className="h-10 flex items-center justify-center rounded-lg border border-border bg-secondary/40 text-xs font-mono text-muted-foreground select-none">TRY</div>
                </div>
                <div className="w-52 flex-shrink-0">
                  <label className={labelCls}>Ortalama Maliyet</label>
                  <div className={`${inputCls} flex items-center font-bold ${warehouseData?.averageCost != null ? "text-emerald-400" : "text-muted-foreground"} bg-secondary/20 cursor-default`}>
                    {loadingWarehouse ? "Hesaplanıyor..." : warehouseData?.averageCost != null ? Number(warehouseData.averageCost).toFixed(4) : mode === "new" ? "—" : "—"}
                  </div>
                </div>
                <div className="pb-0.5 text-xs text-muted-foreground leading-snug">
                  {warehouseData?.averageCost != null
                    ? <><span className="font-semibold text-emerald-400">{warehouseData.purchaseHistory?.length || 0} giriş faturası</span><br /><span className="opacity-60">ağırlıklı ortalama alış fiyatı</span></>
                    : mode === "new" ? <span className="opacity-60">Ürün kaydedildikten sonra gösterilecek</span> : <span className="opacity-60">Fiyatlı giriş faturası bulunamadı</span>}
                </div>
              </div>

              {/* ── KDV ve diğerleri ── */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="KDV Oranı (%)">
                  <select value={form.vatRate} onChange={e => set("vatRate", e.target.value)} className={selectCls}>
                    {VAT_RATES.map(r => <option key={r} value={r}>%{r}</option>)}
                  </select>
                </Field>
              </div>

              <SectionTitle>Stok & Ambalaj</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Kritik Stok Seviyesi">
                  <input type="number" min="0" value={form.criticalStockLevel} onChange={e => set("criticalStockLevel", Number(e.target.value))} className={inputCls} />
                </Field>
                <Field label="Ambalaj Birimi">
                  <select value={form.packageUnit} onChange={e => set("packageUnit", e.target.value)} className={selectCls}>
                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </Field>
                <Field label="Ambalaj Miktarı">
                  <input type="number" step="0.001" min="0" value={form.packageQuantity} onChange={e => set("packageQuantity", e.target.value)} className={inputCls} placeholder="0" />
                </Field>
              </div>

              <SectionTitle>Diğer</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Fire Oranı (%)">
                  <input type="number" step="0.01" min="0" max="100" value={form.wasteRate} onChange={e => set("wasteRate", e.target.value)} className={inputCls} placeholder="0.00" />
                </Field>
              </div>

              {/* Summary card */}
              {(form.salePrice || warehouseData?.averageCost || form.vatRate) && (() => {
                const isFx = form.currency !== "TRY";
                const rate = isFx ? (exchangeRates[form.currency] || 0) : 1;
                const saleTRY = Number(form.salePrice) * rate;
                const avgCost = warehouseData?.averageCost != null ? Number(warehouseData.averageCost) : null;
                const saleFx = Number(form.salePrice);
                const kdvliTRY = saleTRY * (1 + Number(form.vatRate) / 100);
                const margin = saleTRY && avgCost ? (((saleTRY - avgCost) / saleTRY) * 100).toFixed(1) : null;
                const fmt = (v: number, sym: string) => `${sym}${v.toFixed(2)}`;
                return (
                  <div className="bg-secondary/30 border border-border rounded-xl p-4 grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Brüt Satış</div>
                      <div className="text-lg font-bold text-primary">{isFx ? `${form.currency} ${saleFx.toFixed(2)}` : fmt(saleTRY, "₺")}</div>
                      {isFx && rate > 0 && <div className="text-xs text-muted-foreground mt-0.5">≈ {fmt(saleTRY, "₺")}</div>}
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">KDV'li Satış</div>
                      <div className="text-lg font-bold text-emerald-400">{fmt(kdvliTRY || 0, "₺")}</div>
                      {isFx && rate > 0 && <div className="text-xs text-muted-foreground mt-0.5">%{form.vatRate} KDV dahil</div>}
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Kar Marjı</div>
                      <div className={`text-lg font-bold ${margin && Number(margin) > 0 ? 'text-emerald-400' : margin ? 'text-destructive' : 'text-muted-foreground'}`}>
                        {margin ? `%${margin}` : "—"}
                      </div>
                      {avgCost != null && <div className="text-xs text-muted-foreground mt-0.5">Ort. maliyet: ₺{avgCost.toFixed(2)}</div>}
                    </div>
                  </div>
                );
              })()}

              {/* Ana Fiyat Geçmişi */}
              {mode === "edit" && (
                <div>
                  <SectionTitle>Ana Fiyat Geçmişi</SectionTitle>
                  {priceHistory.length === 0 ? (
                    <div className="mt-3 text-center text-muted-foreground text-sm py-6 border border-dashed border-border rounded-xl">Henüz fiyat değişikliği kaydı yok. Kaydettiğinizde otomatik olarak tutulur.</div>
                  ) : (
                    <div className="mt-3 overflow-hidden rounded-xl border border-border">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-secondary/60 text-muted-foreground">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Tarih</th>
                            <th className="px-4 py-3 font-semibold text-right">Fiyat</th>
                            <th className="px-4 py-3 font-semibold">Döviz</th>
                            <th className="px-4 py-3 font-semibold">Not</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {priceHistory.map((h: any) => (
                            <tr key={h.id} className="hover:bg-secondary/20">
                              <td className="px-4 py-2.5 text-muted-foreground text-xs">{new Date(h.createdAt).toLocaleString("tr-TR")}</td>
                              <td className="px-4 py-2.5 font-bold text-primary text-right">{Number(h.price).toFixed(2)}</td>
                              <td className="px-4 py-2.5 text-xs font-mono text-muted-foreground">{h.currency}</td>
                              <td className="px-4 py-2.5 text-xs text-muted-foreground">{h.note || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ───── DEPO DURUMU ───── */}
          {activeTab === "warehouse" && (
            <div className="flex flex-col gap-4 max-w-4xl">
              {mode === "new" ? (
                <div className="bg-secondary/20 rounded-xl p-8 text-center text-muted-foreground">
                  <Warehouse className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>Ürün kaydedildikten sonra depo durumu burada görünecektir.</p>
                </div>
              ) : loadingWarehouse ? (
                <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" /></div>
              ) : (
                <>
                  {/* Current stock per warehouse (from warehouseStockTable) */}
                  <SectionTitle>Depo Dağılımı (Anlık Stok)</SectionTitle>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(!warehouseData?.warehouseStocks || warehouseData.warehouseStocks.length === 0) && (
                      <div className="col-span-3 bg-secondary/20 rounded-xl p-6 text-center text-muted-foreground">
                        <Warehouse className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p>Bu ürün için henüz depo stoku bulunmuyor.</p>
                      </div>
                    )}
                    {warehouseData?.warehouseStocks?.map((wh: any) => (
                      <div key={wh.warehouseId} className="bg-secondary/20 border border-border rounded-xl p-4">
                        <div className="font-semibold text-white mb-3 flex items-center gap-2">
                          <Warehouse className="w-4 h-4 text-primary" />
                          {wh.warehouseName}
                          <span className="text-xs text-muted-foreground ml-auto">{wh.warehouseCode}</span>
                        </div>
                        <div className="text-center">
                          <div className="text-3xl font-bold text-primary">{wh.quantity}</div>
                          <div className="text-xs text-muted-foreground mt-1">adet mevcut stok</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Movements summary section */}
                  {warehouseData?.warehouseSummary?.length > 0 && (
                    <div className="mt-2">
                      <SectionTitle>Hareket Özeti (Kümülatif)</SectionTitle>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-3">
                        {warehouseData.warehouseSummary.map((wh: any) => (
                          <div key={wh.warehouseId} className="bg-secondary/10 border border-border/50 rounded-xl p-4">
                            <div className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                              <Warehouse className="w-3.5 h-3.5 text-muted-foreground" />
                              {wh.warehouseName}
                              <span className="text-xs text-muted-foreground ml-auto">{wh.warehouseCode}</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center text-sm">
                              <div className="bg-emerald-500/10 rounded-lg p-2">
                                <div className="text-xs text-muted-foreground">Giriş</div>
                                <div className="font-bold text-emerald-400">{wh.totalIn}</div>
                              </div>
                              <div className="bg-red-500/10 rounded-lg p-2">
                                <div className="text-xs text-muted-foreground">Çıkış</div>
                                <div className="font-bold text-red-400">{wh.totalOut}</div>
                              </div>
                              <div className="bg-primary/10 rounded-lg p-2">
                                <div className="text-xs text-muted-foreground">Net</div>
                                <div className={`font-bold ${wh.net >= 0 ? 'text-primary' : 'text-destructive'}`}>{wh.net}</div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recent movements table */}
                  {warehouseData?.movements?.length > 0 && (
                    <div className="mt-2">
                      <SectionTitle>Son Stok Hareketleri</SectionTitle>
                      <div className="mt-3 rounded-xl border border-border overflow-hidden">
                        <table className="w-full text-sm">
                          <thead className="bg-secondary/60">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Tarih</th>
                              <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Depo</th>
                              <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Tip</th>
                              <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Miktar</th>
                              <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Referans</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {warehouseData.movements.slice(0, 20).map((m: any) => (
                              <tr key={m.id} className="hover:bg-secondary/20">
                                <td className="px-4 py-2.5 text-muted-foreground text-xs">{new Date(m.createdAt).toLocaleDateString("tr-TR")}</td>
                                <td className="px-4 py-2.5 text-xs">{warehouses.find((w: any) => w.id === m.warehouseId)?.name || m.warehouseId}</td>
                                <td className="px-4 py-2.5">
                                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${m.movementType === "in" ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                                    {m.movementType === "in" ? "Giriş" : "Çıkış"}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-right font-bold">{m.quantity}</td>
                                <td className="px-4 py-2.5 text-xs text-muted-foreground">{m.referenceNo || m.description || "-"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ───── FATURALAR ───── */}
          {activeTab === "invoices" && (
            <div className="flex flex-col gap-6 max-w-5xl">
              {mode === "new" ? (
                <div className="bg-secondary/20 rounded-xl p-8 text-center text-muted-foreground">
                  <Receipt className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>Ürün kaydedildikten sonra fatura geçmişi burada görünecektir.</p>
                </div>
              ) : loadingWarehouse ? (
                <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" /></div>
              ) : (
                <>
                  {/* ── ALIŞ FATURALARI ── */}
                  <div>
                    <SectionTitle>Alış Faturaları (Stok Girişleri)</SectionTitle>
                    {(!warehouseData?.purchaseHistory || warehouseData.purchaseHistory.length === 0) ? (
                      <div className="mt-3 bg-secondary/20 rounded-xl p-6 text-center text-muted-foreground text-sm">
                        <p>Bu ürün için alış faturası / stok giriş kaydı bulunmuyor.</p>
                      </div>
                    ) : (
                      <>
                        {(() => {
                          const hist = warehouseData.purchaseHistory;
                          const totalQty = hist.reduce((s: number, h: any) => s + h.quantity, 0);
                          const totalAmt = hist.reduce((s: number, h: any) => s + Number(h.total || 0), 0);
                          const avgPrice = hist.length ? (hist.reduce((s: number, h: any) => s + Number(h.unitPrice || 0), 0) / hist.length).toFixed(2) : "0";
                          return (
                            <div className="grid grid-cols-3 gap-3 mt-3 mb-3">
                              {[["Toplam Alış Adedi", totalQty, "text-primary"], ["Toplam Tutar", `₺${totalAmt.toFixed(2)}`, "text-emerald-400"], ["Ort. Birim Fiyat", `₺${avgPrice}`, "text-yellow-400"]].map(([label, val, cls]) => (
                                <div key={label as string} className="bg-secondary/20 border border-border rounded-xl p-3 text-center">
                                  <div className="text-xs text-muted-foreground mb-1">{label}</div>
                                  <div className={`text-lg font-bold ${cls}`}>{val}</div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                        <div className="rounded-xl border border-border overflow-hidden">
                          <table className="w-full text-sm">
                            <thead className="bg-secondary/60">
                              <tr>
                                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Tarih</th>
                                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Depo</th>
                                <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Miktar</th>
                                <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Birim Fiyat</th>
                                <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Toplam</th>
                                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Referans / Fatura No</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {warehouseData.purchaseHistory.map((h: any) => (
                                <tr key={h.id} className="hover:bg-secondary/20">
                                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{new Date(h.date).toLocaleDateString("tr-TR")}</td>
                                  <td className="px-4 py-2.5 text-xs">{h.warehouseName}</td>
                                  <td className="px-4 py-2.5 text-right">{h.quantity}</td>
                                  <td className="px-4 py-2.5 text-right">₺{Number(h.unitPrice).toFixed(2)}</td>
                                  <td className="px-4 py-2.5 text-right font-bold text-emerald-400">₺{h.total}</td>
                                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{h.referenceNo || h.description || "-"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>

                  {/* ── STOK ÇIKIŞ BELGELERİ ── */}
                  <div>
                    <SectionTitle>Stok Çıkış Belgeleri</SectionTitle>
                    {(!warehouseData?.saleHistory || warehouseData.saleHistory.length === 0) ? (
                      <div className="mt-3 bg-secondary/20 rounded-xl p-6 text-center text-muted-foreground text-sm">
                        <p>Bu ürün için stok çıkış belgesi bulunmuyor.</p>
                      </div>
                    ) : (
                      <>
                        {(() => {
                          const hist = warehouseData.saleHistory;
                          const totalQty = hist.reduce((s: number, h: any) => s + h.quantity, 0);
                          const totalAmt = hist.reduce((s: number, h: any) => s + Number(h.total || 0), 0);
                          return (
                            <div className="grid grid-cols-2 gap-3 mt-3 mb-3">
                              {[["Toplam Çıkış Adedi", totalQty, "text-orange-400"], ["Toplam Tutar", `₺${totalAmt.toFixed(2)}`, "text-red-400"]].map(([label, val, cls]) => (
                                <div key={label as string} className="bg-secondary/20 border border-border rounded-xl p-3 text-center">
                                  <div className="text-xs text-muted-foreground mb-1">{label}</div>
                                  <div className={`text-lg font-bold ${cls}`}>{val}</div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                        <div className="rounded-xl border border-border overflow-hidden">
                          <table className="w-full text-sm">
                            <thead className="bg-secondary/60">
                              <tr>
                                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Tarih</th>
                                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Depo</th>
                                <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Miktar</th>
                                <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Birim Fiyat</th>
                                <th className="px-4 py-3 text-right text-xs text-muted-foreground font-semibold">Toplam</th>
                                <th className="px-4 py-3 text-left text-xs text-muted-foreground font-semibold">Referans / Fatura No</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {warehouseData.saleHistory.map((h: any) => (
                                <tr key={h.id} className="hover:bg-secondary/20">
                                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{new Date(h.date).toLocaleDateString("tr-TR")}</td>
                                  <td className="px-4 py-2.5 text-xs">{h.warehouseName}</td>
                                  <td className="px-4 py-2.5 text-right">{h.quantity}</td>
                                  <td className="px-4 py-2.5 text-right">{h.unitPrice ? `₺${Number(h.unitPrice).toFixed(2)}` : "-"}</td>
                                  <td className="px-4 py-2.5 text-right font-bold text-orange-400">{h.total ? `₺${h.total}` : "-"}</td>
                                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{h.referenceNo || h.description || "-"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ───── FOTO GALERİ ───── */}
          {activeTab === "gallery" && (
            <div className="flex flex-col gap-2 max-w-3xl">
              <ProductImageGallery
                productId={productId ? Number(productId) : null}
                sku={form.sku || ""}
              />
            </div>
          )}

          {/* ───── PAZARYERLERİ ───── */}
          {activeTab === "marketplace" && (
            <div className="flex flex-col gap-4 max-w-4xl">
              {/* Platform tabs */}
              <div className="flex gap-2 border-b border-border pb-0">
                {PLATFORMS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setActivePlatform(p.id)}
                    className={`px-4 py-2.5 rounded-t-lg text-sm font-medium border-b-2 transition-colors ${
                      activePlatform === p.id
                        ? `border-[${p.color}] text-white bg-secondary/40`
                        : "border-transparent text-muted-foreground hover:text-white"
                    }`}
                    style={{ borderBottomColor: activePlatform === p.id ? p.color : "transparent" }}
                  >
                    <span className={p.text}>{p.label}</span>
                  </button>
                ))}
              </div>

              {PLATFORMS.map(plat => {
                const pc = platformCodes.find(x => x.platform === plat.id)!;
                if (activePlatform !== plat.id) return null;
                return (
                  <div key={plat.id} className="flex flex-col gap-5">
                    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border ${plat.bg} ${plat.border} w-fit`}>
                      <span className={`font-bold text-sm ${plat.text}`}>{plat.label}</span>
                      <span className="text-xs text-muted-foreground">Entegrasyonu</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Field label="Platform Stok Kodu">
                        <input value={pc.platformProductCode} onChange={e => updatePlatform(plat.id, "platformProductCode", e.target.value)} className={inputCls} placeholder={`${plat.label} kodu / barkod`} />
                      </Field>
                      <Field label="Platform Stok Adı">
                        <input value={pc.platformProductName} onChange={e => updatePlatform(plat.id, "platformProductName", e.target.value)} className={inputCls} placeholder={`${plat.label}'daki ürün adı`} />
                      </Field>
                      <Field label="Platform Satış Fiyatı (₺)">
                        <div className="flex gap-2">
                          <input type="number" step="0.01" min="0" value={pc.salePrice} onChange={e => updatePlatform(plat.id, "salePrice", e.target.value)} className={inputCls} placeholder="0.00" />
                          {mode === "edit" && (
                            <button
                              type="button"
                              onClick={() => handlePlatformPriceUpdate(plat.id)}
                              disabled={updatingPlatformPrice[plat.id]}
                              className="px-3 py-2.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap flex-shrink-0 disabled:opacity-50"
                              style={{ borderColor: plat.color, color: plat.color, background: `${plat.color}15` }}
                            >
                              {updatingPlatformPrice[plat.id] ? "..." : "Fiyatı Güncelle"}
                            </button>
                          )}
                        </div>
                      </Field>
                      <Field label="Komisyon Oranı (%)">
                        <div className="relative">
                          <input
                            type="number" step="0.01" min="0" max="100"
                            value={pc.commissionRate}
                            onChange={e => updatePlatform(plat.id, "commissionRate", e.target.value)}
                            className={inputCls + " pr-8"}
                            placeholder="0.00"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-bold">%</span>
                        </div>
                        {pc.commissionRate && pc.salePrice && (
                          <p className="text-xs text-muted-foreground mt-1.5">
                            Komisyon tutarı: <span className={`font-semibold`} style={{ color: plat.color }}>
                              ₺{(Number(pc.salePrice) * Number(pc.commissionRate) / 100).toFixed(2)}
                            </span>
                            {" "}— Net gelir: <span className="font-semibold text-emerald-400">
                              ₺{(Number(pc.salePrice) * (1 - Number(pc.commissionRate) / 100)).toFixed(2)}
                            </span>
                          </p>
                        )}
                      </Field>
                    </div>

                    <Field label="Platform Açıklaması">
                      <HtmlEditor value={pc.description || ""} onChange={v => updatePlatform(plat.id, "description", v)} />
                    </Field>

                    <div>
                      <label className={labelCls}>Platform Görselleri</label>
                      <ImageCarousel
                        images={pc.images || []}
                        onAdd={(url) => updatePlatform(plat.id, "images", [...(pc.images || []), url])}
                        onRemove={(idx) => updatePlatform(plat.id, "images", (pc.images || []).filter((_: string, i: number) => i !== idx))}
                      />
                    </div>

                    {/* Platform Fiyat Geçmişi */}
                    {mode === "edit" && (
                      <div>
                        <div className="flex items-center gap-3 mt-2">
                          <h4 className="text-xs font-bold uppercase tracking-widest whitespace-nowrap" style={{ color: plat.color }}>Fiyat Geçmişi</h4>
                          <div className="flex-1 h-px" style={{ backgroundColor: plat.color + "30" }} />
                        </div>
                        {(platformPriceHistory[plat.id] || []).length === 0 ? (
                          <div className="mt-2 text-center text-muted-foreground text-xs py-4 border border-dashed border-border rounded-xl">Fiyat geçmişi yok. "Fiyatı Güncelle" ile kayıt oluşturabilirsiniz.</div>
                        ) : (
                          <div className="mt-2 overflow-hidden rounded-xl border border-border">
                            <table className="w-full text-xs text-left">
                              <thead className="bg-secondary/40 text-muted-foreground">
                                <tr>
                                  <th className="px-4 py-2.5 font-semibold">Tarih</th>
                                  <th className="px-4 py-2.5 font-semibold text-right">Fiyat (₺)</th>
                                  <th className="px-4 py-2.5 font-semibold">Not</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {(platformPriceHistory[plat.id] || []).map((h: any) => (
                                  <tr key={h.id} className="hover:bg-secondary/20">
                                    <td className="px-4 py-2 text-muted-foreground">{new Date(h.createdAt).toLocaleString("tr-TR")}</td>
                                    <td className="px-4 py-2 font-bold text-right" style={{ color: plat.color }}>{Number(h.price).toFixed(2)}</td>
                                    <td className="px-4 py-2 text-muted-foreground">{h.note || "-"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
