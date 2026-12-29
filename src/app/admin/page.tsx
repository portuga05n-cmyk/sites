"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import Link from "next/link";
import { DollarSign, ShoppingBag, TrendingUp, Package, Users, Ticket, AlertTriangle, Clock } from "lucide-react";
import { fmt } from "@/components/ui";

type Dash = { stats: { totalOrders: number; paidOrders: number; pendingOrders: number; revenue: number; profit: number; todayOrders: number; todayRevenue: number; products: number; customers: number; coupons: number }; days: { date: string; total: number; count: number }[]; lowStock: { id: string; name: string; stock: number }[]; recentOrders: { id: string; customerName: string; total: number; status: string; paymentStatus: string; createdAt: string }[]; logs: { actor: string; action: string; details?: string; createdAt: string }[] };

export default function Dashboard() {
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => { apiFetch("/api/admin/dashboard").then((r) => r.json()).then(setD).catch(() => {}); }, []);
  if (!d) return <p className="text-gray-600">Carregando dashboard...</p>;
  const max = Math.max(...d.days.map((x) => x.total), 1);

  const cards = [
    { icon: DollarSign, label: "Faturamento total", value: fmt(d.stats.revenue), sub: `${d.stats.paidOrders} pedidos pagos` },
    { icon: TrendingUp, label: "Lucro estimado", value: fmt(d.stats.profit), sub: "Margem ~85%" },
    { icon: ShoppingBag, label: "Total de pedidos", value: String(d.stats.totalOrders), sub: `${d.stats.pendingOrders} pendentes` },
    { icon: Clock, label: "Hoje", value: fmt(d.stats.todayRevenue), sub: `${d.stats.todayOrders} pedidos hoje` },
    { icon: Package, label: "Produtos", value: String(d.stats.products), sub: "Cadastrados" },
    { icon: Users, label: "Clientes", value: String(d.stats.customers), sub: "Registrados" },
    { icon: Ticket, label: "Cupons", value: String(d.stats.coupons), sub: "Ativos no sistema" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-black">Dashboard</h1>
      <p className="text-sm text-gray-600">Visão geral da sua loja em tempo real.</p>

      <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="card p-4">
            <c.icon size={20} className="text-gray-700" />
            <p className="mt-2 text-xl font-black">{c.value}</p>
            <p className="text-xs font-bold text-gray-700">{c.label}</p>
            <p className="text-[11px] text-gray-500">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h2 className="font-black">Vendas — últimos 14 dias</h2>
          <div className="mt-4 flex items-end gap-1.5 h-40">
            {d.days.map((day) => (
              <div key={day.date} className="flex-1 flex flex-col items-center gap-1" title={`${day.date}: ${fmt(day.total)} (${day.count} vendas)`}>
                <div className="w-full rounded-t-md bg-gradient-to-t from-gray-800 to-gray-700 transition-all hover:brightness-125" style={{ height: `${Math.max(4, (day.total / max) * 100)}%` }} />
                <span className="text-[9px] text-gray-500">{day.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-black flex items-center gap-2"><AlertTriangle size={18} className="text-gray-700" /> Estoque baixo</h2>
          {d.lowStock.length === 0 ? <p className="mt-3 text-sm text-gray-600">Estoque saudável. Nenhum produto com 5 ou menos unidades.</p> : (
            <div className="mt-3 space-y-2">
              {d.lowStock.map((p) => <div key={p.id} className="flex justify-between text-sm rounded-xl bg-gray-100 border border-gray-300 p-3"><span className="font-semibold">{p.name}</span><span className="font-bold text-gray-700">{p.stock} un.</span></div>)}
            </div>
          )}
          <h2 className="mt-5 font-black">Pedidos recentes</h2>
          <div className="mt-3 space-y-2">
            {d.recentOrders.map((o) => (
              <Link key={o.id} href="/admin/pedidos" className="flex justify-between text-sm rounded-xl bg-gray-100 border border-gray-200 p-3 hover:border-gray-500">
                <span><span className="font-bold">#{o.id.slice(0, 8)}</span> <span className="text-gray-600">{o.customerName}</span></span>
                <span className="font-bold text-gray-800">{fmt(o.total)}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card mt-4 p-5">
        <h2 className="font-black">Atividade recente</h2>
        <div className="mt-3 space-y-2 max-h-56 overflow-auto">
          {d.logs.map((l, i) => (
            <div key={i} className="flex flex-wrap gap-2 text-sm border-b border-gray-200 pb-2">
              <span className="font-bold text-gray-800">{l.action}</span>
              <span className="text-gray-600 flex-1">{l.details || l.actor}</span>
              <span className="text-xs text-gray-500">{new Date(l.createdAt).toLocaleString("pt-BR")}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
