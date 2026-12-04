import HomeStore from "../components/storefront";
import { listProducts } from "../lib/database";
import { store } from "../lib/store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const products = await listProducts();
  return <HomeStore store={store} catalog={products} visible={products} />;
}
