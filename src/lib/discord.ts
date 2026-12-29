import { db } from "@/db";
import { discordConfig, activityLogs } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function getDiscordConfig() {
  const [cfg] = await db.select().from(discordConfig).limit(1);
  return cfg || null;
}

async function sendWebhook(url: string, embed: Record<string, unknown>) {
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] }),
    });
  } catch (e) {
    console.error("[discord webhook]", e);
  }
}

async function sendViaBotToken(token: string, channelId: string, embed: Record<string, unknown>) {
  try {
    await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bot ${token}`,
      },
      body: JSON.stringify({ embeds: [embed] }),
    });
  } catch (e) {
    console.error("[discord bot api]", e);
  }
}

export async function notifyDiscord(type: "sale" | "payment" | "log" | "delivery" | "ticket", title: string, description: string, fields?: { name: string; value: string; inline?: boolean }[], color = 0x000000) {
  const cfg = await getDiscordConfig();
  if (!cfg || !cfg.enabled) return;
  const embed = {
    title,
    description,
    color,
    fields: fields || [],
    timestamp: new Date().toISOString(),
    footer: { text: "Flux Sallers • Sistema Automático" },
  };
  let url: string | null = null;
  let channel: string | null = null;
  if (type === "sale") { url = cfg.webhookSalesUrl; channel = cfg.channelSales; }
  if (type === "payment") { url = cfg.webhookPaymentsUrl || cfg.webhookSalesUrl; channel = cfg.channelPayments || cfg.channelSales; }
  if (type === "log" || type === "delivery") { url = cfg.webhookLogsUrl; channel = cfg.channelLogs; }
  if (type === "ticket") { url = cfg.webhookLogsUrl; channel = cfg.channelTickets; }

  if (url) await sendWebhook(url, embed);
  else if (cfg.botToken && channel) await sendViaBotToken(cfg.botToken, channel, embed);
}

export async function logActivity(actor: string, action: string, details?: string) {
  try {
    await db.insert(activityLogs).values({ actor, action, details });
  } catch {}
  await notifyDiscord("log", `📋 ${action}`, details || "", [{ name: "Ator", value: actor }], 0xa3a3a3);
}

export async function notifySale(order: { id: string; customerName: string; customerEmail: string; total: number; items: { productName: string; quantity: number }[] }) {
  const itemsText = order.items.map((i) => `• ${i.quantity}x ${i.productName}`).join("\n");
  await notifyDiscord("sale", "🛒 Nova venda realizada!", `Pedido **#${order.id.slice(0, 8)}**\n${itemsText}`, [
    { name: "Cliente", value: order.customerName, inline: true },
    { name: "E-mail", value: order.customerEmail, inline: true },
    { name: "Total", value: `R$ ${(order.total / 100).toFixed(2)}`, inline: true },
  ], 0x000000);
}

export async function notifyPaymentApproved(order: { id: string; customerName: string; total: number }) {
  await notifyDiscord("payment", "✅ Pagamento aprovado!", `Pedido **#${order.id.slice(0, 8)}** pago via Pix.`, [
    { name: "Cliente", value: order.customerName, inline: true },
    { name: "Valor", value: `R$ ${(order.total / 100).toFixed(2)}`, inline: true },
  ], 0x404040);
}

export async function notifyDelivery(orderId: string, keys: string[]) {
  await notifyDiscord("delivery", "📦 Entrega automática concluída", `Pedido **#${orderId.slice(0, 8)}** entregue com ${keys.length} chave(s).`, [], 0x737373);
}
