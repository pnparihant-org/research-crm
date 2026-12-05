"use client";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { useToast } from "@/components/ui/Toast";

export interface TwoFactorTarget {
  _id: string;
  name: string;
  twoFactorEnabled?: boolean;
  twoFactorRequired?: boolean;
}

/** 2FA status for a person. Shown to everyone with access to the list. */
export function TwoFactorBadge({ target }: { target: TwoFactorTarget }) {
  if (target.twoFactorEnabled) {
    return <span className="inline-block text-[10px] uppercase tracking-wide font-semibold bg-green-100 text-green-700 px-1.5 py-0.5 rounded">2FA on</span>;
  }
  if (target.twoFactorRequired) {
    return (
      <span className="inline-block text-[10px] uppercase tracking-wide font-semibold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded" title="Will be asked to set up 2FA at next login">
        2FA required
      </span>
    );
  }
  return <span className="inline-block text-[10px] uppercase tracking-wide font-semibold bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">2FA off</span>;
}

/**
 * Require / stop requiring / reset 2FA for one person.
 * Rendered ONLY for the Master Admin (the API enforces the same rule).
 */
export function TwoFactorActions({ target, onChange }: { target: TwoFactorTarget; onChange: (next: TwoFactorTarget) => void }) {
  const { data } = useSession();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  if (data?.user?.role !== "master_admin") return null;

  async function run(action: "require" | "unrequire" | "reset") {
    if (action === "reset" && !confirm(`Reset 2FA for ${target.name}? Their authenticator app will stop working and, if 2FA is still required, they'll set it up again at next login.`)) return;
    setBusy(true);
    const res = await fetch("/api/admin/users/two-factor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: target._id, action }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { toast(d.error ?? "Failed to update 2FA", "error"); return; }
    onChange({ ...target, twoFactorRequired: d.twoFactorRequired, twoFactorEnabled: d.twoFactorEnabled });
    const msg = {
      require: `2FA required for ${target.name}. They'll set it up at next login.`,
      unrequire: `2FA no longer required for ${target.name}`,
      reset: `2FA reset for ${target.name}`,
    }[action];
    toast(msg, action === "require" ? "success" : "warning");
  }

  const btn = "text-xs font-medium hover:underline transition-colors whitespace-nowrap disabled:opacity-50";
  return (
    <>
      {target.twoFactorRequired ? (
        <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); run("unrequire"); }} className={`${btn} text-gray-500 hover:text-gray-700`}>
          Don&apos;t require 2FA
        </button>
      ) : (
        <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); run("require"); }} className={`${btn} text-brand-600 hover:text-brand-800`}>
          Require 2FA
        </button>
      )}
      {target.twoFactorEnabled && (
        <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); run("reset"); }} className={`${btn} text-amber-600 hover:text-amber-800`}>
          Reset 2FA
        </button>
      )}
    </>
  );
}
