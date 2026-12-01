import { ProgressMatrix, type ProgressMatrixRow } from "@/components/mentor/progress-matrix";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { calculateCompletionPercentage, unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorProgressPage() {
  const ctx = await requireRole(["mentor"]);
  const supabase = await createClient();
  const mentorId = ctx.mentor?.id;

  const [{ data: tasks }, { data: allocations }] = await Promise.all([
    mentorId
      ? supabase
          .from("tasks")
          .select("id, task_number, title")
          .eq("mentor_id", mentorId)
          .eq("is_published", true)
          .order("task_number", { ascending: true })
      : { data: [] },
    mentorId
      ? supabase
          .from("mentor_students")
          .select(
            "student:students(id, intern_id, profile:profiles(full_name), internship:internships(required_tasks))",
          )
          .eq("mentor_id", mentorId)
          .eq("is_active", true)
      : { data: [] },
  ]);

  const students = (allocations ?? [])
    .map((a) => unwrapRelation(a.student))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const studentIds = students.map((s) => String(s.id));
  const { data: assignments } =
    studentIds.length > 0
      ? await supabase
          .from("task_assignments")
          .select("task_id, student_id, status")
          .in("student_id", studentIds)
      : { data: [] };

  const rows: ProgressMatrixRow[] = students.map((st) => {
    const profile = unwrapRelation(st.profile);
    const internship = unwrapRelation(st.internship);
    const stAssignments = (assignments ?? []).filter((a) => a.student_id === st.id);
    const statusesByTaskId: Record<string, string> = {};
    let approved = 0;
    for (const a of stAssignments) {
      statusesByTaskId[a.task_id] = a.status;
      if (a.status === "approved") approved += 1;
    }
    const req = Number(internship?.required_tasks ?? Math.max(tasks?.length ?? 1, 20));
    return {
      studentId: String(st.id),
      internId: String(st.intern_id),
      studentName: String(profile?.full_name ?? "Student"),
      completionPercentage: calculateCompletionPercentage(approved, req),
      statusesByTaskId,
    };
  });

  return <ProgressMatrix tasks={tasks ?? []} rows={rows} />;
}
