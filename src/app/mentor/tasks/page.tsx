import { MentorTasksList } from "@/components/mentor/mentor-tasks-list";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Task } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function MentorTasksPage() {
  const ctx = await requireRole(["mentor"]);
  const supabase = await createClient();

  const { data } = ctx.mentor
    ? await supabase
        .from("tasks")
        .select("*")
        .eq("mentor_id", ctx.mentor.id)
        .order("task_number", { ascending: true })
    : { data: [] };

  return <MentorTasksList tasks={(data ?? []) as Task[]} />;
}
