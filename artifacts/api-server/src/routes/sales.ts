import { Router } from "express";
import { db, salesTable, saleItemsTable, staffTable, productsTable, customersTable, storesTable, giftVouchersTable } from "@workspace/db";
import { eq, and, gte, lte, isNotNull, SQL, sql } from "drizzle-orm";
import { CreateSaleBody, GetSaleParams, ListSalesQueryParams } from "@workspace/api-zod";
import { sendSms, buildSaleReceiptSms } from "../lib/sms";

const router = Router();

async function generateReceiptNumber(storeId: number): Promise<string> {
  const result = await db.execute(sql`
    UPDATE stores SET receipt_counter = receipt_counter + 1
    WHERE id = ${storeId}
    RETURNING receipt_counter, receipt_prefix, name
  `);
  const row = result.rows?.[0] as { receipt_counter: number; receipt_prefix: string | null; name: string } | undefined;
  if (!row) {
    const ts = Date.now().toString(36).toUpperCase();
    return `RCP-${ts}`;
  }
  const customPrefix = row.receipt_prefix?.toUpperCase().trim();
  const autoPrefix = row.name.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 3) || "RCP";
  const prefix = customPrefix || autoPrefix;
  const storeIdPad = String(storeId).padStart(3, "0");
  const counterPad = String(row.receipt_counter).padStart(6, "0");
  return `${prefix}${storeIdPad}-${counterPad}`;
}

async function formatSaleDetail(sale: typeof salesTable.$inferSelect) {
  const items = await db.select().from(saleItemsTable).where(eq(saleItemsTable.saleId, sale.id));
  const productIds = [...new Set(items.map(i => i.productId))];
  const allProducts = await Promise.all(
    productIds.map(pid => db.select().from(productsTable).where(eq(productsTable.id, pid)))
  );
  const productMap = new Map(allProducts.flat().map(p => [p.id, p.name]));

  let staffName: string | null = null;
  if (sale.staffId) {
    const [staff] = await db.select().from(staffTable).where(eq(staffTable.id, sale.staffId));
    staffName = staff?.name ?? null;
  }

  let customerName: string | null = null;
  if (sale.customerId) {
    const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, sale.customerId));
    customerName = customer?.name ?? null;
  }

  const totalAmount = Number(sale.totalAmount);
  const amountPaid = sale.amountPaid !== null && sale.amountPaid !== undefined ? Number(sale.amountPaid) : null;

  return {
    id: sale.id,
    receiptNumber: sale.receiptNumber,
    staffId: sale.staffId ?? null,
    staffName,
    customerId: sale.customerId ?? null,
    customerName,
    totalAmount,
    amountPaid,
    balance: amountPaid !== null ? totalAmount - amountPaid : 0,
    discount: Number(sale.discount),
    tax: Number(sale.tax),
    paymentMethod: sale.paymentMethod,
    status: sale.status,
    notes: sale.notes ?? null,
    createdAt: sale.createdAt.toISOString(),
    items: items.map(i => ({
      productId: i.productId,
      productName: productMap.get(i.productId) ?? "",
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      total: Number(i.total),
    })),
  };
}

router.get("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const q = ListSalesQueryParams.safeParse(req.query);
  const filters: SQL[] = [eq(salesTable.storeId, storeId)];
  if (q.success) {
    if (q.data.startDate) filters.push(gte(salesTable.createdAt, new Date(q.data.startDate)));
    if (q.data.endDate) filters.push(lte(salesTable.createdAt, new Date(q.data.endDate)));
    if (q.data.staffId) filters.push(eq(salesTable.staffId, q.data.staffId));
    if (q.data.status) filters.push(eq(salesTable.status, q.data.status));
  }
  const rows = await db.select().from(salesTable).where(and(...filters)).orderBy(salesTable.createdAt);

  const staffIds = [...new Set(rows.map(r => r.staffId).filter(Boolean) as number[])];
  const staffMap = new Map<number, string>();
  for (const sid of staffIds) {
    const [s] = await db.select().from(staffTable).where(eq(staffTable.id, sid));
    if (s) staffMap.set(sid, s.name);
  }

  return res.json(rows.map(r => {
    const totalAmount = Number(r.totalAmount);
    const amountPaid = r.amountPaid !== null && r.amountPaid !== undefined ? Number(r.amountPaid) : null;
    return {
      id: r.id,
      receiptNumber: r.receiptNumber,
      staffId: r.staffId ?? null,
      staffName: r.staffId ? (staffMap.get(r.staffId) ?? null) : null,
      customerId: r.customerId ?? null,
      totalAmount,
      amountPaid,
      balance: amountPaid !== null ? totalAmount - amountPaid : 0,
      discount: Number(r.discount),
      tax: Number(r.tax),
      paymentMethod: r.paymentMethod,
      status: r.status,
      notes: r.notes ?? null,
      createdAt: r.createdAt.toISOString(),
    };
  }));
});

