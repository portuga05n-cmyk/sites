import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/auth";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const rows = await db.select({ id: users.id, name: users.name, email: users.email, role: users.role, phone: users.phone, active: users.active, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt));
  return NextResponse.json({ users: rows });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { id, active, role, password } = await req.json();
  const update: Record<string, unknown> = {};
  if (active !== undefined) update.active = Boolean(active);
  if (role !== undefined) update.role = role;
  if (password) update.passwordHash = await hashPassword(password);
  const [u] = await db.update(users).set(update).where(eq(users.id, id)).returning();
  return NextResponse.json({ user: { id: u.id, name: u.name, email: u.email, role: u.role, active: u.active } });
}
