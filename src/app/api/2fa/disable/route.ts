import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";

// 2FA is controlled by the Master Admin (Manage Users / Manage Admins → Reset 2FA).
// People can no longer switch it off for themselves, which would bypass a requirement.
const _POST = async () => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ error: "2FA can only be reset by the Master Admin" }, { status: 403 });
};

export const POST = withErrorHandler(_POST);
