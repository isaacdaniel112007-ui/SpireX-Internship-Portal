import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { SignedFileButton } from "@/components/shared/signed-file-button";
import { AiAssistantWidget } from "@/components/student/ai-assistant-widget";
import { SubmitTaskForm } from "@/components/student/submit-task-form";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();

  const { data: task } = await supabase
    .from("tasks")
    .select("*, task_resources(*)")
    .eq("id", id)
    .eq("is_published", true)
    .maybeSingle();

  if (!task) notFound();

  const [{ data: assignment }, { data: submissions }, { data: settings }] = await Promise.all([
    ctx.student
      ? supabase
          .from("task_assignments")
          .select("status")
          .eq("task_id", id)
          .eq("student_id", ctx.student.id)
          .maybeSingle()
      : { data: null },
    ctx.student
      ? supabase
          .from("submissions")
          .select("*, submission_feedback(decision, comment, created_at)")
          .eq("task_id", id)
          .eq("student_id", ctx.student.id)
          .order("attempt_number", { ascending: false })
      : { data: [] },
    supabase.from("internship_settings").select("ai_assistant_enabled").limit(1).maybeSingle(),
  ]);

  const currentStatus = assignment?.status ?? "not_submitted";
  const resources = (task.task_resources ?? []) as Array<{
    id: string;
    resource_type: "pdf" | "image" | "link";
    title: string;
    url_or_path: string;
  }>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/student/tasks">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1d4ed8]">
              Task #{task.task_number} · {task.domain}
            </p>
            <h1 className="text-2xl font-bold text-[#0f2942]">{task.title}</h1>
          </div>
        </div>
        <Badge variant={statusToBadgeVariant(currentStatus)}>
          {formatStatusLabel(currentStatus)}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Instructions & Reference Materials</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm font-medium text-slate-700">{task.description}</p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm whitespace-pre-wrap text-slate-700">
            {task.instructions}
          </div>

          {resources.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Reference Files & Links
              </p>
              <div className="flex flex-wrap gap-2">
                {resources.map((r) =>
                  r.resource_type === "link" ? (
                    <Button key={r.id} variant="outline" size="sm" asChild>
                      <a href={r.url_or_path} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        {r.title}
                      </a>
                    </Button>
                  ) : (
                    <SignedFileButton
                      key={r.id}
                      bucket="task-resources"
                      path={r.url_or_path}
                      label={r.title}
                      mode={r.resource_type === "pdf" ? "download" : "open"}
                    />
                  ),
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <SubmitTaskForm
        taskId={task.id}
        taskNumber={task.task_number}
        currentStatus={currentStatus}
        defaultGithubUrl={submissions?.[0]?.github_url ?? ""}
      />

      {(submissions ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Submission Attempts & Mentor Feedback</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(submissions ?? []).map((sub) => {
              const feedback = (sub.submission_feedback ?? []) as Array<{
                decision: string;
                comment: string;
                created_at: string;
              }>;
              return (
                <div key={sub.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0f2942]">
                      Attempt #{sub.attempt_number} · {formatDateTime(sub.submitted_at)}
                    </span>
                    <Badge variant={statusToBadgeVariant(sub.status)}>
                      {formatStatusLabel(sub.status)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[#1d4ed8]">{sub.github_url}</p>
                  {feedback.map((fb, idx) => (
                    <p key={idx} className="mt-2 rounded bg-slate-50 p-2 text-slate-700">
                      <span className="font-semibold">Mentor comment:</span> {fb.comment}
                    </p>
                  ))}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {settings?.ai_assistant_enabled !== false && (
        <AiAssistantWidget
          taskContext={`Task #${task.task_number}: ${task.title}\n${task.description}\n${task.instructions}`}
        />
      )}
    </div>
  );
}
