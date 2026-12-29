"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Package, Copy, Check, Loader2, CheckCircle2 } from "lucide-react";
import { fmt } from "@/components/ui";

type Order = { id: string; customerName: string; customerEmail: string; status: string; paymentStatus: string; subtotal: number; discount: number; total: number; couponCode?: string | null; paymentMethod: string; pixCopyPaste?: string | null; createdAt: string; paidAt?: string | null };
type Item = { productName: string; price: number; quantity: number };
type Delivery = { keyValue: string };

function PedidoInner() {
  const { id } = useParams();
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [qr, setQr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    const r = await apiFetch(`/api/orders/${id}${token ? `?token=${token}` : ""}`);
    const d = await r.json();
    if (r.ok) { setOrder(d.order); setItems(d.items || []); setDeliveries(d.deliveries || []); setQr(d.pixQrDataUrl || null); }
    setLoading(false);
  };
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, []);

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-gray-600"><Loader2 className="mx-auto animate-spin" /> Carregando pedido...</div>;
  if (!order) return <div className="mx-auto max-w-3xl px-4 py-20 text-center"><h1 className="text-2xl font-black">Pedido não encontrado</h1><p className="text-gray-600 mt-2">Verifique o link ou faça login.</p></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="card p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-black flex items-center gap-2"><Package className="text-gray-700" /> Pedido #{order.id.slice(0, 8)}</h1><p className="text-sm text-gray-600">{new Date(order.createdAt).toLocaleString("pt-BR")}</p></div>
          <span className={`badge ${order.status === "delivered" ? "bg-gray-100 text-gray-800" : order.paymentStatus === "approved" ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-700"}`}>{order.status} • {order.paymentStatus}</span>
        </div>

        <div className="mt-6 space-y-2">
          {items.map((i, idx) => <div key={idx} className="flex justify-between text-sm"><span className="text-gray-700">{i.quantity}x {i.productName}</span><span className="font-bold">{fmt(i.price * i.quantity)}</span></div>)}
          <div className="border-t border-gray-200 pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span className="text-black">{fmt(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-gray-800"><span>Desconto {order.couponCode ? `(${order.couponCode})` : ""}</span><span>-{fmt(order.discount)}</span></div>}
            <div className="flex justify-between font-black text-lg"><span>Total</span><span className="text-gradient">{fmt(order.total)}</span></div>
          </div>
        </div>

        {order.paymentStatus !== "approved" && order.pixCopyPaste && (
          <div className="mt-6 rounded-2xl border border-gray-300 bg-gray-100 p-5 text-center">
            <h2 className="font-black">Pague com Pix para receber</h2>
            {qr && <img src={qr} alt="QR Code Pix" className="mx-auto mt-4 h-48 w-48 rounded-xl border-4 border-gray-300 bg-white" />}
            <div className="mt-4 flex gap-2 text-left">
              <code className="flex-1 break-all rounded-xl bg-gray-100 border border-gray-300 p-3 text-[11px] text-gray-700 max-h-20 overflow-auto">{order.pixCopyPaste}</code>
              <button onClick={async () => { await navigator.clipboard.writeText(order.pixCopyPaste!); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="btn-primary px-4 shrink-0 text-sm flex items-center gap-1">{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "OK" : "Copiar"}</button>
            </div>
            <p className="mt-3 text-xs text-gray-500 flex items-center justify-center gap-2"><Loader2 size={13} className="animate-spin" /> Aguardando pagamento... a entrega é automática.</p>
          </div>
        )}

        {deliveries.length > 0 && (
          <div className="mt-6">
            <h2 className="font-black flex items-center gap-2"><CheckCircle2 className="text-gray-800" size={20} /> Entrega concluída</h2>
            <div className="mt-3 space-y-2">
              {deliveries.map((d, i) => (
                <div key={i} className="flex items-center gap-2 rounded-xl bg-gray-100 border border-gray-300 p-3">
                  <code className="flex-1 text-sm break-all text-gray-700">{d.keyValue}</code>
                  <button className="btn-ghost px-3 py-1.5 text-xs font-bold shrink-0" onClick={() => navigator.clipboard.writeText(d.keyValue)}>Copiar</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PedidoPage() {
  return <Suspense><PedidoInner /></Suspense>;
}
