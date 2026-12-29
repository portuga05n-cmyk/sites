"use client";
import { apiFetch, setSessionToken } from "@/lib/client-api";
import { useEffect, useState, ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { LayoutDashboard, Package, ShoppingBag, Ticket, Users, CreditCard, Settings, Bot, BarChart3, Database, LogOut, Loader2 } from "lucide-react";

const links = [
  { href: "/admin", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/admin/dados", icon: Database, label: "Painel de Dados" },
  { href: "/admin/produtos", icon: Package, label: "Produtos" },
  { href: "/admin/pedidos", icon: ShoppingBag, label: "Pedidos" },
  { href: "/admin/cupons", icon: Ticket, label: "Cupons" },
  { href: "/admin/clientes", icon: Users, label: "Clientes" },
  { href: "/admin/pagamentos", icon: CreditCard, label: "Pagamentos" },
  { href: "/admin/config", icon: Settings, label: "Configurações" },
  { href: "/admin/discord", icon: Bot, label: "Discord Bot" },
  { href: "/admin/relatorios", icon: BarChart3, label: "Relatórios" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ok, setOk] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    let active = true;

    async function checkAccess() {
      try {
        const response = await apiFetch("/api/auth/me", { credentials: "include", cache: "no-store" });
        const data = await response.json();
        if (!active) return;
        if (!response.ok || !data.user || data.user.role !== "admin") {
          router.replace("/login");
          return;
        }
        setName(data.user.name);
        setOk(true);
      } catch {
        if (active) router.replace("/login");
      }
    }

    checkAccess();
    return () => { active = false; };
  }, [router]);

  const logout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setSessionToken(null);
    router.replace("/");
  };

  if (!ok) return <div className="grid min-h-[60vh] place-items-center text-gray-600"><div className="text-center"><Loader2 className="mx-auto animate-spin" size={32} /><p className="mt-3 text-sm">Verificando acesso...</p></div></div>;

  return (
    <div className="mx-auto flex max-w-7xl flex-col md:flex-row gap-6 px-4 py-8">
      <aside className="md:w-60 shrink-0">
        <div className="card p-4 md:sticky md:top-24">
          <div className="flex items-center gap-2 px-2 pb-3 border-b border-gray-200">
            <img src="/flux-sallers-mark.png" alt="" className="h-9 w-14 object-contain" />
            <div><p className="font-black leading-none">Painel</p><p className="text-[11px] text-gray-500">{name}</p></div>
          </div>
          <nav className="mt-3 flex md:flex-col gap-1 overflow-x-auto pb-1">
            {links.map((l) => {
              const active = pathname === l.href || (l.href !== "/admin" && pathname.startsWith(l.href));
              return (
                <Link key={l.href} href={l.href} className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-gray-100 text-gray-700 border border-gray-400" : "text-gray-600 hover:text-black hover:bg-gray-100"}`}>
                  <l.icon size={17} /> {l.label}
                </Link>
              );
            })}
          </nav>
          <button onClick={logout} className="mt-3 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100"><LogOut size={17} /> Sair</button>
        </div>
      </aside>
      <section className="flex-1 min-w-0">{children}</section>
    </div>
  );
}
