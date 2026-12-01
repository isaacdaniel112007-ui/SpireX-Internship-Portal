import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Mentor, Profile, Student, UserRole } from "@/lib/types";

export interface AuthContext {
  userId: string;
  profile: Profile;
  mentor: Mentor | null;
  student: Student | null;
}

export function getRoleDashboardPath(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "mentor":
      return "/mentor";
    case "student":
      return "/student";
  }
}

export async function getAuthContext(): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) return null;

  let mentor: Mentor | null = null;
  let student: Student | null = null;

  if (profile.role === "mentor") {
    const { data } = await supabase
      .from("mentors")
      .select("*")
      .eq("profile_id", user.id)
      .maybeSingle();
    mentor = data as Mentor | null;
  } else if (profile.role === "student") {
    const { data } = await supabase
      .from("students")
      .select("*, internship:internships(*)")
      .eq("profile_id", user.id)
      .maybeSingle();
    student = data as Student | null;
  }

  return {
    userId: user.id,
    profile: profile as Profile,
    mentor,
    student,
  };
}

export async function requireRole(allowedRoles: UserRole[]): Promise<AuthContext> {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=required");
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }

  if (!allowedRoles.includes(ctx.profile.role)) {
    redirect(getRoleDashboardPath(ctx.profile.role));
  }

  return ctx;
}

export async function requireApiAuth(allowedRoles?: UserRole[]) {
  if (!isSupabaseConfigured()) {
    return {
      error: NextResponse.json(
        { error: "Supabase is not configured. Add credentials to .env.local." },
        { status: 503 },
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    return {
      error: NextResponse.json({ error: "Account inactive or missing profile" }, { status: 403 }),
    };
  }

  if (allowedRoles && !allowedRoles.includes(profile.role as UserRole)) {
    return {
      error: NextResponse.json({ error: "Forbidden: insufficient role permissions" }, { status: 403 }),
    };
  }

  return {
    supabase,
    user,
    profile: profile as Profile,
  };
}
