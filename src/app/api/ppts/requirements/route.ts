import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createPptRequirementSchema } from "@/lib/validation";
import { createBulkNotifications } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const isAdmin = auth.profile.role === "admin";
  let mentorId: string | null = null;

  if (!isAdmin) {
    const { data: mentor } = await auth.supabase
      .from("mentors")
      .select("id")
      .eq("profile_id", auth.user.id)
      .maybeSingle();
    if (!mentor) {
      return NextResponse.json({ error: "Mentor profile not found." }, { status: 403 });
    }
    mentorId = mentor.id;
  }

  const body = await request.json().catch(() => null);
  const parsed = createPptRequirementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid PPT requirement fields" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  if (d.taskRangeEnd < d.taskRangeStart) {
    return NextResponse.json(
      { error: "Task range end must be >= start." },
      { status: 400 },
    );
  }

  let targetStudentIds: string[] = [];

  if (d.audienceType === "selected_students") {
    if (d.studentIds.length === 0) {
      return NextResponse.json({ error: "Select at least one student." }, { status: 400 });
    }
    if (!isAdmin && mentorId) {
      const { data: ms } = await auth.supabase
        .from("mentor_students")
        .select("student_id")
        .eq("mentor_id", mentorId)
        .eq("is_active", true);
      const allowed = new Set((ms ?? []).map((r) => r.student_id));
      if (d.studentIds.some((id) => !allowed.has(id))) {
        return NextResponse.json(
          { error: "Mentors can only assign PPT requirements to their assigned students." },
          { status: 403 },
        );
      }
    }
    targetStudentIds = d.studentIds;
  } else if (d.audienceType === "cohort") {
    if (!d.internshipId) {
      return NextResponse.json({ error: "Select an internship cohort." }, { status: 400 });
    }
    const { data: cohortStudents } = await auth.supabase
      .from("students")
      .select("id")
      .eq("internship_id", d.internshipId)
      .in("status", ["active", "completed"]);
    targetStudentIds = (cohortStudents ?? []).map((s) => s.id);
    if (!isAdmin && mentorId) {
      const { data: ms } = await auth.supabase
        .from("mentor_students")
        .select("student_id")
        .eq("mentor_id", mentorId)
        .eq("is_active", true);
      const allowed = new Set((ms ?? []).map((r) => r.student_id));
      targetStudentIds = targetStudentIds.filter((id) => allowed.has(id));
    }
  } else if (d.audienceType === "all_students" && isAdmin) {
    const { data: allStudents } = await auth.supabase
      .from("students")
      .select("id")
      .in("status", ["active", "completed"]);
    targetStudentIds = (allStudents ?? []).map((s) => s.id);
  } else if (mentorId) {
    const { data: ms } = await auth.supabase
      .from("mentor_students")
      .select("student_id")
      .eq("mentor_id", mentorId)
      .eq("is_active", true);
    targetStudentIds = (ms ?? []).map((r) => r.student_id);
  }

  const { data: reqRow, error: insErr } = await auth.supabase
    .from("ppt_requirements")
    .insert({
      internship_id: d.internshipId || null,
      mentor_id: mentorId,
      created_by: auth.user.id,
      week_number: d.weekNumber,
      task_range_start: d.taskRangeStart,
      task_range_end: d.taskRangeEnd,
      title: d.title,
      topic: d.topic,
      instructions: d.instructions,
      deadline: d.deadline ? new Date(d.deadline).toISOString() : null,
      audience_type: d.audienceType,
      is_published: d.isPublished,
    })
    .select()
    .single();

  if (insErr || !reqRow) {
    return NextResponse.json(
      { error: insErr?.message ?? "Failed to create PPT requirement" },
      { status: 400 },
    );
  }

  if (targetStudentIds.length > 0) {
    await auth.supabase.from("ppt_assignments").upsert(
      targetStudentIds.map((studentId) => ({
        ppt_requirement_id: reqRow.id,
        student_id: studentId,
        status: "not_submitted",
      })),
      { onConflict: "ppt_requirement_id,student_id", ignoreDuplicates: true },
    );

    if (d.isPublished) {
      const { data: sp } = await auth.supabase
        .from("students")
        .select("profile_id")
        .in("id", targetStudentIds);

      await createBulkNotifications(
        (sp ?? []).map((row) => ({
          recipientId: row.profile_id,
          title: `Week ${d.weekNumber} PPT Requirement`,
          message: `${d.title} — Topic: ${d.topic}`,
          category: "ppt",
          linkUrl: "/student/ppts",
        })),
      );
    }
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "create_ppt_requirement",
    entityType: "ppt_requirement",
    entityId: reqRow.id,
    metadata: { week_number: d.weekNumber, allocated_count: targetStudentIds.length },
  });

  return NextResponse.json({ requirement: reqRow }, { status: 201 });
}
