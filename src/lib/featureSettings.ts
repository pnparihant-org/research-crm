import { NextResponse } from "next/server";
import { connectDB } from "./mongodb";
import { AppSetting } from "@/models/AppSetting";
import { DisabledTabs, TabRole, TAB_REGISTRY, sanitizeDisabledTabs } from "./tabRegistry";

const KEY = "disabledTabs";

export async function getDisabledTabs(): Promise<DisabledTabs> {
  await connectDB();
  const doc = await AppSetting.findOne({ key: KEY }).lean<{ value?: unknown }>();
  return sanitizeDisabledTabs(doc?.value);
}

export async function getDisabledTabsForRole(role: string): Promise<string[]> {
  if (!(role in TAB_REGISTRY)) return [];
  try {
    const all = await getDisabledTabs();
    return all[role as TabRole];
  } catch (err) {
    // Never block the dashboard because settings could not be read — fall back to "all enabled".
    console.error("[featureSettings] failed to read disabled tabs:", err);
    return [];
  }
}

export async function saveDisabledTabs(value: unknown, updatedBy: string): Promise<DisabledTabs> {
  const clean = sanitizeDisabledTabs(value);
  await connectDB();
  await AppSetting.findOneAndUpdate(
    { key: KEY },
    { $set: { value: clean, updatedBy } },
    { upsert: true, new: true }
  );
  return clean;
}

export async function isTabEnabled(role: string, tabId: string): Promise<boolean> {
  const disabled = await getDisabledTabsForRole(role);
  return !disabled.includes(tabId);
}

/** API guard: returns a 403 response when the feature (tab) is disabled for this role, else null. */
export async function requireTabEnabled(role: string, tabId: string): Promise<NextResponse | null> {
  if (await isTabEnabled(role, tabId)) return null;
  console.log(`[featureSettings] blocked — tab "${tabId}" is disabled for role=${role}`);
  return NextResponse.json({ error: "This feature has been disabled by the administrator" }, { status: 403 });
}
