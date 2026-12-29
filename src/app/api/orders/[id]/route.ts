import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, orderDeliveries } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { generatePixQrDataUrl } from "@/lib/pix";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });

  const user = await getCurrentUser(req);
  const admin = await requireAdmin(req);
  const authorized = admin || (user && order.userId === user.id) || token === order.accessToken;
  if (!authorized) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
  const deliveries = await db.select().from(orderDeliveries).where(eq(orderDeliveries.orderId, id));
  let pixQrDataUrl = null;
  if (order.pixCopyPaste) pixQrDataUrl = await generatePixQrDataUrl(order.pixCopyPaste);
  return NextResponse.json({ order, items, deliveries, pixQrDataUrl });
}
