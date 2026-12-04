export const categories = [
  { id: "decoracao", name: "Decoração", description: "Peças que dão vida ao ambiente", image: "/images/leao.jpg" },
  { id: "utilidades", name: "Utilidades e organização", description: "Praticidade para o dia a dia", image: "/images/organizador.jpg" },
  { id: "geek", name: "Geek e colecionáveis", description: "Para quem gosta de colecionar", image: "/images/dragao-roxo.jpg" },
  { id: "chaveiros", name: "Chaveiros", description: "Um detalhe para levar com você", image: "/images/astronauta-azul.jpg" },
] as const;

export type Variant = { id: string; name: string; color: string; image: string };
export type ProductMedia = { id: string; type: "image" | "video"; url: string; variantId: string | null };
export type Product = {
  id: string; name: string; cents: number; category: string; description: string;
  dimensions: string; grams: number; material: string; variants: Variant[]; media: ProductMedia[];
};

export const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const productPath = (product: Product) => `/produtos/${product.id}`;

export function variantImage(product: Product, variant: Variant) {
  return product.media.find(item => item.type === "image" && item.variantId === variant.id)?.url ?? variant.image;
}
