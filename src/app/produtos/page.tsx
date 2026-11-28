import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import ProductsManager from "@/components/products-manager";

export const dynamic = "force-dynamic";
export default async function ProductsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <ProductsManager />;
}
