// Flux Sallers Discord Bot — discord.js v14
// Inicia com: node bot/index.js  (ou: pm2 start bot/index.js --name fluxsallers-bot)
// Configuração via variáveis de ambiente:
//   DISCORD_TOKEN, DISCORD_GUILD_ID, BOT_API_SECRET, APP_URL
require("dotenv/config");
const { Client, GatewayIntentBits, EmbedBuilder, PermissionsBitField } = require("discord.js");

const TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID;
const SECRET = process.env.BOT_API_SECRET;
const APP_URL = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");

if (!TOKEN || !GUILD_ID || !SECRET) {
  console.error("❌ DISCORD_TOKEN, DISCORD_GUILD_ID e BOT_API_SECRET são obrigatórios.");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

async function api(action, payload = {}) {
  const res = await fetch(`${APP_URL}/api/bot`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-bot-secret": SECRET },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `API ${res.status}`);
  return data;
}

const BRL = (cents) => `R$ ${(cents / 100).toFixed(2)}`;

client.once("ready", () => {
  console.log(`✅ Flux Sallers Bot online como ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || message.guildId !== GUILD_ID || !message.content.startsWith("!")) return;
  const [cmd, ...args] = message.content.slice(1).split(/\s+/);
  const command = cmd.toLowerCase();
  const isAdmin = message.member?.permissions.has(PermissionsBitField.Flags.Administrator);
  const adminOnly = ["pedido", "vendas", "estoque", "confirmar"];

  if (adminOnly.includes(command) && !isAdmin) {
    return message.reply("⏎ Apenas administradores podem usar este comando.");
  }

  try {
    if (command === "ajuda") {
      const embed = new EmbedBuilder()
        .setTitle("🚀 Flux Sallers Bot — Comandos")
        .setColor(0x000000)
        .addFields(
          { name: "!pedido <id>", value: "Consulta um pedido completo" },
          { name: "!estoque", value: "Lista produtos e estoque" },
          { name: "!vendas", value: "Últimas vendas e faturamento" },
          { name: "!confirmar <id>", value: "Confirma pagamento (admin)" },
          { name: "!ticket <assunto>", value: "Abre um ticket de suporte" },
          { name: "!ajuda", value: "Mostra esta mensagem" },
        )
        .setFooter({ text: "Flux Sallers • Suporte 24h" });
      return message.reply({ embeds: [embed] });
    }

    if (command === "pedido") {
      const id = args[0];
      if (!id) return message.reply("Uso: `!pedido <id-do-pedido>`");
      const { order, items } = await api("order", { orderId: id });
      const embed = new EmbedBuilder()
        .setTitle(`📦 Pedido #${order.id.slice(0, 8)}`)
        .setColor(0x000000)
        .addFields(
          { name: "Cliente", value: order.customerName, inline: true },
          { name: "E-mail", value: order.customerEmail, inline: true },
          { name: "Total", value: BRL(order.total), inline: true },
          { name: "Status", value: `${order.status} / ${order.paymentStatus}`, inline: true },
          { name: "Pagamento", value: order.paymentMethod.toUpperCase(), inline: true },
          { name: "Itens", value: items.map((i) => `• ${i.quantity}x ${i.productName}`).join("\n") || "—" },
        );
      return message.reply({ embeds: [embed] });
    }

    if (command === "estoque") {
      const { products } = await api("stock");
      const lines = products.slice(0, 20).map((p) => `• **${p.name}** — ${BRL(p.price)} (${p.stock} un.)`).join("\n") || "Nenhum produto.";
      const embed = new EmbedBuilder().setTitle("📊 Estoque da loja").setColor(0x000000).setDescription(lines);
      return message.reply({ embeds: [embed] });
    }

    if (command === "vendas") {
      const { orders, total, count } = await api("sales");
      const lines = orders.slice(0, 8).map((o) => `• #${o.id.slice(0, 8)} — ${o.customerName} — ${BRL(o.total)} (${o.status})`).join("\n") || "Sem vendas.";
      const embed = new EmbedBuilder()
        .setTitle("💰 Últimas vendas")
        .setColor(0x404040)
        .addFields({ name: "Faturamento (recentes)", value: BRL(total), inline: true }, { name: "Pedidos", value: String(count), inline: true })
        .setDescription(lines);
      return message.reply({ embeds: [embed] });
    }

    if (command === "confirmar") {
      if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return message.reply("⛔ Apenas administradores podem confirmar pagamentos.");
      }
      const id = args[0];
      if (!id) return message.reply("Uso: `!confirmar <id-do-pedido>`");
      await api("confirm", { orderId: id });
      await api("log", { actor: message.author.tag, logAction: "Pagamento confirmado via Discord", details: `Pedido ${id} confirmado por ${message.author.tag}` });
      return message.reply(`✅ Pagamento do pedido **#${id.slice(0, 8)}** confirmado e entregue!`);
    }

    if (command === "ticket") {
      const subject = args.join(" ") || "Suporte geral";
      const ticket = await api("ticket", { discordUserId: message.author.id, channelId: message.channel.id, subject, author: message.author.tag, message: subject });
      await api("log", { actor: message.author.tag, logAction: "Ticket aberto no Discord", details: `Ticket #${ticket.ticket.id.slice(0, 8)}: ${subject}` });
      return message.reply(`🎫 Ticket **#${ticket.ticket.id.slice(0, 8)}** aberto! Nossa equipe responderá em breve.`);
    }
  } catch (err) {
    console.error(err);
    message.reply(`❌ Erro: ${err.message}`);
  }
});

client.login(TOKEN);
