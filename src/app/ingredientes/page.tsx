import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import IngredientsManager from "@/components/ingredients-manager";
export const dynamic = "force-dynamic";
export default async function IngredientsPage() {
 const user = await getAuthenticatedUser();
 if (!user) redirect("/login");
 if (user.role === "driver") redirect("/motorista");
 return <IngredientsManager />;
}
