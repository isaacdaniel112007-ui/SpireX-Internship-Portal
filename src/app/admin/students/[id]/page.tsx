import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, CheckCircle2, Clock } from "lucide-react";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { computeStudentEligibilityFromDb } from "@/lib/certificate-service";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: student } = await supabase
    .from("students")
    .select("*, profile:profiles(*), internship:internships(*)")
    .eq("id", id)
    .maybeSingle();

  if (!student) notFound();

  const [eligibilityData, { data: assignments }, { data: ppts }, { data: cert }] = await Promise.all([
    computeStudentEligibilityFromDb(id),
    supabase
      .from("task_assignments")
      .select("*, task:tasks(task_number, title, deadline)")
      .eq("student_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("ppt_submissions")
      .select("*")
      .eq("student_id", id)
      .order("week_number", { ascending: true }),
    supabase
      .from("certificates")
      .select("*")
      .eq("student_id", id)
      .eq("is_revoked", false)
      .maybeSingle(),
  ]);

  const profile = student.profile as { full_name?: string; email?: string; phone?: string } | null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/students">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-[#0f2942]">{profile?.full_name}</h1>
            <p className="text-sm text-slate-500">
              {student.intern_id} · {student.domain} · {student.college_name}
            </p>
          </div>
        </div>
        <Badge variant={statusToBadgeVariant(student.status)}>
          {formatStatusLabel(student.status)}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Task Completion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[#0f2942]">
                {eligibilityData.eligibility.completionPercentage}%
              </span>
              <span className="text-xs text-slate-500">
                {eligibilityData.eligibility.approvedTasksCount}/
                {eligibilityData.eligibility.requiredTasks} tasks approved
              </span>
            </div>
            <Progress value={eligibilityData.eligibility.completionPercentage} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Attendance & Weekly PPTs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              Attendance:{" "}
              <span className="font-semibold text-[#0f2942]">
                {eligibilityData.eligibility.attendancePercentage}%
              </span>{" "}
              ({eligibilityData.eligibility.attendedMeetingsCount}/
              {eligibilityData.eligibility.totalMeetingsCount} meetings)
            </p>
            <p>
              Approved PPTs:{" "}
              <span className="font-semibold text-[#0f2942]">
                {eligibilityData.eligibility.approvedPptCount}/
                {eligibilityData.eligibility.requiredPptCount}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Certificate Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {cert ? (
              <div className="flex items-center gap-2 text-emerald-700">
                <Award className="h-4 w-4" />
                <span className="font-mono text-xs font-semibold">{cert.certificate_code}</span>
              </div>
            ) : eligibilityData.eligibility.eligible ? (
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>Eligible for issuance</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-amber-700">
                <Clock className="h-4 w-4" />
                <span>Requirements in progress</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Assigned Task Progress</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task #</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(assignments ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-slate-500">
                    No tasks assigned yet.
                  </TableCell>
                </TableRow>
              ) : (
                (assignments ?? []).map((a) => {
                  const task = a.task as { task_number?: number; title?: string; deadline?: string } | null;
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="font-semibold">Task {task?.task_number}</TableCell>
                      <TableCell>{task?.title}</TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(task?.deadline)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusToBadgeVariant(a.status)}>
                          {formatStatusLabel(a.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly PPT Submissions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Week</TableHead>
                <TableHead>Task Range</TableHead>
                <TableHead>File</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(ppts ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-slate-500">
                    No weekly PPTs uploaded yet.
                  </TableCell>
                </TableRow>
              ) : (
                (ppts ?? []).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-semibold">Week {p.week_number}</TableCell>
                    <TableCell>
                      Tasks {p.task_range_start}–{p.task_range_end}
                    </TableCell>
                    <TableCell className="text-xs">{p.file_name}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(p.submitted_at)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusToBadgeVariant(p.status)}>
                        {formatStatusLabel(p.status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
