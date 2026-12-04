import Image from "next/image";
import { ArrowUpRight, Box, Camera, Instagram, MessageCircle, Truck } from "lucide-react";
import type { store as StoreConfig } from "../lib/store";

export function ContactSection({ store, openInstagram }: { store: typeof StoreConfig; openInstagram: () => void }) {
  const whatsapp = new URL(store.whatsapp);
  whatsapp.searchParams.set("text", "Olá, MM Impressão 3D! Tenho uma ideia para uma peça fora do catálogo e gostaria de pedir um orçamento.");
  return <section id="contato" aria-labelledby="contact-title" className="contact-studio">
    <div className="contact-hero">
      <div className="contact-hero-copy">
        <span className="contact-kicker"><MessageCircle size={16} /> Fale com a loja</span>
        <h2 id="contact-title">Vamos imprimir<br /> a sua ideia?</h2>
        <p>De uma referência no celular a uma peça feita sob medida. Conte o que você precisa e a gente combina o orçamento, a produção e a entrega.</p>
        <div className="contact-actions">
          <a className="button contact-main" href={whatsapp.toString()} target="_blank" rel="noreferrer"><MessageCircle /> Pedir orçamento pelo WhatsApp <ArrowUpRight size={17} /></a>
          {store.instagram ? <a className="button contact-social" href={store.instagram} target="_blank" rel="noreferrer"><Instagram /> Instagram</a> :
            <button className="button contact-social" type="button" onClick={openInstagram}><Instagram /> Instagram</button>}
          {store.email && <a className="button contact-social" href={`mailto:${store.email}`}>E-mail</a>}
        </div>
      </div>
      <div className="contact-photo"><Image src="/images/oficina.jpg" alt="Impressora 3D produzindo uma peça ciano" fill sizes="(max-width: 860px) 92vw, (max-width: 1024px) and (pointer: coarse) 92vw, 49vw" /></div>
    </div>
    <div className="contact-steps">
      <div><Camera /><div><strong>Envie uma referência</strong><p>Uma foto, um desenho ou a medida aproximada já ajuda.</p></div></div>
      <div><Box /><div><strong>Receba a proposta</strong><p>Alinhamos material, cor, valor e prazo de produção.</p></div></div>
      <div><Truck /><div><strong>Combine a entrega</strong><p>Depois da confirmação, acertamos como a peça chega até você.</p></div></div>
    </div>
  </section>;
}

