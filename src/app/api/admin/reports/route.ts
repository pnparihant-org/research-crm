import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ReportUpload } from "@/models/ReportUpload";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/apiHandler";
import { requireFeature } from "@/lib/featureSettings";


const _GET = async (req: NextRequest) => {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const featureDenied = await requireFeature(session, "user-reports");
  if (featureDenied) return featureDenied;

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");

  await connectDB();

  const query = userId ? { userId } : {};
  const reports = await ReportUpload.find(query)
    .select("-data")
    .sort({ uploadedAt: -1 })
    .lean();

  return NextResponse.json(reports);
};

export const GET = withErrorHandler(_GET);
