import { AttendanceMarker } from "@/components/mentor/attendance-marker";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceStatus } from "@/lib/types";
import { unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorAttendancePage() {
  const ctx = await requireRole(["mentor"]);
  const supabase = await createClient();
  const mentorId = ctx.mentor?.id;

  const [{ data: meetings }, { data: allocations }] = await Promise.all([
    mentorId
      ? supabase
          .from("meetings")
          .select("id, title, meeting_date")
          .eq("mentor_id", mentorId)
          .neq("status", "cancelled")
          .order("meeting_date", { ascending: false })
      : { data: [] },
    mentorId
      ? supabase
          .from("mentor_students")
          .select("student:students(id, intern_id, profile:profiles(full_name))")
          .eq("mentor_id", mentorId)
          .eq("is_active", true)
      : { data: [] },
  ]);

  const students = (allocations ?? [])
    .map((a) => unwrapRelation(a.student))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((st) => {
      const profile = unwrapRelation(st.profile);
      return {
        id: String(st.id),
        intern_id: String(st.intern_id),
        full_name: String(profile?.full_name ?? "Student"),
      };
    });

  const meetingIds = (meetings ?? []).map((m) => m.id);
  const { data: existingAttendance } =
    meetingIds.length > 0
      ? await supabase
          .from("attendance")
          .select("meeting_id, student_id, status, notes")
          .in("meeting_id", meetingIds)
      : { data: [] };

  return (
    <AttendanceMarker
      meetings={meetings ?? []}
      students={students}
      existingAttendance={
        (existingAttendance ?? []) as Array<{
          meeting_id: string;
          student_id: string;
          status: AttendanceStatus;
          notes: string | null;
        }>
      }
    />
  );
}
