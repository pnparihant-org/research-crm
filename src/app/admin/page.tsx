import { redirect } from "next/navigation";
import { auth } from "@/auth";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { getEnabledFeatures } from "@/lib/featureSettings";

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login"); // no user = signed out or waiting on 2FA
  if (session.user.role !== "admin") redirect("/dashboard");

  const enabledFeatures = await getEnabledFeatures("admin");
  return <AdminDashboard session={session} enabledFeatures={enabledFeatures} />;
}