router.post("/", async (req, res) => {
  const storeId = req.user!.storeId;
  const parsed = CreateSaleBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });

  const { items, staffId, discount = 0, tax = 0, paymentMethod, notes } = parsed.data;
  const { customerId: rawCustomerId, amountPaid: rawAmountPaid, voucherCode: rawVoucherCode } = req.body;
  const customerId = rawCustomerId ? Number(rawCustomerId) : null;
  const voucherCode = typeof rawVoucherCode === "string" && rawVoucherCode.trim() ? rawVoucherCode.trim().toUpperCase() : null;

  let subtotal = 0;
  for (const item of items) {
    subtotal += item.quantity * item.unitPrice;
  }

  // Validate voucher before transaction
  let voucherRow: typeof giftVouchersTable.$inferSelect | null = null;
  let voucherDeduction = 0;
  if (voucherCode) {
    const [found] = await db.select().from(giftVouchersTable)
      .where(and(eq(giftVouchersTable.storeId, storeId), eq(giftVouchersTable.code, voucherCode)));
    if (found && found.status === "active" && !(found.expiresAt && found.expiresAt < new Date())) {
      voucherRow = found;
      voucherDeduction = Math.min(Number(found.balance), Math.max(0, subtotal - discount + tax));
    }
  }

  const effectiveDiscount = discount + voucherDeduction;
  const totalAmount = Math.max(0, subtotal - effectiveDiscount + tax);
  const receiptNumber = await generateReceiptNumber(storeId);

  const amountPaid = paymentMethod === "credit"
    ? String(rawAmountPaid !== undefined ? Number(rawAmountPaid) : 0)
    : null;

  // Validate stock for all items before opening the transaction
  for (const item of items) {
    const [product] = await db.select({ stock: productsTable.stock, name: productsTable.name })
      .from(productsTable)
      .where(and(eq(productsTable.id, item.productId), eq(productsTable.storeId, storeId)));
    if (!product) return res.status(400).json({ error: `Product not found` });
    if (Number(product.stock) < item.quantity) {
      return res.status(400).json({ error: `Not enough stock for "${product.name}". Available: ${product.stock}, requested: ${item.quantity}` });
    }
  }

  const sale = await db.transaction(async (tx) => {
    const [newSale] = await tx.insert(salesTable).values({
      storeId,
      receiptNumber,
      staffId: staffId ?? null,
      customerId,
      totalAmount: String(totalAmount),
      amountPaid,
      discount: String(effectiveDiscount),
      tax: String(tax),
      paymentMethod,
      status: "completed",
      notes: voucherCode ? `${notes ? notes + " | " : ""}Voucher: ${voucherCode}` : (notes ?? null),
    }).returning();

    // Redeem voucher inside the transaction
    if (voucherRow && voucherDeduction > 0) {
      const newBalance = Number(voucherRow.balance) - voucherDeduction;
      await tx.update(giftVouchersTable)
        .set({
          balance: String(newBalance),
          status: newBalance <= 0 ? "used" : "active",
        })
        .where(eq(giftVouchersTable.id, voucherRow.id));
    }

    for (const item of items) {
      await tx.insert(saleItemsTable).values({
        saleId: newSale.id,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: String(item.unitPrice),
        total: String(item.quantity * item.unitPrice),
      });
      // Atomic decrement — no read-then-write race condition
      await tx.update(productsTable)
        .set({ stock: sql`GREATEST(0, ${productsTable.stock} - ${item.quantity})` })
        .where(eq(productsTable.id, item.productId));
    }

    return newSale;
  });

  const detail = await formatSaleDetail(sale);

  // Fire-and-forget SMS receipt to customer
  if (customerId) {
    (async () => {
      try {
        const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, customerId));
        if (customer?.phone) {
          const [store] = await db.select({ name: storesTable.name }).from(storesTable).where(eq(storesTable.id, storeId));
          await sendSms({
            to: customer.phone,
            message: buildSaleReceiptSms({
              storeName: store?.name ?? "RetailPulse",
              receiptNumber: sale.receiptNumber,
              total: Number(sale.totalAmount),
              paymentMethod: sale.paymentMethod,
              balance: detail.balance > 0 ? detail.balance : undefined,
            }),
          });
        }
      } catch { /* SMS errors must never block the sale response */ }
    })();
  }

  return res.status(201).json(detail);
});

