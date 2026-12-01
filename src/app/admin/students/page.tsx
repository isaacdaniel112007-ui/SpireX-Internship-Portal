import { createClient } from "@/lib/supabase/server";
import { StudentsManager, type AdminStudentRow } from "@/components/admin/students-manager";
import { calculateCompletionPercentage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminStudentsPage() {
  const supabase = await createClient();

  const [
    { data: students },
    { data: internships },
    { data: mentors },
    { data: allocations },
    { data: assignments },
  ] = await Promise.all([
    supabase
      .from("students")
      .select("*, profile:profiles(*), internship:internships(required_tasks)")
      .order("created_at", { ascending: false }),
    supabase.from("internships").select("id, title, domain, start_date, end_date").order("created_at", { ascending: false }),
    supabase.from("mentors").select("id, specialization, profile:profiles(full_name)").eq("status", "active"),
    supabase
      .from("mentor_students")
      .select("student_id, mentor:mentors(id, profile:profiles(full_name))")
      .eq("is_active", true),
    supabase.from("task_assignments").select("student_id, status").eq("status", "approved"),
  ]);

  const rows: AdminStudentRow[] = (students ?? []).map((s) => {
    const profile = s.profile as { full_name?: string; email?: string; phone?: string | null } | null;
    const alloc = (allocations ?? []).find((a) => a.student_id === s.id);
    const mentorName =
      ((alloc?.mentor as { profile?: { full_name?: string } } | null)?.profile?.full_name) ?? null;
    const approvedCount = (assignments ?? []).filter((a) => a.student_id === s.id).length;
    const reqTasks = (s.internship as { required_tasks?: number } | null)?.required_tasks ?? 20;

    return {
      id: s.id,
      intern_id: s.intern_id,
      full_name: profile?.full_name ?? "Student",
      email: profile?.email ?? "",
      phone: profile?.phone ?? "",
      college_name: s.college_name,
      department: s.department,
      course: s.course,
      domain: s.domain,
      start_date: s.start_date,
      end_date: s.end_date,
      status: s.status,
      mentor_name: mentorName,
      completion_percentage: calculateCompletionPercentage(approvedCount, reqTasks),
    };
  });

  const mentorOptions = (mentors ?? []).map((m) => ({
    id: m.id,
    full_name: (m.profile as { full_name?: string } | null)?.full_name ?? "Mentor",
    specialization: m.specialization,
  }));

  return (
    <StudentsManager
      students={rows}
      internships={internships ?? []}
      mentors={mentorOptions}
    />
  );
}
