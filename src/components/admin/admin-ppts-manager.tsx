"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SignedFileButton } from "@/components/shared/signed-file-button";
import { formatDate, formatDateTime } from "@/lib/utils";

export interface PptRequirementRow {
  id: string;
  week_number: number;
  task_range_start: number;
  task_range_end: number;
  title: string;
  topic: string;
  instructions: string;
  deadline: string | null;
  audience_type: string;
  is_published: boolean;
  assigned_count: number;
  approved_count: number;
}

export interface PptSubmissionManageRow {
  id: string;
  week_number: number;
  task_range_start: number;
  task_range_end: number;
  file_name: string;
  storage_path: string;
  status: string;
  attempt_number: number;
  submitted_at: string;
  student_name: string;
  intern_id: string;
  cohort_title: string;
  feedback: Array<{ id: string; decision: string; comment: string; created_at: string }>;
  history: Array<{ id: string; new_status: string; note: string | null; created_at: string }>;
}

export function PptsConsole({
  role,
  requirements,
  submissions,
  internships,
  students,
}: {
  role: "admin" | "mentor";
  requirements: PptRequirementRow[];
  submissions: PptSubmissionManageRow[];
  internships: Array<{ id: string; title: string }>;
  students: Array<{ id: string; intern_id: string; full_name: string }>;
}) {
  const router = useRouter();
  const [reqOpen, setReqOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [reviewing, setReviewing] = useState<PptSubmissionManageRow | null>(null);
  const [decision, setDecision] = useState<"approved" | "rejected" | "resubmission_required">(
    "approved",
  );
  const [comment, setComment] = useState("");

  const [reqForm, setReqForm] = useState({
    weekNumber: (requirements[requirements.length - 1]?.week_number ?? 0) + 1,
    taskRangeStart: 1,
    taskRangeEnd: 5,
    title: "",
    topic: "",
    instructions: "",
    deadline: "",
    audienceType: role === "admin" ? "cohort" : "all_assigned",
    internshipId: internships[0]?.id ?? "",
    studentIds: [] as string[],
  });

  function toggleStudent(id: string) {
    setReqForm((prev) => ({
      ...prev,
      studentIds: prev.studentIds.includes(id)
        ? prev.studentIds.filter((x) => x !== id)
        : [...prev.studentIds, id],
    }));
  }

  async function createRequirement(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/ppts/requirements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...reqForm, isPublished: true }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create PPT requirement");
        return;
      }
      toast.success(`Week ${reqForm.weekNumber} PPT requirement created and assigned.`);
      setReqOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function deleteRequirement(id: string) {
    if (!window.confirm("Delete this PPT requirement?")) return;
    const res = await fetch(`/api/ppts/requirements/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("PPT requirement deleted.");
      router.refresh();
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/mentor/ppts/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pptId: reviewing.id,
          decision,
          comment,
        }),
      });
      const data = (await res.json()) as { error?: string; certificateIssued?: boolean };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to submit PPT review");
        return;
      }
      toast.success(
        data.certificateIssued
          ? "PPT approved and certificate auto-issued!"
          : "PPT verification recorded.",
      );
      setReviewing(null);
      setComment("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">PPT Management</h1>
          <p className="text-sm text-slate-500">
            Create weekly PPT topics and deadlines, verify uploads, and track completion.
          </p>
        </div>

        <Dialog open={reqOpen} onOpenChange={setReqOpen}>
          <DialogTrigger asChild>
            <Button variant="primary">
              <Plus className="h-4 w-4" />
              Create PPT Requirement
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Create Weekly PPT Requirement</DialogTitle>
            </DialogHeader>
            <form onSubmit={createRequirement} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Week #</Label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={reqForm.weekNumber}
                    onChange={(e) => {
                      const wk = Number(e.target.value) || 1;
                      setReqForm({
                        ...reqForm,
                        weekNumber: wk,
                        taskRangeStart: (wk - 1) * 5 + 1,
                        taskRangeEnd: wk * 5,
                      });
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Task From</Label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={reqForm.taskRangeStart}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, taskRangeStart: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Task To</Label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={reqForm.taskRangeEnd}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, taskRangeEnd: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Title</Label>
                  <Input
                    required
                    placeholder="Week 1 Architecture Review"
                    value={reqForm.title}
                    onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Deadline</Label>
                  <Input
                    type="datetime-local"
                    value={reqForm.deadline}
                    onChange={(e) => setReqForm({ ...reqForm, deadline: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Presentation Topic</Label>
                <Input
                  required
                  placeholder="System Design, API Structure & UI Walkthrough"
                  value={reqForm.topic}
                  onChange={(e) => setReqForm({ ...reqForm, topic: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label>Instructions</Label>
                <Textarea
                  required
                  rows={3}
                  placeholder="Include problem statement, architecture diagram, demo screenshots, and lessons learned..."
                  value={reqForm.instructions}
                  onChange={(e) => setReqForm({ ...reqForm, instructions: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Assign To</Label>
                  <Select
                    value={reqForm.audienceType}
                    onChange={(e) => setReqForm({ ...reqForm, audienceType: e.target.value })}
                  >
                    {role === "admin" ? (
                      <>
                        <option value="cohort">Entire Internship Cohort</option>
                        <option value="selected_students">Selected Students</option>
                        <option value="all_students">All Active Students</option>
                      </>
                    ) : (
                      <>
                        <option value="all_assigned">All Assigned Students</option>
                        <option value="selected_students">Selected Assigned Students</option>
                      </>
                    )}
                  </Select>
                </div>

                {reqForm.audienceType === "cohort" && (
                  <div className="space-y-1">
                    <Label>Cohort</Label>
                    <Select
                      value={reqForm.internshipId}
                      onChange={(e) => setReqForm({ ...reqForm, internshipId: e.target.value })}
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

              {reqForm.audienceType === "selected_students" && (
                <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {students.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reqForm.studentIds.includes(s.id)}
                        onChange={() => toggleStudent(s.id)}
                      />
                      <span>
                        {s.full_name} ({s.intern_id})
                      </span>
                    </label>
                  ))}
                </div>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setReqOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Assign PPT Requirement
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="submissions">
        <TabsList>
          <TabsTrigger value="submissions">
            PPT Submissions & Verification ({submissions.length})
          </TabsTrigger>
          <TabsTrigger value="requirements">
            Weekly Requirements ({requirements.length})
          </TabsTrigger>
          <TabsTrigger value="reports">Completion Summary</TabsTrigger>
        </TabsList>

        <TabsContent value="submissions" className="space-y-4">
          {submissions.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-slate-500">
                No weekly PPT submissions uploaded yet.
              </CardContent>
            </Card>
          ) : (
            submissions.map((sub) => (
              <Card key={sub.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle>
                        Week {sub.week_number} PPT (Tasks {sub.task_range_start}–
                        {sub.task_range_end})
                      </CardTitle>
                      <CardDescription>
                        {sub.student_name} ({sub.intern_id}) · {sub.cohort_title} · Attempt #
                        {sub.attempt_number} · {formatDateTime(sub.submitted_at)}
                      </CardDescription>
                    </div>
                    <Badge variant={statusToBadgeVariant(sub.status)}>
                      {formatStatusLabel(sub.status)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <SignedFileButton
                    bucket="ppt-files"
                    path={sub.storage_path}
                    label={sub.file_name}
                    mode="download"
                  />

                  {sub.feedback.length > 0 && (
                    <div className="space-y-1 border-t border-slate-100 pt-2">
                      <p className="text-xs font-semibold text-slate-600">Feedback</p>
                      {sub.feedback.map((fb) => (
                        <p key={fb.id} className="text-xs text-slate-600">
                          <span className="font-semibold capitalize">
                            {fb.decision.replaceAll("_", " ")}:
                          </span>{" "}
                          {fb.comment} ({formatDateTime(fb.created_at)})
                        </p>
                      ))}
                    </div>
                  )}

                  {sub.history.length > 0 && (
                    <div className="space-y-1 border-t border-slate-100 pt-2">
                      <p className="text-xs font-semibold text-slate-600">Submission History</p>
                      {sub.history.map((h) => (
                        <p key={h.id} className="text-[11px] text-slate-500">
                          {formatStatusLabel(h.new_status)} — {h.note ?? "Status updated"} (
                          {formatDateTime(h.created_at)})
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setReviewing(sub);
                        setDecision("approved");
                        setComment("Approved. Clear presentation and technical summary.");
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setReviewing(sub);
                        setDecision("resubmission_required");
                        setComment("");
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Request Resubmission
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setReviewing(sub);
                        setDecision("rejected");
                        setComment("");
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="requirements">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Week</TableHead>
                    <TableHead>Title & Topic</TableHead>
                    <TableHead>Task Range</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Approved / Assigned</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requirements.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-slate-500">
                        No PPT requirements configured yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    requirements.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-semibold text-[#0f2942]">
                          Week {r.week_number}
                        </TableCell>
                        <TableCell className="max-w-md">
                          <p className="font-medium">{r.title}</p>
                          <p className="text-xs text-slate-500">{r.topic}</p>
                        </TableCell>
                        <TableCell className="text-xs">
                          Tasks {r.task_range_start}–{r.task_range_end}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {formatDate(r.deadline)}
                        </TableCell>
                        <TableCell className="text-xs font-semibold">
                          {r.approved_count} / {r.assigned_count}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-red-600"
                            onClick={() => deleteRequirement(r.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle>PPT Completion Overview</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Total Uploaded PPTs</p>
                <p className="text-2xl font-bold text-[#0f2942]">{submissions.length}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Approved PPTs</p>
                <p className="text-2xl font-bold text-emerald-700">
                  {submissions.filter((s) => s.status === "approved").length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Pending / Needs Action</p>
                <p className="text-2xl font-bold text-amber-700">
                  {submissions.filter((s) => s.status !== "approved").length}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(reviewing)} onOpenChange={(o) => !o && setReviewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Week {reviewing?.week_number} PPT — {formatStatusLabel(decision)}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReview} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Feedback</Label>
              <Textarea
                required
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReviewing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Decision
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
