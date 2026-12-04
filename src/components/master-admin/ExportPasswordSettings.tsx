"use client";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { fmtDateTime } from "@/lib/exportExcel";

type Source = "panel" | "env" | "none";
interface Status { source: Source; updatedBy: string | null; updatedAt: string | null }

const MIN_LEN = 6;

const SOURCE_TEXT: Record<Source, { label: string; cls: string }> = {
  panel: { label: "Set from this panel", cls: "bg-brand-50 text-brand-700" },
  env: { label: "Using server default", cls: "bg-amber-50 text-amber-700" },
  none: { label: "Not set: admin exports are blocked", cls: "bg-red-50 text-red-600" },
};

/** Master Admin card to set the password that locks Admin "All Submissions" Excel exports. */
export default function ExportPasswordSettings() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/master-admin/export-password")
      .then((r) => r.json())
      .then((d) => { if (d.source) setStatus(d); })
      .catch(() => {});
  }, []);

  async function reveal() {
    if (revealed !== null) { setRevealed(null); return; }
    const res = await fetch("/api/master-admin/export-password?reveal=1");
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { toast(d.error ?? "Could not load password", "error"); return; }
    setRevealed(d.password ?? "");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw.trim().length < MIN_LEN) { setError(`At least ${MIN_LEN} characters`); return; }
    setSaving(true);
    const res = await fetch("/api/master-admin/export-password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw.trim() }),
    });
    const d = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { setError(d.error ?? "Failed to save"); return; }
    setStatus(d);
    setPw("");
    setRevealed(null);
    toast("Export password updated. New admin exports use it right away.", "success");
  }

  async function clear() {
    if (!confirm("Remove the password set here? Admin exports will fall back to the server default, or be blocked if none is configured.")) return;
    const res = await fetch("/api/master-admin/export-password", { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { toast(d.error ?? "Failed to remove", "error"); return; }
    setStatus(d);
    setRevealed(null);
    toast("Panel password removed", "warning");
  }

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Admin export password</h3>
          <p className="text-sm text-gray-500">
            Excel files from the Admin &ldquo;All Submissions&rdquo; export are locked with this password. Share it with admins who need to open them.
          </p>
        </div>
        {status && (
          <span className={`self-start text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${SOURCE_TEXT[status.source].cls}`}>
            {SOURCE_TEXT[status.source].label}
          </span>
        )}
      </div>

      {status?.source === "panel" && (
        <p className="text-xs text-gray-500">
          Last changed{status.updatedBy ? ` by ${status.updatedBy}` : ""}{status.updatedAt ? ` on ${fmtDateTime(status.updatedAt)}` : ""}.
        </p>
      )}

      {status && status.source !== "none" && (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-gray-500">Current password:</span>
          <code className="px-2 py-1 bg-gray-50 border border-gray-200 rounded font-mono text-gray-900">
            {revealed !== null ? revealed : "••••••••"}
          </code>
          <button type="button" onClick={reveal} className="text-xs font-medium text-brand-600 hover:underline">
            {revealed !== null ? "Hide" : "Show"}
          </button>
        </div>
      )}

      <form onSubmit={save} className="flex flex-col sm:flex-row gap-2 sm:items-start">
        <div className="flex-1">
          <div className="relative">
            <input
              type={showPw ? "text" : "password"}
              value={pw}
              onChange={(e) => { setPw(e.target.value); setError(""); }}
              placeholder={status?.source === "none" ? "Set a password" : "New password"}
              autoComplete="new-password"
              className="w-full px-3 py-2 pr-16 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-gray-800 px-2" tabIndex={-1}>
              {showPw ? "Hide" : "Show"}
            </button>
          </div>
          {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving || !pw.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-brand-700 hover:bg-brand-800 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {saving ? "Saving…" : "Save password"}
          </button>
          {status?.source === "panel" && (
            <button type="button" onClick={clear} className="px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors">
              Remove
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
