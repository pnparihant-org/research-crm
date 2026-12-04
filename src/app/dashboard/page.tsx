import { redirect } from "next/navigation";
import { auth } from "@/auth";
import DashboardClient from "@/components/DashboardClient";
import { getEnabledFeatures } from "@/lib/featureSettings";

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/auth/login");

  const enabledFeatures = await getEnabledFeatures("user");
  return <DashboardClient session={session} enabledFeatures={enabledFeatures} />;
}
