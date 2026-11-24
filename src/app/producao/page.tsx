import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import ProductionManager from "@/components/production-manager";
export const dynamic = "force-dynamic";
export default async function ProductionPage(){const user=await getAuthenticatedUser();if(!user)redirect("/login");if(user.role==="driver")redirect("/motorista");return <ProductionManager/>;}
