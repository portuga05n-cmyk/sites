"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { Plus, Trash2, Power } from "lucide-react";

type Coupon = { id: string; code: string; discountType: string; discountValue: number; minTotal: number; maxUses: number; usedCount: number; active: boolean; expiresAt?: string | null };

export default function CuponsAdmin() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [form, setForm] = useState({ code: "", discountType: "percent", discountValue: "", minTotal: "0", maxUses: "100", expiresAt: "" });
  const [msg, setMsg] = useState("");

  const load = async () => { const d = await apiFetch("/api/admin/coupons").then((r) => r.json()); setCoupons(d.coupons || []); };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.code.trim() || !form.discountValue) { setMsg("Código e valor obrigatórios."); return; }
    const r = await apiFetch("/api/admin/coupons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: form.code, discountType: form.discountType, discountValue: Number(form.discountValue), minTotal: Number(form.minTotal), maxUses: Number(form.maxUses), expiresAt: form.expiresAt || null }) });
    const d = await r.json();
    setMsg(r.ok ? `Cupom ${d.coupon.code} criado!` : (d.error || "Erro."));
    setForm({ code: "", discountType: "percent", discountValue: "", minTotal: "0", maxUses: "100", expiresAt: "" }); load();
  };

  const toggle = async (c: Coupon) => { await apiFetch("/api/admin/coupons", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, active: !c.active }) }); load(); };
  const del = async (id: string) => { if (!confirm("Remover cupom?")) return; await apiFetch("/api/admin/coupons", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }); load(); };

  return (
    <div>
      <h1 className="text-2xl font-black">Cupons de desconto</h1>
      <p className="text-sm text-gray-600">Crie cupons percentuais ou de valor fixo.</p>
      {msg && <p className="mt-3 text-sm text-gray-800">{msg}</p>}
      <div className="card mt-4 p-5">
        <h2 className="font-black flex items-center gap-2"><Plus size={18} /> Novo cupom</h2>
        <div className="mt-3 grid sm:grid-cols-3 gap-3">
          <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="Código (ex: FLUX10)" className="input" />
          <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="input"><option value="percent">Percentual (%)</option><option value="fixed">Valor fixo (centavos)</option></select>
          <input value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} placeholder={form.discountType === "percent" ? "Ex: 10 = 10%" : "Ex: 500 = R$5,00"} type="number" className="input" />
          <input value={form.minTotal} onChange={(e) => setForm({ ...form, minTotal: e.target.value })} placeholder="Compra mínima (centavos)" type="number" className="input" />
          <input value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} placeholder="Usos máximos" type="number" className="input" />
          <input value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} type="date" className="input" />
        </div>
        <button onClick={create} className="btn-primary mt-3 px-6 py-2.5 text-sm">Criar cupom</button>
      </div>
      <div className="mt-4 space-y-3">
        {coupons.map((c) => (
          <div key={c.id} className="card p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <p className="font-black text-gray-800">{c.code}</p>
              <p className="text-xs text-gray-600">{c.discountType === "percent" ? `${c.discountValue}% OFF` : `R$ ${(c.discountValue / 100).toFixed(2)} OFF`} • mín. R$ {(c.minTotal / 100).toFixed(2)} • {c.usedCount}/{c.maxUses} usos{c.expiresAt ? ` • expira ${new Date(c.expiresAt).toLocaleDateString("pt-BR")}` : ""}</p>
            </div>
            <span className={`badge ${c.active ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-600"}`}>{c.active ? "Ativo" : "Inativo"}</span>
            <button onClick={() => toggle(c)} className="btn-ghost px-3 py-2 text-xs font-bold flex items-center gap-1"><Power size={14} /> {c.active ? "Desativar" : "Ativar"}</button>
            <button onClick={() => del(c.id)} className="btn-ghost px-3 py-2 text-xs font-bold text-gray-700 flex items-center gap-1"><Trash2 size={14} /></button>
          </div>
        ))}
        {coupons.length === 0 && <div className="card p-10 text-center text-gray-600">Nenhum cupom cadastrado.</div>}
      </div>
    </div>
  );
}
