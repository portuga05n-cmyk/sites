"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Rocket, Shield, Zap, ShoppingCart } from "lucide-react";
import { useCart, fmt } from "@/components/ui";

type Product = { id: string; name: string; slug: string; description: string; price: number; stock: number; imageUrl?: string | null; badge?: string | null; categoryName?: string | null };

export default function ProdutoPage() {
  const { slug } = useParams();
  const router = useRouter();
  const { add } = useCart();
  const [p, setP] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    apiFetch(`/api/products?q=`).then((r) => r.json()).then((d) => {
      const found = (d.products || []).find((x: Product) => x.slug === slug);
      setP(found || null); setLoading(false);
    }).catch(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-16 text-gray-600">Carregando...</div>;
  if (!p) return <div className="mx-auto max-w-7xl px-4 py-16"><h1 className="text-2xl font-black">Produto não encontrado</h1><button onClick={() => router.push("/produtos")} className="btn-primary mt-4 px-6 py-2.5 text-sm">Voltar ao catálogo</button></div>;

  const out = p.stock <= 0;
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="grid md:grid-cols-2 gap-8">
        <div className="card overflow-hidden aspect-[4/3] grid place-items-center bg-gradient-to-br from-gray-200 to-gray-400">
          {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" /> : <Rocket size={90} className="text-gray-400 animate-float" />}
        </div>
        <div>
          {p.categoryName && <span className="badge bg-gray-100 text-gray-700">{p.categoryName}</span>}
          {p.badge && <span className="badge bg-black text-white ml-2">{p.badge}</span>}
          <h1 className="mt-3 text-3xl font-black">{p.name}</h1>
          <p className="mt-3 text-gray-600 leading-relaxed whitespace-pre-wrap">{p.description}</p>
          <p className="mt-5 text-4xl font-black text-gradient">{fmt(p.price)}</p>
          <p className="text-sm text-gray-500 mt-1">{out ? "Produto esgotado no momento." : `${p.stock} unidade(s) disponível(is) • entrega automática`}</p>
          <div className="mt-6 flex gap-3">
            <button disabled={out} onClick={() => { add({ productId: p.id, name: p.name, price: p.price, imageUrl: p.imageUrl, quantity: 1 }); setAdded(true); setTimeout(() => setAdded(false), 1500); }} className="btn-primary flex-1 py-3.5 inline-flex items-center justify-center gap-2 disabled:opacity-40">
              <ShoppingCart size={18} /> {added ? "Adicionado!" : "Adicionar ao carrinho"}
            </button>
            <button disabled={out} onClick={() => { add({ productId: p.id, name: p.name, price: p.price, imageUrl: p.imageUrl, quantity: 1 }); router.push("/checkout"); }} className="btn-ghost px-6 py-3.5 font-bold disabled:opacity-40">Comprar agora</button>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            {[{ i: Zap, t: "Entrega imediata" }, { i: Shield, t: "Compra segura" }, { i: Rocket, t: "Suporte 24h" }].map((f) => (
              <div key={f.t} className="card p-3"><f.i size={18} className="mx-auto text-gray-700" /><p className="mt-1 text-xs font-bold">{f.t}</p></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
