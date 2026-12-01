import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { recordAuditLog } from "@/lib/audit";

const updateMentorSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  specialization: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().max(120).optional(),
  maxStudents: z.coerce.number().int().min(1).max(200).optional(),
  status: z.enum(["active", "inactive", "suspended"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateMentorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const { data: mentor } = await auth.supabase
    .from("mentors")
    .select("id, profile_id")
    .eq("id", id)
    .single();

  if (!mentor) {
    return NextResponse.json({ error: "Mentor not found" }, { status: 404 });
  }

  if (d.fullName !== undefined || d.phone !== undefined || d.status !== undefined) {
    await auth.supabase
      .from("profiles")
      .update({
        ...(d.fullName !== undefined ? { full_name: d.fullName } : {}),
        ...(d.phone !== undefined ? { phone: d.phone } : {}),
        ...(d.status !== undefined ? { is_active: d.status === "active" } : {}),
      })
      .eq("id", mentor.profile_id);
  }

  const { error } = await auth.supabase
    .from("mentors")
    .update({
      ...(d.specialization !== undefined ? { specialization: d.specialization } : {}),
      ...(d.department !== undefined ? { department: d.department } : {}),
      ...(d.maxStudents !== undefined ? { max_students: d.maxStudents } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "update_mentor",
    entityType: "mentor",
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
  const { data: mentor } = await auth.supabase
    .from("mentors")
    .select("id, profile_id")
    .eq("id", id)
    .single();

  if (!mentor) {
    return NextResponse.json({ error: "Mentor not found" }, { status: 404 });
  }

  if (isServiceRoleConfigured()) {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(mentor.profile_id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  } else {
    await auth.supabase.from("mentors").update({ status: "inactive" }).eq("id", id);
    await auth.supabase.from("profiles").update({ is_active: false }).eq("id", mentor.profile_id);
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "delete_mentor",
    entityType: "mentor",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
