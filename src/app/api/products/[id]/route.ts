import { NextResponse } from "next/server";
import { db } from "@/db";
import { products } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/discord";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { id } = await params;
  const body = await req.json();
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (body.name !== undefined) update.name = body.name;
  if (body.description !== undefined) update.description = body.description;
  if (body.price !== undefined) update.price = Number(body.price);
  if (body.cost !== undefined) update.cost = Number(body.cost);
  if (body.stock !== undefined) update.stock = Number(body.stock);
  if (body.categoryId !== undefined) update.categoryId = body.categoryId || null;
  if (body.imageUrl !== undefined) update.imageUrl = body.imageUrl || null;
  if (body.badge !== undefined) update.badge = body.badge || null;
  if (body.featured !== undefined) update.featured = Boolean(body.featured);
  if (body.active !== undefined) update.active = Boolean(body.active);
  if (body.deliveryType !== undefined) update.deliveryType = body.deliveryType;
  const [p] = await db.update(products).set(update).where(eq(products.id, id)).returning();
  await logActivity(admin.email, "Produto atualizado", `Produto "${p?.name}" atualizado.`);
  return NextResponse.json({ product: p });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { id } = await params;
  await db.delete(products).where(eq(products.id, id));
  await logActivity(admin.email, "Produto removido", `Produto ${id} removido.`);
  return NextResponse.json({ ok: true });
}
