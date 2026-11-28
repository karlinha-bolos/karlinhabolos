import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import DriversManager from "@/components/drivers-manager";

export const dynamic = "force-dynamic";
export default async function DriversPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <DriversManager />;
}
