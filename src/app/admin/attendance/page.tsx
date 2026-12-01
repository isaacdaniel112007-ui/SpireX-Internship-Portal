import { AdminAttendanceManager } from "@/components/admin/admin-attendance-manager";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceStatus } from "@/lib/types";
import { unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminAttendancePage() {
  const supabase = await createClient();

  const [{ data: meetings }, { data: students }, { data: records }] = await Promise.all([
    supabase
      .from("meetings")
      .select("id, title, meeting_date")
      .neq("status", "cancelled")
      .order("meeting_date", { ascending: false }),
    supabase
      .from("students")
      .select("id, intern_id, profile:profiles(full_name)")
      .in("status", ["active", "completed"]),
    supabase
      .from("attendance")
      .select(
        "*, student:students(intern_id, profile:profiles(full_name)), meeting:meetings(title, meeting_date)",
      )
      .order("marked_at", { ascending: false }),
  ]);

  const studentRows = (students ?? []).map((s) => {
    const profile = unwrapRelation(s.profile);
    return {
      id: s.id,
      intern_id: s.intern_id,
      full_name: String(profile?.full_name ?? "Student"),
    };
  });

  const logs = (records ?? []).map((r) => {
    const st = unwrapRelation(r.student);
    const stProfile = st ? unwrapRelation(st.profile) : null;
    const mt = unwrapRelation(r.meeting);
    return {
      id: r.id,
      student_name: String(stProfile?.full_name ?? "Student"),
      intern_id: String(st?.intern_id ?? ""),
      meeting_title: String(mt?.title ?? "Meeting"),
      meeting_date: String(mt?.meeting_date ?? ""),
      status: r.status,
      notes: r.notes,
    };
  });

  return (
    <AdminAttendanceManager
      meetings={meetings ?? []}
      students={studentRows}
      existingAttendance={
        (records ?? []) as Array<{
          meeting_id: string;
          student_id: string;
          status: AttendanceStatus;
          notes: string | null;
        }>
      }
      logs={logs}
    />
  );
}
