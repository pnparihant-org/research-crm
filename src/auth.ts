import NextAuth, { CredentialsSignin } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { ActionLog } from "@/models/ActionLog";
import { isActiveDoc } from "@/lib/status";
import { isTwoFactorRequired } from "@/lib/twoFactor";

class AccountDisabledError extends CredentialsSignin {
  code = "account_disabled";
}

const ACTIVITY_SYNC_THROTTLE_MS = 60_000;

function getRequestIp(request?: Request): string {
  if (!request) return "unknown";
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        console.log(`[auth] authorize — email=${credentials?.email}`);
        if (!credentials?.email || !credentials?.password) {
          console.log("[auth] authorize FAIL — missing credentials");
          return null;
        }

        try {
          await connectDB();
          const user = await User.findOne({ email: (credentials.email as string).toLowerCase() });
          if (!user) {
            console.log(`[auth] authorize FAIL — user not found, email=${credentials.email}`);
            return null;
          }

          const isValid = await bcrypt.compare(credentials.password as string, user.password);
          if (!isValid) {
            console.log(`[auth] authorize FAIL — wrong password, email=${credentials.email}`);
            return null;
          }

          if (!isActiveDoc(user)) {
            console.log(`[auth] authorize FAIL — account disabled, email=${credentials.email}`);
            throw new AccountDisabledError();
          }

          console.log(`[auth] authorize OK — email=${user.email} role=${user.role} 2fa=${user.twoFactorEnabled}`);

          const now = new Date();
          user.lastActiveAt = now;
          await user.save();
          await ActionLog.create({
            userId: user._id.toString(),
            userName: user.name,
            userEmail: user.email,
            userRole: user.role,
            action: "LOGIN",
            ip: getRequestIp(request),
            userAgent: request?.headers.get("user-agent") ?? null,
          });

          return {
            id: user._id.toString(),
            email: user.email,
            name: user.name,
            role: user.role ?? "user",
            dept: user.dept ?? null,
            twoFactorEnabled: user.twoFactorEnabled,
            twoFactorVerified: false,
            // Session stays locked until an authenticator code is entered (see jwt/session callbacks).
            twoFactorPending: await isTwoFactorRequired(user, user.role ?? "user"),
          };
        } catch (err) {
          if (err instanceof AccountDisabledError) throw err;
          console.error("[auth] authorize ERROR:", err);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        console.log(`[auth] jwt callback — new session for email=${user.email} role=${(user as { role?: string }).role}`);
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "user";
        token.dept = (user as { dept?: "research" | "institution" | null }).dept ?? null;
        token.twoFactorEnabled = (user as { twoFactorEnabled?: boolean }).twoFactorEnabled ?? false;
        token.twoFactorVerified = false;
        token.twoFactorPending = (user as { twoFactorPending?: boolean }).twoFactorPending ?? false;
        token.lastActiveSync = Date.now();
      } else if (token.id) {
        const lastSync = (token.lastActiveSync as number | undefined) ?? 0;
        const now = Date.now();
        if (now - lastSync > ACTIVITY_SYNC_THROTTLE_MS) {
          token.lastActiveSync = now;
          try {
            await connectDB();
            const current = await User.findOneAndUpdate(
              { _id: token.id },
              { $set: { lastActiveAt: new Date() } },
              { projection: { isActive: 1, role: 1, twoFactorEnabled: 1, twoFactorRequired: 1 } }
            ).lean<{ isActive?: boolean; role?: string; twoFactorEnabled?: boolean; twoFactorRequired?: boolean }>();
            // Account deleted or disabled by Master Admin → end the session.
            if (!current || !isActiveDoc(current)) {
              console.log(`[auth] jwt callback — ending session for disabled/removed user id=${token.id}`);
              return null;
            }
            // 2FA newly required (for this person or their role) → lock the session until a code is entered.
            if (!token.twoFactorVerified) {
              const required = await isTwoFactorRequired(current, current.role ?? (token.role as string));
              if (required && !token.twoFactorPending) {
                console.log(`[auth] jwt callback — 2FA now required, locking session id=${token.id}`);
                token.twoFactorPending = true;
              } else if (!required && token.twoFactorPending) {
                // Requirement removed while waiting (and not enrolled) → don't leave them stuck.
                console.log(`[auth] jwt callback — 2FA no longer required, unlocking session id=${token.id}`);
                token.twoFactorPending = false;
              }
            }
          } catch (err) {
            console.error("[auth] jwt callback — failed to update lastActiveAt:", err);
          }
        }
      }
      // Unlock after a 2FA code: the client passes the one-time nonce issued by /api/2fa/verify.
      // A client can't just claim "verified" — the nonce must match the DB and not be expired.
      if (trigger === "update" && typeof session?.twoFactorNonce === "string" && token.id) {
        try {
          await connectDB();
          const consumed = await User.findOneAndUpdate(
            { _id: token.id, twoFactorLoginNonce: session.twoFactorNonce, twoFactorLoginNonceExpiry: { $gt: new Date() } },
            { $set: { twoFactorLoginNonce: null, twoFactorLoginNonceExpiry: null } },
            { projection: { _id: 1, twoFactorEnabled: 1 } }
          ).lean<{ twoFactorEnabled?: boolean }>();
          if (consumed) {
            console.log(`[auth] jwt callback — 2FA verified, unlocking session id=${token.id}`);
            token.twoFactorVerified = true;
            token.twoFactorPending = false;
            token.twoFactorEnabled = true;
          } else {
            console.log(`[auth] jwt callback — rejected invalid/expired 2FA nonce for id=${token.id}`);
          }
        } catch (err) {
          console.error("[auth] jwt callback — 2FA nonce check failed:", err);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.twoFactorPending) {
        // Locked until 2FA: expose the identity only as `pending2fa` so pages/APIs see no user.
        session.pending2fa = {
          id: token.id as string,
          email: (token.email as string) ?? "",
          name: (token.name as string) ?? "",
          role: token.role as "user" | "admin" | "master_admin",
        };
        // Must be an explicit `undefined`, not deleted: next-auth's server-side auth() wraps this
        // callback as `{ user: token, ...session }`, so a missing key would fall back to the raw token.
        (session as { user?: unknown }).user = undefined;
        return session;
      }
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as "user" | "admin" | "master_admin";
        session.user.dept = token.dept as "research" | "institution" | null;
        session.user.twoFactorEnabled = token.twoFactorEnabled as boolean;
        session.user.twoFactorVerified = token.twoFactorVerified as boolean;
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth/login",
  },
  session: { strategy: "jwt" },
  secret: process.env.AUTH_SECRET,
  trustHost: true,
});
