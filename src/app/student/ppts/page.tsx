import { PptManager, type StudentPptSlot } from "@/components/student/ppt-manager";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function StudentPptsPage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();
  const student = ctx.student;

  const [{ data: settings }, { data: requirements }, { data: ppts }] = await Promise.all([
    supabase
      .from("internship_settings")
      .select("default_required_tasks, tasks_per_ppt")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("ppt_requirements")
      .select("*")
      .eq("is_published", true)
      .order("week_number", { ascending: true }),
    student
      ? supabase
          .from("ppt_submissions")
          .select("*, ppt_feedback(decision, comment, created_at), ppt_history(new_status, note, created_at)")
          .eq("student_id", student.id)
      : { data: [] },
  ]);

  const requiredTasks =
    student?.internship?.required_tasks ?? settings?.default_required_tasks ?? 20;
  const tasksPerPpt =
    student?.internship?.tasks_per_ppt ?? settings?.tasks_per_ppt ?? 5;
  const defaultWeeks = Math.max(1, Math.floor(requiredTasks / tasksPerPpt));

  const maxWeek = Math.max(
    defaultWeeks,
    ...(requirements ?? []).map((r) => r.week_number),
  );

  const slots: StudentPptSlot[] = Array.from({ length: maxWeek }, (_, idx) => {
    const weekNumber = idx + 1;
    const req = (requirements ?? []).find((r) => r.week_number === weekNumber);
    const found = (ppts ?? []).find((p) => p.week_number === weekNumber);

    return {
      requirementId: req?.id ?? null,
      weekNumber,
      rangeStart: req?.task_range_start ?? idx * tasksPerPpt + 1,
      rangeEnd: req?.task_range_end ?? weekNumber * tasksPerPpt,
      title: req?.title ?? `Week ${weekNumber} PPT`,
      topic: req?.topic ?? null,
      instructions: req?.instructions ?? null,
      deadline: req?.deadline ?? null,
      submission: found
        ? {
            id: found.id,
            file_name: found.file_name,
            file_size: found.file_size,
            storage_path: found.storage_path,
            status: found.status,
            attempt_number: found.attempt_number,
            submitted_at: found.submitted_at,
            feedback: (found.ppt_feedback ?? []) as Array<{
              decision: string;
              comment: string;
              created_at?: string;
            }>,
            history: (found.ppt_history ?? []) as Array<{
              new_status: string;
              note: string | null;
              created_at: string;
            }>,
          }
        : null,
    };
  });

  return <PptManager slots={slots} />;
}
