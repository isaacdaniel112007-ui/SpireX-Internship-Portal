import { createClient } from "@/lib/supabase/server";
import { MentorsManager, type AdminMentorRow } from "@/components/admin/mentors-manager";

export const dynamic = "force-dynamic";

export default async function AdminMentorsPage() {
  const supabase = await createClient();

  const [{ data: mentors }, { data: allocations }, { data: tasks }, { data: submissions }] =
    await Promise.all([
      supabase.from("mentors").select("*, profile:profiles(*)").order("created_at", { ascending: false }),
      supabase.from("mentor_students").select("mentor_id").eq("is_active", true),
      supabase.from("tasks").select("mentor_id").eq("is_published", true),
      supabase.from("submissions").select("reviewed_by").not("reviewed_by", "is", null),
    ]);

  const rows: AdminMentorRow[] = (mentors ?? []).map((m) => {
    const profile = m.profile as { full_name?: string; email?: string; phone?: string | null } | null;
    return {
      id: m.id,
      employee_code: m.employee_code,
      full_name: profile?.full_name ?? "Mentor",
      email: profile?.email ?? "",
      phone: profile?.phone ?? "",
      specialization: m.specialization,
      department: m.department ?? "",
      max_students: m.max_students,
      assigned_students: (allocations ?? []).filter((a) => a.mentor_id === m.id).length,
      tasks_published: (tasks ?? []).filter((t) => t.mentor_id === m.id).length,
      reviews_completed: (submissions ?? []).filter((s) => s.reviewed_by === m.profile_id).length,
      status: m.status,
    };
  });

  return <MentorsManager mentors={rows} />;
}
