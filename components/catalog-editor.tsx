"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Product } from "../lib/catalog";
import { ProductForm } from "./admin-product-form";

const messages: Record<string, string> = {
  "produto-salvo": "Produto salvo no catálogo.", "cor-adicionada": "Cor adicionada.",
  salvo: "Mídia publicada.", removido: "Mídia removida.",
  dados: "Confira os dados do produto ou da cor.", invalido: "Selecione um arquivo válido dentro do limite de tamanho.",
};

export function CatalogEditor({ product, category, close, saved }: {
  product?: Product; category?: string; close: () => void; saved: (message: string, closeEditor: boolean) => void;
}) {
  const [tab, setTab] = useState<"product" | "media">("product");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin", { method: "POST", headers: { Accept: "application/json" }, body });
      const json = response.headers.get("content-type")?.includes("application/json") ? await response.json() : {};
      if (!response.ok) {
        setError(messages[json.status] ?? (response.status === 401 ? "Entre novamente no painel." : "Não foi possível salvar. Confira os dados e o tamanho do arquivo."));
        return;
      }
      const closeEditor = body.get("action") === "save-product";
      if (!closeEditor) form.reset();
      saved(messages[json.status] ?? "Alteração salva.", closeEditor);
    } catch {
      setError("Não foi possível salvar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <div className="cart-head"><h2 id="editor-title">{product ? "Editar produto" : "Adicionar produto"}</h2>
      <button type="button" className="icon-button" aria-label="Fechar editor" onClick={close}><X /></button></div>
    {product && <div className="editor-tabs" aria-label="Seção do editor">
      <button type="button" aria-pressed={tab === "product"} onClick={() => { setError(""); setTab("product"); }}>Informações</button>
      <button type="button" aria-pressed={tab === "media"} onClick={() => { setError(""); setTab("media"); }}>Cores e mídia</button>
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {tab === "product" && <ProductForm product={product} category={category} submit={submit} busy={busy} />}
    {tab === "media" && product && <>
      <form className="admin-form" onSubmit={submit}>
        <input type="hidden" name="action" value="upload" /><input type="hidden" name="product" value={product.id} />
        <label>Vincular a uma cor<select name="variant"><option value="">Galeria geral</option>
          {product.variants.map(variant => <option key={variant.id} value={variant.id}>{variant.name}</option>)}
        </select></label>
        <label>Foto ou vídeo<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" name="file" required /></label>
        <button className="button primary" disabled={busy}>Publicar mídia</button>
      </form>
      <details className="admin-edit"><summary>Adicionar cor</summary>
        <form className="admin-form product-form" onSubmit={submit}>
          <input type="hidden" name="action" value="new-variant" /><input type="hidden" name="product" value={product.id} />
          <label>Nome da cor<input name="colorName" maxLength={40} required /></label>
          <label>Cor da amostra<input name="hex" type="color" defaultValue="#00b4cc" required /></label>
          <button className="button secondary" disabled={busy}>Adicionar cor</button>
        </form>
      </details>
      {product.media.map((entry, index) => <form key={entry.id} className="media-row" onSubmit={submit}>
        <input type="hidden" name="action" value="remove" /><input type="hidden" name="product" value={product.id} /><input type="hidden" name="media" value={entry.id} />
        <a href={entry.url} target="_blank" rel="noreferrer">{entry.type === "image" ? "Foto" : "Vídeo"} {index + 1} · {product.variants.find(variant => variant.id === entry.variantId)?.name ?? "Geral"}</a>
        <button className="button secondary" disabled={busy}>Remover</button>
      </form>)}
    </>}
  </div>;
}
