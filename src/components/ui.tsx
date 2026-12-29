"use client";
import { apiFetch } from "@/lib/client-api";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingCart, Search, User, Menu, X, Rocket, Shield, Zap, Headphones, Trash2, Minus, Plus } from "lucide-react";

export type CartItem = { productId: string; name: string; price: number; imageUrl?: string | null; quantity: number };
type CartCtx = { items: CartItem[]; add: (i: CartItem) => void; remove: (id: string) => void; setQty: (id: string, q: number) => void; clear: () => void; count: number; total: number };
const Ctx = createContext<CartCtx>({ items: [], add: () => {}, remove: () => {}, setQty: () => {}, clear: () => {}, count: 0, total: 0 });

export function useCart() { return useContext(Ctx); }

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  useEffect(() => {
    try { const raw = localStorage.getItem("fluxsallers_cart"); if (raw) setItems(JSON.parse(raw)); } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem("fluxsallers_cart", JSON.stringify(items)); } catch {} }, [items]);
  const add = (i: CartItem) => setItems((prev) => {
    const ex = prev.find((p) => p.productId === i.productId);
    if (ex) return prev.map((p) => p.productId === i.productId ? { ...p, quantity: p.quantity + i.quantity } : p);
    return [...prev, i];
  });
  const remove = (id: string) => setItems((prev) => prev.filter((p) => p.productId !== id));
  const setQty = (id: string, q: number) => setItems((prev) => q <= 0 ? prev.filter((p) => p.productId !== id) : prev.map((p) => p.productId === id ? { ...p, quantity: q } : p));
  const clear = () => setItems([]);
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
  return <Ctx.Provider value={{ items, add, remove, setQty, clear, count, total }}>{children}</Ctx.Provider>;
}

export function fmt(cents: number) { return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }

