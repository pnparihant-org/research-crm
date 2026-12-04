import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { logAction } from "@/lib/auditLog";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { requireFeature } from "@/lib/featureSettings";

const _POST = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const featureDenied = await requireFeature(session, "manage-users");
  if (featureDenied) return featureDenied;

  const { userId } = await req.json();
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  await connectDB();
  const user = await User.findById(userId).select("name email");
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  await User.updateOne({ _id: userId }, { $set: { mpin: null } });
  await logAction(req, session as never, "ADMIN_RESET_MPIN", `Reset MPIN for ${user.email}`);

  return NextResponse.json({ success: true });
};

export const POST = withErrorHandler(_POST);
