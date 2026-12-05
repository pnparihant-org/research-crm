import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { withErrorHandler } from "@/lib/apiHandler";
import { logAction } from "@/lib/auditLog";

// POST { userId, action: "require" | "unrequire" | "reset" }
// Per-person 2FA controls from Manage Users / Manage Admins.
// Master Admin ONLY — even if Feature Control gives another role access to those screens.
const ACTIONS = ["require", "unrequire", "reset"] as const;
type Action = (typeof ACTIONS)[number];

const _POST = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "master_admin") {
    return NextResponse.json({ error: "Only the Master Admin can change 2FA settings" }, { status: 403 });
  }

  const { userId, action } = (await req.json()) as { userId?: string; action?: Action };
  if (!userId || !action || !ACTIONS.includes(action)) {
    return NextResponse.json({ error: "userId and a valid action are required" }, { status: 400 });
  }

  await connectDB();
  const target = await User.findById(userId);
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (target.role !== "user" && target.role !== "admin") {
    return NextResponse.json({ error: "2FA can only be managed for users and admins here" }, { status: 400 });
  }

  let detail = "";
  if (action === "require") {
    target.twoFactorRequired = true;
    detail = `Required 2FA for ${target.name} (${target.email})`;
  } else if (action === "unrequire") {
    target.twoFactorRequired = false;
    detail = `Stopped requiring 2FA for ${target.name} (${target.email})`;
  } else {
    // Lost phone etc.: wipe the authenticator link. If 2FA is still required (for the person
    // or their role) they will be asked to set it up again at next login.
    target.twoFactorEnabled = false;
    target.twoFactorSecret = null;
    target.twoFactorLoginNonce = null;
    target.twoFactorLoginNonceExpiry = null;
    detail = `Reset 2FA for ${target.name} (${target.email})`;
  }
  await target.save();

  const logName = { require: "REQUIRE_2FA", unrequire: "UNREQUIRE_2FA", reset: "RESET_2FA" }[action];
  console.log(`[admin/users/two-factor] ${action} target=${target.email} by ${session.user.email}`);
  await logAction(req, session, logName, detail);

  return NextResponse.json({
    _id: target._id,
    twoFactorRequired: target.twoFactorRequired,
    twoFactorEnabled: target.twoFactorEnabled,
  });
};

export const POST = withErrorHandler(_POST);
