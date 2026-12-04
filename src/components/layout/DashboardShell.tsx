"use client";
import { useEffect, useState } from "react";
import { Session } from "next-auth";
import { signOut } from "next-auth/react";
import { FEATURES, FeatureId, TabRole, ROLE_LABEL } from "@/lib/tabRegistry";
import { FEATURE_ICONS } from "./featureIcons";
import FeatureView from "./FeatureView";
import { FeatureProvider } from "./FeatureContext";
import NoTabsEnabled from "@/components/shared/NoTabsEnabled";

/** Where to land after a form / bulk submission, in order of preference. */
const AFTER_SUBMIT: Record<TabRole, FeatureId[]> = {
  user: ["history", "my-submissions"],
  admin: ["all-submissions", "history"],
  master_admin: ["all-submissions", "history"],
};

export default function DashboardShell({
  session,
  role,
  enabledFeatures,
  subtitle,
}: {
  session: Session;
  role: TabRole;
  enabledFeatures: FeatureId[];
  /** Line under the user's name in the header (designation, email…). */
  subtitle?: string | null;
}) {
  // Sidebar shows screens only; capabilities like Export have no entry.
  const items = FEATURES.filter((f) => f.sidebar !== false && enabledFeatures.includes(f.id));
  const [active, setActive] = useState<FeatureId | null>(items[0]?.id ?? null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  // If the enabled set changes (e.g. after saving Feature Control) and the open
  // feature was switched off, fall back to the first one still enabled.
  useEffect(() => {
    if (!active || !enabledFeatures.includes(active)) setActive(items[0]?.id ?? null);
  }, [enabledFeatures]); // eslint-disable-line react-hooks/exhaustive-deps

  function open(id: FeatureId) {
    setActive(id);
    setMenuOpen(false);
  }

  function onSubmitted() {
    setRefreshKey((k) => k + 1);
    const next = AFTER_SUBMIT[role].find((id) => enabledFeatures.includes(id));
    if (next) setActive(next);
  }

  const activeLabel = items.find((i) => i.id === active)?.label ?? "";

  const nav = (
    <nav className="flex flex-col gap-1 p-3" aria-label="Dashboard sections">
      {items.map((f) => {
        const on = f.id === active;
        return (
          <button
            key={f.id}
            type="button"
            onClick={() => open(f.id)}
            aria-current={on ? "page" : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
              on ? "bg-brand-600 text-white shadow-sm" : "text-gray-600 hover:text-gray-900 hover:bg-brand-50"
            }`}
          >
            {FEATURE_ICONS[f.id]}
            <span className="truncate">{f.label}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-gray-50 lg:flex">
      {/* Sidebar — fixed column on desktop */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-gray-200 h-screen sticky top-0">
        <div className="px-5 py-4 border-b border-gray-100">
          <img src="/ACML-Logo-Primary-Green-Transparent.svg" alt="Arihant Capital Markets" className="h-12 w-auto" />
          <div className="mt-2 flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-600">CRM</span>
            <span className="text-xs bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full font-medium">{ROLE_LABEL[role]}</span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
      </aside>

      {/* Drawer — mobile / tablet */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white shadow-xl flex flex-col">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <img src="/ACML-Logo-Primary-Green-Transparent.svg" alt="Arihant Capital Markets" className="h-10 w-auto" />
              <button type="button" onClick={() => setMenuOpen(false)} className="p-2 text-gray-500 hover:text-gray-800" aria-label="Close menu">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{nav}</div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
          <div className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-gray-600 hover:text-gray-900"
                aria-label="Open menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <img src="/ACML-Logo-Primary-Green-Transparent.svg" alt="" className="h-9 w-auto lg:hidden" />
              <h1 className="hidden sm:block text-base font-semibold text-gray-900 truncate">{activeLabel}</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-gray-900">{session.user.name}</p>
                {subtitle && <p className="text-xs text-brand-600 font-medium">{subtitle}</p>}
              </div>
              <button
                onClick={async () => { await signOut({ redirect: false }); window.location.href = "/auth/login"; }}
                className="text-sm text-gray-500 hover:text-red-600 font-medium transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-6 max-w-screen-xl w-full mx-auto">
          {active === null ? (
            <NoTabsEnabled />
          ) : (
            <FeatureProvider value={enabledFeatures}>
              <FeatureView key={`${active}-${refreshKey}`} feature={active} role={role} userName={session.user.name ?? ""} onSubmitted={onSubmitted} />
            </FeatureProvider>
          )}
        </main>
      </div>
    </div>
  );
}
