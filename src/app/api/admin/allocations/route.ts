import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { createBulkNotifications } from "@/lib/notifications";

const allocateSchema = z.object({
  mentorId: z.string().uuid("Select a valid mentor"),
  studentIds: z.array(z.string().uuid()).min(1, "Select at least one student"),
});

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = allocateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid allocation payload" },
      { status: 400 },
    );
  }

  const { mentorId, studentIds } = parsed.data;

  // Verify mentor is active & check capacity
  const { data: mentor, error: mentorErr } = await auth.supabase
    .from("mentors")
    .select("id, max_students, status, profile:profiles(full_name)")
    .eq("id", mentorId)
    .single();

  if (mentorErr || !mentor || mentor.status !== "active") {
    return NextResponse.json(
      { error: "Selected mentor is not active." },
      { status: 400 },
    );
  }

  const { count: existingCount } = await auth.supabase
    .from("mentor_students")
    .select("*", { count: "exact", head: true })
    .eq("mentor_id", mentorId)
    .eq("is_active", true);

  if ((existingCount ?? 0) + studentIds.length > mentor.max_students) {
    return NextResponse.json(
      { error: `Allocation exceeds mentor capacity (${mentor.max_students} students max).` },
      { status: 400 },
    );
  }

  // Deactivate previous active mentor mappings for selected students
  await auth.supabase
    .from("mentor_students")
    .update({ is_active: false })
    .in("student_id", studentIds)
    .eq("is_active", true);

  // Insert new active mentor mappings
  const { error: insertErr } = await auth.supabase.from("mentor_students").insert(
    studentIds.map((studentId) => ({
      mentor_id: mentorId,
      student_id: studentId,
      assigned_by: auth.user.id,
      is_active: true,
    })),
  );

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 400 });
  }

  // Sync mentor's published tasks to newly assigned students
  const { data: publishedTasks } = await auth.supabase
    .from("tasks")
    .select("id")
    .eq("mentor_id", mentorId)
    .eq("is_published", true);

  if (publishedTasks && publishedTasks.length > 0) {
    const assignments = studentIds.flatMap((studentId) =>
      publishedTasks.map((t) => ({
        task_id: t.id,
        student_id: studentId,
        status: "not_submitted",
      })),
    );
    await auth.supabase
      .from("task_assignments")
      .upsert(assignments, { onConflict: "task_id,student_id", ignoreDuplicates: true });
  }

  const { data: studentsData } = await auth.supabase
    .from("students")
    .select("id, profile_id")
    .in("id", studentIds);

  const mentorName =
    (mentor.profile as { full_name?: string } | null)?.full_name ?? "your assigned mentor";

  if (studentsData) {
    await createBulkNotifications(
      studentsData.map((s) => ({
        recipientId: s.profile_id,
        title: "Mentor Assigned",
        message: `You have been assigned to ${mentorName}. Check your daily tasks and schedule.`,
        category: "allocation",
        linkUrl: "/student/tasks",
      })),
    );
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "allocate_students",
    entityType: "mentor_students",
    entityId: mentorId,
    metadata: { studentCount: studentIds.length },
  });

  return NextResponse.json({ ok: true });
}
