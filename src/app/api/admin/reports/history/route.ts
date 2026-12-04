import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { AdminReport } from "@/models/AdminReport";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { requireFeature } from "@/lib/featureSettings";


const _GET = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const featureDenied = await requireFeature(session, "admin-upload-reports");
  if (featureDenied) return featureDenied;

  await connectDB();
  const reports = await AdminReport.find({})
    .select("-data")
    .sort({ uploadedAt: -1 })
    .lean();

  return NextResponse.json(reports);
};

export const GET = withErrorHandler(_GET);
