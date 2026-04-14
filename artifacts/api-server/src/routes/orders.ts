import { Router } from "express";
import { db, ordersTable, orderItemsTable, productsTable, warehousesTable } from "@workspace/db";
import { eq, and, sql, or, ilike } from "drizzle-orm";

const router = Router();

async function getOrderWithItems(orderId: number) {
  const [order] = await db.select({
    id: ordersTable.id,
    orderNo: ordersTable.orderNo,
    platform: ordersTable.platform,
    status: ordersTable.status,
    customerName: ordersTable.customerName,
    customerAddress: ordersTable.customerAddress,
    totalAmount: ordersTable.totalAmount,
    warehouseId: ordersTable.warehouseId,
    notes: ordersTable.notes,
    cargoCompany: ordersTable.cargoCompany,
    cargoTrackingNo: ordersTable.cargoTrackingNo,
    shippedAt: ordersTable.shippedAt,
    deliveredAt: ordersTable.deliveredAt,
    createdAt: ordersTable.createdAt,
    updatedAt: ordersTable.updatedAt,
    warehouseName: warehousesTable.name,
  }).from(ordersTable)
    .leftJoin(warehousesTable, eq(ordersTable.warehouseId, warehousesTable.id))
    .where(eq(ordersTable.id, orderId));

  if (!order) return null;

  const items = await db.select({
    id: orderItemsTable.id,
    productId: orderItemsTable.productId,
    quantity: orderItemsTable.quantity,
    unitPrice: orderItemsTable.unitPrice,
    totalPrice: orderItemsTable.totalPrice,
    productName: productsTable.name,
    sku: productsTable.sku,
  }).from(orderItemsTable)
    .leftJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
    .where(eq(orderItemsTable.orderId, orderId));

  return {
    ...order,
    items: items.map(i => ({
      id: i.id,
      productId: i.productId,
      productName: i.productName || "",
      sku: i.sku || "",
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      totalPrice: Number(i.totalPrice),
    })),
  };
}

