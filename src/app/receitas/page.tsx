import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import RecipesManager from "@/components/recipes-manager";
export const dynamic = "force-dynamic";
export default async function RecipesPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <RecipesManager />;
}
