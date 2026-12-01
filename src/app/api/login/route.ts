import { NextResponse } from "next/server";
import { getDashboardUsers, getPersonIssues } from "@/lib/sheets";
import { SESSION_COOKIE_NAME, signSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const passcode = String(body?.passcode ?? "").trim();
    const year = parseInt(String(body?.year ?? new Date().getFullYear()), 10) || new Date().getFullYear();

    if (!name || !passcode) {
      return NextResponse.json(
        { success: false, error: "Please select your name and enter passcode." },
        { status: 400 }
      );
    }

    const users = await getDashboardUsers(false);
    const matched = users.find(
      (u) => u.name.toLowerCase() === name.toLowerCase() && u.passcode === passcode
    );

    if (!matched) {
      return NextResponse.json(
        { success: false, error: "Invalid name or passcode." },
        { status: 401 }
      );
    }

    // Fetch person's issues immediately so the dashboard loads in one round-trip
    const data = await getPersonIssues(matched.name, year, false);
    const token = signSession(matched.name);

    const res = NextResponse.json(
      {
        success: true,
        user: matched.name,
        year,
        data,
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error: any) {
    console.error("[Login API] Error:", error?.message || error);
    return NextResponse.json(
      { success: false, error: error?.message || "Login failed" },
      { status: 500 }
    );
  }
}
