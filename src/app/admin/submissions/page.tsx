import {
  SubmissionVerifier,
  type MentorSubmissionItem,
} from "@/components/mentor/submission-verifier";
import { createClient } from "@/lib/supabase/server";
import { unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminSubmissionsPage() {
  const supabase = await createClient();

  const { data: submissions } = await supabase
    .from("submissions")
    .select(
      "*, student:students(intern_id, profile:profiles(full_name)), task:tasks(task_number, title), submission_files(id, file_name, storage_path), submission_feedback(id, decision, comment, created_at)",
    )
    .order("submitted_at", { ascending: false });

  const items: MentorSubmissionItem[] = (submissions ?? []).map((s) => {
    const st = unwrapRelation(s.student);
    const stProfile = st ? unwrapRelation(st.profile) : null;
    const tk = unwrapRelation(s.task);
    return {
      id: s.id,
      github_url: s.github_url,
      comments: s.comments,
      status: s.status,
      attempt_number: s.attempt_number,
      submitted_at: s.submitted_at,
      student_name: String(stProfile?.full_name ?? "Student"),
      intern_id: String(st?.intern_id ?? ""),
      task_number: Number(tk?.task_number ?? 0),
      task_title: String(tk?.title ?? "Task"),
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

  return (
    <div className="space-y-2">
      <SubmissionVerifier items={items} />
    </div>
  );
}
