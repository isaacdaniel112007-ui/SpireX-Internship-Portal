import { CreateTaskForm } from "@/components/mentor/create-task-form";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorCreateTaskPage() {
  const ctx = await requireRole(["mentor"]);
  const supabase = await createClient();
  const mentorId = ctx.mentor?.id;

  const [{ data: existingTasks }, { data: internships }, { data: allocations }] = await Promise.all([
    mentorId
      ? supabase
          .from("tasks")
          .select("task_number")
          .eq("mentor_id", mentorId)
          .order("task_number", { ascending: false })
          .limit(1)
      : { data: [] },
    supabase.from("internships").select("id, title, domain").eq("status", "active"),
    mentorId
      ? supabase
          .from("mentor_students")
          .select("student:students(id, intern_id, profile:profiles(full_name))")
          .eq("mentor_id", mentorId)
          .eq("is_active", true)
      : { data: [] },
  ]);

  const nextTaskNumber = (existingTasks?.[0]?.task_number ?? 0) + 1;

  const assignedStudents = (allocations ?? [])
    .map((a) => unwrapRelation(a.student))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => {
      const profile = unwrapRelation(s.profile);
      return {
        id: String(s.id),
        intern_id: String(s.intern_id),
        full_name: String(profile?.full_name ?? "Student"),
      };
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Create Daily Task</h1>
        <p className="text-sm text-slate-500">
          Author sequential internship tasks with reference PDFs, mockups, links, and student
          allocations.
        </p>
      </div>
      <CreateTaskForm
        nextTaskNumber={nextTaskNumber}
        defaultDomain={ctx.mentor?.specialization ?? ""}
        internships={internships ?? []}
        assignedStudents={assignedStudents}
      />
    </div>
  );
}
