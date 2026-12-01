import { NextResponse } from "next/server";
import { getAuthContext, getRoleDashboardPath } from "@/lib/auth";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json(
      { error: "No active profile found for this user or account is inactive." },
      { status: 403 },
    );
  }

  return NextResponse.json({
    userId: ctx.userId,
    role: ctx.profile.role,
    fullName: ctx.profile.full_name,
    redirectTo: getRoleDashboardPath(ctx.profile.role),
  });
}
