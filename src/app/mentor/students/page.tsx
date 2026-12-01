import Link from "next/link";
import { Eye } from "lucide-react";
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
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { calculateCompletionPercentage, unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorStudentsPage() {
  const ctx = await requireRole(["mentor"]);
  const supabase = await createClient();
  const mentorId = ctx.mentor?.id;

  const { data: allocations } = mentorId
    ? await supabase
        .from("mentor_students")
        .select(
          "student:students(id, intern_id, domain, status, profile:profiles(full_name, email), internship:internships(required_tasks))",
        )
        .eq("mentor_id", mentorId)
        .eq("is_active", true)
    : { data: [] };

  const students = (allocations ?? [])
    .map((a) => unwrapRelation(a.student))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({
      id: String(s.id),
      intern_id: String(s.intern_id),
      domain: String(s.domain),
      status: String(s.status),
      profile: unwrapRelation(s.profile) as { full_name: string; email: string } | null,
      internship: unwrapRelation(s.internship) as { required_tasks: number } | null,
    }));

  const studentIds = students.map((s) => s.id);
  const { data: assignments } =
    studentIds.length > 0
      ? await supabase
          .from("task_assignments")
          .select("student_id, status")
          .in("student_id", studentIds)
      : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">My Assigned Students</h1>
        <p className="text-sm text-slate-500">
          Track task completion and inspect individual intern progress.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Assigned Interns ({students.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Intern ID</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Assigned Tasks</TableHead>
                <TableHead>Completed</TableHead>
                <TableHead>Pending</TableHead>
                <TableHead>Completion %</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                    No students assigned to you yet.
                  </TableCell>
                </TableRow>
              ) : (
                students.map((st) => {
                  const list = (assignments ?? []).filter((a) => a.student_id === st.id);
                  const completed = list.filter((a) => a.status === "approved").length;
                  const pending = list.length - completed;
                  const reqTasks = st.internship?.required_tasks ?? 20;
                  const pct = calculateCompletionPercentage(completed, reqTasks);

                  return (
                    <TableRow key={st.id}>
                      <TableCell className="font-mono text-xs font-semibold text-[#0f2942]">
                        {st.intern_id}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-900">{st.profile?.full_name}</p>
                        <p className="text-xs text-slate-500">{st.profile?.email}</p>
                      </TableCell>
                      <TableCell className="text-xs">{st.domain}</TableCell>
                      <TableCell className="text-xs">{list.length}</TableCell>
                      <TableCell className="text-xs font-semibold text-emerald-700">
                        {completed}
                      </TableCell>
                      <TableCell className="text-xs text-amber-700">{pending}</TableCell>
                      <TableCell className="w-36">
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-[#0f2942]">{pct}%</span>
                          <Progress value={pct} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/mentor/students/${st.id}`}>
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
