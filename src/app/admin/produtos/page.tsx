"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, KeyRound, X } from "lucide-react";
import { fmt } from "@/components/ui";

type Product = { id: string; name: string; slug: string; description: string; price: number; cost: number; stock: number; categoryId?: string | null; imageUrl?: string | null; badge?: string | null; featured: boolean; active: boolean; deliveryType: string; categoryName?: string | null };
type Category = { id: string; name: string; slug: string };

const empty = { name: "", description: "", price: "", cost: "0", stock: "0", categoryId: "", imageUrl: "", badge: "", featured: false, active: true, deliveryType: "auto" };

export default function ProdutosAdmin() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [keysText, setKeysText] = useState("");
  const [keysProduct, setKeysProduct] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [p, c] = await Promise.all([apiFetch("/api/products?all=1").then((r) => r.json()), apiFetch("/api/categories").then((r) => r.json())]);
    setProducts(p.products || []); setCategories(c.categories || []);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name.trim() || !form.price) { setMsg("Nome e preço obrigatórios."); return; }
    const payload = { name: form.name, description: form.description, price: Number(form.price), cost: Number(form.cost), stock: Number(form.stock), categoryId: form.categoryId || null, imageUrl: form.imageUrl || null, badge: form.badge || null, featured: form.featured, active: form.active, deliveryType: form.deliveryType };
    if (editing) {
      await apiFetch(`/api/products/${editing}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setMsg("Produto atualizado!");
    } else {
      await apiFetch("/api/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setMsg("Produto criado!");
    }
    setForm(empty); setEditing(null); setShowForm(false); load();
  };

  const edit = (p: Product) => {
    setForm({ name: p.name, description: p.description, price: String(p.price), cost: String(p.cost), stock: String(p.stock), categoryId: p.categoryId || "", imageUrl: p.imageUrl || "", badge: p.badge || "", featured: p.featured, active: p.active, deliveryType: p.deliveryType });
    setEditing(p.id); setShowForm(true);
  };

  const del = async (id: string) => { if (!confirm("Remover produto?")) return; await apiFetch(`/api/products/${id}`, { method: "DELETE" }); load(); };

  const addKeys = async () => {
    if (!keysProduct || !keysText.trim()) return;
    const r = await apiFetch("/api/admin/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: keysProduct, keys: keysText }) });
    const d = await r.json();
    setMsg(`${d.added || 0} chave(s) adicionada(s) ao estoque.`);
    setKeysText(""); setKeysProduct(null); load();
  };

  const addCategory = async () => {
    const name = prompt("Nome da nova categoria:");
    if (!name) return;
    await apiFetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-black">Produtos & Estoque</h1><p className="text-sm text-gray-600">{products.length} produto(s) cadastrado(s)</p></div>
        <div className="flex gap-2">
          <button onClick={addCategory} className="btn-ghost px-4 py-2.5 text-sm font-bold">+ Categoria</button>
          <button onClick={() => { setForm(empty); setEditing(null); setShowForm(!showForm); }} className="btn-primary px-4 py-2.5 text-sm flex items-center gap-2"><Plus size={16} /> Novo produto</button>
        </div>
      </div>
      {msg && <p className="mt-3 text-sm text-gray-800">{msg}</p>}

      {showForm && (
        <div className="card mt-4 p-5">
          <h2 className="font-black">{editing ? "Editar produto" : "Novo produto"}</h2>
          <div className="mt-4 grid sm:grid-cols-2 gap-3">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nome do produto" className="input" />
            <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="input"><option value="">Sem categoria</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Preço (centavos) ex: 1990 = R$19,90" type="number" className="input" />
            <input value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} placeholder="Custo (centavos)" type="number" className="input" />
            <input value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} placeholder="Estoque inicial" type="number" className="input" />
            <input value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} placeholder="Selo (ex: NOVO, HOT)" className="input" />
            <input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="URL da imagem (opcional)" className="input sm:col-span-2" />
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Descrição do produto" className="input sm:col-span-2" rows={3} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Em destaque</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Ativo (visível na loja)</label>
          </div>
          <div className="mt-4 flex gap-2"><button onClick={save} className="btn-primary px-6 py-2.5 text-sm">Salvar</button><button onClick={() => setShowForm(false)} className="btn-ghost px-6 py-2.5 text-sm font-bold">Cancelar</button></div>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {products.map((p) => (
          <div key={p.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px]">
                <p className="font-bold">{p.name} {p.featured && <span className="badge bg-black text-white ml-1">Destaque</span>} {!p.active && <span className="badge bg-gray-700 text-white ml-1">Inativo</span>}</p>
                <p className="text-xs text-gray-600">{p.categoryName || "Sem categoria"} • {fmt(p.price)} • custo {fmt(p.cost)}</p>
              </div>
              <span className={`badge ${p.stock <= 5 ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-gray-700"}`}>{p.stock} em estoque</span>
              <div className="flex gap-1.5">
                <button onClick={() => setKeysProduct(keysProduct === p.id ? null : p.id)} className="btn-ghost px-3 py-2 text-xs font-bold flex items-center gap-1"><KeyRound size={14} /> Chaves</button>
                <button onClick={() => edit(p)} className="btn-ghost px-3 py-2 text-xs font-bold flex items-center gap-1"><Pencil size={14} /> Editar</button>
                <button onClick={() => del(p.id)} className="btn-ghost px-3 py-2 text-xs font-bold text-gray-700 flex items-center gap-1"><Trash2 size={14} /></button>
              </div>
            </div>
            {keysProduct === p.id && (
              <div className="mt-3 rounded-xl bg-gray-100 border border-gray-300 p-4">
                <p className="text-sm font-bold">Adicionar chaves ao estoque (uma por linha)</p>
                <textarea value={keysText} onChange={(e) => setKeysText(e.target.value)} placeholder={"CHAVE-001-XXXX\nCHAVE-002-XXXX"} className="input mt-2 font-mono text-xs" rows={4} />
                <div className="mt-2 flex gap-2"><button onClick={addKeys} className="btn-primary px-5 py-2 text-sm">Adicionar ao estoque</button><button onClick={() => setKeysProduct(null)} className="btn-ghost px-5 py-2 text-sm font-bold flex items-center gap-1"><X size={14} /> Fechar</button></div>
              </div>
            )}
          </div>
        ))}
        {products.length === 0 && <div className="card p-10 text-center text-gray-600">Nenhum produto cadastrado ainda.</div>}
      </div>
    </div>
  );
}
