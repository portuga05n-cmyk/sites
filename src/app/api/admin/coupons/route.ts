import { NextResponse } from "next/server";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/discord";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  return NextResponse.json({ coupons: rows });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const body = await req.json();
  if (!body.code || body.discountValue == null) return NextResponse.json({ error: "Código e valor obrigatórios." }, { status: 400 });
  const [c] = await db.insert(coupons).values({
    code: String(body.code).toUpperCase(),
    discountType: body.discountType || "percent",
    discountValue: Number(body.discountValue),
    minTotal: Number(body.minTotal || 0),
    maxUses: Number(body.maxUses || 100),
    active: body.active !== false,
    expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
  }).returning();
  await logActivity(admin.email, "Cupom criado", `Cupom ${c.code} criado.`);
  return NextResponse.json({ coupon: c });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { id, active } = await req.json();
  const [c] = await db.update(coupons).set({ active: Boolean(active) }).where(eq(coupons.id, id)).returning();
  return NextResponse.json({ coupon: c });
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { id } = await req.json();
  await db.delete(coupons).where(eq(coupons.id, id));
  return NextResponse.json({ ok: true });
}
