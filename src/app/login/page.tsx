"use client";
import { apiFetch, getSessionToken, prepareSessionFallback, setSessionToken, withSessionToken } from "@/lib/client-api";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    setSessionToken(null);
    try {
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Erro ao entrar.");
        setLoading(false);
        return;
      }
      const usedFallback = await prepareSessionFallback(data.sessionToken, email);
      const destination = data.user.role === "admin" ? "/admin" : "/conta";
      if (usedFallback) {
        // O query token atravessa o proxy e também sobrevive a um refresh.
        const token = getSessionToken();
        router.replace(token ? withSessionToken(destination, token) : destination);
      } else {
        // No modo normal, uma navegação completa aplica o Set-Cookie antes
        // da primeira verificação de acesso do painel.
        window.location.replace(destination);
      }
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
          <h1 className="mt-4 text-2xl font-black">Bem-vindo de volta</h1>
          <p className="text-sm text-gray-600">Entre na sua conta Flux Sallers</p>
        </div>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" type="email" required className="input" />
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Senha" type="password" required className="input" />
          {error && <p className="text-sm text-gray-700">{error}</p>}
          <button disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2 disabled:opacity-50">{loading && <Loader2 size={16} className="animate-spin" />} Entrar</button>
        </form>
        <p className="mt-5 text-center text-sm text-gray-600">Ainda não tem conta? <Link href="/cadastro" className="font-bold text-gray-800 hover:text-black">Criar conta</Link></p>
      </div>
    </div>
  );
}
