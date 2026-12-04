"use client";
import { Session } from "next-auth";
import type { FeatureId } from "@/lib/tabRegistry";
import DashboardShell from "@/components/layout/DashboardShell";

export default function MasterAdminDashboard({ session, enabledFeatures }: { session: Session; enabledFeatures: FeatureId[] }) {
  return <DashboardShell session={session} role="master_admin" enabledFeatures={enabledFeatures} subtitle="Master Admin" />;
}
