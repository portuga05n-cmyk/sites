import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { confirmPayment } from "@/lib/delivery";
import { logActivity } from "@/lib/discord";

export async function POST(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { orderId } = await params;
  try {
    const order = await confirmPayment(orderId, "pix_manual_admin");
    await logActivity(admin.email, "Pagamento confirmado manualmente", `Pedido #${orderId.slice(0, 8)} confirmado.`);
    return NextResponse.json({ ok: true, order });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
