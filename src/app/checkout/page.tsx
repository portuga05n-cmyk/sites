"use client";
import { apiFetch } from "@/lib/client-api";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QrCode, Copy, Check, Loader2, CreditCard, Ticket, FileText, CheckCircle2, Package } from "lucide-react";
import { useCart, fmt } from "@/components/ui";

type OrderResult = { order: { id: string; total: number; pixTxId?: string | null; pixCopyPaste?: string | null; accessToken: string }; pixQrDataUrl: string | null };

export default function CheckoutPage() {
  const { items, total, clear } = useCart();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [coupon, setCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState("");
  const [method, setMethod] = useState<"pix" | "card" | "boleto">("pix");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<OrderResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  const [deliveries, setDeliveries] = useState<string[]>([]);

  useEffect(() => {
    apiFetch("/api/auth/me", { credentials: "include", cache: "no-store" }).then((r) => r.json()).then((d) => { if (d.user) { setName(d.user.name); setEmail(d.user.email); } }).catch(() => {});
  }, []);

  const applyCoupon = async () => {
    if (!coupon.trim()) return;
    const r = await apiFetch("/api/coupons/validate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: coupon, subtotal: total }) });
    const d = await r.json();
    if (!r.ok) { setCouponMsg(d.error || "Cupom inválido."); setDiscount(0); return; }
    setDiscount(d.discount); setCouponMsg(`✓ Cupom aplicado: -${fmt(d.discount)}`);
  };

  const submit = async () => {
    setError("");
    if (!name.trim() || !email.trim()) { setError("Informe nome e e-mail para receber a entrega."); return; }
    setLoading(true);
    try {
      const r = await apiFetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })), customerName: name, customerEmail: email, couponCode: coupon || undefined, paymentMethod: method }) });
      const d = await r.json();
      if (!r.ok) { setError(d.error || "Erro ao criar pedido."); setLoading(false); return; }
      setResult(d); clear(); setLoading(false);
    } catch { setError("Erro de conexão. Tente novamente."); setLoading(false); }
  };

  // Polling do status do pedido
  useEffect(() => {
    if (!result) return;
    const id = result.order.id; const token = result.order.accessToken;
    const timer = setInterval(async () => {
      try {
        const r = await apiFetch(`/api/orders/${id}?token=${token}`);
        const d = await r.json();
        if (d.order) {
          setStatus(d.order.status);
          if (d.deliveries?.length) setDeliveries(d.deliveries.map((x: { keyValue: string }) => x.keyValue));
          if (d.order.status === "delivered" || d.order.status === "paid") clearInterval(timer);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(timer);
  }, [result]);

  const copyPix = async () => {
    if (!result?.order.pixCopyPaste) return;
    await navigator.clipboard.writeText(result.order.pixCopyPaste);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  if (result) {
    const paid = status === "paid" || status === "delivered";
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="card p-6 md:p-8 text-center">
          {paid ? (
            <>
              <CheckCircle2 size={56} className="mx-auto text-gray-800" />
              <h1 className="mt-3 text-2xl font-black">Pagamento confirmado!</h1>
              <p className="text-gray-600 text-sm mt-1">Seu pedido foi entregue automaticamente.</p>
              {deliveries.length > 0 && (
                <div className="mt-6 text-left">
                  <h2 className="font-bold flex items-center gap-2"><Package size={18} className="text-gray-700" /> Suas chaves de entrega</h2>
                  <div className="mt-3 space-y-2">
                    {deliveries.map((k, i) => (
                      <div key={i} className="flex items-center gap-2 rounded-xl bg-gray-100 border border-gray-300 p-3">
                        <code className="flex-1 text-sm break-all text-gray-700">{k}</code>
                        <button className="btn-ghost px-3 py-1.5 text-xs font-bold shrink-0" onClick={() => navigator.clipboard.writeText(k)}>Copiar</button>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-gray-500">Guarde suas chaves com segurança. Elas também foram enviadas para o seu e-mail.</p>
                </div>
              )}
            </>
          ) : (
            <>
              <h1 className="text-2xl font-black">Pague com Pix</h1>
              <p className="text-gray-600 text-sm mt-1">Pedido <span className="text-gray-800 font-bold">#{result.order.id.slice(0, 8)}</span> • {fmt(result.order.total)}</p>
              {result.pixQrDataUrl && <img src={result.pixQrDataUrl} alt="QR Code Pix" className="mx-auto mt-5 h-56 w-56 rounded-2xl border-4 border-gray-300 bg-white" />}
              {result.order.pixCopyPaste && (
                <div className="mt-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-600">Pix copia e cola</p>
                  <div className="mt-2 flex gap-2">
                    <code className="flex-1 break-all rounded-xl bg-gray-100 border border-gray-300 p-3 text-[11px] text-left text-gray-700 max-h-24 overflow-auto">{result.order.pixCopyPaste}</code>
                    <button onClick={copyPix} className="btn-primary px-4 shrink-0 flex items-center gap-1 text-sm">{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copiado" : "Copiar"}</button>
                  </div>
                </div>
              )}
              <div className="mt-5 flex items-center justify-center gap-2 text-sm text-gray-600"><Loader2 size={16} className="animate-spin text-gray-700" /> Aguardando pagamento... a entrega é automática após a confirmação.</div>
              <p className="mt-2 text-xs text-gray-500">Status atual: <span className="font-bold text-gray-800">{status || "pending"}</span></p>
              <button onClick={() => router.push(`/pedido/${result.order.id}?token=${result.order.accessToken}`)} className="btn-ghost mt-5 px-6 py-2.5 text-sm font-bold">Ver detalhes do pedido</button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (items.length === 0) return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
      <h1 className="text-2xl font-black">Carrinho vazio</h1>
      <p className="text-gray-600 mt-2">Adicione produtos para finalizar a compra.</p>
      <button onClick={() => router.push("/produtos")} className="btn-primary mt-6 px-7 py-3">Ver produtos</button>
    </div>
  );

  const finalTotal = total - discount;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-black">Checkout</h1>
      <div className="mt-6 grid lg:grid-cols-[1fr_360px] gap-6">
        <div className="space-y-4">
          <div className="card p-6">
            <h2 className="font-black">Seus dados</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome completo" className="input" />
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail para entrega" type="email" className="input" />
            </div>
          </div>
          <div className="card p-6">
            <h2 className="font-black">Cupom de desconto</h2>
            <div className="mt-3 flex gap-2">
              <div className="relative flex-1"><Ticket size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" /><input value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Código do cupom" className="input !pl-9" /></div>
              <button onClick={applyCoupon} className="btn-ghost px-5 font-bold text-sm">Aplicar</button>
            </div>
            {couponMsg && <p className={`mt-2 text-sm ${discount > 0 ? "text-gray-800" : "text-gray-700"}`}>{couponMsg}</p>}
          </div>
          <div className="card p-6">
            <h2 className="font-black">Forma de pagamento</h2>
            <div className="mt-4 grid sm:grid-cols-3 gap-3">
              {[
                { id: "pix" as const, icon: QrCode, t: "Pix", s: "Aprovação imediata" },
                { id: "card" as const, icon: CreditCard, t: "Cartão", s: "Em breve" },
                { id: "boleto" as const, icon: FileText, t: "Boleto", s: "Em breve" },
              ].map((m) => (
                <button key={m.id} onClick={() => setMethod(m.id)} className={`rounded-2xl border p-4 text-left transition ${method === m.id ? "border-black bg-gray-100" : "border-gray-300 hover:border-gray-500"}`}>
                  <m.icon size={22} className="text-gray-700" />
                  <p className="mt-2 font-bold">{m.t}</p>
                  <p className="text-xs text-gray-500">{m.s}</p>
                </button>
              ))}
            </div>
            {method !== "pix" && <p className="mt-3 text-sm text-gray-700">Cartão e boleto estão em integração. Por enquanto, finalize com Pix para entrega imediata — ou crie o pedido e confirme com o suporte no Discord.</p>}
          </div>
        </div>
        <div className="card p-6 h-fit">
          <h2 className="font-black">Resumo do pedido</h2>
          <div className="mt-4 space-y-2 max-h-48 overflow-auto">
            {items.map((i) => <div key={i.productId} className="flex justify-between text-sm"><span className="text-gray-700">{i.quantity}x {i.name}</span><span className="font-bold">{fmt(i.price * i.quantity)}</span></div>)}
          </div>
          <div className="mt-4 border-t border-gray-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span className="text-black">{fmt(total)}</span></div>
            {discount > 0 && <div className="flex justify-between text-gray-800"><span>Desconto</span><span>-{fmt(discount)}</span></div>}
            <div className="flex justify-between font-black text-lg"><span>Total</span><span className="text-gradient">{fmt(finalTotal)}</span></div>
          </div>
          {error && <p className="mt-3 text-sm text-gray-700">{error}</p>}
          <button disabled={loading} onClick={submit} className="btn-primary mt-5 w-full py-3.5 flex items-center justify-center gap-2 disabled:opacity-50">
            {loading ? <><Loader2 size={18} className="animate-spin" /> Gerando pedido...</> : <><QrCode size={18} /> {method === "pix" ? "Gerar QR Code Pix" : "Criar pedido"}</>}
          </button>
          <p className="mt-3 text-center text-xs text-gray-500">Ao continuar você concorda com os termos da loja. Entrega automática após confirmação do pagamento.</p>
        </div>
      </div>
    </div>
  );
}
