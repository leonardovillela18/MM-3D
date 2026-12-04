"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CircleCheck, MessageCircle, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { money, productPath, variantImage, type Product, type Variant } from "../lib/catalog";

export type CartLine = { key: string; product: Product; variant: Variant; quantity: number };
type Props = {
  lines: CartLine[]; count: number; total: number; customerName?: string;
  setQuantity: (key: string, quantity: number) => void; clear: () => void;
};

export function CartPageView({ lines, count, total, customerName, setQuantity, clear }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ url: string; code: string }>();
  const submission = useRef<{ signature: string; key: string } | null>(null);
  const inFlight = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !lines.length) return;
    const name = customerName ?? String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (name.length < 2) {
      setError("Informe seu nome para continuar.");
      return;
    }
    const items = lines.map(({ product, variant, quantity }) => ({ productId: product.id, variantId: variant.id, quantity }));
    const signature = JSON.stringify({ name, items });
    if (submission.current?.signature !== signature) submission.current = { signature, key: crypto.randomUUID() };

    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/pedidos", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: submission.current.key, name, items }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Não foi possível preparar seu pedido.");
        return;
      }
      setReceipt(result);
      clear();
      // The visitor reviews and sends the prepared message in WhatsApp.
      window.location.assign(result.url);
    } catch {
      setError("Não foi possível abrir o pedido. Tente novamente.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <section className="cart-page page-enter" aria-labelledby="cart-page-title">
    <Link className="back-link" href="/"><ArrowLeft size={18} /> Voltar ao início</Link>
    <h1 id="cart-page-title">Meu carrinho</h1>
    {receipt ? <div className="cart-empty"><CircleCheck size={33} /><h2>Pedido #{receipt.code} preparado</h2>
      <p>Envie a mensagem no WhatsApp para confirmar seu interesse com a loja.</p>
      <a className="button primary" href={receipt.url}><MessageCircle /> Abrir mensagem novamente</a>
    </div> : !lines.length ? <div className="cart-empty"><ShoppingCart size={33} /><h2>Seu carrinho está vazio</h2>
      <p>Explore o catálogo para escolher seus produtos.</p><Link className="button primary" href="/produtos">Ver produtos</Link>
    </div> : <div className="cart-layout">
      <div className="cart-items-card">
        <h2>Produtos <span>({count})</span></h2>
        <ul>
          {lines.map(({ key, product, variant, quantity }) => <li key={key} className="cart-product-row">
            <Link className="cart-thumbnail" href={productPath(product)}><Image src={variantImage(product, variant)} alt={`${product.name} na cor ${variant.name}`} fill sizes="110px" /></Link>
            <div className="cart-product-label">
              <Link href={productPath(product)}>{product.name}</Link>
              <p>Cor: {variant.name}</p><p>{money.format(product.cents / 100)} por unidade</p>
              <button type="button" className="cart-remove" disabled={busy} onClick={() => setQuantity(key, 0)} aria-label={`Remover ${product.name}, ${variant.name}`}><Trash2 size={15} /> Remover</button>
            </div>
            <div className="quantity" aria-label={`Quantidade de ${product.name}, ${variant.name}`}>
              <button type="button" disabled={busy || quantity < 2} aria-label={`Diminuir quantidade de ${product.name}, ${variant.name}`} onClick={() => setQuantity(key, quantity - 1)}><Minus size={16} /></button>
              <span>{quantity}</span>
              <button type="button" disabled={busy || quantity >= 99} aria-label={`Aumentar quantidade de ${product.name}, ${variant.name}`} onClick={() => setQuantity(key, quantity + 1)}><Plus size={16} /></button>
            </div>
            <strong className="cart-line-price">{money.format(product.cents * quantity / 100)}</strong>
          </li>)}
        </ul>
      </div>
      <aside className="cart-summary">
        <h2>Resumo do pedido</h2>
        <dl>
          <div><dt>Produtos ({count})</dt><dd>{money.format(total / 100)}</dd></div>
          <div><dt>Entrega</dt><dd>A combinar</dd></div>
          <div className="cart-summary-total"><dt>Total dos produtos</dt><dd>{money.format(total / 100)}</dd></div>
        </dl>
        <form onSubmit={submit} className="cart-summary-form">
          {customerName ? <p className="cart-signed">Pedido em nome de <strong>{customerName}</strong></p> :
            <label>Seu nome<input name="name" autoComplete="name" minLength={2} maxLength={80} required placeholder="Como podemos chamar você?" /></label>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button primary" disabled={busy}><MessageCircle /> {busy ? "Preparando pedido…" : "Finalizar pelo WhatsApp"}</button>
          {!customerName && <Link href="/conta?next=carrinho">Entrar ou criar conta</Link>}
          <small>Você vai revisar a mensagem no WhatsApp e combinar pagamento e entrega com a loja.</small>
        </form>
      </aside>
    </div>}
  </section>;
}
