"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Minus, Pencil, Plus, ShoppingCart } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { categories, money, variantImage, type Product, type Variant } from "../lib/catalog";

export type AddProduct = (product: Product, variant: Variant, quantity: number, source: HTMLElement) => void;

export function ProductDetail({ product, add, edit }: { product: Product; add: AddProduct; edit?: () => void }) {
  const [color, setColor] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [mediaChoice, setMediaChoice] = useState("");
  const variant = product.variants.find(entry => entry.id === color) ?? product.variants[0];
  const media = product.media.filter(entry => !entry.variantId || entry.variantId === color);
  const active = media.find(entry => entry.id === mediaChoice);
  const category = categories.find(entry => entry.id === product.category);
  const image = active?.url ?? variantImage(product, variant);

  function addSelected(event: MouseEvent<HTMLButtonElement>) {
    add(product, variant, quantity, event.currentTarget);
  }

  return <section className="detail page-enter">
    <Link className="back-link" href="/"><ArrowLeft size={18} /> Voltar ao início</Link>
    <nav className="breadcrumbs" aria-label="Localização">
      <Link href="/produtos">Produtos</Link>
      {category && <><span aria-hidden="true">/</span><Link href={`/categorias/${category.id}`}>{category.name}</Link></>}
    </nav>
    <div className="detail-grid">
      <div>
        <div className="detail-photo" data-flight-source>
          {active?.type === "video" ? <video key={active.id} controls preload="metadata" src={active.url} aria-label={`Vídeo de ${product.name}`} /> :
            <Image key={active?.id ?? variant.id} src={image} className={image.startsWith("/images/") ? "catalog-photo" : undefined}
              alt={`${product.name} na cor ${variant.name}`} fill preload sizes="(max-width: 860px) 92vw, (max-width: 1024px) and (pointer: coarse) 92vw, 48vw" />}
        </div>
        {media.length > 0 && <div className="gallery-tools" aria-label="Galeria">
          <button type="button" aria-pressed={!active} onClick={() => setMediaChoice("")}>Foto da cor</button>
          {media.map((entry, index) => <button key={entry.id} type="button" aria-pressed={active?.id === entry.id}
            onClick={() => setMediaChoice(entry.id)}>{entry.type === "video" ? "Vídeo" : "Foto"} {index + 1}</button>)}
        </div>}
      </div>
      <div className="detail-copy">
        <div className="detail-title"><h1>{product.name}</h1>{edit && <button type="button" className="catalog-pencil inline-pencil icon-button" aria-label={`Editar ${product.name}`} onClick={edit}><Pencil size={17} /></button>}</div>
        <p className="detail-price">{money.format(product.cents / 100)}</p>
        <p>{product.description}</p>
        <div className="variant-group" aria-label="Cores disponíveis">
          <strong>Cor: {variant.name}</strong>
          <div className="swatches">
            {product.variants.map(entry => <button key={entry.id} className="swatch" type="button" aria-label={entry.name} title={entry.name}
              aria-pressed={entry.id === variant.id} onClick={() => { setColor(entry.id); setMediaChoice(""); }}>
              <span style={{ backgroundColor: entry.color }} />
            </button>)}
          </div>
        </div>
        <div className="detail-actions">
          <div className="quantity" aria-label="Quantidade">
            <button type="button" aria-label="Diminuir quantidade" disabled={quantity === 1} onClick={() => setQuantity(quantity - 1)}><Minus size={17} /></button>
            <span aria-live="polite">{quantity}</span>
            <button type="button" aria-label="Aumentar quantidade" disabled={quantity === 99} onClick={() => setQuantity(quantity + 1)}><Plus size={17} /></button>
          </div>
          <button className="button primary" type="button" onClick={addSelected}><ShoppingCart /> Adicionar ao carrinho</button>
        </div>
        <dl className="specs">
          <div><dt>Dimensões</dt><dd>{product.dimensions}</dd></div>
          <div><dt>Peso aproximado</dt><dd>{product.grams} g</dd></div>
          <div><dt>Material</dt><dd>{product.material}</dd></div>
        </dl>
      </div>
    </div>
  </section>;
}