// PATCH /api/sales/:id/payment — record a payment against a credit sale
router.patch("/:id/payment", async (req, res) => {
  const storeId = req.user!.storeId;
  const id = Number(req.params.id);
  const { amount } = req.body;
  if (!amount || Number(amount) <= 0) return res.status(400).json({ error: "Invalid amount" });

  const [sale] = await db.select().from(salesTable).where(and(eq(salesTable.id, id), eq(salesTable.storeId, storeId)));
  if (!sale) return res.status(404).json({ error: "Sale not found" });
  if (!sale.customerId) return res.status(400).json({ error: "Sale is not linked to a customer" });

  const currentPaid = Number(sale.amountPaid ?? 0);
  const newPaid = Math.min(currentPaid + Number(amount), Number(sale.totalAmount));

  const [updated] = await db.update(salesTable)
    .set({ amountPaid: String(newPaid) })
    .where(and(eq(salesTable.id, id), eq(salesTable.storeId, storeId)))
    .returning();

  return res.json({
    id: updated.id,
    totalAmount: Number(updated.totalAmount),
    amountPaid: Number(updated.amountPaid),
    balance: Number(updated.totalAmount) - Number(updated.amountPaid ?? 0),
  });
});

router.get("/:id", async (req, res) => {
  const storeId = req.user!.storeId;
  const p = GetSaleParams.safeParse({ id: Number(req.params.id) });
  if (!p.success) return res.status(400).json({ error: "Invalid id" });
  const [sale] = await db.select().from(salesTable)
    .where(and(eq(salesTable.id, p.data.id), eq(salesTable.storeId, storeId)));
  if (!sale) return res.status(404).json({ error: "Not found" });
  return res.json(await formatSaleDetail(sale));
});

// PATCH /api/sales/:id — edit sale metadata (admin/manager only)
router.patch("/:id", async (req, res) => {
  const { role, storeId } = req.user!;
  if (role !== "admin" && role !== "manager" && role !== "superadmin") {
    return res.status(403).json({ error: "Admin or manager access required" });
  }
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const [sale] = await db.select().from(salesTable)
    .where(and(eq(salesTable.id, id), eq(salesTable.storeId, storeId)));
  if (!sale) return res.status(404).json({ error: "Sale not found" });

  const { notes, paymentMethod, status, discount, tax, amountPaid } = req.body;
  const updateData: Record<string, unknown> = {};
  if (notes !== undefined) updateData.notes = notes === null || notes === "" ? null : String(notes);
  if (paymentMethod !== undefined) updateData.paymentMethod = paymentMethod;
  if (status !== undefined) updateData.status = status;
  if (discount !== undefined) updateData.discount = String(Number(discount));
  if (tax !== undefined) updateData.tax = String(Number(tax));
  if (amountPaid !== undefined) updateData.amountPaid = amountPaid === null ? null : String(Number(amountPaid));

  if (Object.keys(updateData).length === 0) {
    return res.json(await formatSaleDetail(sale));
  }

  const [updated] = await db.update(salesTable)
    .set(updateData)
    .where(and(eq(salesTable.id, id), eq(salesTable.storeId, storeId)))
    .returning();
  return res.json(await formatSaleDetail(updated));
});

// DELETE /api/sales/:id — delete a sale and restore stock (admin only)
router.delete("/:id", async (req, res) => {
  const { role, storeId } = req.user!;
  if (role !== "admin" && role !== "superadmin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const [sale] = await db.select().from(salesTable)
    .where(and(eq(salesTable.id, id), eq(salesTable.storeId, storeId)));
  if (!sale) return res.status(404).json({ error: "Sale not found" });

  const items = await db.select().from(saleItemsTable).where(eq(saleItemsTable.saleId, id));

  await db.transaction(async (tx) => {
    // Restore stock for each item
    for (const item of items) {
      await tx.update(productsTable)
        .set({ stock: sql`${productsTable.stock} + ${item.quantity}` })
        .where(and(eq(productsTable.id, item.productId), eq(productsTable.storeId, storeId)));
    }
    await tx.delete(saleItemsTable).where(eq(saleItemsTable.saleId, id));
    await tx.delete(salesTable).where(and(eq(salesTable.id, id), eq(salesTable.storeId, storeId)));
  });

  return res.status(204).send();
});

export default router;
