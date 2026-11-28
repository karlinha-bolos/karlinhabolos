import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import CashManager from "@/components/cash-manager";

export const dynamic = "force-dynamic";

export default async function CashPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <CashManager />;
}