export function Navbar() {
  const { count } = useCart();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  useEffect(() => { apiFetch("/api/auth/me", { credentials: "include", cache: "no-store" }).then((r) => r.json()).then((d) => setUser(d.user)).catch(() => {}); }, [pathname]);
  return (
    <header className="sticky top-0 z-50 glass">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5 font-black text-xl tracking-tight" aria-label="Flux Sallers — início">
          <img src="/flux-sallers-mark.png" alt="Flux Sallers" className="h-10 w-16 shrink-0 object-contain" />
          <span className="hidden sm:inline">Flux <span className="text-gradient">Sallers</span></span>
        </Link>
        <form className="hidden md:flex flex-1 max-w-md mx-4" onSubmit={(e) => { e.preventDefault(); window.location.href = `/produtos?q=${encodeURIComponent(q)}`; }}>
          <div className="relative w-full">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar produtos..." className="input !py-2 !pl-9 !rounded-full" />
          </div>
        </form>
        <nav className="ml-auto hidden lg:flex items-center gap-5 text-sm font-semibold text-gray-700">
          <Link href="/" className="hover:text-black">Início</Link>
          <Link href="/produtos" className="hover:text-black">Produtos</Link>
          <Link href="/conta" className="hover:text-black">Meus pedidos</Link>
          {user?.role === "admin" && <Link href="/admin" className="text-gray-800 hover:text-black">Painel</Link>}
        </nav>
        <div className="ml-auto lg:ml-0 flex items-center gap-2">
          <Link href="/carrinho" className="relative grid h-10 w-10 place-items-center rounded-full btn-ghost">
            <ShoppingCart size={18} />
            {count > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-black text-[11px] font-bold px-1">{count}</span>}
          </Link>
          {user ? (
            <Link href="/conta" className="hidden sm:flex items-center gap-2 rounded-full btn-ghost px-4 py-2 text-sm font-semibold"><User size={16} /> {user.name.split(" ")[0]}</Link>
          ) : (
            <Link href="/login" className="hidden sm:flex items-center gap-2 rounded-full btn-primary px-4 py-2 text-sm"><User size={16} /> Entrar</Link>
          )}
          <button className="lg:hidden grid h-10 w-10 place-items-center rounded-full btn-ghost" onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden border-t border-gray-200 px-4 py-3 flex flex-col gap-2 text-sm font-semibold">
          <Link href="/" onClick={() => setOpen(false)}>Início</Link>
          <Link href="/produtos" onClick={() => setOpen(false)}>Produtos</Link>
          <Link href="/conta" onClick={() => setOpen(false)}>Meus pedidos</Link>
          <Link href="/login" onClick={() => setOpen(false)}>Entrar / Cadastrar</Link>
          {user?.role === "admin" && <Link href="/admin" onClick={() => setOpen(false)} className="text-gray-800">Painel Admin</Link>}
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-gray-200 bg-gray-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-4">
        <div>
          <img src="/flux-sallers-logo.png" alt="Flux Sallers" className="h-20 w-auto max-w-full object-contain" />
          <p className="mt-3 text-sm text-gray-600">A loja digital premium com entrega automática e pagamento Pix em segundos.</p>
        </div>
        <div>
          <h4 className="font-bold text-sm uppercase tracking-wider text-gray-700">Loja</h4>
          <ul className="mt-3 space-y-2 text-sm text-gray-600"><li><Link href="/produtos" className="hover:text-black">Produtos</Link></li><li><Link href="/conta" className="hover:text-black">Meus pedidos</Link></li><li><Link href="/carrinho" className="hover:text-black">Carrinho</Link></li></ul>
        </div>
        <div>
          <h4 className="font-bold text-sm uppercase tracking-wider text-gray-700">Suporte</h4>
          <ul className="mt-3 space-y-2 text-sm text-gray-600"><li>Atendimento via Discord 24h</li><li>Entrega automática após Pix</li><li>Compra protegida</li></ul>
        </div>
        <div>
          <h4 className="font-bold text-sm uppercase tracking-wider text-gray-700">Segurança</h4>
          <ul className="mt-3 space-y-2 text-sm text-gray-600"><li className="flex gap-2 items-center"><Shield size={14} /> Senhas criptografadas</li><li className="flex gap-2 items-center"><Zap size={14} /> Entrega em segundos</li><li className="flex gap-2 items-center"><Headphones size={14} /> Suporte no Discord</li></ul>
        </div>
      </div>
      <div className="border-t border-gray-200 py-4 text-center text-xs text-gray-500">© {new Date().getFullYear()} Flux Sallers. Todos os direitos reservados.</div>
    </footer>
  );
}

export function ProductCard({ p }: { p: { id: string; name: string; slug: string; description: string; price: number; stock: number; imageUrl?: string | null; badge?: string | null; categoryName?: string | null } }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const out = p.stock <= 0;
  return (
    <div className="card group overflow-hidden animate-fadeUp">
      <Link href={`/produto/${p.slug}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-gray-200 via-gray-100 to-gray-400 grid place-items-center">
          {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <Rocket size={56} className="text-gray-400 animate-float" />}
          {p.badge && <span className="badge absolute left-3 top-3 bg-black text-white">{p.badge}</span>}
          {out && <span className="badge absolute right-3 top-3 bg-gray-700 text-white">Esgotado</span>}
        </div>
      </Link>
      <div className="p-4">
        {p.categoryName && <p className="text-[11px] font-bold uppercase tracking-wider text-gray-800">{p.categoryName}</p>}
        <Link href={`/produto/${p.slug}`}><h3 className="mt-1 font-bold leading-snug hover:text-black line-clamp-2">{p.name}</h3></Link>
        <p className="mt-1 text-xs text-gray-600 line-clamp-2">{p.description}</p>
        <div className="mt-3 flex items-end justify-between">
          <div><p className="text-lg font-black text-gradient">{fmt(p.price)}</p><p className="text-[11px] text-gray-500">{out ? "Sem estoque" : `${p.stock} em estoque • entrega automática`}</p></div>
        </div>
        <button disabled={out} onClick={() => { add({ productId: p.id, name: p.name, price: p.price, imageUrl: p.imageUrl, quantity: 1 }); setAdded(true); setTimeout(() => setAdded(false), 1200); }} className="btn-primary mt-3 w-full py-2.5 text-sm disabled:opacity-40">
          {added ? "✓ Adicionado!" : out ? "Esgotado" : "Adicionar ao carrinho"}
        </button>
      </div>
    </div>
  );
}

export function QtyControl({ qty, onChange }: { qty: number; onChange: (q: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button className="grid h-8 w-8 place-items-center rounded-lg btn-ghost" onClick={() => onChange(qty - 1)}><Minus size={14} /></button>
      <span className="w-8 text-center font-bold">{qty}</span>
      <button className="grid h-8 w-8 place-items-center rounded-lg btn-ghost" onClick={() => onChange(qty + 1)}><Plus size={14} /></button>
    </div>
  );
}

export function RemoveBtn({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick} className="grid h-8 w-8 place-items-center rounded-lg btn-ghost text-gray-700 hover:text-black"><Trash2 size={14} /></button>;
}
