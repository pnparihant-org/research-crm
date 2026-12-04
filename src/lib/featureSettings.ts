import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { connectDB } from "./mongodb";
import { AppSetting } from "@/models/AppSetting";
import {
  FeatureId,
  RoleFeatures,
  TabRole,
  ROLES,
  defaultRoleFeatures,
  enabledFeatureIds,
  legacyDisabledTabsToOverrides,
  resolveRoleFeatures,
} from "./tabRegistry";

const KEY = "roleFeatures";
const LEGACY_KEY = "disabledTabs";

export async function getRoleFeatures(): Promise<RoleFeatures> {
  await connectDB();
  const doc = await AppSetting.findOne({ key: KEY }).lean<{ value?: unknown }>();
  if (doc) return resolveRoleFeatures(doc.value);
  // Fall back to settings saved by the first (per-dashboard) Feature Control version.
  const legacy = await AppSetting.findOne({ key: LEGACY_KEY }).lean<{ value?: unknown }>();
  return resolveRoleFeatures(legacyDisabledTabsToOverrides(legacy?.value));
}

/** Features enabled for a role. On a settings read failure, fall back to the defaults. */
export async function getEnabledFeatures(role: string): Promise<FeatureId[]> {
  if (!ROLES.includes(role as TabRole)) return [];
  try {
    return enabledFeatureIds(await getRoleFeatures(), role as TabRole);
  } catch (err) {
    console.error("[featureSettings] failed to read role features, using defaults:", err);
    return enabledFeatureIds(defaultRoleFeatures(), role as TabRole);
  }
}

export async function saveRoleFeatures(value: unknown, updatedBy: string): Promise<RoleFeatures> {
  const clean = resolveRoleFeatures(value);
  await connectDB();
  await AppSetting.findOneAndUpdate({ key: KEY }, { $set: { value: clean, updatedBy } }, { upsert: true, new: true });
  return clean;
}

export async function hasFeature(role: string, feature: FeatureId): Promise<boolean> {
  return (await getEnabledFeatures(role)).includes(feature);
}

/**
 * API guard. Allows the request when the signed-in user's role has ANY of the given
 * features switched on. Returns a 401/403 response to send back, or null when allowed.
 */
export async function requireFeature(session: Session | null, ...anyOf: FeatureId[]): Promise<NextResponse | null> {
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const enabled = await getEnabledFeatures(session.user.role);
  if (anyOf.some((f) => enabled.includes(f))) return null;
  console.log(`[featureSettings] blocked — role=${session.user.role} lacks [${anyOf.join(", ")}]`);
  return NextResponse.json({ error: "This feature is not enabled for your role" }, { status: 403 });
}
