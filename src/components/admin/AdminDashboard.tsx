"use client";
import { Session } from "next-auth";
import type { FeatureId } from "@/lib/tabRegistry";
import DashboardShell from "@/components/layout/DashboardShell";

export default function AdminDashboard({ session, enabledFeatures }: { session: Session; enabledFeatures: FeatureId[] }) {
  return <DashboardShell session={session} role="admin" enabledFeatures={enabledFeatures} subtitle={session.user.email} />;
}
