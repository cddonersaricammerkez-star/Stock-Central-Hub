import { useState, useEffect, useRef, useCallback } from "react";
import { Upload, Trash2, Star, StarOff, GripVertical, ImageIcon, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ProductImage {
  id: number;
  productId: number;
  sku: string;
  filename: string;
  objectPath: string;
  storagePath: string;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: string;
}

interface Props {
  productId: number | null;
  sku: string;
}

export function ProductImageGallery({ productId, sku }: Props) {
  const [images, setImages] = useState<ProductImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>("");
  const [orderChanged, setOrderChanged] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Drag state
  const dragItem = useRef<number | null>(null);
  const dragOver = useRef<number | null>(null);

  const fetchImages = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/products/${productId}/images`);
      if (!res.ok) throw new Error("Görseller alınamadı");
      const data = await res.json();
      setImages(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !productId) return;
    e.target.value = "";
    setUploading(true);
    setError(null);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadProgress(`${i + 1} / ${files.length} yükleniyor: ${file.name}`);
      try {
        // Step 1: Get presigned URL
        const urlRes = await fetch(`${BASE}/api/products/${productId}/images/upload-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename: file.name, contentType: file.type }),
        });
        if (!urlRes.ok) throw new Error("Upload URL alınamadı");
        const { uploadURL, storagePath, objectPath, filename } = await urlRes.json();

        // Step 2: Upload directly to GCS
        const uploadRes = await fetch(uploadURL, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!uploadRes.ok) throw new Error("Dosya yüklenemedi");

        // Step 3: Save metadata to DB
        const saveRes = await fetch(`${BASE}/api/products/${productId}/images`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sku, filename, objectPath, storagePath }),
        });
        if (!saveRes.ok) throw new Error("Görsel kaydedilemedi");
      } catch (err: any) {
        setError(`${file.name}: ${err.message}`);
      }
    }

    setUploading(false);
    setUploadProgress("");
    await fetchImages();
    showSuccess("Fotoğraflar başarıyla yüklendi.");
  };

  const handleDelete = async (imgId: number) => {
    if (!productId) return;
    if (!confirm("Bu fotoğrafı silmek istediğinizden emin misiniz?")) return;
    try {
      await fetch(`${BASE}/api/products/${productId}/images/${imgId}`, { method: "DELETE" });
      await fetchImages();
    } catch {
      setError("Görsel silinemedi");
    }
  };

  const handleSetPrimary = async (imgId: number) => {
    if (!productId) return;
    try {
      await fetch(`${BASE}/api/products/${productId}/images/${imgId}/primary`, { method: "PUT" });
      await fetchImages();
      showSuccess("Ana görsel güncellendi.");
    } catch {
      setError("Ana görsel ayarlanamadı");
    }
  };

  // Drag-and-drop reorder
  const handleDragStart = (idx: number) => { dragItem.current = idx; };
  const handleDragEnter = (idx: number) => { dragOver.current = idx; };

  const handleDragEnd = () => {
    if (dragItem.current === null || dragOver.current === null) return;
    if (dragItem.current === dragOver.current) { dragItem.current = null; dragOver.current = null; return; }

    const reordered = [...images];
    const [moved] = reordered.splice(dragItem.current, 1);
    reordered.splice(dragOver.current, 0, moved);

    // Update sortOrder values based on new positions
    const updated = reordered.map((img, idx) => ({
      ...img,
      sortOrder: idx,
      isPrimary: idx === 0 ? img.isPrimary : img.isPrimary,
    }));

    dragItem.current = null;
    dragOver.current = null;
    setImages(updated);
    setOrderChanged(true);
  };

  const handleSaveOrder = async () => {
    if (!productId) return;
    setSavingOrder(true);
    try {
      const order = images.map((img, idx) => ({
        id: img.id,
        sortOrder: idx,
        isPrimary: img.isPrimary,
      }));
      const res = await fetch(`${BASE}/api/products/${productId}/images/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order }),
      });
      if (!res.ok) throw new Error("Sıralama kaydedilemedi");
      const updated = await res.json();
      setImages(updated);
      setOrderChanged(false);
      showSuccess("Sıralama kaydedildi.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSavingOrder(false);
    }
  };

  const imageUrl = (img: ProductImage) =>
    `${BASE}/api/storage${img.objectPath}`;

  if (!productId) {
    return (
      <div className="bg-secondary/20 rounded-2xl p-12 text-center text-muted-foreground border border-border border-dashed">
        <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-25" />
        <p className="text-sm">Fotoğraf yüklemek için önce ürünü kaydedin.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors text-sm disabled:opacity-60"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {uploading ? uploadProgress : "Fotoğraf Yükle"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          <span className="text-xs text-muted-foreground">
            {images.length} fotoğraf • publish/{sku}/
          </span>
        </div>
        {orderChanged && (
          <button
            type="button"
            onClick={handleSaveOrder}
            disabled={savingOrder}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors text-sm disabled:opacity-60"
          >
            {savingOrder ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Sıralamayı Kaydet
          </button>
        )}
      </div>

      {/* Status messages */}
      {error && (
        <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
          <button type="button" onClick={() => setError(null)} className="ml-auto text-destructive/60 hover:text-destructive">✕</button>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Yükleniyor...</span>
        </div>
      ) : images.length === 0 ? (
        <div className="bg-secondary/20 rounded-2xl p-12 text-center text-muted-foreground border border-border border-dashed">
          <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-25" />
          <p className="text-sm font-medium mb-1">Henüz fotoğraf eklenmedi</p>
          <p className="text-xs">Fotoğraf yüklemek için "Fotoğraf Yükle" butonunu kullanın.</p>
          <p className="text-xs mt-1 text-muted-foreground/60">Dosyalar <code className="bg-secondary px-1 py-0.5 rounded text-primary/70">publish/{sku}/</code> klasörüne kaydedilecek.</p>
        </div>
      ) : (
        <>
          {/* Drag hint */}
          <p className="text-xs text-muted-foreground">
            Fotoğrafları sürükleyerek sıralayın. İlk fotoğraf kapak görseli olarak kullanılabilir.
          </p>
          {/* Image grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {images.map((img, idx) => (
              <div
                key={img.id}
                draggable
                onDragStart={() => handleDragStart(idx)}
                onDragEnter={() => handleDragEnter(idx)}
                onDragEnd={handleDragEnd}
                onDragOver={e => e.preventDefault()}
                className={`group relative rounded-2xl overflow-hidden border-2 transition-all cursor-grab active:cursor-grabbing bg-secondary/30
                  ${img.isPrimary ? "border-primary shadow-lg shadow-primary/20" : "border-border hover:border-border/80"}`}
                style={{ aspectRatio: "1" }}
              >
                {/* Image */}
                <img
                  src={imageUrl(img)}
                  alt={img.filename}
                  className="w-full h-full object-cover"
                  onError={e => {
                    const el = e.target as HTMLImageElement;
                    el.style.display = "none";
                    const parent = el.parentElement;
                    if (parent) {
                      const placeholder = parent.querySelector(".img-placeholder") as HTMLElement;
                      if (placeholder) placeholder.style.display = "flex";
                    }
                  }}
                />
                <div className="img-placeholder hidden absolute inset-0 items-center justify-center text-muted-foreground/30">
                  <ImageIcon className="w-10 h-10" />
                </div>

                {/* Priority badge (top-left) */}
                <div className="absolute top-2 left-2">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full shadow-sm
                    ${img.isPrimary ? "bg-primary text-white" : "bg-black/70 text-white"}`}>
                    {idx + 1}
                  </span>
                </div>

                {/* Kapak badge (top-right, if primary) */}
                {img.isPrimary && (
                  <div className="absolute top-2 right-2">
                    <span className="flex items-center gap-1 text-xs font-bold bg-primary text-white px-2 py-0.5 rounded-full shadow-sm">
                      <Star className="w-3 h-3" />
                      Kapak
                    </span>
                  </div>
                )}

                {/* Drag handle */}
                <div className="absolute bottom-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="bg-black/70 rounded-lg p-1 text-white/70">
                    <GripVertical className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Action buttons overlay */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all flex flex-col items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                  {!img.isPrimary && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(img.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/90 hover:bg-primary text-white text-xs rounded-full transition-colors shadow-lg"
                    >
                      <Star className="w-3 h-3" />
                      Ana Görsel Yap
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(img.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-destructive/90 hover:bg-destructive text-white text-xs rounded-full transition-colors shadow-lg"
                  >
                    <Trash2 className="w-3 h-3" />
                    Sil
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Storage path info */}
          <div className="text-xs text-muted-foreground/50 bg-secondary/20 rounded-xl px-4 py-2 font-mono">
            📁 publish/{sku}/ ({images.length} dosya)
          </div>
        </>
      )}
    </div>
  );
}
