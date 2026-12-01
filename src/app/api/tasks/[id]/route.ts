import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createBulkNotifications } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";

const patchTaskSchema = z.object({
  taskNumber: z.coerce.number().int().min(1).optional(),
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  instructions: z.string().trim().min(10).max(8000).optional(),
  domain: z.string().trim().min(2).max(120).optional(),
  deadline: z.string().optional().nullable(),
  isPublished: z.boolean().optional(),
  studentIds: z.array(z.string().uuid()).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid task update" },
      { status: 400 },
    );
  }

  const { data: existing } = await auth.supabase
    .from("tasks")
    .select("*")
    .eq("id", id)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const d = parsed.data;
  const { error } = await auth.supabase
    .from("tasks")
    .update({
      ...(d.taskNumber !== undefined ? { task_number: d.taskNumber } : {}),
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.instructions !== undefined ? { instructions: d.instructions } : {}),
      ...(d.domain !== undefined ? { domain: d.domain } : {}),
      ...(d.deadline !== undefined
        ? { deadline: d.deadline ? new Date(d.deadline).toISOString() : null }
        : {}),
      ...(d.isPublished !== undefined
        ? {
            is_published: d.isPublished,
            published_at: d.isPublished ? new Date().toISOString() : null,
          }
        : {}),
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (d.studentIds && d.studentIds.length > 0) {
    if (auth.profile.role === "mentor") {
      const { data: mentor } = await auth.supabase
        .from("mentors")
        .select("id")
        .eq("profile_id", auth.user.id)
        .single();
      const { data: ms } = mentor
        ? await auth.supabase
            .from("mentor_students")
            .select("student_id")
            .eq("mentor_id", mentor.id)
            .eq("is_active", true)
        : { data: [] };
      const allowed = new Set((ms ?? []).map((r) => r.student_id));
      if (d.studentIds.some((sid) => !allowed.has(sid))) {
        return NextResponse.json(
          { error: "Cannot allocate task to unassigned students." },
          { status: 403 },
        );
      }
    }

    await auth.supabase.from("task_assignments").upsert(
      d.studentIds.map((studentId) => ({
        task_id: id,
        student_id: studentId,
        status: "not_submitted",
      })),
      { onConflict: "task_id,student_id", ignoreDuplicates: true },
    );
  }

  if (d.isPublished === true && !existing.is_published) {
    const { data: assigned } = await auth.supabase
      .from("task_assignments")
      .select("student:students(profile_id)")
      .eq("task_id", id);

    const recipients = (assigned ?? [])
      .map((r) => (r.student as { profile_id?: string } | null)?.profile_id)
      .filter((pid): pid is string => Boolean(pid));

    await createBulkNotifications(
      recipients.map((rid) => ({
        recipientId: rid,
        title: `New Task #${d.taskNumber ?? existing.task_number} Published`,
        message: `${d.title ?? existing.title} is now live.`,
        category: "task",
        linkUrl: `/student/tasks/${id}`,
      })),
    );
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "update_task",
    entityType: "task",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const { error } = await auth.supabase.from("tasks").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "delete_task",
    entityType: "task",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
