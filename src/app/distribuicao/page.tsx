import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import DispatchManager from "@/components/dispatch-manager";

export const dynamic = "force-dynamic";

export default async function DistributionPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <DispatchManager />;
}
