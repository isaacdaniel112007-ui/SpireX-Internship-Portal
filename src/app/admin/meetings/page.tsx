import {
  AdminMeetingsManager,
  type AdminMeetingRow,
} from "@/components/admin/admin-meetings-manager";
import { createClient } from "@/lib/supabase/server";
import { unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminMeetingsPage() {
  const supabase = await createClient();

  const [{ data: meetings }, { data: attendance }, { data: internships }, { data: students }, { data: mentors }] =
    await Promise.all([
      supabase
        .from("meetings")
        .select("*, mentor:mentors(profile:profiles(full_name))")
        .order("meeting_date", { ascending: false }),
      supabase.from("attendance").select("meeting_id, status"),
      supabase.from("internships").select("id, title").eq("status", "active"),
      supabase
        .from("students")
        .select("id, intern_id, profile:profiles(full_name)")
        .in("status", ["active", "completed"]),
      supabase
        .from("mentors")
        .select("id, specialization, profile:profiles(full_name)")
        .eq("status", "active"),
    ]);

  const rows: AdminMeetingRow[] = (meetings ?? []).map((m) => {
    const mAtt = (attendance ?? []).filter((a) => a.meeting_id === m.id);
    const mentorRel = unwrapRelation(m.mentor);
    const mentorProf = mentorRel ? unwrapRelation(mentorRel.profile) : null;

    return {
      id: m.id,
      title: m.title,
      description: m.description,
      meeting_date: m.meeting_date,
      start_time: m.start_time,
      end_time: m.end_time,
      platform: m.platform,
      meeting_link: m.meeting_link,
      status: m.status,
      audience_type: m.audience_type ?? "all_assigned",
      host_name: String(mentorProf?.full_name ?? "Admin"),
      attendance_present: mAtt.filter((a) => a.status === "present" || a.status === "late").length,
      attendance_total: mAtt.length,
    };
  });

  const studentOptions = (students ?? []).map((s) => {
    const profile = unwrapRelation(s.profile);
    return {
      id: s.id,
      intern_id: s.intern_id,
      full_name: String(profile?.full_name ?? "Student"),
    };
  });

  const mentorOptions = (mentors ?? []).map((m) => {
    const profile = unwrapRelation(m.profile);
    return {
      id: m.id,
      full_name: String(profile?.full_name ?? "Mentor"),
      specialization: m.specialization,
    };
  });

  return (
    <AdminMeetingsManager
      meetings={rows}
      internships={internships ?? []}
      students={studentOptions}
      mentors={mentorOptions}
    />
  );
}
