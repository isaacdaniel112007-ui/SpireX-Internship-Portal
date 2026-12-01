import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createBulkNotifications } from "@/lib/notifications";

const patchTaskSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  instructions: z.string().trim().min(10).max(8000).optional(),
  deadline: z.string().optional().nullable(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid task update" }, { status: 400 });
  }

  const d = parsed.data;
  const { data: existing } = await auth.supabase
    .from("tasks")
    .select("id, mentor_id, task_number, title, is_published")
    .eq("id", id)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const { error } = await auth.supabase
    .from("tasks")
    .update({
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.instructions !== undefined ? { instructions: d.instructions } : {}),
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

  if (d.isPublished === true && !existing.is_published) {
    const { data: assigned } = await auth.supabase
      .from("mentor_students")
      .select("student:students(profile_id)")
      .eq("mentor_id", existing.mentor_id)
      .eq("is_active", true);

    const recipients = (assigned ?? [])
      .map((r) => (r.student as { profile_id?: string } | null)?.profile_id)
      .filter((pid): pid is string => Boolean(pid));

    await createBulkNotifications(
      recipients.map((rid) => ({
        recipientId: rid,
        title: `New Task #${existing.task_number} Published`,
        message: `${d.title ?? existing.title} is now live.`,
        category: "task",
        linkUrl: `/student/tasks/${id}`,
      })),
    );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const { error } = await auth.supabase.from("tasks").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
