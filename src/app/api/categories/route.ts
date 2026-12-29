import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export async function GET(req: Request) {
  const rows = await db.select().from(categories);
  return NextResponse.json({ categories: rows });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { name, description, icon } = await req.json();
  if (!name) return NextResponse.json({ error: "Nome obrigatório." }, { status: 400 });
  const [c] = await db.insert(categories).values({ name, slug: slugify(name) + "-" + Date.now().toString(36), description: description || "", icon: icon || "Gamepad2" }).returning();
  return NextResponse.json({ category: c });
}
