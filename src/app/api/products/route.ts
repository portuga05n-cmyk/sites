import { NextResponse } from "next/server";
import { db } from "@/db";
import { products, categories } from "@/db/schema";
import { eq, ilike, and, desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/discord";

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  const category = searchParams.get("category");
  const featured = searchParams.get("featured");
  const all = searchParams.get("all");

  const admin = all === "1" ? await requireAdmin(req) : null;
  if (all === "1" && !admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const conditions = [];
  if (all !== "1") conditions.push(eq(products.active, true));
  if (featured === "1") conditions.push(eq(products.featured, true));
  if (category) conditions.push(eq(categories.slug, category));
  if (q) conditions.push(ilike(products.name, `%${q}%`));

  let query = db.select({ product: products, categoryName: categories.name }).from(products).leftJoin(categories, eq(products.categoryId, categories.id)).$dynamic();
  if (conditions.length > 0) query = query.where(and(...conditions));
  query = query.orderBy(desc(products.createdAt));

  const rows = await query;
  return NextResponse.json({
    products: rows.map((r) => admin
      ? { ...r.product, categoryName: r.categoryName }
      : {
          id: r.product.id,
          name: r.product.name,
          slug: r.product.slug,
          description: r.product.description,
          price: r.product.price,
          stock: r.product.stock,
          categoryId: r.product.categoryId,
          imageUrl: r.product.imageUrl,
          badge: r.product.badge,
          featured: r.product.featured,
          deliveryType: r.product.deliveryType,
          categoryName: r.categoryName,
        }),
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const body = await req.json();
  if (!body.name || body.price == null) return NextResponse.json({ error: "Nome e preço obrigatórios." }, { status: 400 });
  const slug = body.slug || slugify(body.name) + "-" + Date.now().toString(36);
  const [p] = await db.insert(products).values({
    name: body.name,
    slug,
    description: body.description || "",
    price: Number(body.price),
    cost: Number(body.cost || 0),
    stock: Number(body.stock || 0),
    categoryId: body.categoryId || null,
    imageUrl: body.imageUrl || null,
    badge: body.badge || null,
    featured: Boolean(body.featured),
    active: body.active !== false,
    deliveryType: body.deliveryType || "auto",
  }).returning();
  await logActivity(admin.email, "Produto criado", `Produto "${p.name}" criado.`);
  return NextResponse.json({ product: p });
}
