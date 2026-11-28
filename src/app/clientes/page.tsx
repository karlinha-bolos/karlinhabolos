import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import CustomersManager from "@/components/customers-manager";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <CustomersManager />;
}
