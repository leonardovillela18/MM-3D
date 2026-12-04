import { notFound } from "next/navigation";
import HomeStore from "../../../components/storefront";
import { categories } from "../../../lib/catalog";
import { listProducts } from "../../../lib/database";
import { store } from "../../../lib/store";

type Props = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const category = categories.find(entry => entry.id === id);
  return category ? { title: `${category.name} | MM Impressão 3D`, description: category.description } : {};
}

export default async function CategoryPage({ params }: Props) {
  const { id } = await params;
  const category = categories.find(entry => entry.id === id);
  if (!category) notFound();
  const catalog = await listProducts();
  const visible = catalog.filter(product => product.category === id);
  return <HomeStore store={store} catalog={catalog} visible={visible} categoryId={category.id} title={category.name} description={category.description} />;
}
