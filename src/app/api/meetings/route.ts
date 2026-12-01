import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createMeetingSchema } from "@/lib/validation";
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
      return NextResponse.json({ error: "Mentor profile not found" }, { status: 403 });
    }
    mentorId = mentor.id;
  }

  const body = await request.json().catch(() => null);
  const parsed = createMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid meeting details" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  if (d.endTime <= d.startTime) {
    return NextResponse.json(
      { error: "End time must be after start time." },
      { status: 400 },
    );
  }

  if (!isAdmin && (d.audienceType === "mentors" || d.audienceType === "all_students")) {
    return NextResponse.json(
      { error: "Mentors can only schedule meetings for their assigned students." },
      { status: 403 },
    );
  }

  let targetStudentIds: string[] = [];
  let targetMentorIds: string[] = [];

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
      if (d.studentIds.some((sid) => !allowed.has(sid))) {
        return NextResponse.json(
          { error: "Mentors can only invite their assigned students." },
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
  } else if (d.audienceType === "mentors") {
    if (d.mentorIds.length > 0) {
      targetMentorIds = d.mentorIds;
    } else {
      const { data: allMentors } = await auth.supabase
        .from("mentors")
        .select("id")
        .eq("status", "active");
      targetMentorIds = (allMentors ?? []).map((m) => m.id);
    }
  } else if (d.audienceType === "all_students") {
    const { data: allStudents } = await auth.supabase
      .from("students")
      .select("id")
      .in("status", ["active", "completed"]);
    targetStudentIds = (allStudents ?? []).map((s) => s.id);
  } else if (d.audienceType === "all_assigned" && mentorId) {
    const { data: ms } = await auth.supabase
      .from("mentor_students")
      .select("student_id")
      .eq("mentor_id", mentorId)
      .eq("is_active", true);
    targetStudentIds = (ms ?? []).map((r) => r.student_id);
  }

  const { data: meeting, error } = await auth.supabase
    .from("meetings")
    .insert({
      mentor_id: mentorId,
      internship_id: d.internshipId || null,
      audience_type: d.audienceType,
      title: d.title,
      description: d.description || null,
      meeting_date: d.meetingDate,
      start_time: d.startTime,
      end_time: d.endTime,
      platform: d.platform,
      meeting_link: d.meetingLink,
      is_published: d.isPublished,
      status: "scheduled",
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error || !meeting) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to schedule meeting" },
      { status: 400 },
    );
  }

  if (targetStudentIds.length > 0) {
    await auth.supabase.from("meeting_participants").insert(
      targetStudentIds.map((studentId) => ({
        meeting_id: meeting.id,
        student_id: studentId,
      })),
    );
  }

  if (targetMentorIds.length > 0) {
    await auth.supabase.from("meeting_participants").insert(
      targetMentorIds.map((mid) => ({
        meeting_id: meeting.id,
        mentor_id: mid,
      })),
    );
  }

  if (d.isPublished) {
    const recipientIds: string[] = [];

    if (targetStudentIds.length > 0) {
      const { data: sp } = await auth.supabase
        .from("students")
        .select("profile_id")
        .in("id", targetStudentIds);
      for (const row of sp ?? []) recipientIds.push(row.profile_id);
    }

    if (targetMentorIds.length > 0) {
      const { data: mp } = await auth.supabase
        .from("mentors")
        .select("profile_id")
        .in("id", targetMentorIds);
      for (const row of mp ?? []) {
        await createBulkNotifications([
          {
            recipientId: row.profile_id,
            title: `Mentor Meeting: ${d.title}`,
            message: `Scheduled on ${d.meetingDate} (${d.startTime}–${d.endTime}).`,
            category: "meeting",
            linkUrl: "/mentor/meetings",
          },
        ]);
      }
    }

    if (recipientIds.length > 0) {
      await createBulkNotifications(
        recipientIds.map((rid) => ({
          recipientId: rid,
          title: `New Meeting: ${d.title}`,
          message: `Scheduled on ${d.meetingDate} (${d.startTime}–${d.endTime}).`,
          category: "meeting",
          linkUrl: "/student/meetings",
        })),
      );
    }
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "create_meeting",
    entityType: "meeting",
    entityId: meeting.id,
    metadata: { audience_type: d.audienceType },
  });

  return NextResponse.json({ meeting }, { status: 201 });
}
