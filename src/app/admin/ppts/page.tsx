import {
  PptsConsole,
  type PptRequirementRow,
  type PptSubmissionManageRow,
} from "@/components/admin/admin-ppts-manager";
import { createClient } from "@/lib/supabase/server";
import { unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminPptsPage() {
  const supabase = await createClient();

  const [
    { data: reqs },
    { data: reqAssigns },
    { data: ppts },
    { data: internships },
    { data: students },
  ] = await Promise.all([
    supabase.from("ppt_requirements").select("*").order("week_number", { ascending: true }),
    supabase.from("ppt_assignments").select("ppt_requirement_id, status"),
    supabase
      .from("ppt_submissions")
      .select(
        "*, student:students(intern_id, profile:profiles(full_name), internship:internships(title)), ppt_feedback(id, decision, comment, created_at), ppt_history(id, new_status, note, created_at)",
      )
      .order("submitted_at", { ascending: false }),
    supabase.from("internships").select("id, title").eq("status", "active"),
    supabase
      .from("students")
      .select("id, intern_id, profile:profiles(full_name)")
      .in("status", ["active", "completed"]),
  ]);

  const requirementRows: PptRequirementRow[] = (reqs ?? []).map((r) => {
    const list = (reqAssigns ?? []).filter((a) => a.ppt_requirement_id === r.id);
    return {
      id: r.id,
      week_number: r.week_number,
      task_range_start: r.task_range_start,
      task_range_end: r.task_range_end,
      title: r.title,
      topic: r.topic,
      instructions: r.instructions,
      deadline: r.deadline,
      audience_type: r.audience_type,
      is_published: r.is_published,
      assigned_count: list.length,
      approved_count: list.filter((a) => a.status === "approved").length,
    };
  });

  const submissionRows: PptSubmissionManageRow[] = (ppts ?? []).map((p) => {
    const st = unwrapRelation(p.student);
    const stProf = st ? unwrapRelation(st.profile) : null;
    const stCohort = st ? unwrapRelation(st.internship) : null;
    return {
      id: p.id,
      week_number: p.week_number,
      task_range_start: p.task_range_start,
      task_range_end: p.task_range_end,
      file_name: p.file_name,
      storage_path: p.storage_path,
      status: p.status,
      attempt_number: p.attempt_number,
      submitted_at: p.submitted_at,
      student_name: String(stProf?.full_name ?? "Student"),
      intern_id: String(st?.intern_id ?? ""),
      cohort_title: String(stCohort?.title ?? "General"),
      feedback: (p.ppt_feedback ?? []) as PptSubmissionManageRow["feedback"],
      history: (p.ppt_history ?? []) as PptSubmissionManageRow["history"],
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

  return (
    <PptsConsole
      role="admin"
      requirements={requirementRows}
      submissions={submissionRows}
      internships={internships ?? []}
      students={studentOptions}
    />
  );
}
