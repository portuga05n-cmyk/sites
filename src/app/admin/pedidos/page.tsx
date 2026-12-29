"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { CheckCircle2, Eye } from "lucide-react";
import { fmt } from "@/components/ui";

type Order = { id: string; customerName: string; customerEmail: string; status: string; paymentStatus: string; subtotal: number; discount: number; total: number; couponCode?: string | null; paymentMethod: string; pixTxId?: string | null; createdAt: string; items: { productName: string; quantity: number }[] };

export default function PedidosAdmin() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => { const d = await apiFetch("/api/orders").then((r) => r.json()); setOrders(d.orders || []); };
  useEffect(() => { load(); }, []);

  const confirm = async (id: string) => {
    if (!confirm("Confirmar pagamento e entregar automaticamente?")) return;
    const r = await apiFetch(`/api/payments/${id}/confirm`, { method: "POST" });
    const d = await r.json();
    setMsg(r.ok ? "Pagamento confirmado e entrega realizada!" : (d.error || "Erro."));
    load();
  };

  const filtered = filter ? orders.filter((o) => o.status === filter || o.paymentStatus === filter) : orders;

  return (
    <div>
      <h1 className="text-2xl font-black">Pedidos</h1>
      <p className="text-sm text-gray-600">{orders.length} pedido(s) • confirme pagamentos para entrega automática</p>
      {msg && <p className="mt-3 text-sm text-gray-800">{msg}</p>}
      <div className="mt-4 flex gap-2 flex-wrap">
        {["", "pending", "paid", "delivered", "cancelled"].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-4 py-1.5 text-xs font-bold border ${filter === s ? "bg-black border-black text-white" : "border-gray-300 text-gray-600"}`}>{s || "Todos"}</button>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {filtered.map((o) => (
          <div key={o.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[220px]">
                <p className="font-bold">#{o.id.slice(0, 8)} — {o.customerName}</p>
                <p className="text-xs text-gray-600">{o.customerEmail} • {new Date(o.createdAt).toLocaleString("pt-BR")} • {o.paymentMethod.toUpperCase()}{o.pixTxId ? ` • TX ${o.pixTxId}` : ""}</p>
                <p className="text-xs text-gray-500">{o.items.map((i) => `${i.quantity}x ${i.productName}`).join(", ")}</p>
              </div>
              <div className="text-right">
                <p className="font-black text-gradient">{fmt(o.total)}</p>
                <span className={`badge ${o.status === "delivered" ? "bg-gray-100 text-gray-800" : o.paymentStatus === "approved" ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-700"}`}>{o.status} / {o.paymentStatus}</span>
              </div>
              <div className="flex gap-1.5">
                <a href={`/pedido/${o.id}`} target="_blank" className="btn-ghost px-3 py-2 text-xs font-bold flex items-center gap-1"><Eye size={14} /> Ver</a>
                {o.paymentStatus !== "approved" && <button onClick={() => confirm(o.id)} className="btn-primary px-3 py-2 text-xs flex items-center gap-1"><CheckCircle2 size={14} /> Confirmar Pix</button>}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="card p-10 text-center text-gray-600">Nenhum pedido encontrado.</div>}
      </div>
    </div>
  );
}
