import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import ReceivablesManager from "@/components/receivables-manager";
export const dynamic = "force-dynamic";
export default async function ReceivablesPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <ReceivablesManager />;
}
