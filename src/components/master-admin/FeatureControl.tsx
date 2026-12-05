"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useToast } from "@/components/ui/Toast";
import {
  FEATURES,
  ROLES,
  ROLE_LABEL,
  FeatureDef,
  RoleFeatures,
  TabRole,
  defaultRoleFeatures,
  isLocked,
} from "@/lib/tabRegistry";
import { FEATURE_ICONS } from "@/components/layout/featureIcons";
import ExportPasswordSettings from "./ExportPasswordSettings";
import ExportButton from "@/components/shared/ExportButton";
import { exportToExcel, exportFilename } from "@/lib/exportExcel";

function Switch({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={disabled ? "Locked" : label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
        on ? "bg-brand-600" : "bg-gray-300"
      } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

const same = (a: RoleFeatures, b: RoleFeatures) => ROLES.every((r) => FEATURES.every((f) => a[r][f.id] === b[r][f.id]));

export default function FeatureControl() {
  const { toast } = useToast();
  const router = useRouter();
  const isMaster = useSession().data?.user?.role === "master_admin";
  // Locked switch: always-on features, and Master-Admin-only rows for anyone else.
  const cannotEdit = (f: FeatureDef, role: TabRole) => isLocked(f, role) || (!!f.masterOnly && !isMaster);
  const [saved, setSaved] = useState<RoleFeatures>(defaultRoleFeatures);
  const [draft, setDraft] = useState<RoleFeatures>(defaultRoleFeatures);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    fetch("/api/master-admin/feature-settings")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Failed to load settings");
        setSaved(data.roleFeatures);
        setDraft(data.roleFeatures);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const dirty = useMemo(() => !same(draft, saved), [draft, saved]);

  function toggle(role: TabRole, f: FeatureDef) {
    if (cannotEdit(f, role)) return;
    setDraft((prev) => ({ ...prev, [role]: { ...prev[role], [f.id]: !prev[role][f.id] } }));
  }

  function setColumn(role: TabRole, on: boolean) {
    setDraft((prev) => {
      const next = { ...prev[role] };
      for (const f of FEATURES) if (!cannotEdit(f, role) && f.bulkToggle !== false) next[f.id] = on;
      return { ...prev, [role]: next };
    });
  }

  async function handleSave() {
    setSaving(true);
    const res = await fetch("/api/master-admin/feature-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleFeatures: draft }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { toast(data.error ?? "Failed to save settings", "error"); return; }
    setSaved(data.roleFeatures);
    setDraft(data.roleFeatures);
    toast("Feature settings saved. Others see the change on their next page load.", "success");
    router.refresh(); // re-render this dashboard so its own sidebar updates immediately
  }

  if (loading) return <div className="text-sm text-gray-500 p-6">Loading feature settings…</div>;
  if (loadError) return <div className="text-sm text-red-600 p-6">{loadError}</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Feature Control</h2>
          <p className="text-sm text-gray-500">
            Every feature is available to every role. Switch a feature on to add it to that role&apos;s sidebar and allow its actions; switch it off to hide and block it.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <ExportButton
            label="Export"
            onExport={() => exportToExcel(exportFilename("Feature Control"), "Feature Control", [
              { header: "Feature", value: (f: FeatureDef) => f.label, width: 24 },
              { header: "Description", value: (f: FeatureDef) => f.description, width: 44 },
              ...ROLES.map((role) => ({ header: ROLE_LABEL[role], value: (f: FeatureDef) => (saved[role][f.id] ? "On" : "Off"), width: 14 })),
            ], FEATURES)}
          />
          <button
            type="button"
            onClick={() => setDraft(defaultRoleFeatures())}
            disabled={saving}
            className="px-3 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 rounded-lg transition-colors disabled:opacity-50"
          >
            Reset to defaults
          </button>
          <button
            type="button"
            onClick={() => setDraft(saved)}
            disabled={!dirty || saving}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving}
            className="px-4 py-2 text-sm font-medium text-white bg-brand-700 hover:bg-brand-800 rounded-lg transition-colors disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-gray-500 text-xs uppercase tracking-wide">Feature</th>
              {ROLES.map((role) => {
                const count = FEATURES.filter((f) => draft[role][f.id]).length;
                return (
                  <th key={role} className="px-4 py-3 text-center w-40">
                    <div className="font-semibold text-gray-900 text-sm">{ROLE_LABEL[role]}</div>
                    <div className="text-xs font-normal text-gray-500">{count} of {FEATURES.length} on</div>
                    <div className="mt-1 flex justify-center gap-2 text-xs font-medium">
                      <button type="button" onClick={() => setColumn(role, true)} className="text-brand-600 hover:underline">All on</button>
                      <span className="text-gray-300">|</span>
                      <button type="button" onClick={() => setColumn(role, false)} className="text-red-500 hover:underline">All off</button>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {FEATURES.map((f) => (
              <tr key={f.id} className="hover:bg-gray-50/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="text-gray-400">{FEATURE_ICONS[f.id]}</span>
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900">{f.label}</p>
                      <p className="text-xs text-gray-500">{f.description}</p>
                      {f.masterOnly && <p className="text-[11px] font-medium text-amber-700">Master Admin only</p>}
                    </div>
                  </div>
                </td>
                {ROLES.map((role) => (
                  <td key={role} className="px-4 py-3">
                    <div className="flex justify-center">
                      <Switch
                        on={draft[role][f.id]}
                        disabled={cannotEdit(f, role)}
                        onChange={() => toggle(role, f)}
                        label={`${draft[role][f.id] ? "Disable" : "Enable"} ${f.label} for ${ROLE_LABEL[role]}`}
                      />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-gray-500">
        Note: switching on a management feature (for example Manage Admins or Feature Control) for a lower role gives that role the same powers as the Master Admin for that feature.
      </p>

      <ExportPasswordSettings />
    </div>
  );
}
