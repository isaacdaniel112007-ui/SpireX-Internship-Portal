import {
  Award,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCode,
  Hourglass,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { StatCard } from "@/components/layout/stat-card";
import {
  AdminAnalyticsCharts,
  type AdminChartsData,
} from "@/components/charts/admin-analytics-charts";
import { createClient } from "@/lib/supabase/server";
import { calculateCompletionPercentage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const [
    { data: students },
    { data: mentors },
    { data: internships },
    { data: tasks },
    { data: assignments },
    { data: submissions },
    { data: meetings },
    { data: certificates },
    { data: allocations },
  ] = await Promise.all([
    supabase
      .from("students")
      .select("id, domain, status, internship_id, profile:profiles(full_name), internship:internships(required_tasks)"),
    supabase.from("mentors").select("id, status, profile:profiles(full_name)"),
    supabase.from("internships").select("id, status"),
    supabase.from("tasks").select("id, is_published"),
    supabase.from("task_assignments").select("id, student_id, status"),
    supabase.from("submissions").select("id, status, submitted_at"),
    supabase.from("meetings").select("id"),
    supabase.from("certificates").select("id, is_revoked").eq("is_revoked", false),
    supabase.from("mentor_students").select("mentor_id, student_id").eq("is_active", true),
  ]);

  const totalStudents = students?.length ?? 0;
  const totalMentors = mentors?.length ?? 0;
  const activeInternships = (internships ?? []).filter((i) => i.status === "active").length;
  const totalTasks = tasks?.length ?? 0;
  const completedTasks = (assignments ?? []).filter((a) => a.status === "approved").length;
  const pendingTasks = (assignments ?? []).filter((a) => a.status !== "approved").length;
  const totalSubmissions = submissions?.length ?? 0;
  const pendingVerifications = (submissions ?? []).filter((s) =>
    ["submitted", "under_review"].includes(s.status),
  ).length;
  const totalMeetings = meetings?.length ?? 0;
  const certificatesGenerated = certificates?.length ?? 0;

  // Build Chart 1: Task Completion Statistics
  const assignmentCounts = {
    Approved: 0,
    Submitted: 0,
    "Under Review": 0,
    "Resubmission Req.": 0,
    "Not Submitted": 0,
    Rejected: 0,
  };
  for (const a of assignments ?? []) {
    if (a.status === "approved") assignmentCounts.Approved += 1;
    else if (a.status === "submitted") assignmentCounts.Submitted += 1;
    else if (a.status === "under_review") assignmentCounts["Under Review"] += 1;
    else if (a.status === "resubmission_required") assignmentCounts["Resubmission Req."] += 1;
    else if (a.status === "rejected") assignmentCounts.Rejected += 1;
    else assignmentCounts["Not Submitted"] += 1;
  }

  // Build Chart 2: Monthly Activity
  const monthBuckets = new Map<string, { submissions: number; approvals: number }>();
  for (const sub of submissions ?? []) {
    const dt = new Date(sub.submitted_at);
    const label = Number.isNaN(dt.getTime())
      ? "Unknown"
      : dt.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    const curr = monthBuckets.get(label) ?? { submissions: 0, approvals: 0 };
    curr.submissions += 1;
    if (sub.status === "approved") curr.approvals += 1;
    monthBuckets.set(label, curr);
  }
  const monthlyActivity =
    monthBuckets.size > 0
      ? Array.from(monthBuckets.entries()).map(([month, counts]) => ({
          month,
          ...counts,
        }))
      : [{ month: "Current", submissions: 0, approvals: 0 }];

  // Build Chart 3: Student Performance Overview
  const studentPerformance = (students ?? []).slice(0, 8).map((st) => {
    const approved = (assignments ?? []).filter(
      (a) => a.student_id === st.id && a.status === "approved",
    ).length;
    const req = (st.internship as { required_tasks?: number } | null)?.required_tasks ?? 20;
    const name = (st.profile as { full_name?: string } | null)?.full_name ?? "Intern";
    return {
      name: name.replace(" [DEMO]", ""),
      completion: calculateCompletionPercentage(approved, req),
    };
  });

  // Build Chart 4: Mentor-Wise Student Distribution
  const mentorDistribution = (mentors ?? []).map((m) => {
    const count = (allocations ?? []).filter((al) => al.mentor_id === m.id).length;
    const name = (m.profile as { full_name?: string } | null)?.full_name ?? "Mentor";
    return { mentor: name.replace(" [DEMO]", ""), students: count };
  });

  // Build Chart 5: Submission Approval Statistics
  const submissionStatusBuckets = new Map<string, number>();
  for (const sub of submissions ?? []) {
    submissionStatusBuckets.set(sub.status, (submissionStatusBuckets.get(sub.status) ?? 0) + 1);
  }
  const submissionApprovalStats =
    submissionStatusBuckets.size > 0
      ? Array.from(submissionStatusBuckets.entries()).map(([status, value]) => ({
          status: status.replaceAll("_", " "),
          value,
        }))
      : [{ status: "No submissions yet", value: 1 }];

  const chartData: AdminChartsData = {
    taskCompletionStats: Object.entries(assignmentCounts).map(([name, count]) => ({
      name,
      count,
    })),
    monthlyActivity,
    studentPerformance,
    mentorDistribution,
    submissionApprovalStats,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0f2942]">Admin Dashboard</h1>
        <p className="text-sm text-slate-500">
          Organization-wide internship metrics, task verifications, and cohort analytics.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Total Students" value={totalStudents} icon={Users} accent="navy" />
        <StatCard title="Total Mentors" value={totalMentors} icon={UserCheck} accent="royal" />
        <StatCard title="Active Internships" value={activeInternships} icon={Briefcase} accent="emerald" />
        <StatCard title="Total Tasks" value={totalTasks} icon={ClipboardList} accent="navy" />
        <StatCard title="Completed Tasks" value={completedTasks} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Pending Tasks" value={pendingTasks} icon={Clock} accent="amber" />
        <StatCard title="Total Submissions" value={totalSubmissions} icon={FileCode} accent="royal" />
        <StatCard title="Pending Verifications" value={pendingVerifications} icon={Hourglass} accent="rose" />
        <StatCard title="Total Meetings" value={totalMeetings} icon={Video} accent="navy" />
        <StatCard title="Certificates Issued" value={certificatesGenerated} icon={Award} accent="emerald" />
      </div>

      <AdminAnalyticsCharts data={chartData} />
    </div>
  );
}
