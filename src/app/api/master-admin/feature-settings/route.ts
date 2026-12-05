import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { logAction } from "@/lib/auditLog";
import { getRoleFeatures, requireFeature, saveRoleFeatures } from "@/lib/featureSettings";
import { FEATURES, ROLES, ROLE_LABEL, resolveRoleFeatures } from "@/lib/tabRegistry";

const _GET = async () => {
  const session = await auth();
  const denied = await requireFeature(session, "feature-control");
  if (denied) return denied;

  return NextResponse.json({ roleFeatures: await getRoleFeatures() });
};

const _PUT = async (req: NextRequest) => {
  const session = await auth();
  const denied = await requireFeature(session, "feature-control");
  if (denied) return denied;

  const body = await req.json();
  const before = await getRoleFeatures();

  // Rows marked masterOnly (e.g. Require 2FA) keep their current values unless a Master Admin saves.
  const incoming = resolveRoleFeatures(body?.roleFeatures);
  if (session!.user.role !== "master_admin") {
    for (const role of ROLES) for (const f of FEATURES) if (f.masterOnly) incoming[role][f.id] = before[role][f.id];
  }
  const saved = await saveRoleFeatures(incoming, session!.user.email);

  // Audit trail: list what changed per role.
  const changes: string[] = [];
  for (const role of ROLES) {
    for (const f of FEATURES) {
      if (before[role][f.id] !== saved[role][f.id]) {
        changes.push(`${ROLE_LABEL[role]} › ${f.label}: ${saved[role][f.id] ? "enabled" : "disabled"}`);
      }
    }
  }
  console.log(`[master-admin/feature-settings] PUT — ${changes.length} change(s) by ${session!.user.email}`);
  if (changes.length) await logAction(req, session!, "UPDATE_FEATURE_SETTINGS", changes.join("; "));

  return NextResponse.json({ roleFeatures: saved });
};

export const GET = withErrorHandler(_GET);
export const PUT = withErrorHandler(_PUT);
