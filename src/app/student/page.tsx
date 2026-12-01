import Link from "next/link";
import {
  Award,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Hourglass,
  Percent,
  Presentation,
  Video,
} from "lucide-react";
import { StatCard } from "@/components/layout/stat-card";
import { AiAssistantWidget } from "@/components/student/ai-assistant-widget";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireRole } from "@/lib/auth";
import { computeStudentEligibilityFromDb } from "@/lib/certificate-service";
import { createClient } from "@/lib/supabase/server";
import { formatDate, unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();
  const student = ctx.student;

  if (!student) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-slate-600">
          Student profile record not found. Contact your administrator.
        </CardContent>
      </Card>
    );
  }

  const [
    eligData,
    { data: mentorLink },
    { data: assignments },
    { data: ppts },
    { data: meetings },
    { data: settings },
  ] = await Promise.all([
    computeStudentEligibilityFromDb(student.id),
    supabase
      .from("mentor_students")
      .select("mentor:mentors(specialization, profile:profiles(full_name, email))")
      .eq("student_id", student.id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("task_assignments")
      .select("id, status, task:tasks(id, task_number, title, deadline)")
      .eq("student_id", student.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("ppt_submissions")
      .select("id, status, week_number")
      .eq("student_id", student.id),
    supabase
      .from("meetings")
      .select("*")
      .eq("is_published", true)
      .eq("status", "scheduled")
      .gte("meeting_date", new Date().toISOString().slice(0, 10))
      .order("meeting_date", { ascending: true }),
    supabase.from("internship_settings").select("ai_assistant_enabled").limit(1).maybeSingle(),
  ]);

  const totalAssigned = assignments?.length ?? 0;
  const completedTasks = eligData.eligibility.approvedTasksCount;
  const underReview = (assignments ?? []).filter((a) =>
    ["submitted", "under_review"].includes(a.status),
  ).length;
  const pendingTasks = (assignments ?? []).filter((a) =>
    ["not_submitted", "rejected", "resubmission_required"].includes(a.status),
  ).length;

  const mentorProfile = (
    mentorLink?.mentor as { profile?: { full_name?: string; email?: string } } | null
  )?.profile;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">
            Welcome, {ctx.profile.full_name}
          </h1>
          <p className="text-sm text-slate-500">
            Intern ID: <span className="font-mono font-semibold text-[#0f2942]">{student.intern_id}</span>{" "}
            · {student.domain} · Mentor: {mentorProfile?.full_name ?? "Pending Allocation"}
          </p>
        </div>
        <Button variant="primary" asChild>
          <Link href="/student/tasks">View Daily Tasks</Link>
        </Button>
      </div>

      {/* 9 Dashboard Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard title="Assigned Tasks" value={totalAssigned} icon={ClipboardList} accent="navy" />
        <StatCard title="Completed Tasks" value={completedTasks} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Pending Tasks" value={pendingTasks} icon={Clock} accent="amber" />
        <StatCard title="Under Review" value={underReview} icon={Hourglass} accent="royal" />
        <StatCard
          title="Completion"
          value={`${eligData.eligibility.completionPercentage}%`}
          icon={Percent}
          accent="navy"
        />
        <StatCard
          title="Upcoming Meetings"
          value={meetings?.length ?? 0}
          icon={Video}
          accent="royal"
        />
        <StatCard
          title="Attendance"
          value={`${eligData.eligibility.attendancePercentage}%`}
          icon={CalendarCheck}
          accent="emerald"
        />
        <StatCard
          title="Approved PPTs"
          value={`${eligData.eligibility.approvedPptCount}/${eligData.eligibility.requiredPptCount}`}
          subtitle={`${ppts?.length ?? 0} uploaded`}
          icon={Presentation}
          accent="navy"
        />
        <StatCard
          title="Certificate"
          value={eligData.eligibility.eligible ? "Eligible" : "In Progress"}
          icon={Award}
          accent={eligData.eligibility.eligible ? "emerald" : "amber"}
        />
      </div>

      {/* Overview Progress Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Internship Progress & Tenure</CardTitle>
              <CardDescription>
                {formatDate(student.start_date)} – {formatDate(student.end_date)} ·{" "}
                {eligData.eligibility.approvedTasksCount}/{eligData.eligibility.requiredTasks}{" "}
                required tasks approved
              </CardDescription>
            </div>
            <Badge variant={eligData.eligibility.eligible ? "success" : "primary"}>
              {eligData.eligibility.completionPercentage}% Complete
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={eligData.eligibility.completionPercentage} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Task Updates</CardTitle>
            <Link href="/student/tasks" className="text-xs font-medium text-[#1d4ed8] hover:underline">
              All tasks
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {(assignments ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No published tasks assigned yet.</p>
            ) : (
              (assignments ?? []).slice(0, 5).map((a) => {
                const tk = unwrapRelation(a.task) as {
                  id: string;
                  task_number: number;
                  title: string;
                  deadline: string | null;
                } | null;
                return (
                  <Link
                    key={a.id}
                    href={`/student/tasks/${tk?.id}`}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-3 transition-colors hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0f2942]">
                        Task #{tk?.task_number}: {tk?.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        Deadline: {formatDate(tk?.deadline)}
                      </p>
                    </div>
                    <Badge variant={statusToBadgeVariant(a.status)}>
                      {formatStatusLabel(a.status)}
                    </Badge>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Upcoming Meetings</CardTitle>
            <Link
              href="/student/meetings"
              className="text-xs font-medium text-[#1d4ed8] hover:underline"
            >
              View schedule
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {(meetings ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No upcoming meetings scheduled.</p>
            ) : (
              (meetings ?? []).slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#0f2942]">{m.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatDate(m.meeting_date)} · {m.start_time.slice(0, 5)}–
                      {m.end_time.slice(0, 5)}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <a href={m.meeting_link} target="_blank" rel="noopener noreferrer">
                      Join Meeting
                    </a>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {settings?.ai_assistant_enabled !== false && <AiAssistantWidget />}
    </div>
  );
}
