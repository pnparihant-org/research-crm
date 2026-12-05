import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    role: string;
    dept?: "research" | "institution" | null;
    twoFactorEnabled: boolean;
    twoFactorVerified: boolean;
    twoFactorPending?: boolean;
  }
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: "user" | "admin" | "master_admin";
      dept?: "research" | "institution" | null;
      twoFactorEnabled: boolean;
      twoFactorVerified: boolean;
    } & DefaultSession["user"];
    /**
     * Present instead of `user` while a required 2FA code hasn't been entered yet.
     * Only the login-flow routes (MPIN, 2FA) accept it; everything else sees no user.
     */
    pending2fa?: { id: string; email: string; name: string; role: "user" | "admin" | "master_admin" };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: string;
    dept?: "research" | "institution" | null;
    twoFactorEnabled: boolean;
    twoFactorVerified: boolean;
    twoFactorPending?: boolean;
    lastActiveSync?: number;
  }
}
