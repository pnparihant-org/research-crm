import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ClientCategory } from "@/models/MasterData";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { requireFeature } from "@/lib/featureSettings";
import { logAction } from "@/lib/auditLog";

const _GET = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const cats = await ClientCategory.find().sort({ name: 1 }).lean();
  return NextResponse.json(cats);
};

const _POST = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const featureDenied = await requireFeature(session, "manage-clients");
  if (featureDenied) return featureDenied;

  const { name } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: "Category name is required" }, { status: 400 });

  await connectDB();
  const existing = await ClientCategory.findOne({ name: name.trim() });
  if (existing) return NextResponse.json({ error: "Category already exists" }, { status: 409 });

  const doc = await ClientCategory.create({ name: name.trim() });
  console.log(`[client-categories] POST — created "${doc.name}" by ${session.user.email}`);
  return NextResponse.json(doc, { status: 201 });
};

const _DELETE = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const featureDenied = await requireFeature(session, "manage-clients");
  if (featureDenied) return featureDenied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  await connectDB();
  await ClientCategory.findByIdAndDelete(id);
  console.log(`[client-categories] DELETE — id=${id} by ${session.user.email}`);
  return NextResponse.json({ success: true });
};

export const GET = withErrorHandler(_GET);
// PATCH ?id=…  body: { isActive: boolean } — enable / disable a category.
// Clients in a disabled category are hidden from form dropdowns.
const _PATCH = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const featureDenied = await requireFeature(session, "manage-clients");
  if (featureDenied) return featureDenied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const { isActive } = await req.json();
  if (typeof isActive !== "boolean") return NextResponse.json({ error: "isActive (boolean) required" }, { status: 400 });

  await connectDB();
  const doc = await ClientCategory.findByIdAndUpdate(id, { $set: { isActive } }, { new: true });
  if (!doc) return NextResponse.json({ error: "Category not found" }, { status: 404 });

  console.log(`[client-categories] PATCH — ${isActive ? "enabled" : "disabled"} "${doc.name}" by ${session.user.email}`);
  await logAction(req, session, isActive ? "ENABLE_CLIENT_CATEGORY" : "DISABLE_CLIENT_CATEGORY", `${isActive ? "Enabled" : "Disabled"} client category: ${doc.name}`);
  return NextResponse.json(doc);
};

export const POST = withErrorHandler(_POST);
export const PATCH = withErrorHandler(_PATCH);
export const DELETE = withErrorHandler(_DELETE);
