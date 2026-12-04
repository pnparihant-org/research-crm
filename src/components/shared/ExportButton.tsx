"use client";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { useFeature } from "@/components/layout/FeatureContext";

/** "Export Excel" button used across sections. `onExport` builds and downloads the file. */
export default function ExportButton({
  onExport,
  disabled,
  label = "Export Excel",
  className = "",
}: {
  onExport: () => Promise<void>;
  disabled?: boolean;
  label?: string;
  className?: string;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const canExport = useFeature("export");

  async function handleClick() {
    setBusy(true);
    try {
      await onExport();
    } catch (err) {
      console.error("[export] failed:", err);
      toast("Export failed. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  // Hidden when Master Admin has switched "Export to Excel" off for this role.
  if (!canExport) return null;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || busy}
      title={disabled ? "Nothing to export" : undefined}
      className={`inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-300 disabled:cursor-not-allowed text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors whitespace-nowrap ${className}`}
    >
      <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
      </svg>
      {busy ? "Exporting…" : label}
    </button>
  );
}
