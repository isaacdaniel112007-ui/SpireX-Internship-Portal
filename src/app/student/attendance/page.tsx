import { CalendarCheck } from "lucide-react";
import { StatCard } from "@/components/layout/stat-card";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { computeStudentEligibilityFromDb } from "@/lib/certificate-service";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentAttendancePage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();

  if (!ctx.student) return null;

  const [eligData, { data: records }] = await Promise.all([
    computeStudentEligibilityFromDb(ctx.student.id),
    supabase
      .from("attendance")
      .select("*, meeting:meetings(title, meeting_date, start_time, end_time)")
      .eq("student_id", ctx.student.id)
      .order("marked_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Attendance Record</h1>
        <p className="text-sm text-slate-500">
          Minimum {eligData.eligibility.minAttendancePercentage}% attendance is required for
          certificate eligibility.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Attendance Rate"
          value={`${eligData.eligibility.attendancePercentage}%`}
          icon={CalendarCheck}
          accent="emerald"
        />
        <StatCard
          title="Attended Meetings"
          value={eligData.eligibility.attendedMeetingsCount}
          icon={CalendarCheck}
          accent="royal"
        />
        <StatCard
          title="Total Scheduled"
          value={eligData.eligibility.totalMeetingsCount}
          icon={CalendarCheck}
          accent="navy"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Session History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Meeting</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Mentor Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(records ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-slate-500">
                    No attendance records logged yet.
                  </TableCell>
                </TableRow>
              ) : (
                (records ?? []).map((r) => {
                  const mt = r.meeting as { title?: string; meeting_date?: string } | null;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium text-slate-900">{mt?.title}</TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(mt?.meeting_date)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusToBadgeVariant(r.status)}>
                          {formatStatusLabel(r.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{r.notes ?? "—"}</TableCell>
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
