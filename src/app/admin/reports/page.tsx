import { createClient } from "@/lib/supabase/server";
import { computeStudentEligibilityFromDb } from "@/lib/certificate-service";
import { ReportsViewer, type ReportDataset } from "@/components/admin/reports-viewer";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const supabase = await createClient();

  const [
    { data: students },
    { data: mentors },
    { data: allocations },
    { data: tasks },
    { data: assignments },
    { data: ppts },
    { data: attendance },
  ] = await Promise.all([
    supabase.from("students").select("id, intern_id, domain, status, profile:profiles(full_name)"),
    supabase.from("mentors").select("id, employee_code, specialization, profile_id, profile:profiles(full_name)"),
    supabase.from("mentor_students").select("mentor_id, student_id").eq("is_active", true),
    supabase.from("tasks").select("id, task_number, title, domain, is_published"),
    supabase.from("task_assignments").select("task_id, student_id, status"),
    supabase.from("ppt_submissions").select("student_id, week_number, status, file_name"),
    supabase.from("attendance").select("student_id, status"),
  ]);

  const eligibilityRows = await Promise.all(
    (students ?? []).map((s) => computeStudentEligibilityFromDb(s.id)),
  );

  const datasets: ReportDataset[] = [
    {
      key: "student-progress",
      label: "Individual Student Progress",
      description: "Approved tasks, completion percentage, and current status per intern.",
      headers: ["Intern ID", "Name", "Domain", "Approved Tasks", "Required", "Completion %"],
      rows: eligibilityRows.map((e) => [
        e.internId,
        e.studentName,
        e.domain,
        e.eligibility.approvedTasksCount,
        e.eligibility.requiredTasks,
        `${e.eligibility.completionPercentage}%`,
      ]),
    },
    {
      key: "mentor-performance",
      label: "Mentor Performance",
      description: "Assigned intern count and tasks authored by each mentor.",
      headers: ["Employee Code", "Mentor Name", "Specialization", "Assigned Students"],
      rows: (mentors ?? []).map((m) => [
        m.employee_code,
        (m.profile as { full_name?: string } | null)?.full_name ?? "Mentor",
        m.specialization,
        (allocations ?? []).filter((a) => a.mentor_id === m.id).length,
      ]),
    },
    {
      key: "task-completion",
      label: "Task Completion Report",
      description: "Published tasks and number of approved student submissions.",
      headers: ["Task #", "Title", "Domain", "Status", "Approved", "Total Assigned"],
      rows: (tasks ?? []).map((t) => {
        const list = (assignments ?? []).filter((a) => a.task_id === t.id);
        return [
          t.task_number,
          t.title,
          t.domain,
          t.is_published ? "Published" : "Draft",
          list.filter((a) => a.status === "approved").length,
          list.length,
        ];
      }),
    },
    {
      key: "attendance",
      label: "Attendance Report",
      description: "Meeting attendance summary per intern.",
      headers: ["Intern ID", "Student Name", "Attended", "Total Meetings", "Attendance %"],
      rows: eligibilityRows.map((e) => [
        e.internId,
        e.studentName,
        e.eligibility.attendedMeetingsCount,
        e.eligibility.totalMeetingsCount,
        `${e.eligibility.attendancePercentage}%`,
      ]),
    },
    {
      key: "ppt-submissions",
      label: "Weekly PPT Submissions",
      description: "Status of uploaded weekly PowerPoint presentations.",
      headers: ["Student", "Week #", "File Name", "Verification Status"],
      rows: (ppts ?? []).map((p) => {
        const st = (students ?? []).find((s) => s.id === p.student_id);
        const name = (st?.profile as { full_name?: string } | null)?.full_name ?? "Intern";
        return [name, p.week_number, p.file_name, p.status];
      }),
    },
    {
      key: "certificate-eligibility",
      label: "Certificate Eligibility Report",
      description: "Readiness of every intern for official SpireX Foundation certification.",
      headers: ["Intern ID", "Student Name", "Eligible", "Completion %", "Attendance %", "Notes"],
      rows: eligibilityRows.map((e) => [
        e.internId,
        e.studentName,
        e.eligibility.eligible ? "Yes" : "No",
        `${e.eligibility.completionPercentage}%`,
        `${e.eligibility.attendancePercentage}%`,
        e.eligibility.reasons.join("; ") || "All requirements satisfied",
      ]),
    },
    {
      key: "overall-summary",
      label: "Overall Internship Performance",
      description: "Cohort-level summary across attendance records and active interns.",
      headers: ["Metric", "Value"],
      rows: [
        ["Total Interns", students?.length ?? 0],
        ["Total Mentors", mentors?.length ?? 0],
        ["Total Tasks", tasks?.length ?? 0],
        ["Total Approved Task Assignments", (assignments ?? []).filter((a) => a.status === "approved").length],
        ["Total Attendance Records", attendance?.length ?? 0],
        ["Certificate-Eligible Interns", eligibilityRows.filter((e) => e.eligibility.eligible).length],
      ],
    },
  ];

  return <ReportsViewer datasets={datasets} />;
}
