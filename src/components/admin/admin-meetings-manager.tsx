"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pencil,
  Play,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

export interface AdminMeetingRow {
  id: string;
  title: string;
  description: string | null;
  meeting_date: string;
  start_time: string;
  end_time: string;
  platform: "google_meet" | "zoom" | "teams" | "other";
  meeting_link: string;
  status: string;
  audience_type: string;
  host_name: string;
  attendance_present: number;
  attendance_total: number;
}

export function AdminMeetingsManager({
  meetings,
  internships,
  students,
  mentors,
}: {
  meetings: AdminMeetingRow[];
  internships: Array<{ id: string; title: string }>;
  students: Array<{ id: string; intern_id: string; full_name: string }>;
  mentors: Array<{ id: string; full_name: string; specialization: string }>;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMeetingRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    meetingDate: new Date().toISOString().slice(0, 10),
    startTime: "10:00",
    endTime: "11:00",
    platform: "google_meet" as "google_meet" | "zoom" | "teams" | "other",
    meetingLink: "",
    audienceType: "cohort" as
      | "cohort"
      | "selected_students"
      | "mentors"
      | "all_students",
    internshipId: internships[0]?.id ?? "",
    studentIds: [] as string[],
    mentorIds: [] as string[],
  });

  function toggleId(id: string, list: string[], setter: (next: string[]) => void) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to schedule meeting");
        return;
      }
      toast.success("Meeting scheduled and invitations sent.");
      setCreateOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/meetings/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editing.title,
          description: editing.description,
          meetingDate: editing.meeting_date,
          startTime: editing.start_time.slice(0, 5),
          endTime: editing.end_time.slice(0, 5),
          platform: editing.platform,
          meetingLink: editing.meeting_link,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update meeting");
        return;
      }
      toast.success("Meeting updated.");
      setEditing(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function conductMeeting(m: AdminMeetingRow) {
    window.open(m.meeting_link, "_blank", "noopener,noreferrer");
    if (m.status === "scheduled") {
      await fetch(`/api/meetings/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "in_progress" }),
      });
      toast.success("Meeting launched via external link and marked In Progress.");
      router.refresh();
    }
  }

  async function setStatus(id: string, status: "completed" | "cancelled") {
    const res = await fetch(`/api/meetings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(`Meeting marked as ${status}.`);
      router.refresh();
    }
  }

  async function deleteMeeting(m: AdminMeetingRow) {
    if (!window.confirm(`Delete meeting "${m.title}"?`)) return;
    const res = await fetch(`/api/meetings/${m.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Meeting deleted.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Meeting Management</h1>
          <p className="text-sm text-slate-500">
            Schedule and conduct external Google Meet or Zoom sessions for cohorts, students, or
            mentors.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button variant="primary">
              <Plus className="h-4 w-4" />
              Schedule Meeting
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Schedule Meeting</DialogTitle>
              <DialogDescription>
                Uses your external Google Meet, Zoom, or Teams link.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1">
                <Label>Meeting Title</Label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    required
                    value={form.meetingDate}
                    onChange={(e) => setForm({ ...form, meetingDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    required
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>End Time</Label>
                  <Input
                    type="time"
                    required
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Platform</Label>
                  <Select
                    value={form.platform}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        platform: e.target.value as "google_meet" | "zoom" | "teams" | "other",
                      })
                    }
                  >
                    <option value="google_meet">Google Meet</option>
                    <option value="zoom">Zoom</option>
                    <option value="teams">Microsoft Teams</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>External Meeting Link</Label>
                  <Input
                    type="url"
                    required
                    placeholder="https://meet.google.com/..."
                    value={form.meetingLink}
                    onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Participants</Label>
                  <Select
                    value={form.audienceType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        audienceType: e.target.value as
                          | "cohort"
                          | "selected_students"
                          | "mentors"
                          | "all_students",
                      })
                    }
                  >
                    <option value="cohort">Entire Internship Cohort</option>
                    <option value="selected_students">Individual / Selected Students</option>
                    <option value="mentors">Mentors</option>
                    <option value="all_students">All Active Students</option>
                  </Select>
                </div>

                {form.audienceType === "cohort" && (
                  <div className="space-y-1">
                    <Label>Cohort</Label>
                    <Select
                      value={form.internshipId}
                      onChange={(e) => setForm({ ...form, internshipId: e.target.value })}
                    >
                      {internships.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>

              {form.audienceType === "selected_students" && (
                <div className="space-y-1">
                  <Label>Select Students ({form.studentIds.length} chosen)</Label>
                  <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                    {students.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.studentIds.includes(s.id)}
                          onChange={() =>
                            toggleId(s.id, form.studentIds, (v) =>
                              setForm({ ...form, studentIds: v }),
                            )
                          }
                        />
                        <span>
                          {s.full_name} ({s.intern_id})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {form.audienceType === "mentors" && (
                <div className="space-y-1">
                  <Label>Select Mentors (leave unchecked for all active mentors)</Label>
                  <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                    {mentors.map((m) => (
                      <label key={m.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.mentorIds.includes(m.id)}
                          onChange={() =>
                            toggleId(m.id, form.mentorIds, (v) =>
                              setForm({ ...form, mentorIds: v }),
                            )
                          }
                        />
                        <span>
                          {m.full_name} ({m.specialization})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <Label>Meeting Agenda / Instructions</Label>
                <Textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Schedule Meeting
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Meetings & History ({meetings.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title & Instructions</TableHead>
                <TableHead>Host</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Audience</TableHead>
                <TableHead>Attendance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {meetings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                    No meetings scheduled yet.
                  </TableCell>
                </TableRow>
              ) : (
                meetings.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="max-w-xs">
                      <p className="font-medium text-slate-900">{m.title}</p>
                      {m.description && (
                        <p className="text-xs text-slate-500 line-clamp-1">{m.description}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{m.host_name}</TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDate(m.meeting_date)} · {m.start_time.slice(0, 5)}–
                      {m.end_time.slice(0, 5)}
                    </TableCell>
                    <TableCell className="text-xs capitalize">
                      {m.audience_type.replaceAll("_", " ")}
                    </TableCell>
                    <TableCell className="text-xs">
                      {m.attendance_present} present / {m.attendance_total} logged
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusToBadgeVariant(m.status)}>
                        {formatStatusLabel(m.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {m.status !== "cancelled" && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => conductMeeting(m)}
                            title="Launch external meeting link"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Conduct
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditing(m)}
                          title="Edit meeting"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {["scheduled", "in_progress"].includes(m.status) && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setStatus(m.id, "completed")}
                              title="Mark Completed"
                            >
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setStatus(m.id, "cancelled")}
                              title="Cancel Meeting"
                            >
                              <XCircle className="h-4 w-4 text-amber-600" />
                            </Button>
                          </>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => deleteMeeting(m)}
                          title="Delete meeting"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Meeting</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleEdit} className="space-y-4">
              <div className="space-y-1">
                <Label>Title</Label>
                <Input
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={editing.meeting_date}
                    onChange={(e) => setEditing({ ...editing, meeting_date: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Start</Label>
                  <Input
                    type="time"
                    value={editing.start_time.slice(0, 5)}
                    onChange={(e) => setEditing({ ...editing, start_time: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>End</Label>
                  <Input
                    type="time"
                    value={editing.end_time.slice(0, 5)}
                    onChange={(e) => setEditing({ ...editing, end_time: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Meeting Link</Label>
                <Input
                  type="url"
                  value={editing.meeting_link}
                  onChange={(e) => setEditing({ ...editing, meeting_link: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Instructions</Label>
                <Textarea
                  rows={2}
                  value={editing.description ?? ""}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
