"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Rocket, Shield, Zap, Headphones, ChevronRight, Sparkles, Gamepad2, KeyRound, Crown, Star } from "lucide-react";
import { ProductCard } from "@/components/ui";

type Product = { id: string; name: string; slug: string; description: string; price: number; stock: number; imageUrl?: string | null; badge?: string | null; categoryName?: string | null; featured: boolean };
type Category = { id: string; name: string; slug: string; icon: string };

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch("/api/products?featured=1").then((r) => r.json()).catch(() => ({ products: [] })),
      apiFetch("/api/categories").then((r) => r.json()).catch(() => ({ categories: [] })),
    ]).then(([p, c]) => { setProducts(p.products || []); setCategories(c.categories || []); setLoading(false); });
  }, []);

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,0,0,.08),transparent_60%)]" />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-16 md:pt-24 text-center">
          <span className="badge bg-gray-100 text-gray-700 border border-gray-400 inline-flex items-center gap-1"><Sparkles size={12} /> Entrega automática em segundos</span>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl md:text-6xl font-black leading-[1.05] tracking-tight">
            Sua loja digital <span className="text-gradient">premium</span> do futuro
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-gray-600 md:text-lg">Produtos digitais com pagamento Pix, entrega automática e suporte no Discord. Rápido, seguro e 24 horas.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/produtos" className="btn-primary px-7 py-3.5 inline-flex items-center gap-2">Ver produtos <ChevronRight size={18} /></Link>
            <Link href="/conta" className="btn-ghost px-7 py-3.5 inline-flex items-center gap-2">Meus pedidos</Link>
          </div>
          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: Zap, t: "Entrega imediata", s: "Após o Pix" },
              { icon: Shield, t: "Compra segura", s: "Dados protegidos" },
              { icon: Headphones, t: "Suporte 24h", s: "Via Discord" },
              { icon: Star, t: "4.9/5 avaliação", s: "Clientes satisfeitos" },
            ].map((f) => (
              <div key={f.t} className="card p-4 text-left">
                <f.icon size={20} className="text-gray-700" />
                <p className="mt-2 text-sm font-bold">{f.t}</p>
                <p className="text-xs text-gray-500">{f.s}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORIAS */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8">
          <h2 className="text-2xl font-black">Categorias</h2>
          <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
            <Link href="/produtos" className="card shrink-0 px-5 py-4 flex items-center gap-3 hover:border-gray-500"><Gamepad2 className="text-gray-700" size={20} /><span className="font-bold">Todos</span></Link>
            {categories.map((c) => (
              <Link key={c.id} href={`/produtos?category=${c.slug}`} className="card shrink-0 px-5 py-4 flex items-center gap-3 hover:border-gray-500"><KeyRound className="text-gray-700" size={20} /><span className="font-bold">{c.name}</span></Link>
            ))}
          </div>
        </section>
      )}

      {/* DESTAQUES */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex items-end justify-between">
          <div><h2 className="text-2xl font-black flex items-center gap-2"><Crown className="text-gray-700" size={22} /> Produtos em destaque</h2><p className="text-sm text-gray-600 mt-1">Os mais vendidos da Flux Sallers</p></div>
          <Link href="/produtos" className="text-sm font-bold text-gray-800 hover:text-black hidden sm:block">Ver todos →</Link>
        </div>
        {loading ? <p className="mt-8 text-gray-600">Carregando produtos...</p> : products.length === 0 ? (
          <div className="card mt-6 p-10 text-center text-gray-600">
            <Rocket className="mx-auto text-gray-700" size={40} />
            <p className="mt-3 font-bold text-black">Nenhum produto em destaque ainda</p>
            <p className="text-sm">Acesse o painel administrativo para cadastrar produtos e chaves de entrega.</p>
            <Link href="/produtos" className="btn-primary mt-4 inline-block px-6 py-2.5 text-sm">Ver catálogo</Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        )}
      </section>

      {/* COMO FUNCIONA */}
      <section className="mx-auto max-w-7xl px-4 py-10">
        <h2 className="text-2xl font-black text-center">Como funciona</h2>
        <div className="mt-6 grid md:grid-cols-3 gap-4">
          {[
            { n: "01", t: "Escolha o produto", d: "Navegue pelo catálogo, adicione ao carrinho e aplique um cupom se tiver." },
            { n: "02", t: "Pague com Pix", d: "Geramos um QR Code único para o seu pedido. Escaneie ou copie e cole." },
            { n: "03", t: "Receba na hora", d: "Assim que o pagamento é confirmado, a chave é entregue automaticamente." },
          ].map((s) => (
            <div key={s.n} className="card p-6">
              <span className="text-4xl font-black text-gray-300">{s.n}</span>
              <h3 className="mt-2 font-bold text-lg">{s.t}</h3>
              <p className="mt-1 text-sm text-gray-600">{s.d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
