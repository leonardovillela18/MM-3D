import HomeStore from "../../components/storefront";
import { listProducts } from "../../lib/database";

import { store } from "../../lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Carrinho | MM Impressão 3D", robots: { index: false, follow: false } };

export default async function CartPage() {

  return <HomeStore store={store} catalog={await listProducts()} visible={[]} checkout />;
}
