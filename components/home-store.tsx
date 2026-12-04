"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, ChevronRight, CircleCheck, Menu, Pencil, Plus, Search, ShoppingCart, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { categories, money, productPath, variantImage, type Product, type Variant } from "../lib/catalog";
import type { store as storeConfig } from "../lib/store";
import { ProductDetail } from "./product-detail";
import { CartPageView } from "./cart-page-view";
import { ContactSection } from "./contact-section";
import { CatalogEditor } from "./catalog-editor";

const nav = [["Início", "/"], ["Produtos", "/produtos"], ["Contato", "/#contato"]];
const storageKey = "mm3d-cart-v2";
type Cart = Record<string, number>;
export type StorefrontProps = {
  store: typeof storeConfig; catalog: Product[]; visible: Product[];
  title?: string; description?: string; query?: string; selected?: Product; checkout?: boolean; categoryId?: string; customerName?: string; adminName?: string;
};

function Brand() {
  return <Link className="brand" href="/" aria-label="MM Impressão 3D, início">
    <Image src="/images/brand.png" width={200} height={98} alt="MM Impressão 3D" />
  </Link>;
}

function flyToCart(source: HTMLElement, target: HTMLElement, image: string) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const photo = source.closest("article, .detail-grid")?.querySelector("[data-flight-source]");
  const origin = (photo ?? source).getBoundingClientRect();
  const destination = target.getBoundingClientRect();
  const x = origin.left + origin.width / 2 - 27;
  const y = origin.top + origin.height / 2 - 27;
  const dx = destination.left + destination.width / 2 - 27 - x;
  const dy = destination.top + destination.height / 2 - 27 - y;
  const flyer = document.createElement("span");
  flyer.className = "cart-flight";
  flyer.style.left = `${x}px`;
  flyer.style.top = `${y}px`;
  flyer.style.backgroundImage = `url("${image}")`;
  document.body.append(flyer);
  const animation = flyer.animate([
    { transform: "translate(0, 0) scale(1.15)", opacity: 1 },
    { transform: `translate(${dx * .58}px, ${dy * .55 - 55}px) scale(.9) rotate(12deg)`, opacity: 1 },
    { transform: `translate(${dx}px, ${dy}px) scale(.22) rotate(25deg)`, opacity: .65 },
  ], { duration: 650, easing: "cubic-bezier(.2,.7,.25,1)" });
  animation.finished.then(() => {
    target.animate([{ transform: "scale(1)" }, { transform: "scale(1.24) rotate(-9deg)" }, { transform: "scale(1)" }], 300);
  }).catch(() => {}).finally(() => flyer.remove());
}

