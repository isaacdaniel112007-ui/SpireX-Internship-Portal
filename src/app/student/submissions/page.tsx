import Link from "next/link";
import { ExternalLink, FileCode } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { SignedFileButton } from "@/components/shared/signed-file-button";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentSubmissionsPage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();

  const { data: submissions } = ctx.student
    ? await supabase
        .from("submissions")
        .select(
          "*, task:tasks(id, task_number, title), submission_files(id, file_name, storage_path), submission_feedback(id, decision, comment, created_at)",
        )
        .eq("student_id", ctx.student.id)
        .order("submitted_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">My Submissions & History</h1>
        <p className="text-sm text-slate-500">
          Review every submission attempt, uploaded screenshots, and mentor feedback.
        </p>
      </div>

      {(submissions ?? []).length === 0 ? (
        <EmptyState
          icon={FileCode}
          title="No submissions yet"
          description="Open any published task from Daily Tasks to submit your GitHub repo and screenshots."
          action={
            <Button variant="primary" asChild>
              <Link href="/student/tasks">Go to Daily Tasks</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {(submissions ?? []).map((sub) => {
            const task = sub.task as { id: string; task_number: number; title: string } | null;
            const files = (sub.submission_files ?? []) as Array<{
              id: string;
              file_name: string;
              storage_path: string;
            }>;
            const feedback = (sub.submission_feedback ?? []) as Array<{
              id: string;
              decision: string;
              comment: string;
              created_at: string;
            }>;

            return (
              <Card key={sub.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle>
                        Task #{task?.task_number}: {task?.title}
                      </CardTitle>
                      <CardDescription>
                        Attempt #{sub.attempt_number} · Submitted {formatDateTime(sub.submitted_at)}
                      </CardDescription>
                    </div>
                    <Badge variant={statusToBadgeVariant(sub.status)}>
                      {formatStatusLabel(sub.status)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <a href={sub.github_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        GitHub Repo
                      </a>
                    </Button>
                    {files.map((f) => (
                      <SignedFileButton
                        key={f.id}
                        bucket="submission-screenshots"
                        path={f.storage_path}
                        label={f.file_name}
                      />
                    ))}
                  </div>

                  {feedback.map((fb) => (
                    <div key={fb.id} className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                      <span className="font-semibold">Mentor feedback:</span> {fb.comment}{" "}
                      <span className="text-slate-400">({formatDateTime(fb.created_at)})</span>
                    </div>
                  ))}

                  {["rejected", "resubmission_required"].includes(sub.status) && task?.id && (
                    <Button variant="primary" size="sm" asChild>
                      <Link href={`/student/tasks/${task.id}`}>Resubmit Task</Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
