import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyWebhookSignature } from "@/lib/auth";
import { confirmPayment } from "@/lib/delivery";
import { logActivity } from "@/lib/discord";

/**
 * Webhook de pagamento Pix.
 * Valida assinatura HMAC (header x-webhook-signature) e confirma pagamento.
 * Payload esperado: { txId, status: "approved"|"paid", amount }
 * Também aceita { orderId } para testes.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-webhook-signature") || req.headers.get("x-signature") || req.headers.get("x-pix-signature");
  // Assinatura HMAC-SHA256 SEMPRE obrigatória (segredo em PIX_WEBHOOK_SECRET ou no painel).
  if (!(await verifyWebhookSignature(raw, sig))) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "JSON inválido." }, { status: 400 }); }

  const txId = (body.txId || body.pixTxId || body.externalId) as string | undefined;
  const orderId = body.orderId as string | undefined;
  const status = String(body.status || body.paymentStatus || "approved").toLowerCase();

  let order = null;
  if (txId) {
    const [o] = await db.select().from(orders).where(eq(orders.pixTxId, txId)).limit(1);
    order = o;
  } else if (orderId) {
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    order = o;
  }
  if (!order) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });

  if (status === "approved" || status === "paid" || status === "confirmed") {
    await confirmPayment(order.id, "pix_webhook", body);
    await logActivity("webhook", "Pagamento confirmado via webhook", `Pedido #${order.id.slice(0, 8)} confirmado.`);
    return NextResponse.json({ ok: true, orderId: order.id });
  }
  if (status === "failed" || status === "cancelled" || status === "refunded") {
    await db.update(orders).set({ paymentStatus: status === "refunded" ? "refunded" : "failed" }).where(eq(orders.id, order.id));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ ok: true, ignored: true });
}
