import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, products, coupons, storeSettings, payments } from "@/db/schema";
import { eq, desc, inArray } from "drizzle-orm";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { generatePixPayload, generatePixQrDataUrl, generateTxId, generateAccessToken } from "@/lib/pix";
import { notifySale, logActivity } from "@/lib/discord";

async function getSetting(key: string, fallback = "") {
  const [s] = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
  return s?.value || fallback;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { items, customerName, customerEmail, couponCode, paymentMethod } = body;
    if (!items?.length) return NextResponse.json({ error: "Carrinho vazio." }, { status: 400 });
    if (!customerName || !customerEmail) return NextResponse.json({ error: "Informe nome e e-mail." }, { status: 400 });

    const user = await getCurrentUser(req);
    const productIds = items.map((i: { productId: string }) => i.productId);
    const dbProducts = await db.select().from(products).where(inArray(products.id, productIds));
    const map = new Map(dbProducts.map((p) => [p.id, p]));

    let subtotal = 0;
    const validatedItems: { productId: string; productName: string; price: number; quantity: number }[] = [];
    for (const item of items) {
      const p = map.get(item.productId);
      if (!p || !p.active) return NextResponse.json({ error: `Produto indisponível: ${item.productId}` }, { status: 400 });
      const qty = Math.max(1, Number(item.quantity) || 1);
      if (p.stock < qty) return NextResponse.json({ error: `Estoque insuficiente para "${p.name}".` }, { status: 400 });
      subtotal += p.price * qty;
      validatedItems.push({ productId: p.id, productName: p.name, price: p.price, quantity: qty });
    }

    let discount = 0;
    let coupon = null;
    if (couponCode) {
      const [c] = await db.select().from(coupons).where(eq(coupons.code, couponCode.toUpperCase())).limit(1);
      if (!c || !c.active) return NextResponse.json({ error: "Cupom inválido." }, { status: 400 });
      if (c.expiresAt && new Date(c.expiresAt) < new Date()) return NextResponse.json({ error: "Cupom expirado." }, { status: 400 });
      if (c.usedCount >= c.maxUses) return NextResponse.json({ error: "Cupom esgotado." }, { status: 400 });
      if (subtotal < c.minTotal) return NextResponse.json({ error: "Compra abaixo do mínimo do cupom." }, { status: 400 });
      coupon = c;
      discount = c.discountType === "percent" ? Math.round(subtotal * (c.discountValue / 100)) : Math.min(c.discountValue, subtotal);
    }

    const total = subtotal - discount;
    const accessToken = generateAccessToken();
    const method = paymentMethod === "card" || paymentMethod === "boleto" ? paymentMethod : "pix";

    const [order] = await db.insert(orders).values({
      userId: user?.id || null,
      customerName,
      customerEmail,
      status: "pending",
      subtotal,
      discount,
      total,
      couponCode: coupon ? coupon.code : null,
      paymentMethod: method,
      paymentStatus: "pending",
      accessToken,
    }).returning();

    for (const vi of validatedItems) {
      await db.insert(orderItems).values({ orderId: order.id, ...vi });
    }

    if (coupon) {
      await db.update(coupons).set({ usedCount: coupon.usedCount + 1 }).where(eq(coupons.id, coupon.id));
    }

    // Pix generation
    let pixCopyPaste = null;
    let pixQrDataUrl = null;
    let pixTxId = null;
    if (method === "pix") {
      const pixKey = await getSetting("pix_key", process.env.PIX_KEY || "contato@fluxsallers.com.br");
      const merchantName = await getSetting("store_name", "FLUX SALLERS");
      const merchantCity = await getSetting("store_city", "SAO PAULO");
      pixTxId = generateTxId(order.id);
      pixCopyPaste = generatePixPayload({ pixKey, merchantName, merchantCity, amountCents: total, txId: pixTxId });
      pixQrDataUrl = await generatePixQrDataUrl(pixCopyPaste);
      await db.update(orders).set({ pixTxId, pixCopyPaste }).where(eq(orders.id, order.id));
      await db.insert(payments).values({ orderId: order.id, provider: "pix_manual", status: "pending", amount: total, externalId: pixTxId });
    } else {
      await db.insert(payments).values({ orderId: order.id, provider: method, status: "pending", amount: total });
    }

    await notifySale({ id: order.id, customerName, customerEmail, total, items: validatedItems });
    await logActivity(customerEmail, "Pedido criado", `Pedido #${order.id.slice(0, 8)} — R$ ${(total / 100).toFixed(2)} via ${method}.`);

    return NextResponse.json({
      order: { ...order, pixTxId, pixCopyPaste },
      pixQrDataUrl,
      accessToken,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro ao criar pedido." }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  const user = await getCurrentUser(req);
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  if (admin) {
    let query = db.select().from(orders).orderBy(desc(orders.createdAt)).$dynamic();
    if (status) query = query.where(eq(orders.status, status));
    const rows = await query.limit(200);
    // attach items
    const result = [];
    for (const o of rows) {
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
      result.push({ ...o, items });
    }
    return NextResponse.json({ orders: result });
  }
  if (user) {
    const rows = await db.select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.createdAt)).limit(100);
    const result = [];
    for (const o of rows) {
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
      result.push({ ...o, items });
    }
    return NextResponse.json({ orders: result });
  }
  return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
}
