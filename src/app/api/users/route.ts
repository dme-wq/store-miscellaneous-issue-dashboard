import { NextResponse } from "next/server";
import { getDashboardUsers, warmStoreCache } from "@/lib/sheets";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const refresh = url.searchParams.get("refresh") === "1";

    // Pre-warm StoreDataEntry cache in background so login -> dashboard is instant
    warmStoreCache();

    const users = await getDashboardUsers(refresh);
    return NextResponse.json(
      {
        success: true,
        users: users.map((u) => u.name),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: any) {
    console.error("[Users API] Error:", error?.message || error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load users" },
      { status: 500 }
    );
  }
}
