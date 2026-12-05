import { NextResponse } from "next/server";
import speakeasy from "speakeasy";
import QRCode from "qrcode";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { flowUser } from "@/lib/twoFactor";

// Returns the QR code for first-time 2FA setup. Refuses once 2FA is set up, so someone who
// only knows the password + MPIN can't fetch the secret of an already-enrolled account.
const _GET = async () => {
  const session = await auth();
  const me = flowUser(session);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const user = await User.findById(me.id);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (user.twoFactorEnabled) {
    return NextResponse.json({ error: "2FA is already set up. Ask the Master Admin to reset it if you lost your device." }, { status: 400 });
  }

  // Reuse the pending secret if setup was started before, otherwise create one.
  let base32Secret = user.twoFactorSecret;
  if (!base32Secret) {
    base32Secret = speakeasy.generateSecret({ name: `Arihant CRM (${user.email})`, length: 20 }).base32;
    await User.findByIdAndUpdate(user._id, { twoFactorSecret: base32Secret });
  }

  const otpauthUrl = speakeasy.otpauthURL({ secret: base32Secret, label: `Arihant CRM (${user.email})`, encoding: "base32" });
  const qrCode = await QRCode.toDataURL(otpauthUrl);
  return NextResponse.json({ secret: base32Secret, qrCode });
};

export const GET = withErrorHandler(_GET);
