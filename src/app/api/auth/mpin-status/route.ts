import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { auth } from "@/auth";
import { flowUser } from "@/lib/twoFactor";
import { withErrorHandler } from "@/lib/apiHandler";

const _GET = async (req: NextRequest) => {
  // MPIN runs before the 2FA step, so a session still waiting on 2FA is accepted here.
  const session = await auth();
  const me = flowUser(session);
  if (!me?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const user = await User.findOne({ email: me.email }).select("mpin");
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  return NextResponse.json({ mpinSet: !!user.mpin });
};

export const GET = withErrorHandler(_GET);
