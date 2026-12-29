"use client";
import { apiFetch, getSessionToken, prepareSessionFallback, setSessionToken, withSessionToken } from "@/lib/client-api";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function CadastroPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    setSessionToken(null);
    try {
      const response = await apiFetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, phone }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Erro ao cadastrar.");
        setLoading(false);
        return;
      }
      const usedFallback = await prepareSessionFallback(data.sessionToken, email);
      if (usedFallback) {
        const token = getSessionToken();
        router.replace(token ? withSessionToken("/conta", token) : "/conta");
      } else window.location.replace("/conta");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível conectar. Tente novamente.");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card p-8">
        <div className="text-center">
          <img src="/flux-sallers-logo.png" alt="Flux Sallers" className="mx-auto h-24 w-auto object-contain" />
          <h1 className="mt-4 text-2xl font-black">Criar conta</h1>
          <p className="text-sm text-gray-600">Junte-se à Flux Sallers em segundos</p>
        </div>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome completo" required className="input" />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" type="email" required className="input" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefone (opcional)" className="input" />
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Senha (mín. 6 caracteres)" type="password" required minLength={6} className="input" />
          {error && <p className="text-sm text-gray-700">{error}</p>}
          <button disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2 disabled:opacity-50">{loading && <Loader2 size={16} className="animate-spin" />} Criar conta</button>
        </form>
        <p className="mt-5 text-center text-sm text-gray-600">Já tem conta? <Link href="/login" className="font-bold text-gray-800 hover:text-black">Entrar</Link></p>
      </div>
    </div>
  );
}
