import HomeStore from "../../components/storefront";
import { normalize } from "../../lib/catalog";
import { listProducts } from "../../lib/database";
import { store } from "../../lib/store";

export const metadata = { title: "Produtos | MM Impressão 3D" };
export const dynamic = "force-dynamic";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 120) : "";
  const catalog = await listProducts();
  const visible = catalog.filter(product => normalize(product.name).includes(normalize(query)));
  return <HomeStore store={store} catalog={catalog} visible={visible} title={query ? `Resultados para “${query}”` : "Todos os produtos"} query={query} />;
}
