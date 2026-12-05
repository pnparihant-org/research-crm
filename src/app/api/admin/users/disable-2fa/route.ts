import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";

const _POST = async (req: NextRequest) => {
  console.log("[admin/users/disable-2fa] POST — incoming request");
  const session = await auth();
  if (!session?.user) {
    console.log("[admin/users/disable-2fa] FAIL — unauthorized");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // 2FA changes are Master Admin only (see /api/admin/users/two-factor).
  if (session.user.role !== "master_admin") {
    console.log(`[admin/users/disable-2fa] FAIL — forbidden, role=${session.user.role}`);
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId } = await req.json();
  if (!userId) {
    console.log("[admin/users/disable-2fa] FAIL — userId missing");
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  await connectDB();
  const target = await User.findById(userId);
  if (!target) {
    console.log(`[admin/users/disable-2fa] FAIL — target user not found, id=${userId}`);
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // (Master Admin only — checked above.)

  await User.findByIdAndUpdate(userId, { twoFactorEnabled: false, twoFactorSecret: null });
  console.log(`[admin/users/disable-2fa] 2FA disabled for userId=${userId} (${target.email}) by ${session.user.email}`);
  return NextResponse.json({ success: true });
};

export const POST = withErrorHandler(_POST);
