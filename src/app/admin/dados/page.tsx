"use client";
import { apiFetch } from "@/lib/client-api";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { fmt } from "@/components/ui";

type Dash = {
  stats: {
    revenue: number;
    paidOrders: number;
    totalOrders: number;
    pendingOrders: number;
    products: number;
    customers: number;
  };
  days: { date: string; total: number; count: number }[];
  recentOrders: {
    id: string;
    customerName: string;
    total: number;
    status: string;
    paymentStatus: string;
    createdAt: string;
  }[];
  lowStock: { id: string; name: string; stock: number }[];
};

type TableInfo = { name: string; label: string; count: number };
type ColumnInfo = {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
};
type DbRow = Record<string, unknown>;

function formatValue(value: unknown) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function DataDashboardPage() {
  const [tab, setTab] = useState<"overview" | "database">("overview");
  const [dash, setDash] = useState<Dash | null>(null);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [selectedTable, setSelectedTable] = useState("");
  const [columns, setColumns] = useState<ColumnInfo[]>([]);
  const [rows, setRows] = useState<DbRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [editor, setEditor] = useState("{}");

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      try {
        const [dashResponse, tablesResponse] = await Promise.all([
          apiFetch("/api/admin/dashboard"),
          apiFetch("/api/admin/database"),
        ]);
        const [dashData, tablesData] = await Promise.all([
          dashResponse.json(),
          tablesResponse.json(),
        ]);
        if (!active) return;
        if (!dashResponse.ok || !tablesResponse.ok) {
          throw new Error(dashData.error || tablesData.error || "Erro ao carregar o painel.");
        }
        setDash(dashData);
        setTables(tablesData.tables || []);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Erro ao carregar o painel.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  async function refreshTables() {
    const response = await apiFetch("/api/admin/database");
    const data = await response.json();
    if (response.ok) setTables(data.tables || []);
  }

  async function loadTable(table: string) {
    setSelectedTable(table);
    setTableLoading(true);
    setError("");
    setEditorOpen(false);
    try {
      const response = await apiFetch(`/api/admin/database?table=${encodeURIComponent(table)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao carregar a tabela.");
      setColumns(data.columns || []);
      setRows(data.rows || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Erro ao carregar a tabela.");
    } finally {
      setTableLoading(false);
    }
  }

  function openNewRow() {
    setIsNew(true);
    setEditingId(null);
    setEditor("{}");
    setEditorOpen(true);
    setError("");
    setMessage("");
  }

  function openEditRow(row: DbRow) {
    if (row.id === undefined || row.id === null) {
      setError("Esta linha não possui um ID para edição.");
      return;
    }
    setIsNew(false);
    setEditingId(String(row.id));
    setEditor(JSON.stringify(row, null, 2));
    setEditorOpen(true);
    setError("");
    setMessage("");
  }

  async function saveRow() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const values = JSON.parse(editor) as Record<string, unknown>;
      if (!values || typeof values !== "object" || Array.isArray(values)) {
        throw new Error("O editor deve conter um objeto JSON.");
      }
      const response = await apiFetch("/api/admin/database", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isNew ? "insert" : "update",
          table: selectedTable,
          idColumn: "id",
          id: isNew ? undefined : editingId,
          values,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao salvar o registro.");
      setEditorOpen(false);
      await loadTable(selectedTable);
      await refreshTables();
      setMessage(isNew ? "Registro criado com sucesso." : "Registro atualizado com sucesso.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Erro ao salvar o registro.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRow() {
    if (!editingId || !confirm("Excluir este registro? Esta ação não pode ser desfeita.")) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await apiFetch("/api/admin/database", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          table: selectedTable,
          idColumn: "id",
          id: editingId,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao excluir o registro.");
      setEditorOpen(false);
      await loadTable(selectedTable);
      await refreshTables();
      setMessage("Registro excluído com sucesso.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Erro ao excluir o registro.");
    } finally {
      setSaving(false);
    }
  }

  const requiredColumns = columns.filter(
    (column) =>
      column.is_nullable === "NO" &&
      !column.column_default &&
      column.column_name !== "id",
  );
  const maxDay = Math.max(...(dash?.days || []).map((day) => day.total), 1);

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-gray-600">
        <div className="text-center">
          <Loader2 className="mx-auto animate-spin" size={32} />
          <p className="mt-3">Carregando painel de dados...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Painel de Dados</h1>
          <p className="mt-1 text-sm text-gray-600">
            Vendas da loja e gerenciamento das tabelas do PostgreSQL — ambiente de teste.
          </p>
        </div>
        <Link href="/admin" className="btn-ghost inline-flex items-center gap-2 px-4 py-2 text-sm font-bold">
          <ArrowLeft size={16} /> Voltar ao dashboard
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("overview")}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold ${tab === "overview" ? "border-black bg-black text-white" : "border-gray-300 bg-white text-gray-600"}`}
        >
          <BarChart3 size={16} /> Vendas
        </button>
        <button
          type="button"
          onClick={() => setTab("database")}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold ${tab === "database" ? "border-black bg-black text-white" : "border-gray-300 bg-white text-gray-600"}`}
        >
          <Database size={16} /> Banco de dados
        </button>
      </div>

      {error && <p className="rounded-xl border border-gray-300 bg-gray-100 p-3 text-sm text-gray-800">{error}</p>}
      {message && <p className="rounded-xl border border-gray-300 bg-gray-100 p-3 text-sm text-gray-800">{message}</p>}

      {tab === "overview" ? (
        dash ? (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="card p-4 bg-black text-white">
                <p className="text-xs font-bold text-gray-300">Faturamento</p>
                <p className="mt-2 text-2xl font-black">{fmt(dash.stats.revenue)}</p>
                <p className="mt-1 text-xs text-gray-300">{dash.stats.paidOrders} pedidos pagos</p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-bold text-gray-600">Pedidos</p>
                <p className="mt-2 text-2xl font-black">{dash.stats.totalOrders}</p>
                <p className="mt-1 text-xs text-gray-500">{dash.stats.pendingOrders} pendentes</p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-bold text-gray-600">Produtos</p>
                <p className="mt-2 text-2xl font-black">{dash.stats.products}</p>
                <p className="mt-1 text-xs text-gray-500">Cadastrados</p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-bold text-gray-600">Clientes</p>
                <p className="mt-2 text-2xl font-black">{dash.stats.customers}</p>
                <p className="mt-1 text-xs text-gray-500">Registrados</p>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="card p-5">
                <h2 className="font-black">Faturamento — últimos 14 dias</h2>
                <div className="mt-6 flex h-48 items-end gap-1.5">
                  {(dash.days || []).map((day) => (
                    <div key={day.date} className="flex h-full flex-1 flex-col justify-end" title={`${day.date}: ${fmt(day.total)}`}>
                      <div
                        className="w-full rounded-t-md bg-black"
                        style={{ height: `${Math.max(4, (day.total / maxDay) * 100)}%` }}
                      />
                      <span className="mt-2 text-center text-[9px] text-gray-500">{day.date.slice(5)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card p-5">
                <h2 className="font-black">Estoque baixo</h2>
                <div className="mt-4 space-y-2">
                  {(dash.lowStock || []).length === 0 ? (
                    <p className="text-sm text-gray-600">Nenhum produto com estoque baixo.</p>
                  ) : (
                    (dash.lowStock || []).map((product) => (
                      <div key={product.id} className="flex items-center justify-between rounded-xl border border-gray-300 bg-gray-100 p-3 text-sm">
                        <span className="font-semibold">{product.name}</span>
                        <span className="font-black">{product.stock} un.</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="font-black">Pedidos recentes</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-gray-300 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="py-2 pr-4">Pedido</th>
                      <th className="py-2 pr-4">Cliente</th>
                      <th className="py-2 pr-4">Total</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dash.recentOrders || []).map((order) => (
                      <tr key={order.id} className="border-b border-gray-200 last:border-0">
                        <td className="py-3 pr-4 font-bold">#{order.id.slice(0, 8)}</td>
                        <td className="py-3 pr-4">{order.customerName}</td>
                        <td className="py-3 pr-4 font-black">{fmt(order.total)}</td>
                        <td className="py-3 pr-4">{order.status} / {order.paymentStatus}</td>
                        <td className="py-3 text-gray-600">{new Date(order.createdAt).toLocaleDateString("pt-BR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(dash.recentOrders || []).length === 0 && <p className="py-6 text-sm text-gray-600">Nenhum pedido recente.</p>}
              </div>
            </div>
          </>
        ) : (
          <p className="card p-6 text-sm text-gray-600">Não foi possível carregar os dados de vendas.</p>
        )
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <div className="card h-fit p-3">
            <h2 className="px-2 py-2 text-sm font-black">Tabelas</h2>
            <div className="space-y-1">
              {tables.map((table) => (
                <button
                  type="button"
                  key={table.name}
                  onClick={() => loadTable(table.name)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold ${selectedTable === table.name ? "bg-black text-white" : "text-gray-700 hover:bg-gray-100"}`}
                >
                  <span>{table.label}</span>
                  <span className="text-xs opacity-70">{table.count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card min-w-0 p-5">
            {!selectedTable ? (
              <div className="py-10 text-center text-sm text-gray-600">
                <Database className="mx-auto mb-3" size={32} />
                Selecione uma tabela ao lado para consultar e gerenciar seus registros.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black">{tables.find((table) => table.name === selectedTable)?.label || selectedTable}</h2>
                    <p className="mt-1 text-xs text-gray-500">{rows.length} registro(s) carregado(s), limitado a 100.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => loadTable(selectedTable)} className="btn-ghost inline-flex items-center gap-2 px-3 py-2 text-xs font-bold">
                      <RefreshCw size={14} /> Atualizar
                    </button>
                    <button type="button" onClick={openNewRow} className="btn-primary inline-flex items-center gap-2 px-3 py-2 text-xs font-bold">
                      <Plus size={14} /> Nova linha
                    </button>
                  </div>
                </div>

                {tableLoading ? (
                  <div className="py-10 text-center text-gray-600"><Loader2 className="mx-auto animate-spin" size={24} /></div>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-xs">
                      <thead className="border-b border-gray-300 uppercase text-gray-500">
                        <tr>
                          {columns.map((column) => <th key={column.column_name} className="py-2 pr-3">{column.column_name}</th>)}
                          <th className="py-2">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, index) => (
                          <tr key={String(row.id || index)} className="border-b border-gray-200 last:border-0">
                            {columns.map((column) => (
                              <td key={column.column_name} className="max-w-[220px] truncate py-3 pr-3" title={formatValue(row[column.column_name])}>
                                {formatValue(row[column.column_name])}
                              </td>
                            ))}
                            <td className="py-3">
                              {row.id !== undefined && row.id !== null ? (
                                <button type="button" onClick={() => openEditRow(row)} className="btn-ghost px-2 py-1 text-xs font-bold">Editar</button>
                              ) : <span className="text-gray-400">—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {rows.length === 0 && <p className="py-6 text-sm text-gray-600">Nenhum registro nesta tabela.</p>}
                  </div>
                )}
              </>
            )}
          </div>

          {editorOpen && (
            <div className="card p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">{isNew ? "Novo registro" : "Editar registro"}</h2>
                  <p className="mt-1 text-xs text-gray-500">Edite o JSON abaixo. O ID não pode ser alterado.</p>
                </div>
                <span className="text-xs font-mono text-gray-500">{selectedTable}</span>
              </div>
              <textarea
                value={editor}
                onChange={(event) => setEditor(event.target.value)}
                className="input mt-4 min-h-64 font-mono text-xs"
                rows={14}
                spellCheck={false}
              />
              {isNew && requiredColumns.length > 0 && (
                <p className="mt-2 text-xs text-gray-600">
                  Campos obrigatórios: {requiredColumns.map((column) => column.column_name).join(", ")}
                </p>
              )}
              <details className="mt-3 text-xs text-gray-600">
                <summary className="cursor-pointer font-bold">Ver colunas e tipos</summary>
                <div className="mt-2 grid gap-1 sm:grid-cols-2">
                  {columns.map((column) => (
                    <p key={column.column_name} className="font-mono">
                      {column.column_name} — {column.data_type}{column.is_nullable === "NO" ? " (obrigatória)" : ""}
                    </p>
                  ))}
                </div>
              </details>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={saveRow} disabled={saving} className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-bold disabled:opacity-50">
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {isNew ? "Criar registro" : "Salvar alterações"}
                </button>
                {!isNew && (
                  <button type="button" onClick={deleteRow} disabled={saving} className="btn-ghost inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-800 disabled:opacity-50">
                    <Trash2 size={15} /> Excluir
                  </button>
                )}
                <button type="button" onClick={() => setEditorOpen(false)} className="btn-ghost px-4 py-2 text-sm font-bold">Cancelar</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
