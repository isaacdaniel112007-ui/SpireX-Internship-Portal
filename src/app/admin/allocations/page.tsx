import { createClient } from "@/lib/supabase/server";
import { AllocationsManager } from "@/components/admin/allocations-manager";

export const dynamic = "force-dynamic";

export default async function AdminAllocationsPage() {
  const supabase = await createClient();

  const [{ data: mentors }, { data: students }, { data: allocations }] = await Promise.all([
    supabase
      .from("mentors")
      .select("id, specialization, max_students, status, profile:profiles(full_name)")
      .eq("status", "active"),
    supabase
      .from("students")
      .select("id, intern_id, domain, status, profile:profiles(full_name)")
      .in("status", ["active", "completed"]),
    supabase
      .from("mentor_students")
      .select("mentor_id, student_id")
      .eq("is_active", true),
  ]);

  const mentorMap = new Map<string, string>();
  for (const m of mentors ?? []) {
    mentorMap.set(m.id, (m.profile as { full_name?: string } | null)?.full_name ?? "Mentor");
  }

  const mentorOptions = (mentors ?? []).map((m) => {
    const assignedIds = new Set(
      (allocations ?? []).filter((a) => a.mentor_id === m.id).map((a) => a.student_id),
    );
    const assignedStudents = (students ?? [])
      .filter((s) => assignedIds.has(s.id))
      .map((s) => ({
        id: s.id,
        intern_id: s.intern_id,
        full_name: (s.profile as { full_name?: string } | null)?.full_name ?? "Student",
        domain: s.domain,
      }));

    return {
      id: m.id,
      full_name: (m.profile as { full_name?: string } | null)?.full_name ?? "Mentor",
      specialization: m.specialization,
      max_students: m.max_students,
      students: assignedStudents,
    };
  });

  const studentOptions = (students ?? []).map((s) => {
    const alloc = (allocations ?? []).find((a) => a.student_id === s.id);
    return {
      id: s.id,
      intern_id: s.intern_id,
      full_name: (s.profile as { full_name?: string } | null)?.full_name ?? "Student",
      domain: s.domain,
      current_mentor_name: alloc ? mentorMap.get(alloc.mentor_id) ?? null : null,
    };
  });

  return <AllocationsManager mentors={mentorOptions} students={studentOptions} />;
}
