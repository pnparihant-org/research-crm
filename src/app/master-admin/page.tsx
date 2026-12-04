import { redirect } from "next/navigation";
import { auth } from "@/auth";
import MasterAdminDashboard from "@/components/master-admin/MasterAdminDashboard";
import { getEnabledFeatures } from "@/lib/featureSettings";

export default async function MasterAdminPage() {
  const session = await auth();
  if (!session) redirect("/auth/login");
  if (session.user.role !== "master_admin") redirect("/");
  const enabledFeatures = await getEnabledFeatures("master_admin");
  return <MasterAdminDashboard session={session} enabledFeatures={enabledFeatures} />;
}
