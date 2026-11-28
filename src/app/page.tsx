import { redirect } from "next/navigation";
import AdminDashboard from "@/components/admin-dashboard";
import { getAuthenticatedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <AdminDashboard />;
}
