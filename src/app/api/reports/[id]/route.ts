import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/mongodb";
import { ReportUpload } from "@/models/ReportUpload";
import { withErrorHandler } from "@/lib/apiHandler";
import { hasFeature, requireFeature } from "@/lib/featureSettings";


const _GET = async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  await connectDB();
  const report = await ReportUpload.findById(id);
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Anyone with "User Reports" can download any report; others only their own.
  const isAdmin = await hasFeature(session.user.role, "user-reports");
  const isOwner = report.userId === (session.user.id as string);

  if (!isAdmin && !isOwner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return new NextResponse(report.data, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${report.filename}"`,
      "Content-Length": report.size.toString(),
    },
  });
};

const _DELETE = async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const featureDenied = await requireFeature(session, "user-reports");
  if (featureDenied) return featureDenied;

  const { id } = await params;

  await connectDB();
  const report = await ReportUpload.findById(id);
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await ReportUpload.findByIdAndDelete(id);
  return NextResponse.json({ success: true });
};

export const GET = withErrorHandler(_GET);
export const DELETE = withErrorHandler(_DELETE);
