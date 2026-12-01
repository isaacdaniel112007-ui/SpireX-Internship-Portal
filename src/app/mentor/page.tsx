import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Presentation,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import { StatCard } from "@/components/layout/stat-card";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorDashboardPage() {
  const ctx = await requireRole(["mentor"]);
  const supabase = await createClient();
  const mentorId = ctx.mentor?.id;

  if (!mentorId) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-slate-600">
          Mentor profile is not linked yet. Contact your administrator.
        </CardContent>
      </Card>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  const [
    { data: allocations },
    { data: tasks },
    { data: submissions },
    { data: ppts },
    { data: meetings },
  ] = await Promise.all([
    supabase
      .from("mentor_students")
      .select("student_id")
      .eq("mentor_id", mentorId)
      .eq("is_active", true),
    supabase.from("tasks").select("id, is_published").eq("mentor_id", mentorId),
    supabase
      .from("submissions")
      .select(
        "id, status, submitted_at, student:students(intern_id, profile:profiles(full_name)), task:tasks(task_number, title)",
      )
      .order("submitted_at", { ascending: false }),
    supabase.from("ppt_submissions").select("id, status"),
    supabase
      .from("meetings")
      .select("id, title, meeting_date, start_time, end_time, meeting_link")
      .eq("mentor_id", mentorId)
      .eq("meeting_date", todayStr)
      .neq("status", "cancelled"),
  ]);

  const assignedCount = allocations?.length ?? 0;
  const publishedTasksCount = (tasks ?? []).filter((t) => t.is_published).length;
  const pendingSubmissions = (submissions ?? []).filter((s) =>
    ["submitted", "under_review"].includes(s.status),
  ).length;
  const approvedSubmissions = (submissions ?? []).filter((s) => s.status === "approved").length;
  const rejectedSubmissions = (submissions ?? []).filter((s) =>
    ["rejected", "resubmission_required"].includes(s.status),
  ).length;
  const pendingPpts = (ppts ?? []).filter((p) =>
    ["submitted", "under_review"].includes(p.status),
  ).length;
  const todaysMeetings = meetings ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Mentor Dashboard</h1>
          <p className="text-sm text-slate-500">
            Manage daily tasks, review intern submissions, verify weekly PPTs, and host meetings.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/mentor/submissions">Review Submissions</Link>
          </Button>
          <Button variant="primary" asChild>
            <Link href="/mentor/tasks/create">Create Daily Task</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Assigned Students" value={assignedCount} icon={Users} accent="navy" />
        <StatCard
          title="Tasks Published"
          value={publishedTasksCount}
          icon={ClipboardList}
          accent="royal"
        />
        <StatCard
          title="Pending Submissions"
          value={pendingSubmissions}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Approved Submissions"
          value={approvedSubmissions}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Rejected / Resubmit"
          value={rejectedSubmissions}
          icon={XCircle}
          accent="rose"
        />
        <StatCard
          title="Pending PPT Reviews"
          value={pendingPpts}
          icon={Presentation}
          accent="amber"
        />
        <StatCard
          title="Today's Meetings"
          value={todaysMeetings.length}
          icon={Video}
          accent="royal"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Submissions</CardTitle>
            <Link
              href="/mentor/submissions"
              className="text-xs font-medium text-[#1d4ed8] hover:underline"
            >
              Verify all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {(submissions ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No student submissions yet.</p>
            ) : (
              (submissions ?? []).slice(0, 6).map((s) => {
                const st = s.student as {
                  intern_id?: string;
                  profile?: { full_name?: string };
                } | null;
                const tk = s.task as { task_number?: number; title?: string } | null;
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0f2942]">
                        {st?.profile?.full_name} · Task #{tk?.task_number}
                      </p>
                      <p className="text-xs text-slate-500">
                        {tk?.title} · {formatDateTime(s.submitted_at)}
                      </p>
                    </div>
                    <Badge variant={statusToBadgeVariant(s.status)}>
                      {formatStatusLabel(s.status)}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Today&apos;s Meetings</CardTitle>
            <Link
              href="/mentor/meetings"
              className="text-xs font-medium text-[#1d4ed8] hover:underline"
            >
              Manage schedule
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {todaysMeetings.length === 0 ? (
              <p className="text-sm text-slate-500">No meetings scheduled for today.</p>
            ) : (
              todaysMeetings.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#0f2942]">{m.title}</p>
                    <p className="text-xs text-slate-500">
                      {m.start_time.slice(0, 5)} – {m.end_time.slice(0, 5)}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <a href={m.meeting_link} target="_blank" rel="noopener noreferrer">
                      Open Link
                    </a>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
