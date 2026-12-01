"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { Progress, Select } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";

export interface AdminTaskRow {
  id: string;
  task_number: number;
  title: string;
  description: string;
  instructions: string;
  domain: string;
  deadline: string | null;
  is_published: boolean;
  audience_type: string;
  mentor_name: string;
  assigned_count: number;
  approved_count: number;
  pending_count: number;
  rejected_count: number;
}

export interface StudentTaskTrackingRow {
  studentId: string;
  internId: string;
  studentName: string;
  domain: string;
  assigned: number;
  completed: number;
  pending: number;
  rejected: number;
  completionPercentage: number;
}

export function AdminTasksManager({
  tasks,
  trackingRows,
  internships,
  students,
}: {
  tasks: AdminTaskRow[];
  trackingRows: StudentTaskTrackingRow[];
  internships: Array<{ id: string; title: string; domain: string }>;
  students: Array<{ id: string; intern_id: string; full_name: string; domain: string }>;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<AdminTaskRow | null>(null);
  const [saving, setSaving] = useState(false);

  const nextTaskNumber =
    tasks.reduce((max, t) => Math.max(max, t.task_number), 0) + 1;

  const [form, setForm] = useState({
    taskNumber: nextTaskNumber,
    title: "",
    description: "",
    instructions: "",
    domain: internships[0]?.domain ?? "Full-Stack Web Development",
    internshipId: internships[0]?.id ?? "",
    deadline: "",
    resourceLinks: "",
    audienceType: "cohort" as "cohort" | "selected_students" | "all_assigned",
    studentIds: [] as string[],
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [editStudentIds, setEditStudentIds] = useState<string[]>([]);

  const filteredTasks = tasks.filter((t) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.domain.toLowerCase().includes(q) ||
      t.mentor_name.toLowerCase().includes(q)
    );
  });

  function toggleStudent(id: string, list: string[], setter: (v: string[]) => void) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleCreate(isPublished: boolean) {
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("taskNumber", String(form.taskNumber));
      fd.set("title", form.title);
      fd.set("description", form.description);
      fd.set("instructions", form.instructions);
      fd.set("domain", form.domain);
      fd.set("internshipId", form.internshipId);
      fd.set("deadline", form.deadline);
      fd.set("resourceLinks", form.resourceLinks);
      fd.set("isPublished", String(isPublished));
      fd.set("audienceType", form.audienceType);
      for (const sid of form.studentIds) fd.append("studentIds", sid);
      if (pdfFile) fd.set("referencePdf", pdfFile);
      if (imgFile) fd.set("referenceImage", imgFile);

      const res = await fetch("/api/tasks", { method: "POST", body: fd });
      const data = (await res.json()) as { error?: string; allocatedCount?: number };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create task");
        return;
      }
      toast.success(
        `Task #${form.taskNumber} ${isPublished ? "published" : "saved as draft"} (${data.allocatedCount ?? 0} interns allocated).`,
      );
      setCreateOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskNumber: editing.task_number,
          title: editing.title,
          description: editing.description,
          instructions: editing.instructions,
          domain: editing.domain,
          deadline: editing.deadline || null,
          isPublished: editing.is_published,
          studentIds: editStudentIds,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update task");
        return;
      }
      toast.success("Task updated.");
      setEditing(null);
      setEditStudentIds([]);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(t: AdminTaskRow) {
    const res = await fetch(`/api/tasks/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !t.is_published }),
    });
    if (res.ok) {
      toast.success(t.is_published ? "Task moved to draft." : "Task published.");
      router.refresh();
    }
  }

  async function deleteTask(t: AdminTaskRow) {
    if (!window.confirm(`Delete Task #${t.task_number}: ${t.title}?`)) return;
    const res = await fetch(`/api/tasks/${t.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Task deleted.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Task Management</h1>
          <p className="text-sm text-slate-500">
            Create, edit, publish, and allocate daily tasks to individual students or entire cohorts.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button variant="primary">
              <Plus className="h-4 w-4" />
              Create & Allocate Task
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Internship Task</DialogTitle>
              <DialogDescription>
                Upload reference materials and allocate to a cohort, selected students, or all interns.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCreate(true);
              }}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>Task #</Label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={form.taskNumber}
                    onChange={(e) => setForm({ ...form, taskNumber: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Domain</Label>
                  <Input
                    required
                    value={form.domain}
                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Deadline</Label>
                  <Input
                    type="datetime-local"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Task Title</Label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label>Short Description</Label>
                <Textarea
                  required
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label>Detailed Instructions</Label>
                <Textarea
                  required
                  rows={4}
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Allocate To</Label>
                  <Select
                    value={form.audienceType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        audienceType: e.target.value as "cohort" | "selected_students" | "all_assigned",
                      })
                    }
                  >
                    <option value="cohort">Entire Internship Cohort</option>
                    <option value="selected_students">Individual / Selected Students</option>
                    <option value="all_assigned">All Active Students</option>
                  </Select>
                </div>

                {form.audienceType === "cohort" && (
                  <div className="space-y-1">
                    <Label>Cohort Program</Label>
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
                <div className="space-y-1.5">
                  <Label>Select Students ({form.studentIds.length} chosen)</Label>
                  <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                    {students.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.studentIds.includes(s.id)}
                          onChange={() =>
                            toggleStudent(s.id, form.studentIds, (v) =>
                              setForm({ ...form, studentIds: v }),
                            )
                          }
                        />
                        <span className="font-medium">{s.full_name}</span>
                        <span className="font-mono text-slate-500">({s.intern_id})</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Reference PDF (Optional)</Label>
                  <Input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Reference Image (Optional)</Label>
                  <Input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setImgFile(e.target.files?.[0] ?? null)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Resource Links (one per line)</Label>
                <Textarea
                  rows={2}
                  placeholder="https://..."
                  value={form.resourceLinks}
                  onChange={(e) => setForm({ ...form, resourceLinks: e.target.value })}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void handleCreate(false)}
                >
                  Save Draft
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Publish Task
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">All Tasks ({tasks.length})</TabsTrigger>
          <TabsTrigger value="tracking">Student-Wise Tracking ({trackingRows.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Published & Draft Tasks</CardTitle>
                <div className="relative w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search tasks..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Task</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Approved / Pending / Rejected</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTasks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                        No tasks found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTasks.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-semibold text-[#0f2942]">
                          #{t.task_number}
                        </TableCell>
                        <TableCell className="max-w-md">
                          <p className="font-medium text-slate-900">{t.title}</p>
                          <p className="text-xs text-slate-500 line-clamp-1">{t.description}</p>
                        </TableCell>
                        <TableCell className="text-xs">{t.mentor_name}</TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {formatDate(t.deadline)}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-semibold text-emerald-700">{t.approved_count}</span>{" "}
                          / <span className="text-amber-700">{t.pending_count}</span> /{" "}
                          <span className="text-red-600">{t.rejected_count}</span>{" "}
                          <span className="text-slate-400">({t.assigned_count} total)</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={t.is_published ? "success" : "warning"}>
                            {t.is_published ? "Published" : "Draft"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditing(t);
                                setEditStudentIds([]);
                              }}
                              title="Edit task"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => togglePublish(t)}
                              title={t.is_published ? "Unpublish" : "Publish"}
                            >
                              {t.is_published ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-600 hover:bg-red-50"
                              onClick={() => deleteTask(t)}
                              title="Delete task"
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
        </TabsContent>

        <TabsContent value="tracking">
          <Card>
            <CardHeader>
              <CardTitle>Student-Wise Task Tracking Report</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Intern ID</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Domain</TableHead>
                    <TableHead>Assigned</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Pending</TableHead>
                    <TableHead>Rejected</TableHead>
                    <TableHead>Completion</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trackingRows.map((r) => (
                    <TableRow key={r.studentId}>
                      <TableCell className="font-mono text-xs font-semibold text-[#0f2942]">
                        {r.internId}
                      </TableCell>
                      <TableCell className="font-medium">{r.studentName}</TableCell>
                      <TableCell className="text-xs">{r.domain}</TableCell>
                      <TableCell className="text-xs">{r.assigned}</TableCell>
                      <TableCell className="text-xs font-semibold text-emerald-700">
                        {r.completed}
                      </TableCell>
                      <TableCell className="text-xs text-amber-700">{r.pending}</TableCell>
                      <TableCell className="text-xs text-red-600">{r.rejected}</TableCell>
                      <TableCell className="w-36">
                        <div className="space-y-1">
                          <span className="text-xs font-semibold">{r.completionPercentage}%</span>
                          <Progress value={r.completionPercentage} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Task #{editing?.task_number}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Task #</Label>
                  <Input
                    type="number"
                    value={editing.task_number}
                    onChange={(e) =>
                      setEditing({ ...editing, task_number: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Domain</Label>
                  <Input
                    value={editing.domain}
                    onChange={(e) => setEditing({ ...editing, domain: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Title</Label>
                <Input
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Instructions</Label>
                <Textarea
                  rows={4}
                  value={editing.instructions}
                  onChange={(e) => setEditing({ ...editing, instructions: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Also Allocate to Additional Students (Optional)</Label>
                <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {students.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editStudentIds.includes(s.id)}
                        onChange={() =>
                          toggleStudent(s.id, editStudentIds, setEditStudentIds)
                        }
                      />
                      <span>
                        {s.full_name} ({s.intern_id})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  Save Task Changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
