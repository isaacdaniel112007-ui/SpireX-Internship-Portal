import { ExternalLink, Video } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentMeetingsPage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();

  const [{ data: meetings }, { data: attendance }] = await Promise.all([
    supabase
      .from("meetings")
      .select("*")
      .eq("is_published", true)
      .order("meeting_date", { ascending: false }),
    ctx.student
      ? supabase
          .from("attendance")
          .select("meeting_id, status")
          .eq("student_id", ctx.student.id)
      : { data: [] },
  ]);

  const attMap = new Map<string, string>();
  for (const a of attendance ?? []) {
    attMap.set(a.meeting_id, a.status);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Meetings</h1>
        <p className="text-sm text-slate-500">
          Join scheduled Google Meet or Zoom sessions using the link below. Attendance is verified
          and recorded by your mentor or administrator.
        </p>
      </div>

      {(meetings ?? []).length === 0 ? (
        <EmptyState
          icon={Video}
          title="No meetings scheduled yet"
          description="Upcoming standups and review calls assigned to you will appear here."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>My Scheduled Meetings ({meetings?.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title & Instructions</TableHead>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>Meeting Status</TableHead>
                  <TableHead>My Attendance</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(meetings ?? []).map((m) => {
                  const attStatus = attMap.get(m.id);
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="max-w-sm">
                        <p className="font-medium text-slate-900">{m.title}</p>
                        {m.description && (
                          <p className="mt-0.5 text-xs text-slate-500 whitespace-pre-wrap">
                            {m.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatDate(m.meeting_date)} · {m.start_time.slice(0, 5)}–
                        {m.end_time.slice(0, 5)}
                      </TableCell>
                      <TableCell className="text-xs capitalize">
                        {m.platform.replace("_", " ")}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusToBadgeVariant(m.status)}>
                          {formatStatusLabel(m.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {attStatus ? (
                          <Badge variant={statusToBadgeVariant(attStatus)}>
                            {formatStatusLabel(attStatus)}
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">Pending</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {m.status !== "cancelled" && (
                          <Button variant="primary" size="sm" asChild>
                            <a href={m.meeting_link} target="_blank" rel="noopener noreferrer">
                              Join Meeting
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
