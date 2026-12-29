import { NextResponse } from "next/server";
import { db } from "@/db";
import { discordConfig } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { logActivity, notifyDiscord } from "@/lib/discord";
import { getBotApiSecret, getWebhookSecret } from "@/lib/secrets";
import { storeSettings } from "@/db/schema";
import crypto from "crypto";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const [cfg] = await db.select().from(discordConfig).limit(1);
  const [botApiSecret, webhookSecret] = await Promise.all([getBotApiSecret(), getWebhookSecret()]);
  const origin = new URL(req.url).origin;
  return NextResponse.json({
    config: cfg ? { ...cfg, botToken: cfg.botToken ? "••••••••" + cfg.botToken.slice(-4) : "" } : null,
    // Segredos visíveis apenas para o proprietário (rota protegida por role=admin)
    botApiSecret,
    webhookSecret,
    webhookUrl: `${origin}/api/payments/pix/webhook`,
    botApiUrl: `${origin}/api/bot`,
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const body = await req.json();

  // Rotação de segredos (bot / webhook)
  if (body.rotate === "bot" || body.rotate === "webhook") {
    const key = body.rotate === "bot" ? "bot_api_secret" : "webhook_secret";
    const value = crypto.randomBytes(24).toString("hex");
    const [row] = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
    if (row) await db.update(storeSettings).set({ value, updatedAt: new Date() }).where(eq(storeSettings.key, key));
    else await db.insert(storeSettings).values({ key, value });
    await logActivity(admin.email, "Segredo rotacionado", `Segredo "${key}" renovado pelo painel.`);
    return NextResponse.json({ ok: true, rotated: body.rotate, [body.rotate === "bot" ? "botApiSecret" : "webhookSecret"]: value });
  }

  const [existing] = await db.select().from(discordConfig).limit(1);
  const data: Record<string, unknown> = { updatedAt: new Date() };
  if (body.enabled !== undefined) data.enabled = Boolean(body.enabled);
  if (body.botToken && !body.botToken.includes("••••")) data.botToken = body.botToken;
  if (body.guildId !== undefined) data.guildId = body.guildId || null;
  if (body.channelSales !== undefined) data.channelSales = body.channelSales || null;
  if (body.channelPayments !== undefined) data.channelPayments = body.channelPayments || null;
  if (body.channelLogs !== undefined) data.channelLogs = body.channelLogs || null;
  if (body.channelTickets !== undefined) data.channelTickets = body.channelTickets || null;
  if (body.categoryTickets !== undefined) data.categoryTickets = body.categoryTickets || null;
  if (body.webhookSalesUrl !== undefined) data.webhookSalesUrl = body.webhookSalesUrl || null;
  if (body.webhookPaymentsUrl !== undefined) data.webhookPaymentsUrl = body.webhookPaymentsUrl || null;
  if (body.webhookLogsUrl !== undefined) data.webhookLogsUrl = body.webhookLogsUrl || null;

  let cfg;
  if (existing) [cfg] = await db.update(discordConfig).set(data).where(eq(discordConfig.id, existing.id)).returning();
  else [cfg] = await db.insert(discordConfig).values(data as never).returning();
  await logActivity(admin.email, "Discord configurado", "Integração Discord atualizada.");
  return NextResponse.json({ config: { ...cfg, botToken: cfg.botToken ? "••••••••" + String(cfg.botToken).slice(-4) : "" } });
}

export async function PUT(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const { type } = await req.json();
  await notifyDiscord(type || "log", "🔌 Teste de integração", "A integração Discord da Flux Sallers está funcionando!", [], 0x000000);
  return NextResponse.json({ ok: true });
}
