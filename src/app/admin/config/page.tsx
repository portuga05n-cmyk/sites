"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { Save } from "lucide-react";

export default function ConfigAdmin() {
  const [s, setS] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  useEffect(() => { apiFetch("/api/admin/settings").then((r) => r.json()).then((d) => setS(d.settings || {})).catch(() => {}); }, []);

  const save = async () => {
    const r = await apiFetch("/api/admin/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: s }) });
    setMsg(r.ok ? "Configurações salvas!" : "Erro ao salvar.");
  };

  const fields: { key: string; label: string; hint: string }[] = [
    { key: "store_name", label: "Nome da loja", hint: "Aparece no QR Code Pix" },
    { key: "store_city", label: "Cidade da loja", hint: "Aparece no QR Code Pix" },
    { key: "pix_key", label: "Chave Pix", hint: "E-mail, CPF, CNPJ, telefone ou aleatória" },
    { key: "support_email", label: "E-mail de suporte", hint: "Exibido para clientes" },
    { key: "discord_invite", label: "Convite do Discord", hint: "Link do servidor de suporte" },
    { key: "announcement", label: "Anúncio no topo", hint: "Texto promocional" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-black">Configurações da loja</h1>
      <p className="text-sm text-gray-600">Dados essenciais para Pix, suporte e identidade.</p>
      {msg && <p className="mt-3 text-sm text-gray-800">{msg}</p>}
      <div className="card mt-4 p-5 space-y-4">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="text-sm font-bold">{f.label}</label>
            <input value={s[f.key] || ""} onChange={(e) => setS({ ...s, [f.key]: e.target.value })} placeholder={f.hint} className="input mt-1" />
            <p className="text-[11px] text-gray-500 mt-1">{f.hint}</p>
          </div>
        ))}
        <button onClick={save} className="btn-primary px-6 py-3 text-sm flex items-center gap-2"><Save size={16} /> Salvar configurações</button>
      </div>
    </div>
  );
}
