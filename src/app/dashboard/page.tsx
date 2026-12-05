import { redirect } from "next/navigation";
import { auth } from "@/auth";
import DashboardClient from "@/components/DashboardClient";
import { getEnabledFeatures } from "@/lib/featureSettings";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login"); // no user = signed out or waiting on 2FA

  const enabledFeatures = await getEnabledFeatures("user");
  return <DashboardClient session={session} enabledFeatures={enabledFeatures} />;
}
