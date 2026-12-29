import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, products, productKeys, tickets, ticketMessages, activityLogs } from "@/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";
import { verifyBotSecret } from "@/lib/auth";
import { confirmPayment } from "@/lib/delivery";

/**
 * API segura para o bot Discord (header x-bot-secret).
 * Ações: order, stock, sales, confirm, ticket, log
 */
export async function POST(req: Request) {
  if (!(await verifyBotSecret(req))) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const body = await req.json();
  const action = body.action;

  if (action === "order") {
    const id = body.orderId;
    const [o] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!o) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
    return NextResponse.json({ order: o, items });
  }

  if (action === "stock") {
    const rows = await db.select().from(products).where(eq(products.active, true));
    return NextResponse.json({ products: rows.map((p) => ({ id: p.id, name: p.name, price: p.price, stock: p.stock })) });
  }

  if (action === "sales") {
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(10);
    const paid = rows.filter((o) => o.paymentStatus === "approved");
    return NextResponse.json({ orders: rows, total: paid.reduce((s, o) => s + o.total, 0), count: rows.length });
  }

  if (action === "confirm") {
    const order = await confirmPayment(body.orderId, "discord_bot");
    return NextResponse.json({ ok: true, order });
  }

  if (action === "ticket") {
    const [t] = await db.insert(tickets).values({ discordUserId: body.discordUserId, channelId: body.channelId, subject: body.subject || "Suporte Discord", status: "open" }).returning();
    await db.insert(ticketMessages).values({ ticketId: t.id, author: body.author || "Usuário Discord", content: body.message || "", isStaff: false });
    return NextResponse.json({ ticket: t });
  }

  if (action === "log") {
    await db.insert(activityLogs).values({ actor: body.actor || "discord-bot", action: body.logAction || "atividade", details: body.details });
    return NextResponse.json({ ok: true });
  }

  if (action === "keys") {
    const rows = await db.select().from(productKeys).where(and(eq(productKeys.productId, body.productId), eq(productKeys.status, "available"))).limit(5);
    return NextResponse.json({ keys: rows });
  }

  return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
}
