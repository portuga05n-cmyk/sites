import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser(req);
    if (!user) return NextResponse.json({ user: null });
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone } });
  } catch (error) {
    if (process.env.AUTH_DEBUG === "true") {
      console.error("[auth:me:route]", JSON.stringify({ host: req.headers.get("host"), error: error instanceof Error ? error.name : "unknown" }));
    }
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}
