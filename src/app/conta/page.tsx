"use client";
import { apiFetch, setSessionToken } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Package, LogOut, Loader2, MessageSquare, Plus } from "lucide-react";
import { fmt } from "@/components/ui";

type Order = { id: string; customerName: string; status: string; paymentStatus: string; total: number; createdAt: string; items: { productName: string; quantity: number }[] };
type Ticket = { id: string; subject: string; status: string; createdAt: string };

const statusBadge: Record<string, string> = {
  pending: "bg-gray-100 text-gray-700", paid: "bg-gray-100 text-gray-700", delivered: "bg-gray-100 text-gray-800", cancelled: "bg-gray-100 text-gray-700", refunded: "bg-gray-100 text-gray-700",
};

export default function ContaPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    apiFetch("/api/auth/me", { credentials: "include", cache: "no-store" }).then((r) => r.json()).then((d) => {
      if (!d.user) { router.replace("/login"); return; }
      setUser(d.user);
      apiFetch("/api/orders").then((r) => r.json()).then((o) => setOrders(o.orders || [])).catch(() => {});
      apiFetch("/api/tickets").then((r) => r.json()).then((t) => setTickets(t.tickets || [])).catch(() => {});
      setLoading(false);
    }).catch(() => router.replace("/login"));
  }, []);

  const logout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setSessionToken(null);
    router.replace("/");
  };

  const openTicket = async () => {
    if (!subject.trim() || !message.trim()) return;
    const r = await apiFetch("/api/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, message }) });
    if (r.ok) { setSubject(""); setMessage(""); const t = await apiFetch("/api/tickets").then((x) => x.json()); setTickets(t.tickets || []); }
  };

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-20 text-center text-gray-600"><Loader2 className="mx-auto animate-spin" /> Carregando...</div>;
  if (!user) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-black">Minha conta</h1><p className="text-gray-600 text-sm">{user.name} • {user.email}</p></div>
        <div className="flex gap-2">
          {user.role === "admin" && <Link href="/admin" className="btn-primary px-5 py-2.5 text-sm">Painel Admin</Link>}
          <button onClick={logout} className="btn-ghost px-5 py-2.5 text-sm font-bold flex items-center gap-2"><LogOut size={15} /> Sair</button>
        </div>
      </div>

      <h2 className="mt-10 text-xl font-black flex items-center gap-2"><Package size={20} className="text-gray-700" /> Histórico de compras</h2>
      {orders.length === 0 ? (
        <div className="card mt-4 p-10 text-center text-gray-600">Você ainda não fez nenhuma compra. <Link href="/produtos" className="text-gray-800 font-bold">Ver produtos →</Link></div>
      ) : (
        <div className="mt-4 space-y-3">
          {orders.map((o) => (
            <Link key={o.id} href={`/pedido/${o.id}`} className="card p-4 flex flex-wrap items-center gap-3 hover:border-gray-500">
              <div className="flex-1 min-w-[200px]">
                <p className="font-bold">Pedido #{o.id.slice(0, 8)}</p>
                <p className="text-xs text-gray-600">{new Date(o.createdAt).toLocaleString("pt-BR")} • {o.items.map((i) => `${i.quantity}x ${i.productName}`).join(", ")}</p>
              </div>
              <span className={`badge ${statusBadge[o.status] || statusBadge.pending}`}>{o.status}</span>
              <span className="font-black text-gradient">{fmt(o.total)}</span>
            </Link>
          ))}
        </div>
      )}

      <h2 className="mt-10 text-xl font-black flex items-center gap-2"><MessageSquare size={20} className="text-gray-700" /> Suporte / Tickets</h2>
      <div className="card mt-4 p-5">
        <div className="grid sm:grid-cols-[1fr_2fr_auto] gap-3">
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Assunto" className="input" />
          <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Descreva seu problema..." className="input" />
          <button onClick={openTicket} className="btn-primary px-5 py-2.5 text-sm flex items-center gap-2 justify-center"><Plus size={16} /> Abrir ticket</button>
        </div>
        {tickets.length > 0 && (
          <div className="mt-4 space-y-2">
            {tickets.map((t) => <div key={t.id} className="flex items-center gap-3 rounded-xl bg-gray-100 border border-gray-200 p-3 text-sm"><span className="font-bold flex-1">{t.subject}</span><span className="text-gray-500 text-xs">{new Date(t.createdAt).toLocaleDateString("pt-BR")}</span><span className={`badge ${t.status === "open" ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-700"}`}>{t.status}</span></div>)}
          </div>
        )}
      </div>
    </div>
  );
}
