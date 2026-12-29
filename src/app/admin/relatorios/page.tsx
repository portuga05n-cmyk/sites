"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { BarChart3, Download } from "lucide-react";
import { fmt } from "@/components/ui";

type Dash = { stats: { totalOrders: number; paidOrders: number; revenue: number; profit: number }; days: { date: string; total: number; count: number }[] };
type Log = { actor: string; action: string; details?: string; createdAt: string };

export default function Relatorios() {
  const [d, setD] = useState<Dash | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);

  useEffect(() => {
    apiFetch("/api/admin/dashboard").then((r) => r.json()).then(setD).catch(() => {});
    apiFetch("/api/admin/logs").then((r) => r.json()).then((x) => setLogs(x.logs || [])).catch(() => {});
  }, []);

  const exportCsv = () => {
    if (!d) return;
    const rows = [["data", "faturamento", "vendas"], ...d.days.map((x) => [x.date, (x.total / 100).toFixed(2), String(x.count)])];
    const csv = rows.map((r) => r.join(";")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "fluxsallers-relatorio.csv"; a.click();
  };

  if (!d) return <p className="text-gray-600">Carregando relatórios...</p>;
  const max = Math.max(...d.days.map((x) => x.total), 1);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-black flex items-center gap-2"><BarChart3 className="text-gray-700" /> Relatórios</h1><p className="text-sm text-gray-600">Faturamento, lucro e histórico de atividades.</p></div>
        <button onClick={exportCsv} className="btn-primary px-5 py-2.5 text-sm flex items-center gap-2"><Download size={16} /> Exportar CSV</button>
      </div>

      <div className="mt-4 grid sm:grid-cols-3 gap-3">
        <div className="card p-5"><p className="text-2xl font-black text-gradient">{fmt(d.stats.revenue)}</p><p className="text-xs text-gray-600">Faturamento total</p></div>
        <div className="card p-5"><p className="text-2xl font-black">{fmt(d.stats.profit)}</p><p className="text-xs text-gray-600">Lucro estimado</p></div>
        <div className="card p-5"><p className="text-2xl font-black">{d.stats.paidOrders}/{d.stats.totalOrders}</p><p className="text-xs text-gray-600">Conversão de pedidos</p></div>
      </div>

      <div className="card mt-4 p-5">
        <h2 className="font-black">Faturamento diário (14 dias)</h2>
        <div className="mt-4 flex items-end gap-1.5 h-44">
          {d.days.map((day) => (
            <div key={day.date} className="flex-1 flex flex-col items-center gap-1" title={`${day.date}: ${fmt(day.total)}`}>
              <div className="w-full rounded-t-md bg-gradient-to-t from-gray-800 to-gray-700" style={{ height: `${Math.max(4, (day.total / max) * 100)}%` }} />
              <span className="text-[9px] text-gray-500">{day.date.slice(5)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card mt-4 p-5">
        <h2 className="font-black">Histórico de atividades</h2>
        <div className="mt-3 space-y-2 max-h-80 overflow-auto">
          {logs.map((l, i) => (
            <div key={i} className="flex flex-wrap gap-2 text-sm border-b border-gray-200 pb-2">
              <span className="font-bold text-gray-800">{l.action}</span>
              <span className="text-gray-600 flex-1">{l.details || l.actor}</span>
              <span className="text-xs text-gray-500">{new Date(l.createdAt).toLocaleString("pt-BR")}</span>
            </div>
          ))}
          {logs.length === 0 && <p className="text-sm text-gray-500">Nenhuma atividade registrada ainda.</p>}
        </div>
      </div>
    </div>
  );
}
