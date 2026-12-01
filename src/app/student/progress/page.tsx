import { CheckCircle2, Clock } from "lucide-react";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireRole } from "@/lib/auth";
import { computeStudentEligibilityFromDb } from "@/lib/certificate-service";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function StudentProgressPage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();
  if (!ctx.student) return null;

  const [eligData, { data: assignments }] = await Promise.all([
    computeStudentEligibilityFromDb(ctx.student.id),
    supabase
      .from("task_assignments")
      .select("id, status, task:tasks(task_number, title)")
      .eq("student_id", ctx.student.id)
      .order("created_at", { ascending: true }),
  ]);

  const e = eligData.eligibility;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Internship Progress</h1>
        <p className="text-sm text-slate-500">
          Completion formula: (Approved Tasks / Total Required Tasks) × 100
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Overall Completion: {e.completionPercentage}%</CardTitle>
          <CardDescription>
            {e.approvedTasksCount} of {e.requiredTasks} required tasks approved ·{" "}
            {e.approvedPptCount} of {e.requiredPptCount} weekly PPTs approved ·{" "}
            {e.attendancePercentage}% meeting attendance
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Progress value={e.completionPercentage} />

          {e.eligible ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              All internship requirements are satisfied.
            </div>
          ) : (
            <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <Clock className="h-4 w-4 text-amber-600" />
                Remaining Requirements
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {e.reasons.map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Task-by-Task Tracker</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(assignments ?? []).map((a) => {
            const tk = a.task as { task_number?: number; title?: string } | null;
            return (
              <div
                key={a.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 p-3"
              >
                <div>
                  <p className="text-xs font-semibold text-[#1d4ed8]">Task #{tk?.task_number}</p>
                  <p className="mt-0.5 text-sm font-medium text-[#0f2942] line-clamp-2">
                    {tk?.title}
                  </p>
                </div>
                <div className="mt-3">
                  <Badge variant={statusToBadgeVariant(a.status)}>
                    {formatStatusLabel(a.status)}
                  </Badge>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
