import {
  AdminTasksManager,
  type AdminTaskRow,
  type StudentTaskTrackingRow,
} from "@/components/admin/admin-tasks-manager";
import { createClient } from "@/lib/supabase/server";
import { calculateCompletionPercentage, unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminTasksPage() {
  const supabase = await createClient();

  const [{ data: tasks }, { data: assignments }, { data: internships }, { data: students }] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("*, mentor:mentors(profile:profiles(full_name))")
        .order("task_number", { ascending: true }),
      supabase.from("task_assignments").select("task_id, student_id, status"),
      supabase.from("internships").select("id, title, domain").eq("status", "active"),
      supabase
        .from("students")
        .select("id, intern_id, domain, profile:profiles(full_name), internship:internships(required_tasks)")
        .in("status", ["active", "completed"]),
    ]);

  const taskRows: AdminTaskRow[] = (tasks ?? []).map((t) => {
    const taskAssigns = (assignments ?? []).filter((a) => a.task_id === t.id);
    const mentorRel = unwrapRelation(t.mentor);
    const mentorProfile = mentorRel ? unwrapRelation(mentorRel.profile) : null;

    return {
      id: t.id,
      task_number: t.task_number,
      title: t.title,
      description: t.description,
      instructions: t.instructions,
      domain: t.domain,
      deadline: t.deadline,
      is_published: t.is_published,
      audience_type: t.audience_type ?? "all_assigned",
      mentor_name: String(mentorProfile?.full_name ?? "Admin"),
      assigned_count: taskAssigns.length,
      approved_count: taskAssigns.filter((a) => a.status === "approved").length,
      pending_count: taskAssigns.filter((a) =>
        ["not_submitted", "submitted", "under_review"].includes(a.status),
      ).length,
      rejected_count: taskAssigns.filter((a) =>
        ["rejected", "resubmission_required"].includes(a.status),
      ).length,
    };
  });

  const studentOptions = (students ?? []).map((s) => {
    const profile = unwrapRelation(s.profile);
    return {
      id: s.id,
      intern_id: s.intern_id,
      full_name: String(profile?.full_name ?? "Student"),
      domain: s.domain,
    };
  });

  const trackingRows: StudentTaskTrackingRow[] = (students ?? []).map((s) => {
    const profile = unwrapRelation(s.profile);
    const internship = unwrapRelation(s.internship);
    const list = (assignments ?? []).filter((a) => a.student_id === s.id);
    const completed = list.filter((a) => a.status === "approved").length;
    const rejected = list.filter((a) =>
      ["rejected", "resubmission_required"].includes(a.status),
    ).length;
    const pending = list.length - completed - rejected;
    const req = Number(internship?.required_tasks ?? 20);
    return {
      studentId: s.id,
      internId: s.intern_id,
      studentName: String(profile?.full_name ?? "Student"),
      domain: s.domain,
      assigned: list.length,
      completed,
      pending,
      rejected,
      completionPercentage: calculateCompletionPercentage(completed, req),
    };
  });

  return (
    <AdminTasksManager
      tasks={taskRows}
      trackingRows={trackingRows}
      internships={internships ?? []}
      students={studentOptions}
    />
  );
}
