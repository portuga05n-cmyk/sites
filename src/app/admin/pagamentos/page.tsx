"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Clock } from "lucide-react";
import { fmt } from "@/components/ui";

type Order = { id: string; customerName: string; customerEmail: string; total: number; paymentMethod: string; paymentStatus: string; status: string; pixTxId?: string | null; createdAt: string; paidAt?: string | null };

export default function PagamentosAdmin() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [msg, setMsg] = useState("");
  const load = async () => { const d = await apiFetch("/api/orders").then((r) => r.json()); setOrders(d.orders || []); };
  useEffect(() => { load(); }, []);

  const confirm = async (id: string) => { const r = await apiFetch(`/api/payments/${id}/confirm`, { method: "POST" }); setMsg(r.ok ? "Pagamento confirmado!" : "Erro ao confirmar."); load(); };

  const approved = orders.filter((o) => o.paymentStatus === "approved");
  const pending = orders.filter((o) => o.paymentStatus === "pending");
  const totalApproved = approved.reduce((s, o) => s + o.total, 0);

  return (
    <div>
      <h1 className="text-2xl font-black">Pagamentos</h1>
      <p className="text-sm text-gray-600">Controle de pagamentos Pix, cartão e boleto.</p>
      <div className="mt-4 grid sm:grid-cols-3 gap-3">
        <div className="card p-4"><p className="text-xl font-black text-gray-800">{fmt(totalApproved)}</p><p className="text-xs text-gray-600">Recebido (aprovado)</p></div>
        <div className="card p-4"><p className="text-xl font-black">{approved.length}</p><p className="text-xs text-gray-600">Pagamentos aprovados</p></div>
        <div className="card p-4"><p className="text-xl font-black text-gray-700">{pending.length}</p><p className="text-xs text-gray-600">Aguardando pagamento</p></div>
      </div>
      {msg && <p className="mt-3 text-sm text-gray-800">{msg}</p>}
      <div className="mt-4 space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="card p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[220px]">
              <p className="font-bold">#{o.id.slice(0, 8)} — {o.customerName}</p>
              <p className="text-xs text-gray-600">{o.paymentMethod.toUpperCase()}{o.pixTxId ? ` • ${o.pixTxId}` : ""} • {new Date(o.createdAt).toLocaleString("pt-BR")}</p>
            </div>
            <p className="font-black">{fmt(o.total)}</p>
            <span className={`badge flex items-center gap-1 ${o.paymentStatus === "approved" ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-700"}`}>{o.paymentStatus === "approved" ? <CheckCircle2 size={12} /> : <Clock size={12} />} {o.paymentStatus}</span>
            {o.paymentStatus !== "approved" && <button onClick={() => confirm(o.id)} className="btn-primary px-3 py-2 text-xs flex items-center gap-1"><CheckCircle2 size={14} /> Confirmar</button>}
          </div>
        ))}
        {orders.length === 0 && <div className="card p-10 text-center text-gray-600">Nenhum pagamento registrado.</div>}
      </div>
    </div>
  );
}
