import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createStudentSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is required in .env.local to provision student accounts." },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid student fields" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  if (new Date(d.endDate) < new Date(d.startDate)) {
    return NextResponse.json(
      { error: "End date must be on or after start date." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: createdUser, error: userErr } = await admin.auth.admin.createUser({
    email: d.email,
    password: d.password,
    email_confirm: true,
    user_metadata: { full_name: d.fullName, role: "student" },
  });

  if (userErr || !createdUser.user) {
    return NextResponse.json(
      { error: userErr?.message ?? "Failed to create Supabase auth user" },
      { status: 400 },
    );
  }

  const userId = createdUser.user.id;

  const { error: profileErr } = await admin.from("profiles").insert({
    id: userId,
    email: d.email,
    full_name: d.fullName,
    phone: d.phone,
    role: "student",
    is_active: true,
  });

  if (profileErr) {
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: profileErr.message }, { status: 400 });
  }

  const { data: student, error: studentErr } = await admin
    .from("students")
    .insert({
      profile_id: userId,
      internship_id: d.internshipId,
      college_name: d.collegeName,
      department: d.department,
      course: d.course,
      domain: d.domain,
      start_date: d.startDate,
      end_date: d.endDate,
      status: "active",
    })
    .select()
    .single();

  if (studentErr || !student) {
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: studentErr?.message ?? "Failed to create student record" },
      { status: 400 },
    );
  }

  if (d.mentorId) {
    await admin.from("mentor_students").insert({
      mentor_id: d.mentorId,
      student_id: student.id,
      assigned_by: auth.user.id,
      is_active: true,
    });

    const { data: publishedTasks } = await admin
      .from("tasks")
      .select("id")
      .eq("mentor_id", d.mentorId)
      .eq("is_published", true);

    if (publishedTasks && publishedTasks.length > 0) {
      await admin.from("task_assignments").upsert(
        publishedTasks.map((t) => ({
          task_id: t.id,
          student_id: student.id,
          status: "not_submitted",
        })),
        { onConflict: "task_id,student_id", ignoreDuplicates: true },
      );
    }
  }

  await createNotification({
    recipientId: userId,
    title: "Welcome to SpireX Foundation",
    message: `Your intern account (${student.intern_id}) for ${d.domain} is now active.`,
    category: "account",
    linkUrl: "/student",
  });

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "create_student",
    entityType: "student",
    entityId: student.id,
    metadata: { email: d.email, intern_id: student.intern_id },
  });

  return NextResponse.json({ student }, { status: 201 });
}
