import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { logAction } from "@/lib/auditLog";
import { getDisabledTabs, saveDisabledTabs } from "@/lib/featureSettings";
import { TAB_REGISTRY, TabRole, ROLE_LABEL } from "@/lib/tabRegistry";

const _GET = async () => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "master_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const disabledTabs = await getDisabledTabs();
  return NextResponse.json({ disabledTabs });
};

const _PUT = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "master_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const before = await getDisabledTabs();
  const saved = await saveDisabledTabs(body?.disabledTabs, session.user.email);

  // Audit trail: list what changed per role.
  const changes: string[] = [];
  for (const role of Object.keys(TAB_REGISTRY) as TabRole[]) {
    for (const t of TAB_REGISTRY[role]) {
      const was = before[role].includes(t.id);
      const now = saved[role].includes(t.id);
      if (was !== now) changes.push(`${ROLE_LABEL[role]} › ${t.label}: ${now ? "disabled" : "enabled"}`);
    }
  }
  console.log(`[master-admin/feature-settings] PUT — ${changes.length} change(s) by ${session.user.email}`);
  if (changes.length) await logAction(req, session, "UPDATE_FEATURE_SETTINGS", changes.join("; "));

  return NextResponse.json({ disabledTabs: saved });
};

export const GET = withErrorHandler(_GET);
export const PUT = withErrorHandler(_PUT);
