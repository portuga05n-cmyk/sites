"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { ProductCard } from "@/components/ui";

type Product = { id: string; name: string; slug: string; description: string; price: number; stock: number; imageUrl?: string | null; badge?: string | null; categoryName?: string | null };
type Category = { id: string; name: string; slug: string };

function Catalog() {
  const sp = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [q, setQ] = useState(sp.get("q") || "");
  const [cat, setCat] = useState(sp.get("category") || "");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (cat) params.set("category", cat);
    const [p, c] = await Promise.all([
      apiFetch(`/api/products?${params}`).then((r) => r.json()).catch(() => ({ products: [] })),
      apiFetch("/api/categories").then((r) => r.json()).catch(() => ({ categories: [] })),
    ]);
    setProducts(p.products || []); setCategories(c.categories || []); setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { const t = setTimeout(load, 400); return () => clearTimeout(t); }, [q, cat]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-3xl font-black">Catálogo</h1>
      <p className="text-gray-600 text-sm mt-1">{products.length} produto(s) encontrado(s)</p>
      <div className="mt-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome..." className="input !pl-9" />
        </div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="input md:w-56">
          <option value="">Todas as categorias</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      {loading ? <p className="mt-8 text-gray-600">Carregando...</p> : products.length === 0 ? (
        <div className="card mt-8 p-10 text-center text-gray-600">Nenhum produto encontrado. Tente outra busca.</div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}

export default function ProdutosPage() {
  return <Suspense><Catalog /></Suspense>;
}
