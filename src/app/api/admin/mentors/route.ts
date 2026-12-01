import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createMentorSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is required in .env.local to provision mentor accounts." },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createMentorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid mentor fields" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const admin = createAdminClient();

  const { data: createdUser, error: userErr } = await admin.auth.admin.createUser({
    email: d.email,
    password: d.password,
    email_confirm: true,
    user_metadata: { full_name: d.fullName, role: "mentor" },
  });

  if (userErr || !createdUser.user) {
    return NextResponse.json(
      { error: userErr?.message ?? "Failed to create mentor auth user" },
      { status: 400 },
    );
  }

  const userId = createdUser.user.id;

  const { error: profileErr } = await admin.from("profiles").insert({
    id: userId,
    email: d.email,
    full_name: d.fullName,
    phone: d.phone,
    role: "mentor",
    is_active: true,
  });

  if (profileErr) {
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: profileErr.message }, { status: 400 });
  }

  const { data: mentor, error: mentorErr } = await admin
    .from("mentors")
    .insert({
      profile_id: userId,
      employee_code: d.employeeCode,
      specialization: d.specialization,
      department: d.department || null,
      bio: d.bio || null,
      max_students: d.maxStudents,
      status: "active",
    })
    .select()
    .single();

  if (mentorErr || !mentor) {
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: mentorErr?.message ?? "Failed to create mentor record" },
      { status: 400 },
    );
  }

  await createNotification({
    recipientId: userId,
    title: "Mentor Account Provisioned",
    message: `Welcome to SpireX Foundation! Your mentor workspace (${d.employeeCode}) is active.`,
    category: "account",
    linkUrl: "/mentor",
  });

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "create_mentor",
    entityType: "mentor",
    entityId: mentor.id,
    metadata: { email: d.email, employee_code: d.employeeCode },
  });

  return NextResponse.json({ mentor }, { status: 201 });
}
