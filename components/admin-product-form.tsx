import Image from "next/image";
import type { FormEventHandler } from "react";
import { categories, variantImage, type Product } from "../lib/catalog";

export function ProductForm({ product, category, submit, busy }: { product?: Product; category?: string; submit: FormEventHandler<HTMLFormElement>; busy: boolean }) {
  return <form className="admin-form product-form" onSubmit={submit}>
    <input type="hidden" name="action" value="save-product" />
    {product && <input type="hidden" name="product" value={product.id} />}
    <div className="product-form-grid">
      <label>Nome<input name="name" defaultValue={product?.name} minLength={2} maxLength={100} required /></label>
      <label>Preço em reais<input name="price" type="number" min=".01" max="100000" step=".01" defaultValue={product ? (product.cents / 100).toFixed(2) : ""} required /></label>
      <label>Categoria<select name="category" defaultValue={product?.category ?? category} required>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>Dimensões<input name="dimensions" defaultValue={product?.dimensions} placeholder="15 × 8 × 7 cm" maxLength={80} required /></label>
      <label>Peso (g)<input name="grams" type="number" min="1" max="100000" defaultValue={product?.grams} required /></label>
      <label>Material<input name="material" defaultValue={product?.material ?? "PLA"} maxLength={80} required /></label>
    </div>
    <label>Descrição<textarea name="description" defaultValue={product?.description} rows={3} maxLength={1400} required /></label>
    {!product && <div className="product-form-grid">
      <label>Nome da primeira cor<input name="colorName" placeholder="Turquesa" maxLength={40} required /></label>
      <label>Cor da amostra<input name="hex" type="color" defaultValue="#00b4cc" required /></label>
    </div>}
    <div className="editor-cover">
      {product && <div className="editor-image"><Image src={variantImage(product, product.variants[0])} alt="Imagem principal atual" fill sizes="90px" /></div>}
      <label>{product ? "Trocar imagem principal" : "Imagem principal"}
        <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" required={!product} />
      </label>
    </div>
    <button className="button primary" disabled={busy}>{busy ? "Salvando…" : product ? "Salvar alterações" : "Publicar produto"}</button>
  </form>;
}

