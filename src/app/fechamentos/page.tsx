import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import ClosingsReview from "@/components/closings-review";

export const dynamic = "force-dynamic";

export default async function ClosingsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/motorista");
  return <ClosingsReview />;
}
