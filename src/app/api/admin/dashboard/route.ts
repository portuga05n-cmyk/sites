import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, products, users, coupons, payments, activityLogs } from "@/db/schema";
import { eq, gte, sql, desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const allOrders = await db.select().from(orders);
  const paid = allOrders.filter((o) => o.paymentStatus === "approved");
  const revenue = paid.reduce((s, o) => s + o.total, 0);
  const profit = paid.reduce((s, o) => s + (o.total - Math.round(o.total * 0.15)), 0); // estimativa 15% custo
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayOrders = allOrders.filter((o) => new Date(o.createdAt) >= today);
  const todayRevenue = todayOrders.filter((o) => o.paymentStatus === "approved").reduce((s, o) => s + o.total, 0);

  // vendas últimos 14 dias
  const days: { date: string; total: number; count: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
    const next = new Date(d); next.setDate(d.getDate() + 1);
    const dayOrders = paid.filter((o) => { const t = new Date(o.paidAt || o.createdAt); return t >= d && t < next; });
    days.push({ date: d.toISOString().slice(0, 10), total: dayOrders.reduce((s, o) => s + o.total, 0), count: dayOrders.length });
  }

  const [prodCount] = await db.select({ c: sql<number>`count(*)` }).from(products);
  const [userCount] = await db.select({ c: sql<number>`count(*)` }).from(users);
  const [couponCount] = await db.select({ c: sql<number>`count(*)` }).from(coupons);
  const lowStock = await db.select().from(products).where(eq(products.active, true));
  const low = lowStock.filter((p) => p.stock <= 5).slice(0, 10);
  const recentOrders = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(8);
  const logs = await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(15);

  return NextResponse.json({
    stats: {
      totalOrders: allOrders.length,
      paidOrders: paid.length,
      pendingOrders: allOrders.filter((o) => o.paymentStatus === "pending").length,
      revenue, profit, todayOrders: todayOrders.length, todayRevenue,
      products: Number(prodCount?.c || 0), customers: Number(userCount?.c || 0), coupons: Number(couponCount?.c || 0),
    },
    days, lowStock: low, recentOrders, logs,
  });
}
