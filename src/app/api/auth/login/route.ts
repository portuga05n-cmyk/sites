import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword, signToken, setAuthCookie } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    if (process.env.AUTH_DEBUG === "true") {
      console.log("[auth:login:request]", JSON.stringify({ host: req.headers.get("host"), forwardedProto: req.headers.get("x-forwarded-proto") }));
    }
    const { email, password } = await req.json();
    if (!email || !password) return NextResponse.json({ error: "Informe e-mail e senha." }, { status: 400 });
    const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    if (!user) return NextResponse.json({ error: "Credenciais inválidas." }, { status: 401 });
    if (!user.active) return NextResponse.json({ error: "Conta desativada. Fale com o suporte." }, { status: 403 });
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) return NextResponse.json({ error: "Credenciais inválidas." }, { status: 401 });
    const token = await signToken(user.id, user.role);
    await setAuthCookie(token, req);
    if (process.env.AUTH_DEBUG === "true") {
      console.log("[auth:login:success]", JSON.stringify({ host: req.headers.get("host"), role: user.role }));
    }
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, sessionToken: token });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}
