"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AttendanceStatus } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface MeetingOption {
  id: string;
  title: string;
  meeting_date: string;
}

interface StudentRow {
  id: string;
  intern_id: string;
  full_name: string;
}

export function AttendanceMarker({
  meetings,
  students,
  existingAttendance,
}: {
  meetings: MeetingOption[];
  students: StudentRow[];
  existingAttendance: Array<{
    meeting_id: string;
    student_id: string;
    status: AttendanceStatus;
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

      toast.success("Meeting attendance recorded.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Meeting Attendance</h1>
          <p className="text-sm text-slate-500">
            Record verified Present, Late, or Absent status manually for each meeting.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-72">
            <Label className="sr-only">Select Meeting</Label>
            <Select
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
          </div>
          <Button
            variant="primary"
            disabled={!selectedMeeting || students.length === 0 || saving}
            onClick={saveAttendance}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Attendance
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Assigned Students ({students.length})</CardTitle>
          <CardDescription>
            Students are not marked present automatically upon clicking Join Meeting.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Intern ID</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead>Attendance Status</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-slate-500">
                    No assigned students found.
                  </TableCell>
                </TableRow>
              ) : (
                students.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs font-semibold text-[#0f2942]">
                      {s.intern_id}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">{s.full_name}</TableCell>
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
                        placeholder="Optional note..."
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
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
