import { redirect } from "next/navigation";
import { auth } from "@/auth";
import MasterAdminDashboard from "@/components/master-admin/MasterAdminDashboard";
import { getEnabledFeatures } from "@/lib/featureSettings";

export default async function MasterAdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login"); // no user = signed out or waiting on 2FA
  if (session.user.role !== "master_admin") redirect("/");
  const enabledFeatures = await getEnabledFeatures("master_admin");
  return <MasterAdminDashboard session={session} enabledFeatures={enabledFeatures} />;
}
