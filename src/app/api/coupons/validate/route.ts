import { NextResponse } from "next/server";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
  const { code, subtotal } = await req.json();
  if (!code) return NextResponse.json({ error: "Informe o cupom." }, { status: 400 });
  const [c] = await db.select().from(coupons).where(eq(coupons.code, code.toUpperCase())).limit(1);
  if (!c || !c.active) return NextResponse.json({ error: "Cupom inválido." }, { status: 400 });
  if (c.expiresAt && new Date(c.expiresAt) < new Date()) return NextResponse.json({ error: "Cupom expirado." }, { status: 400 });
  if (c.usedCount >= c.maxUses) return NextResponse.json({ error: "Cupom esgotado." }, { status: 400 });
  if (subtotal != null && subtotal < c.minTotal) return NextResponse.json({ error: `Cupom requer compra mínima de R$ ${(c.minTotal / 100).toFixed(2)}.` }, { status: 400 });
  let discount = 0;
  if (c.discountType === "percent") discount = Math.round((subtotal || 0) * (c.discountValue / 100));
  else discount = Math.min(c.discountValue, subtotal || 0);
  return NextResponse.json({ coupon: c, discount });
}
