"use client";
import { createContext, useContext } from "react";
import type { FeatureId } from "@/lib/tabRegistry";

// Enabled features for the signed-in role, provided by DashboardShell.
const FeatureContext = createContext<FeatureId[] | null>(null);

export const FeatureProvider = FeatureContext.Provider;

/** True when the feature is on for this role. Outside a dashboard (no provider) it defaults to true. */
export function useFeature(id: FeatureId): boolean {
  const enabled = useContext(FeatureContext);
  return enabled === null || enabled.includes(id);
}