router.get("/", async (req, res) => {
  try {
    const { status, platform, page = "1", limit = "20", search, onlineOnly } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    if (status) conditions.push(eq(ordersTable.status, status as string));
    if (platform) conditions.push(eq(ordersTable.platform, platform as string));
    if (onlineOnly === "true") {
      conditions.push(
        or(
          eq(ordersTable.platform, "trendyol"),
          eq(ordersTable.platform, "hepsiburada"),
          eq(ordersTable.platform, "amazon"),
          eq(ordersTable.platform, "tsoft")
        )!
      );
    }
    if (search) {
      const q = `%${search}%`;
      conditions.push(or(ilike(ordersTable.customerName, q), ilike(ordersTable.orderNo, q))!);
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const all = await db.select({
      id: ordersTable.id,
      orderNo: ordersTable.orderNo,
      platform: ordersTable.platform,
      status: ordersTable.status,
      customerName: ordersTable.customerName,
      customerAddress: ordersTable.customerAddress,
      totalAmount: ordersTable.totalAmount,
      warehouseId: ordersTable.warehouseId,
      notes: ordersTable.notes,
      createdAt: ordersTable.createdAt,
      updatedAt: ordersTable.updatedAt,
      warehouseName: warehousesTable.name,
    }).from(ordersTable)
      .leftJoin(warehousesTable, eq(ordersTable.warehouseId, warehousesTable.id))
      .where(whereClause)
      .orderBy(sql`${ordersTable.createdAt} DESC`);

    const total = all.length;
    const data = await Promise.all(all.slice(offset, offset + limitNum).map(async (o) => {
      const items = await db.select({
        id: orderItemsTable.id,
        productId: orderItemsTable.productId,
        quantity: orderItemsTable.quantity,
        unitPrice: orderItemsTable.unitPrice,
        totalPrice: orderItemsTable.totalPrice,
        productName: productsTable.name,
        sku: productsTable.sku,
      }).from(orderItemsTable)
        .leftJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
        .where(eq(orderItemsTable.orderId, o.id));

      return {
        ...o,
        items: items.map(i => ({
          id: i.id,
          productId: i.productId,
          productName: i.productName || "",
          sku: i.sku || "",
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
          totalPrice: Number(i.totalPrice),
        })),
      };
    }));

    res.json({ data, total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Siparişler alınamadı" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { orderNo, platform, customerName, customerAddress, warehouseId, notes, items } = req.body;
    if (!platform || !items?.length) return res.status(400).json({ error: "Platform ve ürünler zorunludur" });

    const generatedOrderNo = orderNo || `ORD-${Date.now()}`;
    let totalAmount = 0;
    for (const item of items) {
      totalAmount += item.quantity * item.unitPrice;
    }

    const [order] = await db.insert(ordersTable).values({
      orderNo: generatedOrderNo,
      platform,
      customerName,
      customerAddress,
      warehouseId: warehouseId || null,
      notes,
      totalAmount: totalAmount.toString(),
      status: "pending",
    }).returning();

    await db.insert(orderItemsTable).values(items.map((item: any) => ({
      orderId: order.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toString(),
      totalPrice: (item.quantity * item.unitPrice).toString(),
    })));

    const result = await getOrderWithItems(order.id);
    res.status(201).json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sipariş oluşturulamadı" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const order = await getOrderWithItems(id);
    if (!order) return res.status(404).json({ error: "Sipariş bulunamadı" });
    res.json(order);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sipariş alınamadı" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, notes, platform, customerName, customerAddress, warehouseId, items,
            cargoCompany, cargoTrackingNo, shippedAt, deliveredAt } = req.body;

    const updateFields: any = { updatedAt: new Date() };
    if (status !== undefined) updateFields.status = status;
    if (notes !== undefined) updateFields.notes = notes;
    if (platform !== undefined) updateFields.platform = platform;
    if (customerName !== undefined) updateFields.customerName = customerName;
    if (customerAddress !== undefined) updateFields.customerAddress = customerAddress;
    if (warehouseId !== undefined) updateFields.warehouseId = warehouseId || null;

    // Cargo / shipment fields
    if (cargoCompany !== undefined) updateFields.cargoCompany = cargoCompany || null;
    if (cargoTrackingNo !== undefined) updateFields.cargoTrackingNo = cargoTrackingNo || null;
    if (shippedAt !== undefined) updateFields.shippedAt = shippedAt ? new Date(shippedAt) : null;
    if (deliveredAt !== undefined) updateFields.deliveredAt = deliveredAt ? new Date(deliveredAt) : null;

    // Auto-set timestamps on status transitions
    if (status === "shipped" && shippedAt === undefined) {
      const [cur] = await db.select({ shippedAt: ordersTable.shippedAt }).from(ordersTable).where(eq(ordersTable.id, id));
      if (!cur?.shippedAt) updateFields.shippedAt = new Date();
    }
    if (status === "delivered" && deliveredAt === undefined) {
      const [cur] = await db.select({ deliveredAt: ordersTable.deliveredAt }).from(ordersTable).where(eq(ordersTable.id, id));
      if (!cur?.deliveredAt) updateFields.deliveredAt = new Date();
    }

    if (items !== undefined && Array.isArray(items)) {
      let totalAmount = 0;
      for (const item of items) totalAmount += item.quantity * item.unitPrice;
      updateFields.totalAmount = totalAmount.toString();
      await db.delete(orderItemsTable).where(eq(orderItemsTable.orderId, id));
      if (items.length > 0) {
        await db.insert(orderItemsTable).values(items.map((item: any) => ({
          orderId: id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toString(),
          totalPrice: (item.quantity * item.unitPrice).toString(),
        })));
      }
    }

    await db.update(ordersTable).set(updateFields).where(eq(ordersTable.id, id));
    const order = await getOrderWithItems(id);
    if (!order) return res.status(404).json({ error: "Sipariş bulunamadı" });
    res.json(order);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Sipariş güncellenemedi" });
  }
});

export default router;
