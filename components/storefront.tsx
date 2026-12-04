import HomeStore, { type StorefrontProps } from "./home-store";
import { currentCustomer } from "../lib/customer-auth";
import { currentAdmin } from "../lib/admin-auth";

export default async function Storefront(props: Omit<StorefrontProps, "customerName" | "adminName">) {
  const [customer, admin] = await Promise.all([currentCustomer(), currentAdmin()]);
  return <HomeStore {...props} customerName={customer?.name} adminName={admin?.username} />;
}
