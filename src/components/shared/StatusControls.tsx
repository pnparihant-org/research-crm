"use client";
// Shared enable/disable UI used across Manage Users / Admins / Clients.

export function DisabledBadge({ isActive }: { isActive?: boolean }) {
  if (isActive !== false) return null;
  return <span className="ml-1.5 inline-block text-[10px] uppercase tracking-wide font-semibold bg-red-50 text-red-600 px-1.5 py-0.5 rounded">Disabled</span>;
}

export function StatusToggle({
  isActive,
  busy,
  onToggle,
}: {
  isActive?: boolean;
  busy?: boolean;
  onToggle: () => void;
}) {
  const active = isActive !== false;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      className={`text-xs font-medium hover:underline transition-colors whitespace-nowrap disabled:opacity-50 ${
        active ? "text-gray-500 hover:text-gray-700" : "text-brand-600 hover:text-brand-800"
      }`}
    >
      {busy ? "…" : active ? "Disable" : "Enable"}
    </button>
  );
}
