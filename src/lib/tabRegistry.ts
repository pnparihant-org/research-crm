// Client-safe registry of every dashboard feature (sidebar tab).
// The SAME feature list applies to every role; Master Admin switches each feature
// on/off per role from the "Feature Control" screen.
//
// Defaults reproduce the original dashboards exactly, so nothing changes for anyone
// until a Master Admin flips a switch. Features a role never had start OFF.

export type TabRole = "user" | "admin" | "master_admin";

export const ROLES: TabRole[] = ["user", "admin", "master_admin"];

export const ROLE_LABEL: Record<TabRole, string> = {
  user: "User",
  admin: "Admin",
  master_admin: "Master Admin",
};

export type FeatureId =
  | "all-submissions"
  | "fill"
  | "history"
  | "bulk"
  | "my-submissions"
  | "upload-reports"
  | "user-reports"
  | "admin-upload-reports"
  | "manage-admins"
  | "manage-users"
  | "manage-clients"
  | "assign-clients"
  | "shared-clients"
  | "active-users"
  | "action-logs"
  | "security"
  | "export"
  | "require-2fa"
  | "feature-control";

export interface FeatureDef {
  id: FeatureId;
  label: string;
  description: string;
  /** Roles that have this feature ON by default (= the original dashboards). */
  defaultRoles: TabRole[];
  /** Roles for which this feature can never be switched off (prevents lock-out). */
  lockedFor?: TabRole[];
  /** false = a capability (e.g. Export) rather than a screen; it gets no sidebar entry. */
  sidebar?: boolean;
  /** false = skipped by the "All on / All off" buttons (security policies). */
  bulkToggle?: boolean;
  /** Only a Master Admin may change this row, even if another role has Feature Control. */
  masterOnly?: boolean;
}

export const FEATURES: FeatureDef[] = [
  { id: "all-submissions", label: "All Submissions", description: "View, filter and export every submission", defaultRoles: ["admin", "master_admin"] },
  { id: "fill", label: "Fill Form", description: "Submit a single client interaction", defaultRoles: ["user", "admin"] },
  { id: "history", label: "History", description: "Own submission history", defaultRoles: ["user", "admin"] },
  { id: "bulk", label: "Bulk Upload", description: "Upload submissions from Excel", defaultRoles: ["user", "admin"] },
  { id: "my-submissions", label: "My Submissions", description: "Own and shared-client submissions", defaultRoles: ["user"] },
  { id: "upload-reports", label: "Upload Reports", description: "Upload own report files", defaultRoles: ["user"] },
  { id: "user-reports", label: "User Reports", description: "View and delete reports uploaded by users", defaultRoles: ["admin"] },
  { id: "admin-upload-reports", label: "Admin Report Upload", description: "Admin report upload with history", defaultRoles: ["admin"] },
  { id: "manage-admins", label: "Manage Admins", description: "Create, promote, demote, enable/disable admins", defaultRoles: ["master_admin"] },
  { id: "manage-users", label: "Manage Users", description: "Create, edit, delete, enable/disable users", defaultRoles: ["master_admin"] },
  { id: "manage-clients", label: "Manage Clients", description: "Clients, categories and client bulk upload", defaultRoles: ["master_admin"] },
  { id: "assign-clients", label: "Assign Clients", description: "Assign clients to users", defaultRoles: ["admin", "master_admin"] },
  { id: "shared-clients", label: "Shared Clients", description: "See clients shared between users", defaultRoles: ["admin", "master_admin"] },
  { id: "active-users", label: "Active Users", description: "Who is online right now", defaultRoles: ["master_admin"] },
  { id: "action-logs", label: "Action Logs", description: "Audit trail of all actions", defaultRoles: ["master_admin"] },
  { id: "security", label: "Security", description: "Change password", defaultRoles: ["user", "admin", "master_admin"] },
  { id: "export", label: "Export to Excel", description: "Export Excel buttons on every section (not a sidebar item)", defaultRoles: ["user", "admin", "master_admin"], sidebar: false },
  { id: "require-2fa", label: "Require 2FA", description: "Everyone in this role must sign in with an authenticator code after MPIN", defaultRoles: [], sidebar: false, bulkToggle: false, masterOnly: true },
  { id: "feature-control", label: "Feature Control", description: "Switch features on/off per role", defaultRoles: ["master_admin"], lockedFor: ["master_admin"] },
];

export const FEATURE_BY_ID = Object.fromEntries(FEATURES.map((f) => [f.id, f])) as Record<FeatureId, FeatureDef>;

/** Effective on/off state for every feature, per role. */
export type RoleFeatures = Record<TabRole, Record<FeatureId, boolean>>;

export function isLocked(f: FeatureDef, role: TabRole): boolean {
  return !!f.lockedFor?.includes(role);
}

export function defaultRoleFeatures(): RoleFeatures {
  const out = {} as RoleFeatures;
  for (const role of ROLES) {
    out[role] = {} as Record<FeatureId, boolean>;
    for (const f of FEATURES) out[role][f.id] = f.defaultRoles.includes(role);
  }
  return out;
}

/**
 * Merge stored overrides onto the defaults. Unknown roles/ids and non-boolean values are
 * ignored, and locked features are always forced ON.
 */
export function resolveRoleFeatures(stored: unknown): RoleFeatures {
  const out = defaultRoleFeatures();
  const src = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
  for (const role of ROLES) {
    const r = src[role];
    if (r && typeof r === "object") {
      for (const f of FEATURES) {
        const v = (r as Record<string, unknown>)[f.id];
        if (typeof v === "boolean") out[role][f.id] = v;
      }
    }
    for (const f of FEATURES) if (isLocked(f, role)) out[role][f.id] = true;
  }
  return out;
}

export function enabledFeatureIds(rf: RoleFeatures, role: TabRole): FeatureId[] {
  return FEATURES.filter((f) => rf[role][f.id]).map((f) => f.id);
}

// ── Legacy: the first Feature Control version stored per-dashboard disabled tab ids ──
const LEGACY_TAB_TO_FEATURE: Record<TabRole, Record<string, FeatureId>> = {
  user: { fill: "fill", bulk: "bulk", history: "history", submissions: "my-submissions", reports: "upload-reports", settings: "security" },
  admin: {
    submissions: "all-submissions", fill: "fill", history: "history", bulk: "bulk", users: "assign-clients",
    shared: "shared-clients", reports: "user-reports", "upload-reports": "admin-upload-reports", security: "security",
  },
  master_admin: {
    submissions: "all-submissions", admins: "manage-admins", users: "manage-users", clients: "manage-clients",
    assign: "assign-clients", shared: "shared-clients", active: "active-users", logs: "action-logs", security: "security",
  },
};

/** Convert the legacy { role: disabledTabIds[] } value into feature overrides. */
export function legacyDisabledTabsToOverrides(value: unknown): Partial<Record<TabRole, Partial<Record<FeatureId, boolean>>>> {
  const out: Partial<Record<TabRole, Partial<Record<FeatureId, boolean>>>> = {};
  if (!value || typeof value !== "object") return out;
  for (const role of ROLES) {
    const ids = (value as Record<string, unknown>)[role];
    if (!Array.isArray(ids)) continue;
    for (const id of ids) {
      const fid = typeof id === "string" ? LEGACY_TAB_TO_FEATURE[role][id] : undefined;
      if (fid) (out[role] ??= {})[fid] = false;
    }
  }
  return out;
}