export default function HomeStore({ store, catalog, visible, title, description, query = "", selected, checkout, categoryId, customerName, adminName }: StorefrontProps) {
  const router = useRouter();
  const home = !title && !selected && !checkout;
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const editor = useRef<HTMLDialogElement>(null);
  const accountMenu = useRef<HTMLDetailsElement>(null);
  const signedName = customerName ?? adminName;
  const [notice, setNotice] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const cartRef = useRef<Cart>({});
  const contactDialog = useRef<HTMLDialogElement>(null);
  const cartButton = useRef<HTMLAnchorElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const ready = useRef(false);

  useEffect(() => {
    if (ready.current) return;
    ready.current = true;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      const legacy = JSON.parse(localStorage.getItem("mm3d-cart") ?? "{}");
      const restored: Cart = {};
      for (const product of catalog) {
        for (const variant of product.variants) {
          const key = `${product.id}:${variant.id}`;
          const quantity = saved?.[key] ?? (!localStorage.getItem(storageKey) && variant === product.variants[0] ? legacy?.[product.id] : 0);
          if (Number.isSafeInteger(quantity) && quantity > 0) restored[key] = Math.min(quantity, 99);
        }
      }
      cartRef.current = restored;
      queueMicrotask(() => setCart(cartRef.current));
    } catch {
      // The cart is still usable when browser storage is unavailable.
    }
  }, [catalog]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  function saveCart(next: Cart) {
    cartRef.current = next;
    setCart(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
  }

  function changeQuantity(key: string, quantity: number) {
    const next = { ...cartRef.current };
    if (quantity <= 0) delete next[key];
    else next[key] = Math.min(99, quantity);
    saveCart(next);
  }

  function addProduct(product: Product, variant: Variant, amount: number, source: HTMLElement) {
    const key = `${product.id}:${variant.id}`;
    const current = cartRef.current[key] ?? 0;
    const quantity = Math.min(99, current + amount);
    if (quantity === current) {
      setNotice("Limite de 99 unidades por cor.");
      return;
    }
    changeQuantity(key, quantity);
    setNotice(`${product.name} · ${variant.name} no carrinho (${quantity}).`);
    if (cartButton.current) flyToCart(source, cartButton.current, variantImage(product, variant));
  }

  function editProduct(id = "") {
    setEditing(id);
    editor.current?.showModal();
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = searchInput.current?.value.trim() ?? "";
    setMenu(false);
    router.push(search ? `/produtos?q=${encodeURIComponent(search)}` : "/produtos");
  }

  const lines = catalog.flatMap(product => product.variants.flatMap(variant => {
    const key = `${product.id}:${variant.id}`;
    return cart[key] ? [{ key, product, variant, quantity: cart[key] }] : [];
  }));
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = lines.reduce((sum, { product, quantity }) => sum + product.cents * quantity, 0);

  return <>
    <a className="skip" href="#conteudo">Pular para o conteúdo</a>
    <header className="header">
      <div className="wrap header-inner">
        <Brand />
        <nav id="menu" className={menu ? "nav open" : "nav"} aria-label="Navegação principal">
          {(adminName ? [...nav, ["Usuários", "/admin?aba=usuarios"]] : nav).map(([label, href]) => <Link key={href} href={href} onClick={() => setMenu(false)}>{label}</Link>)}
        </nav>
        <form className="search" role="search" onSubmit={submitSearch}>
          <button type="submit" aria-label="Buscar produtos"><Search size={21} /></button>
          <input key={query} ref={searchInput} type="search" maxLength={120} aria-label="Buscar produtos por nome" placeholder="Buscar produtos..." defaultValue={query} />
        </form>
        <button className="menu-button icon-button" aria-label={menu ? "Fechar menu" : "Abrir menu"} aria-controls="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        <div className="header-tools">
          {signedName ? <details ref={accountMenu} className="account-menu" onKeyDown={event => {
            if (event.key === "Escape" && accountMenu.current) {
              accountMenu.current.open = false;
              accountMenu.current.querySelector("summary")?.focus();
            }
          }}>
            <summary className="account-trigger" aria-label={`Opções de ${signedName}`}>
              <UserRound size={24} /><span title={signedName}>{signedName}</span>
            </summary>
            <div className="account-options">
              <Link href="/conta" onClick={() => { if (accountMenu.current) accountMenu.current.open = false; }}>Minha conta</Link>
              {customerName && <Link href="/conta#pedidos">Acompanhar meus pedidos</Link>}
              {adminName && <><Link href="/admin">Pedidos da loja</Link><Link href="/admin?aba=usuarios">Gerenciar usuários</Link>
                <form method="post" action="/api/admin"><input type="hidden" name="action" value="logout" /><button>Sair da administração</button></form></>}
            </div>
          </details> : <Link href="/conta" className="account-trigger icon-button" aria-label="Minha conta"><UserRound size={26} /></Link>}
          <Link ref={cartButton} href="/carrinho" className="cart-trigger icon-button" aria-label={`Abrir carrinho, ${count} itens`}><ShoppingCart size={29} /><span key={count}>{count}</span></Link>
        </div>
      </div>
    </header>

    <main id="conteudo">
      {home && <section id="inicio" className="hero" aria-labelledby="hero-title">
        <div className="hero-inner wrap">
          <div className="hero-copy">
            <h1 id="hero-title">Impressão 3D<br className="desktop-break" /> com qualidade,<br className="desktop-break" /> precisão e personalização.</h1>
            <span className="accent" />
            <p>Peças, acessórios e itens exclusivos, do seu jeito.</p>
            <div className="actions">
              <Link className="button primary" href="/produtos"><ShoppingCart /> Comprar produtos</Link>
              <a className="button secondary" href="#contato"><Box /> Pedir orçamento</a>
            </div>
          </div>
        </div>
        <div className="hero-photo">
          <Image src="/images/hero.jpg" alt="Leão geométrico turquesa, vaso espiral, suporte preto para celular e suculenta sobre uma bancada clara" fill preload sizes="(max-width: 860px) 100vw, (max-width: 1024px) and (pointer: coarse) 100vw, 55vw" />
        </div>
      </section>}

      <div className="wrap section-content">
        {home && <nav className="category-grid" aria-label="Categorias de produtos">
          {categories.map(entry => <Link className="category" key={entry.id} href={`/categorias/${entry.id}`}>
            <span className="category-art"><Image src={entry.image} alt="" width={66} height={66} /></span>
            <span className="category-copy"><strong>{entry.name}</strong><small>{entry.description}</small></span>
            <ChevronRight className="chevron" size={21} aria-hidden="true" />
          </Link>)}
        </nav>}

        {checkout && <CartPageView lines={lines} count={count} total={total} customerName={customerName}
          setQuantity={changeQuantity} clear={() => saveCart({})} />}
        {selected && <ProductDetail key={selected.id} product={selected} add={addProduct} edit={adminName ? () => editProduct(selected.id) : undefined} />}
        {!checkout && (!selected || visible.length > 0) && <section id="produtos" className="products page-enter" aria-labelledby="products-title">
          {!home && !selected && <nav className="breadcrumbs" aria-label="Localização"><Link href="/">Início</Link><span aria-hidden="true">/</span><Link href="/produtos">Produtos</Link></nav>}
          <div className="section-heading">
            <div>{title ? <h1 id="products-title">{title}</h1> : <h2 id="products-title">{selected ? "Você também pode gostar" : "Produtos em destaque"}</h2>}{description && <p className="section-description">{description}</p>}<span className="accent" /></div>
            {adminName && !selected && <button className="button primary catalog-create" onClick={() => editProduct()}><Plus /> Adicionar produto</button>}
            {(home || selected || query) && <Link href="/produtos">Ver todos os produtos <ChevronRight size={16} aria-hidden="true" /></Link>}
          </div>
          {visible.length ? <div className="product-grid">
            {visible.map(product => {
              const variant = product.variants[0];
              const image = variantImage(product, variant);
              return <article key={product.id} className="product">
                <Link href={productPath(product)} className="product-link">
                  <div className="product-photo" data-flight-source>
                    <Image src={image} className={image.startsWith("/images/") ? "catalog-photo" : undefined} alt={product.name} fill sizes="(max-width: 560px) 46vw, (max-width: 860px) 31vw, (max-width: 1024px) and (pointer: coarse) 31vw, 25vw" />
                  </div>
                  <h3>{product.name}</h3>
                </Link>
                <div className="product-copy">
                  <div className="product-bottom">
                    <strong>{money.format(product.cents / 100)}</strong>
                    <button className="add icon-button" aria-label={`Adicionar ${product.name}, cor ${variant.name}, ao carrinho`} onClick={event => addProduct(product, variant, 1, event.currentTarget)}><ShoppingCart size={21} /></button>
                  </div>
                </div>
                {adminName && <button type="button" className="catalog-pencil icon-button" aria-label={`Editar ${product.name}`} title="Editar produto" onClick={() => editProduct(product.id)}><Pencil size={17} /></button>}
              </article>;
            })}
          </div> : <p className="empty">Nenhum produto encontrado. Tente buscar por outro nome.</p>}
        </section>}

        {!checkout && <ContactSection store={store} openInstagram={() => contactDialog.current?.showModal()} />}
      </div>
    </main>

    <footer className="footer">
      <div className="wrap footer-inner">
        <div className="footer-brand"><Brand /><p>Soluções em impressão 3D para o seu projeto.</p></div>
        <nav className="contact" aria-label="Rodapé">
          <Link href="/produtos">Produtos</Link><Link href="/#contato">Contato</Link>
          {store.privacy && <a href={store.privacy}>Política de privacidade</a>}
          {store.returns && <a href={store.returns}>Política de trocas e devoluções</a>}
        </nav>
      </div>
      <div className="wrap footer-bottom"><small>© 2026 MM Impressão 3D. Todos os direitos reservados.</small><small>Site desenvolvido por Leonardo Merino Villela.</small></div>
    </footer>

    <div className={notice ? "cart-toast visible" : "cart-toast"} role="status">{notice && <><CircleCheck size={19} /> {notice}</>}</div>

    {adminName && <dialog ref={editor} onClose={() => setEditing(null)} className="cart-dialog catalog-editor" aria-labelledby="editor-title">
      {editing !== null && <CatalogEditor key={editing} product={catalog.find(product => product.id === editing)} category={categoryId}
        close={() => editor.current?.close()} saved={(message, closeEditor) => {
          if (closeEditor) editor.current?.close();
          setNotice(message);
          router.refresh();
        }} />}
    </dialog>}

    <dialog ref={contactDialog} className="cart-dialog" aria-labelledby="channel-title">
      <div className="cart-head"><h2 id="channel-title">Instagram</h2><button className="icon-button" aria-label="Fechar contato" onClick={() => contactDialog.current?.close()}><X /></button></div>
      <p className="cart-note">O perfil da loja está em preparação. Você já pode falar com a gente pelo WhatsApp.</p>
      <a className="button primary cart-close" href={store.whatsapp} target="_blank" rel="noreferrer">Abrir WhatsApp</a>
    </dialog>
  </>;
}



