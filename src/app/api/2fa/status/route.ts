import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { withErrorHandler } from "@/lib/apiHandler";
import { flowUser, isTwoFactorRequired } from "@/lib/twoFactor";

// Login flow: after MPIN, does this person need an authenticator code, and are they set up yet?
const _GET = async () => {
  const session = await auth();
  const me = flowUser(session);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const user = await User.findById(me.id).select("role twoFactorEnabled twoFactorRequired").lean<{
    role?: string; twoFactorEnabled?: boolean; twoFactorRequired?: boolean;
  }>();
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  return NextResponse.json({
    required: await isTwoFactorRequired(user, user.role ?? me.role),
    enrolled: !!user.twoFactorEnabled,
    // Locked = this session can't be used until the code is entered.
    locked: !session?.user,
  });
};

export const GET = withErrorHandler(_GET);
