import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, signToken, setAuthCookie } from "@/lib/auth";
import { logActivity } from "@/lib/discord";

export async function POST(req: Request) {
  try {
    const { name, email, password, phone } = await req.json();
    if (!name || !email || !password) return NextResponse.json({ error: "Preencha nome, e-mail e senha." }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ error: "Senha deve ter no mínimo 6 caracteres." }, { status: 400 });
    const existing = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    if (existing.length) return NextResponse.json({ error: "E-mail já cadastrado." }, { status: 409 });
    const passwordHash = await hashPassword(password);
    const [user] = await db.insert(users).values({ name, email: email.toLowerCase(), passwordHash, phone: phone || null }).returning();
    const token = await signToken(user.id, user.role);
    await setAuthCookie(token, req);
    await logActivity(user.email, "Novo cadastro", `Cliente ${user.name} se cadastrou.`);
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, sessionToken: token });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}
