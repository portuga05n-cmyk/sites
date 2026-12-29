"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { Ban, CheckCircle2, KeyRound } from "lucide-react";

type User = { id: string; name: string; email: string; role: string; phone?: string | null; active: boolean; createdAt: string };

export default function ClientesAdmin() {
  const [users, setUsers] = useState<User[]>([]);
  const load = async () => { const d = await apiFetch("/api/admin/users").then((r) => r.json()); setUsers(d.users || []); };
  useEffect(() => { load(); }, []);

  const toggle = async (u: User) => { await apiFetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: u.id, active: !u.active }) }); load(); };
  const resetPw = async (u: User) => { const pw = prompt(`Nova senha para ${u.email}:`); if (!pw) return; await apiFetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: u.id, password: pw }) }); alert("Senha atualizada!"); };

  return (
    <div>
      <h1 className="text-2xl font-black">Clientes</h1>
      <p className="text-sm text-gray-600">{users.length} usuário(s) registrado(s)</p>
      <div className="mt-4 space-y-3">
        {users.map((u) => (
          <div key={u.id} className="card p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[220px]">
              <p className="font-bold">{u.name} {u.role === "admin" && <span className="badge bg-black text-white ml-1">Admin</span>}</p>
              <p className="text-xs text-gray-600">{u.email}{u.phone ? ` • ${u.phone}` : ""} • desde {new Date(u.createdAt).toLocaleDateString("pt-BR")}</p>
            </div>
            <span className={`badge ${u.active ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-700"}`}>{u.active ? "Ativo" : "Bloqueado"}</span>
            <button onClick={() => resetPw(u)} className="btn-ghost px-3 py-2 text-xs font-bold flex items-center gap-1"><KeyRound size={14} /> Redefinir senha</button>
            {u.role !== "admin" && <button onClick={() => toggle(u)} className="btn-ghost px-3 py-2 text-xs font-bold flex items-center gap-1">{u.active ? <><Ban size={14} /> Bloquear</> : <><CheckCircle2 size={14} /> Liberar</>}</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
