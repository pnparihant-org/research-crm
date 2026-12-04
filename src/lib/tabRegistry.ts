// Client-safe registry of every dashboard tab, per role.
// Master Admin can enable/disable any tab here from the "Feature Control" tab.
// Tabs default to ENABLED — only ids listed in the stored "disabled" set are hidden,
// so existing deployments keep behaving exactly as before until something is switched off.

export type TabRole = "user" | "admin" | "master_admin";

export interface TabDef {
  id: string;
  label: string;
  /** Locked tabs can never be disabled (prevents locking the master admin out). */
  locked?: boolean;
}

export const TAB_REGISTRY: Record<TabRole, TabDef[]> = {
  user: [
    { id: "fill", label: "Fill Form" },
    { id: "bulk", label: "Bulk Upload" },
    { id: "history", label: "History" },
    { id: "submissions", label: "Submissions" },
    { id: "reports", label: "Upload Reports" },
    { id: "settings", label: "Security" },
  ],
  admin: [
    { id: "submissions", label: "All Submissions" },
    { id: "fill", label: "Fill Form" },
    { id: "history", label: "History" },
    { id: "bulk", label: "Bulk Upload" },
    { id: "users", label: "Assign Clients" },
    { id: "shared", label: "Shared Clients" },
    { id: "reports", label: "User Reports" },
    { id: "upload-reports", label: "Upload Reports" },
    { id: "security", label: "Security" },
  ],
  master_admin: [
    { id: "submissions", label: "All Submissions" },
    { id: "admins", label: "Manage Admins" },
    { id: "users", label: "Manage Users" },
    { id: "clients", label: "Manage Clients" },
    { id: "assign", label: "Assign Clients" },
    { id: "shared", label: "Shared Clients" },
    { id: "active", label: "Active Users" },
    { id: "logs", label: "Action Logs" },
    { id: "security", label: "Security" },
    { id: "features", label: "Feature Control", locked: true },
  ],
};

export const ROLE_LABEL: Record<TabRole, string> = {
  user: "User",
  admin: "Admin",
  master_admin: "Master Admin",
};

export type DisabledTabs = Record<TabRole, string[]>;

export const EMPTY_DISABLED_TABS: DisabledTabs = { user: [], admin: [], master_admin: [] };

/** Drop unknown ids and locked tabs so a bad payload can never hide a locked tab. */
export function sanitizeDisabledTabs(input: unknown): DisabledTabs {
  const out: DisabledTabs = { user: [], admin: [], master_admin: [] };
  if (!input || typeof input !== "object") return out;
  for (const role of Object.keys(TAB_REGISTRY) as TabRole[]) {
    const raw = (input as Record<string, unknown>)[role];
    if (!Array.isArray(raw)) continue;
    const allowed = new Set(TAB_REGISTRY[role].filter((t) => !t.locked).map((t) => t.id));
    out[role] = [...new Set(raw.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
  }
  return out;
}
