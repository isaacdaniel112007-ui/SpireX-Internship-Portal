import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentTasksPage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();
  const student = ctx.student;

  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .eq("is_published", true)
    .order("task_number", { ascending: true });

  const { data: assignments } = student
    ? await supabase
        .from("task_assignments")
        .select("task_id, status")
        .eq("student_id", student.id)
    : { data: [] };

  const statusMap = new Map<string, string>();
  for (const a of assignments ?? []) {
    statusMap.set(a.task_id, a.status);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Daily Tasks</h1>
        <p className="text-sm text-slate-500">
          All published assignments from your mentor. Open each task to download reference
          materials and submit your GitHub repository & screenshots.
        </p>
      </div>

      {(tasks ?? []).length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No tasks published yet"
          description="Your mentor has not published any tasks yet. Check back soon."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(tasks ?? []).map((t) => {
            const status = statusMap.get(t.id) ?? "not_submitted";
            return (
              <Card key={t.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#1d4ed8]">
                        Task #{t.task_number} · {t.domain}
                      </p>
                      <CardTitle className="mt-1">{t.title}</CardTitle>
                    </div>
                    <Badge variant={statusToBadgeVariant(status)}>
                      {formatStatusLabel(status)}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2">{t.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">
                    Deadline: {formatDate(t.deadline)}
                  </span>
                  <Button variant="primary" size="sm" asChild>
                    <Link href={`/student/tasks/${t.id}`}>
                      {status === "approved" ? "View Task" : "Open & Submit"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
