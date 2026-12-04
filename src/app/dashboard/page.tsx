import { redirect } from "next/navigation";
import { auth } from "@/auth";
import DashboardClient from "@/components/DashboardClient";
import { getDisabledTabsForRole } from "@/lib/featureSettings";

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/auth/login");

  const disabledTabs = await getDisabledTabsForRole("user");
  return <DashboardClient session={session} disabledTabs={disabledTabs} />;
}
