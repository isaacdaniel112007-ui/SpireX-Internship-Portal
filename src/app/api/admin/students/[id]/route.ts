import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { recordAuditLog } from "@/lib/audit";

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  collegeName: z.string().trim().min(2).max(160).optional(),
  department: z.string().trim().min(2).max(120).optional(),
  course: z.string().trim().min(2).max(120).optional(),
  domain: z.string().trim().min(2).max(120).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(["active", "inactive", "completed", "suspended"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const { data: student, error: fetchErr } = await auth.supabase
    .from("students")
    .select("id, profile_id")
    .eq("id", id)
    .single();

  if (fetchErr || !student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  if (d.fullName !== undefined || d.phone !== undefined || d.status !== undefined) {
    await auth.supabase
      .from("profiles")
      .update({
        ...(d.fullName !== undefined ? { full_name: d.fullName } : {}),
        ...(d.phone !== undefined ? { phone: d.phone } : {}),
        ...(d.status !== undefined
          ? { is_active: d.status === "active" || d.status === "completed" }
          : {}),
      })
      .eq("id", student.profile_id);
  }

  const { error: updateErr } = await auth.supabase
    .from("students")
    .update({
      ...(d.collegeName !== undefined ? { college_name: d.collegeName } : {}),
      ...(d.department !== undefined ? { department: d.department } : {}),
      ...(d.course !== undefined ? { course: d.course } : {}),
      ...(d.domain !== undefined ? { domain: d.domain } : {}),
      ...(d.startDate !== undefined ? { start_date: d.startDate } : {}),
      ...(d.endDate !== undefined ? { end_date: d.endDate } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
    })
    .eq("id", id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "update_student",
    entityType: "student",
    entityId: id,
    metadata: d,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const { data: student } = await auth.supabase
    .from("students")
    .select("id, profile_id")
    .eq("id", id)
    .single();

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  if (isServiceRoleConfigured()) {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(student.profile_id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  } else {
    await auth.supabase.from("students").update({ status: "inactive" }).eq("id", id);
    await auth.supabase.from("profiles").update({ is_active: false }).eq("id", student.profile_id);
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "delete_student",
    entityType: "student",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
