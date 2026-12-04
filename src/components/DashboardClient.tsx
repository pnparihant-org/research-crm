"use client";
import { useEffect, useState } from "react";
import { Session } from "next-auth";
import type { FeatureId } from "@/lib/tabRegistry";
import DashboardShell from "./layout/DashboardShell";

export default function DashboardClient({ session, enabledFeatures }: { session: Session; enabledFeatures: FeatureId[] }) {
  const [designation, setDesignation] = useState("");

  useEffect(() => {
    fetch("/api/users/me")
      .then((r) => r.json())
      .then((data) => { if (data.designation) setDesignation(data.designation); })
      .catch(() => {});
  }, []);

  return <DashboardShell session={session} role="user" enabledFeatures={enabledFeatures} subtitle={designation} />;
}
