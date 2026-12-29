import { db } from "@/db";
import { orders, orderItems, productKeys, products, orderDeliveries } from "@/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { notifyDelivery } from "./discord";

/**
 * Entrega automática: consome chaves do estoque para cada item do pedido.
 * Retorna as chaves entregues.
 */
export async function deliverOrder(orderId: string): Promise<string[]> {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new Error("Pedido não encontrado");
  if (order.status === "delivered") {
    const existing = await db.select().from(orderDeliveries).where(eq(orderDeliveries.orderId, orderId));
    return existing.map((d) => d.keyValue);
  }

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const deliveredKeys: string[] = [];

  for (const item of items) {
    if (!item.productId) continue;
    for (let i = 0; i < item.quantity; i++) {
      const [key] = await db
        .select()
        .from(productKeys)
        .where(and(eq(productKeys.productId, item.productId), eq(productKeys.status, "available")))
        .orderBy(asc(productKeys.createdAt))
        .limit(1);

      if (key) {
        await db.update(productKeys).set({ status: "delivered", orderId, deliveredAt: new Date() }).where(eq(productKeys.id, key.id));
        await db.insert(orderDeliveries).values({ orderId, productId: item.productId, keyValue: key.keyValue });
        deliveredKeys.push(key.keyValue);
        // decrementa estoque do produto
        const [prod] = await db.select().from(products).where(eq(products.id, item.productId)).limit(1);
        if (prod) {
          await db.update(products).set({ stock: Math.max(0, prod.stock - 1), updatedAt: new Date() }).where(eq(products.id, prod.id));
        }
      }
    }
  }

  await db.update(orders).set({ status: "delivered", deliveredAt: new Date() }).where(eq(orders.id, orderId));
  await notifyDelivery(orderId, deliveredKeys);
  return deliveredKeys;
}

export async function confirmPayment(orderId: string, provider = "pix_manual", rawPayload?: unknown) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new Error("Pedido não encontrado");
  if (order.paymentStatus === "approved") return order;

  await db.update(orders).set({ paymentStatus: "approved", status: "paid", paidAt: new Date() }).where(eq(orders.id, orderId));

  const { payments } = await import("@/db/schema");
  await db.insert(payments).values({
    orderId,
    provider,
    status: "approved",
    amount: order.total,
    externalId: order.pixTxId,
    rawPayload: (rawPayload as Record<string, unknown>) || { confirmedAt: new Date().toISOString() },
  });

  const { notifyPaymentApproved } = await import("./discord");
  await notifyPaymentApproved({ id: order.id, customerName: order.customerName, total: order.total });

  // Entrega automática
  try {
    await deliverOrder(orderId);
  } catch (e) {
    console.error("[delivery]", e);
  }

  const [updated] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  return updated;
}
