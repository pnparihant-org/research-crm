import crypto from "crypto";
import { connectDB } from "./mongodb";
import { AppSetting } from "@/models/AppSetting";

// Password that protects Excel files from the Admin "All Submissions" export.
// Master Admin sets it from the panel; it is stored encrypted (AES-256-GCM, key derived
// from AUTH_SECRET) because the export needs the plain value to lock the file.
// If none is set from the panel, the ADMIN_EXPORT_PASSWORD env var is used as before.

const KEY = "adminExportPassword";
export const MIN_EXPORT_PASSWORD_LENGTH = 6;

function cipherKey(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not configured");
  return crypto.createHash("sha256").update(`${secret}:admin-export-password`).digest();
}

function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", cipherKey(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

function decrypt(stored: string): string | null {
  try {
    const [iv, tag, data] = stored.split(".").map((s) => Buffer.from(s, "base64"));
    const d = crypto.createDecipheriv("aes-256-gcm", cipherKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString("utf8");
  } catch (err) {
    // e.g. AUTH_SECRET changed since it was saved — treat as not set.
    console.error("[exportPassword] could not decrypt stored password:", err instanceof Error ? err.message : err);
    return null;
  }
}

export type ExportPasswordSource = "panel" | "env" | "none";

export async function getExportPasswordInfo(): Promise<{ password: string | null; source: ExportPasswordSource; updatedBy?: string | null; updatedAt?: Date | null }> {
  await connectDB();
  const doc = await AppSetting.findOne({ key: KEY }).lean<{ value?: unknown; updatedBy?: string | null; updatedAt?: Date }>();
  if (doc && typeof doc.value === "string") {
    const pw = decrypt(doc.value);
    if (pw) return { password: pw, source: "panel", updatedBy: doc.updatedBy ?? null, updatedAt: doc.updatedAt ?? null };
  }
  const env = process.env.ADMIN_EXPORT_PASSWORD?.trim();
  if (env) return { password: env, source: "env" };
  return { password: null, source: "none" };
}

export async function getAdminExportPassword(): Promise<string | null> {
  return (await getExportPasswordInfo()).password;
}

export async function setAdminExportPassword(password: string, updatedBy: string): Promise<void> {
  await connectDB();
  await AppSetting.findOneAndUpdate({ key: KEY }, { $set: { value: encrypt(password), updatedBy } }, { upsert: true });
}

export async function clearAdminExportPassword(): Promise<void> {
  await connectDB();
  await AppSetting.deleteOne({ key: KEY });
}
