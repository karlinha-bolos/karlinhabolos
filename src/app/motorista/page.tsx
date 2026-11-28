import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import DriverHome from "@/components/driver-home";

export const dynamic = "force-dynamic";

export default async function DriverPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role !== "driver") redirect("/");
  return <DriverHome name={user.name} />;
}
