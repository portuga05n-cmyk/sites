import { NextResponse } from "next/server";
import { db } from "@/db";
import { productKeys, products } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/discord";

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { productId, keys } = await req.json();
  if (!productId || !keys) return NextResponse.json({ error: "Informe produto e chaves." }, { status: 400 });
  const list: string[] = Array.isArray(keys) ? keys : String(keys).split("\n").map((k: string) => k.trim()).filter(Boolean);
  let added = 0;
  for (const k of list) {
    try {
      await db.insert(productKeys).values({ productId, keyValue: k, status: "available" });
      added++;
    } catch {}
  }
  const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  if (prod) await db.update(products).set({ stock: prod.stock + added, updatedAt: new Date() }).where(eq(products.id, productId));
  await logActivity(admin.email, "Estoque adicionado", `${added} chave(s) adicionadas ao produto "${prod?.name}".`);
  return NextResponse.json({ added });
}

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId");
  let query = db.select().from(productKeys).$dynamic();
  if (productId) query = query.where(eq(productKeys.productId, productId));
  const rows = await query.limit(500);
  return NextResponse.json({ keys: rows });
}
