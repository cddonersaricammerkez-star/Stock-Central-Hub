import { Router } from "express";
import { db } from "@workspace/db";
import {
  invoicesTable,
  invoiceItemsTable,
  suppliersTable,
  productsTable,
  ordersTable,
} from "@workspace/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";

const router = Router();

// Auto-generate invoice number: ALS-2604-0001 for alış, STS-2604-0001 for satış
async function generateInvoiceNo(type: string): Promise<string> {
  const prefix = type === "alis" ? "ALS" : "STS";
  const now = new Date();
  const ym = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const count = await db
    .select({ c: sql<number>`count(*)` })
    .from(invoicesTable)
    .where(eq(invoicesTable.invoiceType, type));
  const seq = String(Number(count[0].c) + 1).padStart(4, "0");
  return `${prefix}-${ym}-${seq}`;
}

// GET /api/invoices?type=alis&status=taslak&supplierId=1
router.get("/", async (req, res) => {
  try {
    const { type, status, supplierId } = req.query as Record<string, string>;
    const conditions: any[] = [];
    if (type) conditions.push(eq(invoicesTable.invoiceType, type));
    if (status) conditions.push(eq(invoicesTable.status, status));
    if (supplierId) conditions.push(eq(invoicesTable.supplierId, Number(supplierId)));

    const invoices = await db
      .select({
        id: invoicesTable.id,
        invoiceNo: invoicesTable.invoiceNo,
        invoiceType: invoicesTable.invoiceType,
        status: invoicesTable.status,
        supplierId: invoicesTable.supplierId,
        supplierName: suppliersTable.name,
        customerName: invoicesTable.customerName,
        customerAddress: invoicesTable.customerAddress,
        orderId: invoicesTable.orderId,
        orderNo: sql<string | null>`(select order_no from orders where id = ${invoicesTable.orderId})`,
        invoiceDate: invoicesTable.invoiceDate,
        dueDate: invoicesTable.dueDate,
        notes: invoicesTable.notes,
        createdAt: invoicesTable.createdAt,
      })
      .from(invoicesTable)
      .leftJoin(suppliersTable, eq(invoicesTable.supplierId, suppliersTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(invoicesTable.createdAt));

    // Compute totals per invoice from items
    const allItems = await db
      .select({
        invoiceId: invoiceItemsTable.invoiceId,
        quantity: invoiceItemsTable.quantity,
        unitPrice: invoiceItemsTable.unitPrice,
        vatRate: invoiceItemsTable.vatRate,
      })
      .from(invoiceItemsTable);

    const totalsMap: Record<number, { subtotal: number; vatTotal: number; grandTotal: number; itemCount: number }> = {};
    for (const item of allItems) {
      if (!totalsMap[item.invoiceId]) totalsMap[item.invoiceId] = { subtotal: 0, vatTotal: 0, grandTotal: 0, itemCount: 0 };
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice);
      const vat = Number(item.vatRate);
      const lineSubtotal = qty * price;
      const lineVat = lineSubtotal * (vat / 100);
      totalsMap[item.invoiceId].subtotal += lineSubtotal;
      totalsMap[item.invoiceId].vatTotal += lineVat;
      totalsMap[item.invoiceId].grandTotal += lineSubtotal + lineVat;
      totalsMap[item.invoiceId].itemCount += 1;
    }

    const result = invoices.map(inv => ({
      ...inv,
      subtotal: totalsMap[inv.id]?.subtotal ?? 0,
      vatTotal: totalsMap[inv.id]?.vatTotal ?? 0,
      grandTotal: totalsMap[inv.id]?.grandTotal ?? 0,
      itemCount: totalsMap[inv.id]?.itemCount ?? 0,
    }));

    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fatura listesi alınamadı" });
  }
});

