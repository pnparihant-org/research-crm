import type { Session } from "next-auth";
import { hasFeature } from "./featureSettings";

// 2FA (authenticator app) policy.
// A person must enter an authenticator code after MPIN when ANY of these is true:
//   • they already set up 2FA (twoFactorEnabled)
//   • Master Admin required it for them (twoFactorRequired)
//   • Master Admin switched on "Require 2FA" for their role in Feature Control
// Until the code is entered the session is "pending": session.user is absent, so every
// page and data API treats them as signed out. Only the login-flow routes accept them.

export async function isTwoFactorRequired(
  user: { twoFactorEnabled?: boolean | null; twoFactorRequired?: boolean | null },
  role: string
): Promise<boolean> {
  if (user.twoFactorEnabled || user.twoFactorRequired) return true;
  return hasFeature(role, "require-2fa");
}

export type FlowUser = NonNullable<Session["pending2fa"]>;

/** Signed-in person for login-flow routes (MPIN, 2FA): fully signed in OR waiting on 2FA. */
export function flowUser(session: Session | null): FlowUser | null {
  if (session?.user?.id) {
    const u = session.user;
    return { id: u.id, email: u.email, name: u.name, role: u.role };
  }
  return session?.pending2fa ?? null;
}

export const NONCE_TTL_MS = 2 * 60 * 1000;
