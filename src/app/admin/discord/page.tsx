"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { Bot, Send, Save, Terminal, ShieldCheck } from "lucide-react";

type Cfg = { enabled: boolean; botToken: string; guildId: string; channelSales: string; channelPayments: string; channelLogs: string; channelTickets: string; categoryTickets: string; webhookSalesUrl: string; webhookPaymentsUrl: string; webhookLogsUrl: string };

const empty: Cfg = { enabled: false, botToken: "", guildId: "", channelSales: "", channelPayments: "", channelLogs: "", channelTickets: "", categoryTickets: "", webhookSalesUrl: "", webhookPaymentsUrl: "", webhookLogsUrl: "" };

export default function DiscordAdmin() {
  const [cfg, setCfg] = useState<Cfg>(empty);
  const [msg, setMsg] = useState("");
  const [secrets, setSecrets] = useState<{ botApiSecret: string; webhookSecret: string; webhookUrl: string; botApiUrl: string } | null>(null);
  const [copied, setCopied] = useState("");

  const load = async () => {
    const d = await apiFetch("/api/admin/discord").then((r) => r.json()).catch(() => null);
    if (!d) return;
    if (d.config) setCfg({ ...empty, ...d.config, botToken: "" });
    if (d.botApiSecret) setSecrets({ botApiSecret: d.botApiSecret, webhookSecret: d.webhookSecret, webhookUrl: d.webhookUrl, botApiUrl: d.botApiUrl });
  };
  useEffect(() => { load(); }, []);

  const copy = async (label: string, value: string) => { await navigator.clipboard.writeText(value); setCopied(label); setTimeout(() => setCopied(""), 1800); };

  const rotate = async (which: "bot" | "webhook") => {
    if (!confirm(`Rotacionar o segredo ${which === "bot" ? "do bot" : "do webhook"}? O valor antigo deixará de funcionar imediatamente.`)) return;
    const d = await apiFetch("/api/admin/discord", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rotate: which }) }).then((r) => r.json());
    if (d.ok) { setMsg("Segredo rotacionado! Atualize o bot/gateway com o novo valor."); load(); }
  };

  const save = async () => {
    const r = await apiFetch("/api/admin/discord", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) });
    setMsg(r.ok ? "Configuração Discord salva!" : "Erro ao salvar.");
  };
  const test = async (type: string) => {
    const r = await apiFetch("/api/admin/discord", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) });
    setMsg(r.ok ? "Mensagem de teste enviada! Verifique o Discord." : "Erro no teste.");
  };

  const field = (key: keyof Cfg, label: string, hint: string, type = "text") => (
    <div>
      <label className="text-sm font-bold">{label}</label>
      <input type={type} value={(cfg[key] as string) || ""} onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })} placeholder={hint} className="input mt-1" />
    </div>
  );

  return (
    <div>
      <h1 className="text-2xl font-black flex items-center gap-2"><Bot className="text-gray-700" /> Integração Discord</h1>
      <p className="text-sm text-gray-600">Notificações de vendas, pagamentos e logs + bot com comandos e tickets.</p>
      {msg && <p className="mt-3 text-sm text-gray-800">{msg}</p>}

      {secrets && (
        <div className="card mt-4 p-5 border-gray-300">
          <h2 className="font-black flex items-center gap-2"><ShieldCheck size={18} className="text-gray-800" /> Segurança da integração</h2>
          <p className="text-xs text-gray-600 mt-1">Use estes valores para configurar o bot e o gateway Pix. Nunca os exponha no frontend.</p>
          <div className="mt-3 space-y-3">
            <div>
              <p className="text-xs font-bold text-gray-700">Segredo da API do bot (header <code className="text-gray-800">x-bot-secret</code>)</p>
              <div className="mt-1 flex gap-2">
                <code className="flex-1 break-all rounded-xl bg-gray-100 border border-gray-300 p-2.5 text-[11px] text-gray-700">{secrets.botApiSecret}</code>
                <button onClick={() => copy("bot", secrets.botApiSecret)} className="btn-ghost px-3 text-xs font-bold shrink-0">{copied === "bot" ? "Copiado" : "Copiar"}</button>
                <button onClick={() => rotate("bot")} className="btn-ghost px-3 text-xs font-bold shrink-0 text-gray-700">Rotacionar</button>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-700">Segredo do webhook Pix (HMAC-SHA256)</p>
              <div className="mt-1 flex gap-2">
                <code className="flex-1 break-all rounded-xl bg-gray-100 border border-gray-300 p-2.5 text-[11px] text-gray-700">{secrets.webhookSecret}</code>
                <button onClick={() => copy("wh", secrets.webhookSecret)} className="btn-ghost px-3 text-xs font-bold shrink-0">{copied === "wh" ? "Copiado" : "Copiar"}</button>
                <button onClick={() => rotate("webhook")} className="btn-ghost px-3 text-xs font-bold shrink-0 text-gray-700">Rotacionar</button>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-700">Endpoint do webhook (configure no seu gateway Pix)</p>
              <div className="mt-1 flex gap-2">
                <code className="flex-1 break-all rounded-xl bg-gray-100 border border-gray-300 p-2.5 text-[11px] text-gray-700">{secrets.webhookUrl}</code>
                <button onClick={() => copy("url", secrets.webhookUrl)} className="btn-ghost px-3 text-xs font-bold shrink-0">{copied === "url" ? "Copiado" : "Copiar"}</button>
              </div>
              <p className="mt-1 text-[11px] text-gray-500">Header: <code>x-webhook-signature</code> = HMAC-SHA256 do corpo JSON com o segredo acima.</p>
            </div>
          </div>
        </div>
      )}

      <div className="card mt-4 p-5 space-y-4">
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} /> Integração ativa</label>
        <div className="grid sm:grid-cols-2 gap-4">
          {field("botToken", "Token do bot", "Cole o token do bot (nunca aparece no frontend)")}
          {field("guildId", "ID do servidor (Guild)", "ID do servidor Discord")}
          {field("channelSales", "Canal de vendas (ID)", "Canal de novas vendas")}
          {field("channelPayments", "Canal de pagamentos (ID)", "Canal de pagamentos aprovados")}
          {field("channelLogs", "Canal de logs (ID)", "Canal de logs do sistema")}
          {field("channelTickets", "Canal de tickets (ID)", "Canal de tickets")}
          {field("categoryTickets", "Categoria de tickets (ID)", "Categoria onde tickets são criados")}
        </div>
        <div className="border-t border-gray-200 pt-4">
          <p className="font-black text-sm">Webhooks (alternativa sem token)</p>
          <div className="mt-3 grid gap-4">
            {field("webhookSalesUrl", "Webhook de vendas", "https://discord.com/api/webhooks/...")}
            {field("webhookPaymentsUrl", "Webhook de pagamentos", "https://discord.com/api/webhooks/...")}
            {field("webhookLogsUrl", "Webhook de logs", "https://discord.com/api/webhooks/...")}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={save} className="btn-primary px-6 py-2.5 text-sm flex items-center gap-2"><Save size={16} /> Salvar</button>
          <button onClick={() => test("sale")} className="btn-ghost px-5 py-2.5 text-sm font-bold flex items-center gap-2"><Send size={15} /> Testar venda</button>
          <button onClick={() => test("payment")} className="btn-ghost px-5 py-2.5 text-sm font-bold flex items-center gap-2"><Send size={15} /> Testar pagamento</button>
          <button onClick={() => test("log")} className="btn-ghost px-5 py-2.5 text-sm font-bold flex items-center gap-2"><Send size={15} /> Testar log</button>
        </div>
      </div>

      <div className="card mt-4 p-5">
        <h2 className="font-black flex items-center gap-2"><Terminal size={18} className="text-gray-700" /> Comandos do bot</h2>
        <div className="mt-3 grid sm:grid-cols-2 gap-2 text-sm">
          {[
            ["!pedido <id>", "Consulta um pedido completo"],
            ["!estoque", "Lista produtos e estoque"],
            ["!vendas", "Últimas vendas e faturamento"],
            ["!confirmar <id>", "Confirma pagamento (admin)"],
            ["!ticket <assunto>", "Abre um ticket de suporte"],
            ["!ajuda", "Mostra todos os comandos"],
          ].map(([c, d]) => (
            <div key={c} className="rounded-xl bg-gray-100 border border-gray-200 p-3"><code className="text-gray-800 font-bold">{c}</code><p className="text-xs text-gray-600 mt-1">{d}</p></div>
          ))}
        </div>
        <p className="mt-4 text-xs text-gray-500">Para ativar o bot: configure o token acima, inicie o processo em <code className="text-gray-800">bot/</code> (veja o README) e mantenha-o rodando 24h com PM2 ou hospedagem.</p>
      </div>
    </div>
  );
}
