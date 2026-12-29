import "dotenv/config";
import crypto from "crypto";
import { db } from "../src/db";
import { orders, orderItems, payments, products, users } from "../src/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  const existing = await db.select().from(orders).limit(1);
  if (existing.length > 0) {
    console.log("Já existem pedidos no banco; nenhuma demonstração foi criada.");
    process.exit(0);
  }

  const [admin] = await db.select().from(users).where(eq(users.role, "admin")).limit(1);
  const demoProducts = await db.select().from(products).limit(3);
  if (demoProducts.length === 0) throw new Error("Cadastre produtos antes de criar pedidos de demonstração.");

  const demos = [
    { daysAgo: 0, status: "pending", paymentStatus: "pending", customer: "Cliente Pendente" },
    { daysAgo: 1, status: "paid", paymentStatus: "approved", customer: "Cliente Demo 01" },
    { daysAgo: 2, status: "delivered", paymentStatus: "approved", customer: "Cliente Demo 02" },
    { daysAgo: 4, status: "paid", paymentStatus: "approved", customer: "Cliente Demo 03" },
    { daysAgo: 6, status: "delivered", paymentStatus: "approved", customer: "Cliente Demo 04" },
    { daysAgo: 8, status: "paid", paymentStatus: "approved", customer: "Cliente Demo 05" },
    { daysAgo: 10, status: "delivered", paymentStatus: "approved", customer: "Cliente Demo 06" },
    { daysAgo: 12, status: "paid", paymentStatus: "approved", customer: "Cliente Demo 07" },
  ] as const;

  for (let index = 0; index < demos.length; index++) {
    const demo = demos[index];
    const product = demoProducts[index % demoProducts.length];
    const quantity = (index % 3) + 1;
    const subtotal = product.price * quantity;
    const createdAt = new Date(Date.now() - demo.daysAgo * 24 * 60 * 60 * 1000);
    const paid = demo.paymentStatus === "approved";
    const accessToken = crypto.randomBytes(16).toString("hex");

    const [order] = await db.insert(orders).values({
      userId: admin?.id || null,
      customerName: demo.customer,
      customerEmail: `demo${index + 1}@fluxsallers.test`,
      status: demo.status,
      subtotal,
      discount: 0,
      total: subtotal,
      paymentMethod: "pix",
      paymentStatus: demo.paymentStatus,
      accessToken,
      createdAt,
      paidAt: paid ? createdAt : null,
    }).returning();

    await db.insert(orderItems).values({
      orderId: order.id,
      productId: product.id,
      productName: product.name,
      price: product.price,
      quantity,
    });

    await db.insert(payments).values({
      orderId: order.id,
      provider: "pix_manual",
      status: paid ? "approved" : "pending",
      amount: subtotal,
      externalId: `DEMO-${String(index + 1).padStart(3, "0")}`,
      createdAt,
      updatedAt: createdAt,
    });
  }

  console.log(`Pedidos de demonstração criados: ${demos.length}`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
