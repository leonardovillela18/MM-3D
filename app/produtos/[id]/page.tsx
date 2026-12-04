import { notFound } from "next/navigation";
import HomeStore from "../../../components/storefront";
import { listProducts } from "../../../lib/database";
import { store } from "../../../lib/store";

type Props = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const product = (await listProducts()).find(entry => entry.id === id);
  return product ? { title: `${product.name} | MM Impressão 3D`, description: product.description } : {};
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const catalog = await listProducts();
  const product = catalog.find(entry => entry.id === id);
  if (!product) notFound();
  const visible = catalog.filter(entry => entry.category === product.category && entry.id !== id);
  return <HomeStore key={id} store={store} catalog={catalog} visible={visible} selected={product} />;
}
