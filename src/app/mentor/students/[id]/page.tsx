import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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

export default async function MentorStudentDetailPage({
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

  const [elig, { data: assignments }] = await Promise.all([
    computeStudentEligibilityFromDb(id),
    supabase
      .from("task_assignments")
      .select("*, task:tasks(task_number, title, deadline)")
      .eq("student_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const profile = student.profile as { full_name?: string; email?: string; phone?: string } | null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" asChild>
          <Link href="/mentor/students">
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

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Completion Progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-2xl font-bold text-[#0f2942]">
              {elig.eligibility.completionPercentage}%
            </p>
            <Progress value={elig.eligibility.completionPercentage} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Weekly PPTs Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#0f2942]">
              {elig.eligibility.approvedPptCount} / {elig.eligibility.requiredPptCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Meeting Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#0f2942]">
              {elig.eligibility.attendancePercentage}%
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Task Status Breakdown</CardTitle>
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
              {(assignments ?? []).map((a) => {
                const tk = a.task as { task_number?: number; title?: string; deadline?: string } | null;
                return (
                  <TableRow key={a.id}>
                    <TableCell className="font-semibold">#{tk?.task_number}</TableCell>
                    <TableCell>{tk?.title}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(tk?.deadline)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusToBadgeVariant(a.status)}>
                        {formatStatusLabel(a.status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
