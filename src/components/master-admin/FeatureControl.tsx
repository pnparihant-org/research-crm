"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { TAB_REGISTRY, ROLE_LABEL, TabRole, DisabledTabs, EMPTY_DISABLED_TABS } from "@/lib/tabRegistry";

const ROLES: TabRole[] = ["user", "admin", "master_admin"];

function Switch({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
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

export default function FeatureControl() {
  const { toast } = useToast();
  const router = useRouter();
  const [saved, setSaved] = useState<DisabledTabs>(EMPTY_DISABLED_TABS);
  const [draft, setDraft] = useState<DisabledTabs>(EMPTY_DISABLED_TABS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    fetch("/api/master-admin/feature-settings")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Failed to load settings");
        setSaved(data.disabledTabs);
        setDraft(data.disabledTabs);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const dirty = useMemo(
    () => ROLES.some((r) => [...draft[r]].sort().join("|") !== [...saved[r]].sort().join("|")),
    [draft, saved]
  );

  function toggle(role: TabRole, id: string) {
    setDraft((prev) => {
      const set = new Set(prev[role]);
      if (set.has(id)) set.delete(id); else set.add(id);
      return { ...prev, [role]: [...set] };
    });
  }

  function setAll(role: TabRole, enabled: boolean) {
    setDraft((prev) => ({
      ...prev,
      [role]: enabled ? [] : TAB_REGISTRY[role].filter((t) => !t.locked).map((t) => t.id),
    }));
  }

  async function handleSave() {
    setSaving(true);
    const res = await fetch("/api/master-admin/feature-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disabledTabs: draft }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { toast(data.error ?? "Failed to save settings", "error"); return; }
    setSaved(data.disabledTabs);
    setDraft(data.disabledTabs);
    toast("Feature settings saved. Users see the change on their next page load.", "success");
    router.refresh(); // re-render this dashboard so Master Admin tabs update immediately
  }

  if (loading) return <div className="text-sm text-gray-500 p-6">Loading feature settings…</div>;
  if (loadError) return <div className="text-sm text-red-600 p-6">{loadError}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Feature Control</h2>
          <p className="text-sm text-gray-500">Enable or disable dashboard tabs for each role. Disabled tabs are hidden and their actions are blocked on the server.</p>
        </div>
        <div className="flex items-center gap-2">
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

      <div className="grid gap-6 lg:grid-cols-3">
        {ROLES.map((role) => {
          const tabs = TAB_REGISTRY[role];
          const enabledCount = tabs.filter((t) => !draft[role].includes(t.id)).length;
          return (
            <section key={role} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <header className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">{ROLE_LABEL[role]} Dashboard</h3>
                  <p className="text-xs text-gray-500">{enabledCount} of {tabs.length} enabled</p>
                </div>
                <div className="flex gap-2 text-xs font-medium">
                  <button type="button" onClick={() => setAll(role, true)} className="text-brand-600 hover:underline">Enable all</button>
                  <span className="text-gray-300">|</span>
                  <button type="button" onClick={() => setAll(role, false)} className="text-red-500 hover:underline">Disable all</button>
                </div>
              </header>
              <ul className="divide-y divide-gray-100">
                {tabs.map((t) => {
                  const on = !draft[role].includes(t.id);
                  return (
                    <li key={t.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className={`text-sm ${on ? "text-gray-900" : "text-gray-400"}`}>{t.label}</p>
                        {t.locked && <p className="text-xs text-gray-400">Always on</p>}
                      </div>
                      <Switch
                        on={on}
                        disabled={t.locked}
                        onChange={() => toggle(role, t.id)}
                        label={`${on ? "Disable" : "Enable"} ${t.label} for ${ROLE_LABEL[role]}`}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