// GET /api/invoices/:id
router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [invoice] = await db
      .select({
        id: invoicesTable.id,
        invoiceNo: invoicesTable.invoiceNo,
        invoiceType: invoicesTable.invoiceType,
        status: invoicesTable.status,
        supplierId: invoicesTable.supplierId,
        supplierName: suppliersTable.name,
        customerName: invoicesTable.customerName,
        customerAddress: invoicesTable.customerAddress,
        orderId: invoicesTable.orderId,
        orderNo: sql<string | null>`(select order_no from orders where id = ${invoicesTable.orderId})`,
        invoiceDate: invoicesTable.invoiceDate,
        dueDate: invoicesTable.dueDate,
        notes: invoicesTable.notes,
        createdAt: invoicesTable.createdAt,
      })
      .from(invoicesTable)
      .leftJoin(suppliersTable, eq(invoicesTable.supplierId, suppliersTable.id))
      .where(eq(invoicesTable.id, id))
      .limit(1);

    if (!invoice) return res.status(404).json({ error: "Fatura bulunamadı" });

    const items = await db
      .select({
        id: invoiceItemsTable.id,
        invoiceId: invoiceItemsTable.invoiceId,
        productId: invoiceItemsTable.productId,
        productName: invoiceItemsTable.productName,
        sku: invoiceItemsTable.sku,
        quantity: invoiceItemsTable.quantity,
        unitPrice: invoiceItemsTable.unitPrice,
        vatRate: invoiceItemsTable.vatRate,
        notes: invoiceItemsTable.notes,
      })
      .from(invoiceItemsTable)
      .where(eq(invoiceItemsTable.invoiceId, id));

    // Compute totals
    const subtotal = items.reduce((s, i) => s + Number(i.quantity) * Number(i.unitPrice), 0);
    const vatTotal = items.reduce((s, i) => s + Number(i.quantity) * Number(i.unitPrice) * (Number(i.vatRate) / 100), 0);
    const grandTotal = subtotal + vatTotal;

    res.json({ ...invoice, items, subtotal, vatTotal, grandTotal });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fatura alınamadı" });
  }
});

// POST /api/invoices
router.post("/", async (req, res) => {
  try {
    const { invoiceType, status, supplierId, customerName, customerAddress, orderId, invoiceDate, dueDate, notes, items } = req.body;

    const invoiceNo = await generateInvoiceNo(invoiceType);

    const [invoice] = await db
      .insert(invoicesTable)
      .values({
        invoiceNo,
        invoiceType,
        status: status || "taslak",
        supplierId: supplierId ? Number(supplierId) : null,
        customerName: customerName || null,
        customerAddress: customerAddress || null,
        orderId: orderId ? Number(orderId) : null,
        invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10),
        dueDate: dueDate || null,
        notes: notes || null,
      })
      .returning();

    if (items && items.length > 0) {
      await db.insert(invoiceItemsTable).values(
        items.map((item: any) => ({
          invoiceId: invoice.id,
          productId: item.productId ? Number(item.productId) : null,
          productName: item.productName || "",
          sku: item.sku || null,
          quantity: String(item.quantity),
          unitPrice: String(item.unitPrice),
          vatRate: String(item.vatRate ?? 20),
          notes: item.notes || null,
        }))
      );
    }

    res.status(201).json(invoice);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fatura oluşturulamadı" });
  }
});

// PUT /api/invoices/:id
router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, supplierId, customerName, customerAddress, orderId, invoiceDate, dueDate, notes, items } = req.body;

    const [existing] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Fatura bulunamadı" });
    if (existing.status === "odendi" || existing.status === "iptal") {
      return res.status(400).json({ error: "Ödendi veya iptal edilmiş fatura düzenlenemez" });
    }

    const [invoice] = await db
      .update(invoicesTable)
      .set({
        status: status || undefined,
        supplierId: supplierId ? Number(supplierId) : null,
        customerName: customerName || null,
        customerAddress: customerAddress || null,
        orderId: orderId ? Number(orderId) : null,
        invoiceDate: invoiceDate || undefined,
        dueDate: dueDate || null,
        notes: notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(invoicesTable.id, id))
      .returning();

    if (items !== undefined) {
      await db.delete(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, id));
      if (items.length > 0) {
        await db.insert(invoiceItemsTable).values(
          items.map((item: any) => ({
            invoiceId: id,
            productId: item.productId ? Number(item.productId) : null,
            productName: item.productName || "",
            sku: item.sku || null,
            quantity: String(item.quantity),
            unitPrice: String(item.unitPrice),
            vatRate: String(item.vatRate ?? 20),
            notes: item.notes || null,
          }))
        );
      }
    }

    res.json(invoice);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fatura güncellenemedi" });
  }
});

// DELETE /api/invoices/:id
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [existing] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Fatura bulunamadı" });
    if (existing.status === "odendi") {
      return res.status(400).json({ error: "Ödenmiş fatura silinemez" });
    }
    await db.delete(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, id));
    await db.delete(invoicesTable).where(eq(invoicesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Fatura silinemedi" });
  }
});

export default router;
