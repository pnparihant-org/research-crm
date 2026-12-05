import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import speakeasy from "speakeasy";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { logAction } from "@/lib/auditLog";
import { checkRateLimit } from "@/lib/rateLimiter";
import { NONCE_TTL_MS, flowUser } from "@/lib/twoFactor";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

// Checks a 6-digit authenticator code. On success (and on first setup, also turns 2FA on)
// it returns a short-lived one-time nonce; the client passes it to the session update,
// which is the only way to unlock a session that is waiting on 2FA.
const _POST = async (req: NextRequest) => {
  const session = await auth();
  const me = flowUser(session);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = checkRateLimit(`2fa-verify:${me.id}`, MAX_ATTEMPTS, WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many incorrect codes. Try again in ${Math.ceil((rl.retryAfterSeconds ?? 0) / 60)} minute(s).` },
      { status: 429 }
    );
  }

  const { token } = await req.json();
  if (typeof token !== "string" || !/^\d{6}$/.test(token.trim())) {
    return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app" }, { status: 400 });
  }

  await connectDB();
  const user = await User.findById(me.id);
  if (!user?.twoFactorSecret) return NextResponse.json({ error: "2FA is not set up yet" }, { status: 400 });

  const ok = speakeasy.totp.verify({ secret: user.twoFactorSecret, encoding: "base32", token: token.trim(), window: 1 });
  if (!ok) return NextResponse.json({ error: "Incorrect code" }, { status: 400 });

  const firstSetup = !user.twoFactorEnabled;
  const nonce = crypto.randomBytes(32).toString("hex");
  user.twoFactorEnabled = true;
  user.twoFactorLoginNonce = nonce;
  user.twoFactorLoginNonceExpiry = new Date(Date.now() + NONCE_TTL_MS);
  await user.save();

  const actor = { user: me } as never;
  if (firstSetup) await logAction(req, actor, "ENABLE_2FA", "Set up 2FA (authenticator app)");
  await logAction(req, actor, "VERIFY_2FA", "Signed in with 2FA code");
  return NextResponse.json({ success: true, nonce });
};

export const POST = withErrorHandler(_POST);
