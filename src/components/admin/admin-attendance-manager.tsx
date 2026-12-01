"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AttendanceStatus } from "@/lib/types";
import { formatDate, toCsv } from "@/lib/utils";

export function AdminAttendanceManager({
  meetings,
  students,
  existingAttendance,
  logs,
}: {
  meetings: Array<{ id: string; title: string; meeting_date: string }>;
  students: Array<{ id: string; intern_id: string; full_name: string }>;
  existingAttendance: Array<{
    meeting_id: string;
    student_id: string;
    status: AttendanceStatus;
    notes: string | null;
  }>;
  logs: Array<{
    id: string;
    student_name: string;
    intern_id: string;
    meeting_title: string;
    meeting_date: string;
    status: string;
    notes: string | null;
  }>;
}) {
  const router = useRouter();
  const [selectedMeeting, setSelectedMeeting] = useState(meetings[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  const buildInitialMap = (meetingId: string) => {
    const map: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const s of students) {
      const found = existingAttendance.find(
        (a) => a.meeting_id === meetingId && a.student_id === s.id,
      );
      map[s.id] = {
        status: found?.status ?? "present",
        notes: found?.notes ?? "",
      };
    }
    return map;
  };

  const [entries, setEntries] = useState(() => buildInitialMap(meetings[0]?.id ?? ""));

  function onMeetingChange(id: string) {
    setSelectedMeeting(id);
    setEntries(buildInitialMap(id));
  }

  async function saveAttendance() {
    if (!selectedMeeting || students.length === 0) return;
    setSaving(true);
    try {
      const records = students.map((s) => ({
        studentId: s.id,
        status: entries[s.id]?.status ?? "present",
        notes: entries[s.id]?.notes ?? "",
      }));

      const res = await fetch("/api/mentor/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingId: selectedMeeting, records }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error ?? "Failed to save attendance");
        return;
      }
      toast.success("Meeting attendance updated.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  function exportAttendanceCsv() {
    const csv = toCsv(
      ["Intern ID", "Student Name", "Meeting", "Date", "Status", "Notes"],
      logs.map((l) => [
        l.intern_id,
        l.student_name,
        l.meeting_title,
        l.meeting_date,
        l.status,
        l.notes ?? "",
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spirex-attendance-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Attendance Management</h1>
          <p className="text-sm text-slate-500">
            Manage meeting-wise student attendance without duplicates and export attendance reports.
          </p>
        </div>

        <Button variant="outline" onClick={exportAttendanceCsv}>
          <Download className="h-4 w-4" />
          Export Attendance CSV
        </Button>
      </div>

      <Tabs defaultValue="record">
        <TabsList>
          <TabsTrigger value="record">Mark / Edit Meeting Attendance</TabsTrigger>
          <TabsTrigger value="logs">All Attendance Records ({logs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="record">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Select Meeting</CardTitle>
                <CardDescription>
                  Updates existing records cleanly via unique (meeting, student) constraint.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  className="w-72"
                  value={selectedMeeting}
                  onChange={(e) => onMeetingChange(e.target.value)}
                >
                  {meetings.length === 0 && <option value="">No meetings available</option>}
                  {meetings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {formatDate(m.meeting_date)} — {m.title}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="primary"
                  disabled={!selectedMeeting || students.length === 0 || saving}
                  onClick={saveAttendance}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Attendance
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Intern ID</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {s.intern_id}
                      </TableCell>
                      <TableCell className="font-medium">{s.full_name}</TableCell>
                      <TableCell className="w-44">
                        <Select
                          value={entries[s.id]?.status ?? "present"}
                          onChange={(e) =>
                            setEntries((prev) => ({
                              ...prev,
                              [s.id]: {
                                ...prev[s.id],
                                status: e.target.value as AttendanceStatus,
                              },
                            }))
                          }
                        >
                          <option value="present">Present</option>
                          <option value="late">Late</option>
                          <option value="absent">Absent</option>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          placeholder="Remarks..."
                          value={entries[s.id]?.notes ?? ""}
                          onChange={(e) =>
                            setEntries((prev) => ({
                              ...prev,
                              [s.id]: {
                                ...prev[s.id],
                                notes: e.target.value,
                              },
                            }))
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Attendance History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Meeting</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell>
                        <p className="font-medium">{l.student_name}</p>
                        <p className="font-mono text-xs text-slate-500">{l.intern_id}</p>
                      </TableCell>
                      <TableCell className="text-xs">{l.meeting_title}</TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(l.meeting_date)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusToBadgeVariant(l.status)}>
                          {formatStatusLabel(l.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{l.notes ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
