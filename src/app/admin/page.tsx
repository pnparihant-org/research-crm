import { redirect } from "next/navigation";
import { auth } from "@/auth";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { getDisabledTabsForRole } from "@/lib/featureSettings";

export default async function AdminPage() {
  const session = await auth();
  if (!session) redirect("/auth/login");
  if (session.user.role !== "admin") redirect("/dashboard");

  const disabledTabs = await getDisabledTabsForRole("admin");
  return <AdminDashboard session={session} disabledTabs={disabledTabs} />;
}
