import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { logAction } from "@/lib/auditLog";
import { requireFeature } from "@/lib/featureSettings";
import {
  MIN_EXPORT_PASSWORD_LENGTH,
  clearAdminExportPassword,
  getExportPasswordInfo,
  setAdminExportPassword,
} from "@/lib/exportPassword";

// GET → status only. GET ?reveal=1 → also returns the current password (to share with admins).
const _GET = async (req: NextRequest) => {
  const session = await auth();
  const denied = await requireFeature(session, "feature-control");
  if (denied) return denied;

  const info = await getExportPasswordInfo();
  const reveal = req.nextUrl.searchParams.get("reveal") === "1";
  if (reveal) await logAction(req, session!, "VIEW_EXPORT_PASSWORD", "Viewed the admin export password");
  return NextResponse.json({
    source: info.source,
    updatedBy: info.updatedBy ?? null,
    updatedAt: info.updatedAt ?? null,
    ...(reveal ? { password: info.password } : {}),
  });
};

const _PUT = async (req: NextRequest) => {
  const session = await auth();
  const denied = await requireFeature(session, "feature-control");
  if (denied) return denied;

  const { password } = await req.json();
  const pw = typeof password === "string" ? password.trim() : "";
  if (pw.length < MIN_EXPORT_PASSWORD_LENGTH) {
    return NextResponse.json({ error: `Password must be at least ${MIN_EXPORT_PASSWORD_LENGTH} characters` }, { status: 400 });
  }

  await setAdminExportPassword(pw, session!.user.email);
  console.log(`[master-admin/export-password] PUT — updated by ${session!.user.email}`);
  await logAction(req, session!, "UPDATE_EXPORT_PASSWORD", "Changed the admin export password");
  return NextResponse.json({ success: true, ...(await statusOnly()) });
};

const _DELETE = async (req: NextRequest) => {
  const session = await auth();
  const denied = await requireFeature(session, "feature-control");
  if (denied) return denied;

  await clearAdminExportPassword();
  console.log(`[master-admin/export-password] DELETE — cleared by ${session!.user.email}`);
  await logAction(req, session!, "CLEAR_EXPORT_PASSWORD", "Removed the admin export password set from the panel");
  return NextResponse.json({ success: true, ...(await statusOnly()) });
};

async function statusOnly() {
  const info = await getExportPasswordInfo();
  return { source: info.source, updatedBy: info.updatedBy ?? null, updatedAt: info.updatedAt ?? null };
}

export const GET = withErrorHandler(_GET);
export const PUT = withErrorHandler(_PUT);
export const DELETE = withErrorHandler(_DELETE);
