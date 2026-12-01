import { NextRequest, NextResponse } from "next/server";
import { getPersonIssues } from "@/lib/sheets";
import { SESSION_COOKIE_NAME, verifySession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Authentication required" },
      { status: 401 }
    );
  }

  try {
    const url = new URL(req.url);
    const forceRefresh = url.searchParams.get("refresh") === "1";
    const yearParam = url.searchParams.get("year");
    const year = yearParam ? parseInt(yearParam, 10) : new Date().getFullYear();

    const data = await getPersonIssues(session.name, year, forceRefresh);
    return NextResponse.json(
      {
        success: true,
        user: session.name,
        year,
        data,
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: any) {
    console.error("[Issues API] Error:", error?.message || error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load issues" },
      { status: 500 }
    );
  }
}
