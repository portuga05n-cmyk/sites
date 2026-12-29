"use client";
import Link from "next/link";
import { ShoppingCart, ArrowRight } from "lucide-react";
import { useCart, fmt, QtyControl, RemoveBtn } from "@/components/ui";

export default function CarrinhoPage() {
  const { items, setQty, remove, total, count } = useCart();
  if (items.length === 0) return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
      <ShoppingCart size={56} className="mx-auto text-gray-400" />
      <h1 className="mt-4 text-2xl font-black">Seu carrinho está vazio</h1>
      <p className="mt-2 text-gray-600">Explore o catálogo e encontre o produto perfeito.</p>
      <Link href="/produtos" className="btn-primary mt-6 inline-block px-7 py-3">Ver produtos</Link>
    </div>
  );
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-black">Carrinho <span className="text-gray-500 text-xl">({count} itens)</span></h1>
      <div className="mt-6 grid lg:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-3">
          {items.map((i) => (
            <div key={i.productId} className="card p-4 flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 rounded-xl bg-gradient-to-br from-gray-200 to-gray-400 grid place-items-center overflow-hidden">
                {i.imageUrl ? <img src={i.imageUrl} alt={i.name} className="h-full w-full object-cover" /> : <ShoppingCart size={22} className="text-gray-700" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold truncate">{i.name}</p>
                <p className="text-sm text-gray-800 font-bold">{fmt(i.price)}</p>
              </div>
              <QtyControl qty={i.quantity} onChange={(q) => setQty(i.productId, q)} />
              <p className="w-24 text-right font-black">{fmt(i.price * i.quantity)}</p>
              <RemoveBtn onClick={() => remove(i.productId)} />
            </div>
          ))}
        </div>
        <div className="card p-6 h-fit">
          <h2 className="font-black text-lg">Resumo</h2>
          <div className="mt-4 flex justify-between text-sm text-gray-600"><span>Subtotal</span><span className="text-black font-bold">{fmt(total)}</span></div>
          <div className="mt-2 flex justify-between text-sm text-gray-600"><span>Entrega</span><span className="text-gray-800 font-bold">Automática • Grátis</span></div>
          <div className="mt-4 border-t border-gray-200 pt-4 flex justify-between font-black text-lg"><span>Total</span><span className="text-gradient">{fmt(total)}</span></div>
          <Link href="/checkout" className="btn-primary mt-5 w-full py-3.5 flex items-center justify-center gap-2">Finalizar compra <ArrowRight size={18} /></Link>
          <Link href="/produtos" className="btn-ghost mt-3 w-full py-3 block text-center text-sm font-bold">Continuar comprando</Link>
        </div>
      </div>
    </div>
  );
}
