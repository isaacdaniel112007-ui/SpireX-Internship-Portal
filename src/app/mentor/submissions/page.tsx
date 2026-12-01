import {
  SubmissionVerifier,
  type MentorSubmissionItem,
} from "@/components/mentor/submission-verifier";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function MentorSubmissionsPage() {
  await requireRole(["mentor"]);
  const supabase = await createClient();

  const { data: submissions } = await supabase
    .from("submissions")
    .select(
      "*, student:students(intern_id, profile:profiles(full_name)), task:tasks(task_number, title), submission_files(id, file_name, storage_path), submission_feedback(id, decision, comment, created_at)",
    )
    .order("submitted_at", { ascending: false });

  const items: MentorSubmissionItem[] = (submissions ?? []).map((s) => {
    const st = s.student as { intern_id?: string; profile?: { full_name?: string } } | null;
    const tk = s.task as { task_number?: number; title?: string } | null;
    return {
      id: s.id,
      github_url: s.github_url,
      comments: s.comments,
      status: s.status,
      attempt_number: s.attempt_number,
      submitted_at: s.submitted_at,
      student_name: st?.profile?.full_name ?? "Student",
      intern_id: st?.intern_id ?? "",
      task_number: tk?.task_number ?? 0,
      task_title: tk?.title ?? "Task",
      files: (s.submission_files ?? []) as Array<{
        id: string;
        file_name: string;
        storage_path: string;
      }>,
      feedback: (s.submission_feedback ?? []) as Array<{
        id: string;
        decision: string;
        comment: string;
        created_at: string;
      }>,
    };
  });

  return <SubmissionVerifier items={items} />;
}
