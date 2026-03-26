import { Router } from "express";
import { db } from "@workspace/db";
import { productImagesTable, productsTable } from "@workspace/db/schema";
import { eq, asc } from "drizzle-orm";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";

const router = Router({ mergeParams: true });
const storageService = new ObjectStorageService();

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

// Parse a local object path (/bucket/prefix/...) into bucket + objectName
function parseLocalPath(path: string): { bucketName: string; objectName: string } {
  if (!path.startsWith("/")) path = `/${path}`;
  const parts = path.split("/");
  if (parts.length < 3) throw new Error(`Invalid path: ${path}`);
  return { bucketName: parts[1], objectName: parts.slice(2).join("/") };
}

// Generate a presigned PUT URL using Replit's signing sidecar
async function signUploadURL(bucketName: string, objectName: string): Promise<string> {
  const response = await fetch(`${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bucket_name: bucketName,
      object_name: objectName,
      method: "PUT",
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Failed to sign URL: ${response.status}`);
  const { signed_url } = await response.json();
  return signed_url;
}

// Build presigned PUT URL for path: publish/{sku}/{filename}
async function getCustomPresignedUploadURL(storagePath: string): Promise<string> {
  const privateDir = storageService.getPrivateObjectDir();
  const fullPath = `${privateDir}/${storagePath}`;
  const { bucketName, objectName } = parseLocalPath(fullPath);
  return signUploadURL(bucketName, objectName);
}

// GET /api/products/:id/images
router.get("/", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const images = await db
      .select()
      .from(productImagesTable)
      .where(eq(productImagesTable.productId, productId))
      .orderBy(asc(productImagesTable.sortOrder));
    res.json(images);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Görseller alınamadı" });
  }
});

// POST /api/products/:id/images/upload-url  — get presigned URL for direct upload to GCS
// Stores the file at: publish/{sku}/{timestamp}.{ext}
router.post("/upload-url", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const { filename, contentType } = req.body as { filename: string; contentType: string };

    // Fetch the product to get its SKU
    const [product] = await db
      .select({ sku: productsTable.sku })
      .from(productsTable)
      .where(eq(productsTable.id, productId))
      .limit(1);

    if (!product) return res.status(404).json({ error: "Ürün bulunamadı" });

    const safeSku = product.sku.replace(/[^a-zA-Z0-9_-]/g, "_");
    const ext = filename.split(".").pop()?.toLowerCase() || "jpg";
    const ts = Date.now();
    const safeFilename = `${ts}.${ext}`;
    const storagePath = `publish/${safeSku}/${safeFilename}`;

    const uploadURL = await getCustomPresignedUploadURL(storagePath);
    const objectPath = `/objects/${storagePath}`;

    res.json({ uploadURL, storagePath, objectPath, filename: safeFilename, contentType });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Upload URL alınamadı" });
  }
});

// POST /api/products/:id/images  — save image metadata after successful upload
router.post("/", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const { sku, filename, objectPath, storagePath } = req.body as {
      sku: string; filename: string; objectPath: string; storagePath: string;
    };

    // Get current images for sort order
    const existing = await db
      .select({ sortOrder: productImagesTable.sortOrder })
      .from(productImagesTable)
      .where(eq(productImagesTable.productId, productId))
      .orderBy(asc(productImagesTable.sortOrder));

    const maxOrder = existing.length > 0 ? Math.max(...existing.map(e => e.sortOrder)) + 1 : 0;
    const isPrimary = existing.length === 0; // first image is primary

    const [img] = await db
      .insert(productImagesTable)
      .values({ productId, sku, filename, objectPath, storagePath, sortOrder: maxOrder, isPrimary })
      .returning();

    res.status(201).json(img);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Görsel kaydedilemedi" });
  }
});

// PUT /api/products/:id/images/reorder  — update sort orders + primary flag
router.put("/reorder", async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const { order } = req.body as { order: Array<{ id: number; sortOrder: number; isPrimary: boolean }> };

    await Promise.all(
      order.map(item =>
        db
          .update(productImagesTable)
          .set({ sortOrder: item.sortOrder, isPrimary: item.isPrimary })
          .where(eq(productImagesTable.id, item.id))
      )
    );

    const updated = await db
      .select()
      .from(productImagesTable)
      .where(eq(productImagesTable.productId, productId))
      .orderBy(asc(productImagesTable.sortOrder));

    res.json(updated);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sıralama güncellenemedi" });
  }
});

// DELETE /api/products/:id/images/:imageId
router.delete("/:imageId", async (req, res) => {
  try {
    const imageId = parseInt(req.params.imageId);
    const productId = parseInt(req.params.id);

    const [img] = await db
      .select()
      .from(productImagesTable)
      .where(eq(productImagesTable.id, imageId))
      .limit(1);

    if (img) {
      // Try to delete from GCS (ignore errors)
      try {
        const file = await storageService.getObjectEntityFile(img.objectPath);
        await file.delete();
      } catch (_) {}

      await db.delete(productImagesTable).where(eq(productImagesTable.id, imageId));

      // If deleted image was primary, promote the next one
      if (img.isPrimary) {
        const remaining = await db
          .select()
          .from(productImagesTable)
          .where(eq(productImagesTable.productId, productId))
          .orderBy(asc(productImagesTable.sortOrder))
          .limit(1);
        if (remaining[0]) {
          await db
            .update(productImagesTable)
            .set({ isPrimary: true })
            .where(eq(productImagesTable.id, remaining[0].id));
        }
      }
    }

    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Görsel silinemedi" });
  }
});

// PUT /api/products/:id/images/:imageId/primary  — set as primary
router.put("/:imageId/primary", async (req, res) => {
  try {
    const imageId = parseInt(req.params.imageId);
    const productId = parseInt(req.params.id);

    await db
      .update(productImagesTable)
      .set({ isPrimary: false })
      .where(eq(productImagesTable.productId, productId));

    await db
      .update(productImagesTable)
      .set({ isPrimary: true })
      .where(eq(productImagesTable.id, imageId));

    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Ana görsel ayarlanamadı" });
  }
});

export default router;
